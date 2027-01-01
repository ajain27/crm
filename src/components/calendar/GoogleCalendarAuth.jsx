import { useState, useEffect } from "react";
import { LogOut, Calendar } from "lucide-react";
import "./GoogleCalendarAuth.css";
import { CALENDAR_TEXT } from "../../constants/strings";

function GoogleCalendarAuth({
  onAccountAdded,
  connectedAccounts,
  onRemoveAccount,
}) {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Check if we just returned from Google OAuth
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");

    if (code) {
      exchangeCodeForToken(code);
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const exchangeCodeForToken = async (code) => {
    setError("");
    try {
      // Use relative URLs in production (Vercel), localhost in dev
      const apiUrl =
        import.meta.env.MODE === "production"
          ? "/api/exchange-code"
          : "http://localhost:5000/api/exchange-code";

      const pathname = window.location.pathname;
      const basePath = pathname.endsWith("/")
        ? pathname.slice(0, -1)
        : pathname;
      const redirectUri = `${window.location.origin}${basePath}/callback.html`;

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: code,
          redirectUri: redirectUri,
        }),
      });

      const data = await response.json();

      if (data.success) {
        // Decode ID token to get user info
        const idToken = data.idToken;
        const base64Url = idToken.split(".")[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const decoded = JSON.parse(atob(base64));

        onAccountAdded({
          email: decoded.email,
          name: decoded.name,
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          expiresIn: data.expiresIn,
        });
      } else {
        setError(
          data.details || CALENDAR_TEXT.failedToAuthorizeWithGoogleCalendar,
        );
      }
    } catch (err) {
      console.error("Token exchange error:", err);
      setError(CALENDAR_TEXT.failedToConnectToGoogleCalendar);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setError("");

    try {
      const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
      const pathname = window.location.pathname;
      const basePath = pathname.endsWith("/")
        ? pathname.slice(0, -1)
        : pathname;
      const redirectUri = `${window.location.origin}${basePath}/callback.html`;
      const scope = encodeURIComponent(
        "https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile",
      );
      const state = Math.random().toString(36).substring(7);

      // Store state for CSRF protection
      sessionStorage.setItem("google_oauth_state", state);

      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&state=${state}&access_type=offline&prompt=consent`;

      window.location.href = authUrl;
    } catch (err) {
      console.error("Sign-in error:", err);
      setError(CALENDAR_TEXT.failedToInitiateSignInCheck);
      setIsSigningIn(false);
    }
  };

  return (
    <div className="google-calendar-auth">
      <div className="auth-section">
        <h4>{CALENDAR_TEXT.connectGoogleCalendar}</h4>
        <p className="auth-description">
          {CALENDAR_TEXT.signInWithYourGoogleAccount}
        </p>

        {error && <div className="auth-error">{error}</div>}

        <button
          className="google-signin-btn"
          onClick={handleGoogleSignIn}
          disabled={isSigningIn}
        >
          <Calendar size={16} />
          {isSigningIn
            ? CALENDAR_TEXT.signingIn
            : CALENDAR_TEXT.connectGoogleCalendar}
        </button>
      </div>

      {connectedAccounts && connectedAccounts.length > 0 && (
        <div className="connected-accounts">
          <h5>{CALENDAR_TEXT.connectedAccounts}</h5>
          {connectedAccounts.map((account) => (
            <div key={account.email} className="connected-account-item">
              <div className="account-info">
                <span className="account-email">{account.email}</span>
                <span className="account-name">{account.name}</span>
              </div>
              <button
                className="remove-account-btn"
                onClick={() => onRemoveAccount(account.email)}
                title={CALENDAR_TEXT.disconnect}
              >
                <LogOut size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default GoogleCalendarAuth;
