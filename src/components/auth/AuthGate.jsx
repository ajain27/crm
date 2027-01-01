import { useEffect, useState } from "react";
import { ArrowLeft, Eye, EyeOff, X } from "lucide-react";
import {
  activateUserAccount,
  createUserAccount,
  signInUser,
  sendPasswordResetOtp,
  confirmPasswordReset,
} from "../../firebase/firestoreService";
import { AUTH_TEXT } from "../../constants/strings";

function AuthGate({ onAuthenticated, onBackHome, inModal = false, onClose }) {
  const [view, setView] = useState("login"); // "login" | "signup" | "forgot" | "reset"
  const [form, setForm] = useState({ username: "", password: "" });
  const [signupForm, setSignupForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState({
    login: false,
    signup: false,
    signupConfirm: false,
    reset: false,
    resetConfirm: false,
  });

  function togglePasswordVisibility(field) {
    setVisiblePasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleSignupChange(event) {
    const { name, value } = event.target;
    setSignupForm((prev) => ({ ...prev, [name]: value }));
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("activate");
    if (!token) return;

    setIsSubmitting(true);
    activateUserAccount(token)
      .then(() => {
        window.history.replaceState({}, "", window.location.pathname);
        setView("login");
        setSuccessMessage(AUTH_TEXT.accountActivatedYouCanNowSign);
      })
      .catch((error) => {
        setErrorMessage(error.message || AUTH_TEXT.couldNotActivateAccount);
      })
      .finally(() => setIsSubmitting(false));
  }, []);

  function goToLogin() {
    setView("login");
    setErrorMessage("");
    setSuccessMessage("");
    setResetOtp("");
    setResetPassword("");
    setResetConfirm("");
  }

  async function handleSignup(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (signupForm.password !== signupForm.confirmPassword) {
      setErrorMessage(AUTH_TEXT.passwordsDoNotMatch);
      return;
    }
    if (signupForm.password.length < 4) {
      setErrorMessage(AUTH_TEXT.passwordMustBeAtLeast4);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await createUserAccount(signupForm);
      const submittedEmail = signupForm.email;
      setSignupForm({
        firstName: "",
        lastName: "",
        username: "",
        email: "",
        password: "",
        confirmPassword: "",
      });
      setView("login");
      setSuccessMessage(
        result.emailFailed
          ? AUTH_TEXT.accountCreatedButWeCouldntSend(submittedEmail)
          : AUTH_TEXT.activationEmailSentToActivateYour(submittedEmail),
      );
    } catch (error) {
      setErrorMessage(error.message || AUTH_TEXT.unableToCreateAccount);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignIn(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      const user = await signInUser({
        username: form.username,
        password: form.password,
      });
      setForm({ username: "", password: "" });
      onAuthenticated(user);
    } catch (error) {
      setErrorMessage(error.message || AUTH_TEXT.unableToSignIn);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSendOtp(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      await sendPasswordResetOtp(resetEmail);
      setView("reset");
      setSuccessMessage(AUTH_TEXT.ifIsRegisteredA6Digit(resetEmail));
    } catch (error) {
      setErrorMessage(error.message || AUTH_TEXT.couldNotSendResetCode);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setErrorMessage("");
    if (resetPassword !== resetConfirm) {
      setErrorMessage(AUTH_TEXT.passwordsDoNotMatch);
      return;
    }
    if (resetPassword.length < 4) {
      setErrorMessage(AUTH_TEXT.passwordMustBeAtLeast4);
      return;
    }
    setIsSubmitting(true);
    try {
      await confirmPasswordReset(resetEmail, resetOtp, resetPassword);
      goToLogin();
      setSuccessMessage(AUTH_TEXT.passwordUpdatedYouCanNowSign);
    } catch (error) {
      setErrorMessage(error.message || AUTH_TEXT.couldNotResetPassword);
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (!inModal || !onClose) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [inModal, onClose]);

  const card = (
    <section
      className={`auth-card${inModal ? " auth-modal-card" : ""}`}
      onClick={inModal ? (e) => e.stopPropagation() : undefined}
      role={inModal ? "dialog" : undefined}
      aria-modal={inModal ? "true" : undefined}
      aria-label={inModal ? AUTH_TEXT.signInToYouWinEstates : undefined}
    >
      {inModal && onClose && (
        <button
          type="button"
          className="auth-modal-close"
          onClick={onClose}
          aria-label={AUTH_TEXT.closeLoginModal}
        >
          <X size={18} />
        </button>
      )}
      {!inModal && onBackHome && (
        <button
          type="button"
          onClick={onBackHome}
          className="auth-link-btn"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.35rem",
            alignSelf: "flex-start",
            marginBottom: "0.75rem",
            fontSize: "0.84rem",
          }}
        >
          <ArrowLeft size={14} />
          {AUTH_TEXT.backToHome}
        </button>
      )}
      {view === "login" && (
        <>
          <div className="auth-copy">
            <h1>{AUTH_TEXT.signInToYourCrm}</h1>
            <p>{AUTH_TEXT.accessYourDealsBuyersAndNotes}</p>
          </div>

          {successMessage && (
            <div className="auth-success">{successMessage}</div>
          )}

          <form className="auth-form" onSubmit={handleSignIn}>
            <label className="auth-field">
              <span>{AUTH_TEXT.username}</span>
              <input
                required
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                placeholder={AUTH_TEXT.username}
                autoComplete="username"
              />
            </label>

            <label className="auth-field">
              <span>{AUTH_TEXT.password}</span>
              <div className="auth-password-wrap">
                <input
                  required
                  type={visiblePasswords.login ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder={AUTH_TEXT.password}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => togglePasswordVisibility("login")}
                  aria-label={
                    visiblePasswords.login
                      ? AUTH_TEXT.hidePassword
                      : AUTH_TEXT.showPassword
                  }
                >
                  {visiblePasswords.login ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </label>

            {errorMessage && <div className="auth-error">{errorMessage}</div>}

            <button className="primary-btn auth-submit" disabled={isSubmitting}>
              {isSubmitting ? AUTH_TEXT.pleaseWait : AUTH_TEXT.signIn}
            </button>
          </form>

          <div className="auth-login-actions">
            <button
              className="auth-forgot-link"
              onClick={() => {
                setErrorMessage("");
                setSuccessMessage("");
                setView("signup");
              }}
            >
              {AUTH_TEXT.createAccount}
            </button>

            <button
              className="auth-forgot-link"
              onClick={() => {
                setErrorMessage("");
                setSuccessMessage("");
                setView("forgot");
              }}
            >
              {AUTH_TEXT.forgotPassword}
            </button>
          </div>
        </>
      )}

      {view === "signup" && (
        <>
          <div className="auth-copy">
            <h1>{AUTH_TEXT.createYourAccount}</h1>
            <p>{AUTH_TEXT.activateByEmailThenSignIn}</p>
          </div>

          <form className="auth-form" onSubmit={handleSignup}>
            <label className="auth-field">
              <span>{AUTH_TEXT.firstName}</span>
              <input
                required
                type="text"
                name="firstName"
                value={signupForm.firstName}
                onChange={handleSignupChange}
                placeholder={AUTH_TEXT.firstName2}
                autoComplete="off"
              />
            </label>

            <label className="auth-field">
              <span>{AUTH_TEXT.lastName}</span>
              <input
                required
                type="text"
                name="lastName"
                value={signupForm.lastName}
                onChange={handleSignupChange}
                placeholder={AUTH_TEXT.lastName2}
                autoComplete="off"
              />
            </label>

            <label className="auth-field">
              <span>{AUTH_TEXT.username}</span>
              <input
                required
                type="text"
                name="username"
                value={signupForm.username}
                onChange={handleSignupChange}
                placeholder={AUTH_TEXT.username}
                autoComplete="username"
              />
            </label>

            <label className="auth-field">
              <span>{AUTH_TEXT.email}</span>
              <input
                required
                type="email"
                name="email"
                value={signupForm.email}
                onChange={handleSignupChange}
                placeholder={AUTH_TEXT.youExampleCom}
              />
            </label>

            <label className="auth-field">
              <span>{AUTH_TEXT.password}</span>
              <div className="auth-password-wrap">
                <input
                  required
                  type={visiblePasswords.signup ? "text" : "password"}
                  name="password"
                  value={signupForm.password}
                  onChange={handleSignupChange}
                  placeholder={AUTH_TEXT.password}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => togglePasswordVisibility("signup")}
                  aria-label={
                    visiblePasswords.signup
                      ? AUTH_TEXT.hidePassword
                      : AUTH_TEXT.showPassword
                  }
                >
                  {visiblePasswords.signup ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </label>

            <label className="auth-field">
              <span>{AUTH_TEXT.confirmPassword}</span>
              <div className="auth-password-wrap">
                <input
                  required
                  type={visiblePasswords.signupConfirm ? "text" : "password"}
                  name="confirmPassword"
                  value={signupForm.confirmPassword}
                  onChange={handleSignupChange}
                  placeholder={AUTH_TEXT.repeatPassword}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => togglePasswordVisibility("signupConfirm")}
                  aria-label={
                    visiblePasswords.signupConfirm
                      ? AUTH_TEXT.hidePassword
                      : AUTH_TEXT.showPassword
                  }
                >
                  {visiblePasswords.signupConfirm ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </label>

            {errorMessage && <div className="auth-error">{errorMessage}</div>}

            <button className="primary-btn auth-submit" disabled={isSubmitting}>
              {isSubmitting ? AUTH_TEXT.creating : AUTH_TEXT.createAccount2}
            </button>
          </form>

          <button className="auth-forgot-link" onClick={goToLogin}>
            {AUTH_TEXT.backToSignIn}
          </button>
        </>
      )}

      {view === "forgot" && (
        <>
          <div className="auth-copy">
            <h1>{AUTH_TEXT.resetPassword}</h1>
            <p>{AUTH_TEXT.enterYourAccountEmailAndWell}</p>
          </div>

          <form className="auth-form" onSubmit={handleSendOtp}>
            <label className="auth-field">
              <span>{AUTH_TEXT.email}</span>
              <input
                required
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder={AUTH_TEXT.youExampleCom}
              />
            </label>

            {errorMessage && <div className="auth-error">{errorMessage}</div>}

            <button className="primary-btn auth-submit" disabled={isSubmitting}>
              {isSubmitting ? AUTH_TEXT.sending : AUTH_TEXT.sendCode}
            </button>
          </form>

          <button className="auth-forgot-link" onClick={goToLogin}>
            {AUTH_TEXT.backToSignIn}
          </button>
        </>
      )}

      {view === "reset" && (
        <>
          <div className="auth-copy">
            <h1>{AUTH_TEXT.enterNewPassword}</h1>
            <p>{successMessage}</p>
          </div>

          <form className="auth-form" onSubmit={handleResetPassword}>
            <label className="auth-field">
              <span>{AUTH_TEXT.n6DigitCode}</span>
              <input
                required
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
              />
            </label>

            <label className="auth-field">
              <span>{AUTH_TEXT.newPassword}</span>
              <div className="auth-password-wrap">
                <input
                  required
                  type={visiblePasswords.reset ? "text" : "password"}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder={AUTH_TEXT.newPassword}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => togglePasswordVisibility("reset")}
                  aria-label={
                    visiblePasswords.reset
                      ? AUTH_TEXT.hidePassword
                      : AUTH_TEXT.showPassword
                  }
                >
                  {visiblePasswords.reset ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </label>

            <label className="auth-field">
              <span>{AUTH_TEXT.confirmPassword2}</span>
              <div className="auth-password-wrap">
                <input
                  required
                  type={visiblePasswords.resetConfirm ? "text" : "password"}
                  value={resetConfirm}
                  onChange={(e) => setResetConfirm(e.target.value)}
                  placeholder={AUTH_TEXT.repeatNewPassword}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => togglePasswordVisibility("resetConfirm")}
                  aria-label={
                    visiblePasswords.resetConfirm
                      ? AUTH_TEXT.hidePassword
                      : AUTH_TEXT.showPassword
                  }
                >
                  {visiblePasswords.resetConfirm ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </label>

            {errorMessage && <div className="auth-error">{errorMessage}</div>}

            <button className="primary-btn auth-submit" disabled={isSubmitting}>
              {isSubmitting ? AUTH_TEXT.updating : AUTH_TEXT.setNewPassword}
            </button>
          </form>

          <button
            className="auth-forgot-link"
            onClick={() => {
              setView("forgot");
              setErrorMessage("");
            }}
          >
            {AUTH_TEXT.resendCode}
          </button>
        </>
      )}
    </section>
  );

  if (inModal) {
    return (
      <div className="auth-modal-overlay" onClick={onClose}>
        {card}
      </div>
    );
  }

  return <main className="auth-shell">{card}</main>;
}

export default AuthGate;
