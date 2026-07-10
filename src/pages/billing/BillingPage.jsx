import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";

export default function BillingPage() {
  const { token, refreshUser } = useAuth();

  const [billing, setBilling] = useState(null);
  const [loading, setLoading] = useState(true);
  const [canceling, setCanceling] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [resuming, setResuming] = useState(false);

  async function loadBilling() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_BASE}/api/billing/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load billing information.");
      }

      setBilling(data.billing);
    } catch (err) {
      setError(err.message || "Could not load billing information.");
    } finally {
      setLoading(false);
    }
  }

  async function cancelSubscription() {
    const confirmed = window.confirm(
      "Are you sure you want to cancel your subscription?",
    );

    if (!confirmed) return;

    try {
      setCanceling(true);
      setMessage("");
      setError("");

      const response = await fetch(
        `${API_BASE}/api/billing/cancel-subscription`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not cancel subscription.");
      }

      setMessage("");
      await loadBilling();
      await refreshUser();
    } catch (err) {
      setError(err.message || "Could not cancel subscription.");
    } finally {
      setCanceling(false);
    }
  }

  async function resumeSubscription() {
    try {
      setResuming(true);
      setMessage("");
      setError("");

      const response = await fetch(
        `${API_BASE}/api/billing/resume-subscription`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not resume subscription.");
      }

      setMessage(data.message || "Your Scout subscription will continue.");
      await loadBilling();
      await refreshUser();
    } catch (err) {
      setError(err.message || "Could not resume subscription.");
    } finally {
      setResuming(false);
    }
  }

  useEffect(() => {
    let ignore = false;

    async function fetchBilling() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_BASE}/api/billing/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Could not load billing information.");
        }

        if (!ignore) {
          setBilling(data.billing);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Could not load billing information.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    if (token) {
      fetchBilling();
    }

    return () => {
      ignore = true;
    };
  }, [token]);

  const displayPlan =
    billing?.plan && billing.plan !== "free" ? billing.plan : "scout";

  const displayPlanLabel =
    displayPlan.charAt(0).toUpperCase() + displayPlan.slice(1);

  return (
    <main className="app-shell">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">Account Billing</p>
        <h1>Subscription</h1>

        {loading && <p className="muted">Loading billing information...</p>}
        {error && <p className="error-text">{error}</p>}
        {message && <p className="success-text">{message}</p>}

        {!loading && billing && (
          <>
            <div className="claim-card">
              <p className="eyebrow">Current Access</p>

              <h2>{billing.plan || "free"}</h2>

              <p className="muted">
                Status: <strong>{billing.subscriptionStatus}</strong>
              </p>

              {billing.lifetimeAccess && (
                <p className="success-text">
                  Founder lifetime access is active. No Stripe billing required.
                </p>
              )}

              {!billing.lifetimeAccess && !billing.stripeSubscriptionId && (
                <p className="muted">
                  No active Stripe subscription is connected to this account.
                </p>
              )}

              {billing.stripeSubscriptionId && (
                <p className="muted">
                  Stripe Subscription: {billing.stripeSubscriptionId}
                </p>
              )}
            </div>

            <div className="dashboard-actions">
              {billing.canCancel && (
                <button
                  className="button-link secondary"
                  type="button"
                  onClick={cancelSubscription}
                  disabled={canceling}
                >
                  {canceling
                    ? "Scheduling Cancellation..."
                    : "Cancel Subscription"}
                </button>
              )}

              {!billing.canCancel &&
                !billing.lifetimeAccess &&
                !billing.cancelAtPeriodEnd &&
                billing.subscriptionStatus !== "active" && (
                  <Link
                    className="button-link"
                    to={`/subscribe/${displayPlan}`}
                  >
                    Subscribe to {displayPlanLabel}
                  </Link>
                )}

              {billing.cancelAtPeriodEnd && (
                <p className="success-text">
                  Your subscription has been canceled and will remain active
                  {billing.subscriptionEndsAt
                    ? ` until ${new Date(
                        billing.subscriptionEndsAt,
                      ).toLocaleDateString()}.`
                    : " until the end of the current billing period."}
                </p>
              )}

              {billing.cancelAtPeriodEnd && (
                <button
                  className="button-link"
                  type="button"
                  onClick={resumeSubscription}
                  disabled={resuming}
                >
                  {resuming
                    ? "Restoring Subscription..."
                    : "Subscribe to Scout"}
                </button>
              )}

              <button
                className="button-link"
                type="button"
                onClick={() => window.location.assign("/")}
              >
                Back to Dashboard
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
