import EditorialAdminNav from "../../components/EditorialAdminNav";
import { useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { membershipLabel } from "../../lib/membershipLabel.js";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";

const plans = ["free", "scout", "player", "family", "fan", "media", "team", "founder"];
const statuses = ["inactive", "active", "past_due", "canceled", "trialing", "unpaid", "incomplete", "incomplete_expired", "paused"];
const accountLabels = { active: "Active account", suspended: "Suspended", banned: "Banned", removed: "Removed · archived" };
const actionLabels = { suspend: "Suspend", ban: "Ban", reinstate: "Reinstate", unban: "Unban", remove: "Remove account", cancel_trial: "Cancel Stripe trial" };

export default function AdminSubscriptionsPage() {
  const { token, user } = useAuth();

  const [searchTerm, setSearchTerm] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [selection, setSelection] = useState([]);
  const [moderation, setModeration] = useState(null);
  const [reason, setReason] = useState("");
  const [moderating, setModerating] = useState(false);
  const [moderationFeedback, setModerationFeedback] = useState(null);
  const [result, setResult] = useState(null);
  const [users, setUsers] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState("");

  const [founderForm, setFounderForm] = useState({
    name: "",
    email: "",
    workspaceName: "",
  });

  const isAdmin = user?.platformRole === "ADMIN";

  async function createFounder(event) {
    event.preventDefault();

    try {
      setLoading(true);
      setMessage("");
      setError("");
      setTemporaryPassword("");

      const response = await fetch(`${API_BASE}/api/admin/founders`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(founderForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not create Ambassador account.");
      }

      setMessage(data.message);
      setTemporaryPassword(data.temporaryPassword);
      setFounderForm({ name: "", email: "", workspaceName: "" });
    } catch (err) {
      setError(err.message || "Could not create Ambassador account.");
    } finally {
      setLoading(false);
    }
  }

  async function searchUsers(event) {
    event.preventDefault();
    if (moderation || moderating) return;
    await loadUsers(searchTerm.trim(), planFilter, 1, accountFilter);
  }

  async function loadUsers(search, plan, page, account = "all", preserveMessage = false) {
    try {
      setLoading(true);
      if (!preserveMessage) setMessage("");
      setError("");
      setSelection([]);

      const params = new URLSearchParams({ search, plan, page: String(page), account });
      const response = await fetch(
        `${API_BASE}/api/admin/users?${params}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load users.");
      }

      if (!Number.isInteger(data.total) || !Number.isInteger(data.page) || !Number.isInteger(data.pages)) {
        throw new Error("Update the API to enable name and membership search.");
      }

      setUsers(data.users || []);
      setResult({ search, plan, account, total: data.total, page: data.page, pages: data.pages });
    } catch (err) {
      setError(err.message || "Could not load users.");
    } finally {
      setLoading(false);
    }
  }

  async function updateUserSubscription(targetUser, updates) {
    try {
      setMessage("");
      setError("");

      const payload = {
        plan: updates.plan ?? targetUser.plan,
        subscriptionStatus:
          updates.subscriptionStatus ?? targetUser.subscriptionStatus,
        lifetimeAccess:
          updates.lifetimeAccess ?? targetUser.lifetimeAccess ?? false,
      };

      const response = await fetch(
        `${API_BASE}/api/admin/users/${targetUser._id}/subscription`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not update subscription.");
      }

      setUsers((current) =>
        current.map((item) =>
          item._id === targetUser._id ? { ...item, ...data.user } : item,
        ),
      );

      setMessage(`Updated ${data.user.email}.`);
    } catch (err) {
      setError(err.message || "Could not update subscription.");
    }
  }

  function openModeration(action, targets, scope = "account") {
    setReason("");
    setModerationFeedback(null);
    setModeration({ action, targets, scope });
  }

  async function submitModeration(event) {
    event.preventDefault();
    if (!moderation || reason.trim().length < 3 || moderating) return;
    setModerating(true);
    setError("");
    setMessage("");
    const failures = [];
    const messages = [];
    let completed = 0;
    try {
      for (const target of moderation.targets) {
        try {
          const response = await fetch(`${API_BASE}/api/admin/users/${target._id}/moderation`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ action: moderation.action, reason: reason.trim() }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Request failed.");
          completed++;
          messages.push(data.message);
        } catch (err) {
          failures.push(`${target.email}: ${err.message}`);
        }
      }
      setModeration(null);
      setSelection([]);
      if (result) await loadUsers(result.search, result.plan, result.page, result.account, true);
      setModerationFeedback({ message: `${completed} of ${moderation.targets.length} account(s) updated. ${[...new Set(messages)].join(" ")}`, failures });
    } finally {
      setModerating(false);
    }
  }

  function renderModerationConfirmation() {
    if (!moderation) return null;
    return (
          <section className="dashboard-card" role="region" aria-labelledby="moderation-title" style={{ marginTop: "0.75rem", padding: "0.75rem", border: "1px solid currentColor" }}>
            <h3 id="moderation-title">Confirm: {actionLabels[moderation.action]}</h3>
            <p>{moderation.targets.map((target) => target.email).join(", ")}</p>
            <p className="muted">
              {moderation.action === "remove" ? "Archives unpaid accounts, revokes access, and retains billing and audit history. The email remains reserved." :
                moderation.action === "cancel_trial" ? "Cancels the verified Stripe trial immediately. This does not lock the account." :
                "Changes account access and revokes existing sessions. Billing remains unchanged."}
            </p>
            <form className="auth-form" onSubmit={submitModeration}>
              <label>Reason
                <textarea className="scout-input" minLength={3} maxLength={500} required autoFocus value={reason} disabled={moderating}
                  onChange={(event) => setReason(event.target.value)} />
              </label>
              <button className="button-link" type="submit" disabled={moderating || reason.trim().length < 3}>
                {moderating ? "Applying..." : "Confirm " + actionLabels[moderation.action]}
              </button>
              <button className="button-link secondary" type="button" disabled={moderating} onClick={() => setModeration(null)}>Cancel</button>
            </form>
          </section>
    );
  }

  if (!isAdmin) {
    return (
      <main className="app-shell editorial-dashboard editorial-admin">
        <section className="dashboard-card">
          <p className="eyebrow">Admin</p>
          <h1>Access Restricted</h1>
          <p className="muted">You need admin access to manage subscriptions.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell editorial-dashboard editorial-admin editorial-subscriptions-admin">
      <EditorialAdminNav />
      <header className="editorial-operations-header">
        <p className="eyebrow">Platform administration</p>
        <h1>Subscription Manager</h1>
        <p>Manage member access, Ambassador accounts and subscription status.</p>
      </header>
      <div className="editorial-admin-tools">
        <section className="dashboard-card">
          <p className="eyebrow">Ambassador Access</p>
          <h2>Create Ambassador Account</h2>

          <p className="muted">
            Create a full-access Ambassador account without Stripe billing.
          </p>

          <form className="auth-form" onSubmit={createFounder}>
            <label>
              Name
              <input
                className="scout-input"
                type="text"
                value={founderForm.name}
                onChange={(event) =>
                  setFounderForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="Dave Hall"
              />
            </label>

            <label>
              Email
              <input
                className="scout-input"
                type="email"
                value={founderForm.email}
                onChange={(event) =>
                  setFounderForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                placeholder="ambassador@example.com"
                required
              />
            </label>

            <label>
              Workspace Name
              <input
                className="scout-input"
                type="text"
                value={founderForm.workspaceName}
                onChange={(event) =>
                  setFounderForm((current) => ({
                    ...current,
                    workspaceName: event.target.value,
                  }))
                }
                placeholder="Dave's Prospector"
              />
            </label>

            <button className="button-link" type="submit" disabled={loading}>
              {loading ? "Creating..." : "Create Ambassador"}
            </button>
          </form>

          {temporaryPassword && (
            <p className="success-text">
              Temporary password: <strong>{temporaryPassword}</strong>
            </p>
          )}

          {message && <p className="success-text">{message}</p>}
          {error && <p className="error-text">{error}</p>}
        </section>

        <section className="dashboard-card">
          <p className="eyebrow">Account access</p>
          <h2>Find a user</h2>

          <p className="muted">
            Find members by name or email, or browse by membership.
          </p>

          <form className="auth-form" onSubmit={searchUsers}>
            <label>
              Name or email
              <input
                className="scout-input"
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="First name, last name, or part of an email"
                maxLength={254}
              />
            </label>

            <label>
              Membership
              <select
                className="scout-input"
                value={planFilter}
                onChange={(event) => setPlanFilter(event.target.value)}
              >
                <option value="all">All memberships</option>
                <option value="founder">Ambassadors</option>
                <option value="lifetime">Lifetime access</option>
                {plans.filter((plan) => plan !== "founder").map((plan) => (
                  <option key={plan} value={plan}>
                    {membershipLabel(plan)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Account access
              <select className="scout-input" value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)}>
                <option value="all">All non-removed accounts</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="banned">Banned</option>
                <option value="removed">Removed (archive)</option>
              </select>
            </label>
            <p className="muted">Leave the name or email blank to browse a membership.</p>

            <button className="button-link" type="submit" disabled={loading || moderating || Boolean(moderation)}>
              {loading ? "Searching..." : "Search Users"}
            </button>
          </form>
        </section>

      </div>
      <section className="dashboard-card">
        <p className="eyebrow">Users</p>
        <h2>{result ? `${result.total} ${result.total === 1 ? "Result" : "Results"}` : "Find members"}</h2>

        {users.length === 0 && (
          <p className="muted">{result ? "No members match your search." : "Search for a user to manage access."}</p>
        )}

        {moderationFeedback && (
          <div role="status">
            <p className={moderationFeedback.failures.length ? "muted" : "success-text"}>{moderationFeedback.message}</p>
            {moderationFeedback.failures.map((failure, index) => <p key={index} className="error-text">{failure}</p>)}
          </div>
        )}
        {selection.length > 0 && (
          <button className="button-link secondary" type="button" disabled={moderating || loading || Boolean(moderation)}
            onClick={() => openModeration("remove", users.filter((item) => selection.includes(item._id) && item.removalEligible), "bulk")}>
            Remove selected ({selection.length})
          </button>
        )}
        {moderation?.scope === "bulk" && renderModerationConfirmation()}
        <div className="claim-list">
          {users.map((targetUser) => {
            const state = targetUser.accountState || (targetUser.isActive === false ? "suspended" : "active");
            const protectedAccount = targetUser.platformRole === "ADMIN" || String(targetUser._id) === String(user?.id);
            const actions = state === "active" ? ["suspend", "ban"] : state === "suspended" ? ["reinstate", "ban"] : state === "banned" ? ["unban"] : [];
            if (targetUser.stripeSubscriptionId && targetUser.subscriptionStatus === "trialing") actions.push("cancel_trial");
            if (targetUser.removalEligible) actions.push("remove");
            return (
            <article className="claim-card" key={targetUser._id}>
              <div>
                <h3>{targetUser.name || targetUser.email}</h3>
                <p role="status" className={state === "active" ? "success-text" : "error-text"}
                  style={{ border: "1px solid currentColor", padding: "0.5rem 0.75rem", borderRadius: "0.5rem", fontWeight: 600 }}>
                  {state === "active" ? "✓ " : "🔒 "}{accountLabels[state] || state}
                </p>
                {state !== "active" && <p className="muted">Account access locked. Billing is separate.</p>}
                {!protectedAccount && targetUser.removalEligible && (
                  <label><input type="checkbox" checked={selection.includes(targetUser._id)}
                    disabled={moderating || loading || Boolean(moderation)} onChange={(event) => setSelection((current) =>
                      event.target.checked ? [...current, targetUser._id] : current.filter((id) => id !== targetUser._id))} /> Select for removal</label>
                )}
                <p className="muted">Email: {targetUser.email}</p>
                {targetUser.plan === "founder" && <p className="success-text">Ambassador</p>}
                <p className="muted">Role: {targetUser.workspaceType || membershipLabel(targetUser.plan)} · {targetUser.platformRole}</p>
                <p className="muted">
                  Stripe Customer: {targetUser.stripeCustomerId || "None"}
                </p>
                <p className="muted">
                  Stripe Subscription: {targetUser.stripeSubscriptionId || "None"}
                </p>
              </div>

              <div className="auth-form">
                {!protectedAccount && actions.length > 0 && (
                  <div>
                    {actions.map((action) => (
                      <button key={action} type="button" className="button-link secondary" disabled={moderating || loading || Boolean(moderation)}
                        onClick={() => openModeration(action, [targetUser])}>{actionLabels[action]}</button>
                    ))}
                  </div>
                )}
                {moderation?.scope === "account" &&
                  moderation.targets[0]?._id === targetUser._id &&
                  renderModerationConfirmation()}
                {targetUser.moderationHistory?.length > 0 && (
                  <details>
                    <summary>Moderation history ({targetUser.moderationHistory.length})</summary>
                    <ul>{[...targetUser.moderationHistory].reverse().map((entry, index) => (
                      <li key={index}>{entry.action} · {new Date(entry.at).toLocaleString()} — {entry.reason} (Admin ID: {entry.actorId})</li>
                    ))}</ul>
                  </details>
                )}
                <fieldset disabled={state === "removed" || loading || moderating || Boolean(moderation)} style={{ border: 0, padding: 0, margin: 0 }}>
                <label>
                  Plan
                  <select
                    className="scout-input"
                    value={targetUser.plan || "free"}
                    onChange={(event) =>
                      updateUserSubscription(targetUser, {
                        plan: event.target.value,
                      })
                    }
                  >
                    {plans.map((plan) => (
                      <option key={plan} value={plan}>
                        {membershipLabel(plan)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Status
                  <select
                    className="scout-input"
                    value={targetUser.subscriptionStatus || "inactive"}
                    onChange={(event) =>
                      updateUserSubscription(targetUser, {
                        subscriptionStatus: event.target.value,
                      })
                    }
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(targetUser.lifetimeAccess)}
                    onChange={(event) =>
                      updateUserSubscription(targetUser, {
                        lifetimeAccess: event.target.checked,
                      })
                    }
                  />{" "}
                  Lifetime Access
                </label>

                <button
                  className="button-link secondary"
                  type="button"
                  onClick={() =>
                    updateUserSubscription(targetUser, {
                      plan: "founder",
                      subscriptionStatus: "active",
                      lifetimeAccess: true,
                    })
                  }
                >
                  Grant Ambassador Access
                </button>
                </fieldset>
              </div>
            </article>
          ); })}
        </div>
        {result && result.pages > 1 && (
          <nav aria-label="User search pages">
            <button
              className="button-link secondary"
              type="button"
              disabled={loading || moderating || Boolean(moderation) || result.page <= 1}
              onClick={() => loadUsers(result.search, result.plan, result.page - 1, result.account)}
            >
              Previous
            </button>
            <span className="muted"> Page {result.page} of {result.pages} </span>
            <button
              className="button-link secondary"
              type="button"
              disabled={loading || moderating || Boolean(moderation) || result.page >= result.pages}
              onClick={() => loadUsers(result.search, result.plan, result.page + 1, result.account)}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}