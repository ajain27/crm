import { useMemo, useState } from "react";
import {
  Check,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import {
  GRANTABLE_FEATURES,
  normalizePermissions,
  userDisplayName,
} from "../../utils/permissionsShared";
import {
  deleteUserById,
  updateUserAccess,
} from "../../firebase/firestoreService";
import "./UsersAccessPanel.css";

function formatShortDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function UsersAccessPanel({ users = [], currentUserId }) {
  const [tab, setTab] = useState("pending");
  const [draftPerms, setDraftPerms] = useState({});
  const [savingId, setSavingId] = useState("");
  const [notice, setNotice] = useState(null);

  const nonAdminUsers = useMemo(
    () => users.filter((u) => u.id !== currentUserId && u.role !== "admin"),
    [users, currentUserId],
  );

  const pendingUsers = useMemo(
    () => nonAdminUsers.filter((u) => u.approvalStatus === "pending"),
    [nonAdminUsers],
  );
  const approvedUsers = useMemo(
    () =>
      nonAdminUsers.filter(
        (u) => !u.approvalStatus || u.approvalStatus === "approved",
      ),
    [nonAdminUsers],
  );
  const rejectedUsers = useMemo(
    () => nonAdminUsers.filter((u) => u.approvalStatus === "rejected"),
    [nonAdminUsers],
  );

  const visibleUsers =
    tab === "pending"
      ? pendingUsers
      : tab === "approved"
        ? approvedUsers
        : rejectedUsers;

  function permsFor(user) {
    return normalizePermissions(draftPerms[user.id] ?? user.permissions);
  }

  function togglePerm(user, featureId) {
    const current = permsFor(user);
    setDraftPerms((prev) => ({
      ...prev,
      [user.id]: {
        ...current,
        [featureId]: !current[featureId],
      },
    }));
  }

  async function saveStatus(user, approvalStatus) {
    setSavingId(user.id);
    setNotice(null);
    try {
      const permissions = permsFor(user);
      await updateUserAccess({
        userId: user.id,
        approvalStatus,
        permissions,
      });
      setNotice({
        kind: "ok",
        text:
          approvalStatus === "approved"
            ? `Saved access for ${userDisplayName(user)}.`
            : `Declined access for ${userDisplayName(user)}.`,
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err?.message || "Could not update user access.",
      });
    } finally {
      setSavingId("");
    }
  }

  async function handleDeleteUser(user) {
    const label = userDisplayName(user);
    if (
      !window.confirm(
        `Delete ${label}? They will immediately lose all access to the CRM. Any deals they already added stay in your Master Dashboard.`,
      )
    ) {
      return;
    }
    setSavingId(user.id);
    setNotice(null);
    try {
      await deleteUserById(user.id);
      setNotice({
        kind: "ok",
        text: `Deleted ${label}. Their CRM access has been revoked.`,
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err?.message || "Could not delete user.",
      });
    } finally {
      setSavingId("");
    }
  }

  return (
    <section className="ua-panel" data-reveal="left">
      <div className="ua-header">
        <div className="ua-title">
          <Users size={20} />
          <div>
            <h2>Users &amp; Access</h2>
            <p>
              Approve signup requests and choose exactly what each cold caller
              can see. Each user gets their own blank slate.
            </p>
          </div>
        </div>
        <div className="ua-lock-badge">
          <ShieldCheck size={14} />
          Public Records, Rentals &amp; PML Deals are always Admin-only
        </div>
      </div>

      {notice && (
        <div className={`ua-notice is-${notice.kind}`} role="status">
          {notice.text}
        </div>
      )}

      <div className="ua-tabs" role="tablist" aria-label="User status">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "pending"}
          className={`ua-tab${tab === "pending" ? " is-active" : ""}`}
          onClick={() => setTab("pending")}
        >
          Pending Requests ({pendingUsers.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "approved"}
          className={`ua-tab${tab === "approved" ? " is-active" : ""}`}
          onClick={() => setTab("approved")}
        >
          Active Users ({approvedUsers.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "rejected"}
          className={`ua-tab${tab === "rejected" ? " is-active" : ""}`}
          onClick={() => setTab("rejected")}
        >
          Declined ({rejectedUsers.length})
        </button>
      </div>

      {visibleUsers.length === 0 ? (
        <div className="ua-empty">
          {tab === "pending"
            ? "No pending signup requests right now."
            : tab === "approved"
              ? "No approved cold callers yet."
              : "No declined users."}
        </div>
      ) : (
        <div className="ua-list">
          {visibleUsers.map((user) => {
            const perms = permsFor(user);
            const busy = savingId === user.id;
            async function handleDeleteUser(user) {
              const label = userDisplayName(user);
              if (
                !window.confirm(
                  `Delete ${label}? They will immediately lose all access to the CRM. Any deals they already added stay in your Master Dashboard.`,
                )
              ) {
                return;
              }
              setSavingId(user.id);
              setNotice(null);
              try {
                await deleteUserById(user.id);
                setNotice({
                  kind: "ok",
                  text: `Deleted ${label}. Their CRM access has been revoked.`,
                });
              } catch (err) {
                setNotice({
                  kind: "error",
                  text: err?.message || "Could not delete user.",
                });
              } finally {
                setSavingId("");
              }
            }

            return (
              <article key={user.id} className="ua-card">
                <div className="ua-card-top">
                  <div>
                    <div className="ua-user-name">{userDisplayName(user)}</div>
                    <div className="ua-user-meta">
                      <span>@{user.username}</span>
                      <span>{user.email}</span>
                      {user.createdAt && (
                        <span>Signed up {formatShortDate(user.createdAt)}</span>
                      )}
                    </div>
                  </div>
                  <div className="ua-card-actions">
                    <button
                      type="button"
                      className="secondary-btn ua-decline-btn"
                      disabled={busy}
                      onClick={() => handleDeleteUser(user)}
                      title={`Delete ${userDisplayName(user)}`}
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                    {tab !== "rejected" && (
                      <button
                        type="button"
                        className="secondary-btn ua-decline-btn"
                        disabled={busy}
                        onClick={() => saveStatus(user, "rejected")}
                      >
                        <UserX size={14} />
                        {tab === "approved" ? "Suspend" : "Decline"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="primary-btn"
                      disabled={busy}
                      onClick={() => saveStatus(user, "approved")}
                    >
                      {tab === "approved" ? (
                        <Check size={14} />
                      ) : (
                        <UserCheck size={14} />
                      )}
                      {busy
                        ? "Saving…"
                        : tab === "approved"
                          ? "Save Access"
                          : "Approve"}
                    </button>
                  </div>
                </div>

                <div className="ua-perms-grid">
                  {GRANTABLE_FEATURES.map((feature) => (
                    <label
                      key={feature.id}
                      className={`ua-perm-item${
                        perms[feature.id] ? " is-checked" : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={perms[feature.id]}
                        onChange={() => togglePerm(user, feature.id)}
                      />
                      <div>
                        <strong>{feature.label}</strong>
                        <span>{feature.description}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
