import EditorialAdminNav from "../../components/EditorialAdminNav";
import { useState } from "react";
import { useAuth } from "../../hooks/useAuth";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";

const plans = ["free", "scout", "player", "family", "fan", "media", "team", "founder"];
const statuses = ["inactive", "active", "past_due", "canceled"];

export default function AdminSubscriptionsPage() {
  const { token, user } = useAuth();

  const [searchTerm, setSearchTerm] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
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
        throw new Error(data.error || "Could not create founder.");
      }

      setMessage(data.message);
      setTemporaryPassword(data.temporaryPassword);
      setFounderForm({ name: "", email: "", workspaceName: "" });
    } catch (err) {
      setError(err.message || "Could not create founder.");
    } finally {
      setLoading(false);
    }
  }

  async function searchUsers(event) {
    event.preventDefault();
    await loadUsers(searchTerm.trim(), planFilter, 1);
  }

  async function loadUsers(search, plan, page) {
    try {
      setLoading(true);
      setMessage("");
      setError("");

      const params = new URLSearchParams({ search, plan, page: String(page) });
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
      setResult({ search, plan, total: data.total, page: data.page, pages: data.pages });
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
        <p>Manage member access, founder accounts and subscription status.</p>
      </header>
      <div className="editorial-admin-tools">
        <section className="dashboard-card">
          <p className="eyebrow">Founder Access</p>
          <h2>Create Founder Account</h2>

          <p className="muted">
            Create a full-access founder account without Stripe billing.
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
                placeholder="founder@example.com"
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
              {loading ? "Creating..." : "Create Founder"}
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
                <option value="founder">Founders</option>
                <option value="lifetime">Lifetime access</option>
                {plans.filter((plan) => plan !== "founder").map((plan) => (
                  <option key={plan} value={plan}>
                    {plan.charAt(0).toUpperCase() + plan.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <p className="muted">Leave the name or email blank to browse a membership.</p>

            <button className="button-link" type="submit" disabled={loading}>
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

        <div className="claim-list">
          {users.map((targetUser) => (
            <article className="claim-card" key={targetUser._id}>
              <div>
                <h3>{targetUser.name || targetUser.email}</h3>
                <p className="muted">Email: {targetUser.email}</p>
                <p className="muted">Role: {targetUser.platformRole}</p>
                <p className="muted">
                  Stripe Customer: {targetUser.stripeCustomerId || "None"}
                </p>
                <p className="muted">
                  Stripe Subscription: {targetUser.stripeSubscriptionId || "None"}
                </p>
              </div>

              <div className="auth-form">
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
                        {plan}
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
                  Grant Founder Access
                </button>
              </div>
            </article>
          ))}
        </div>
        {result && result.pages > 1 && (
          <nav aria-label="User search pages">
            <button
              className="button-link secondary"
              type="button"
              disabled={loading || result.page <= 1}
              onClick={() => loadUsers(result.search, result.plan, result.page - 1)}
            >
              Previous
            </button>
            <span className="muted"> Page {result.page} of {result.pages} </span>
            <button
              className="button-link secondary"
              type="button"
              disabled={loading || result.page >= result.pages}
              onClick={() => loadUsers(result.search, result.plan, result.page + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}