import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";

const SUBSCRIPTION_OPTIONS = [
  {
    plan: "player",
    label: "Player",
    price: "$5.00 CAD / month",
  },
  {
    plan: "family",
    label: "Family",
    price: "$10.00 CAD / month",
  },
  {
    plan: "fan",
    label: "Fan",
    price: "$10.00 CAD / month",
  },
  {
    plan: "media",
    label: "Media",
    price: "$25.00 CAD / month",
  },
  {
    plan: "scout",
    label: "Scout",
    price: "$39.95 CAD / month",
  },
];

const PLAN_LEVELS = {
  player: 1,
  family: 2,
  fan: 2,
  media: 3,
  scout: 4,
};

export default function BillingPage() {
  const { token, refreshUser } = useAuth();

  const [billing, setBilling] = useState(null);
  const [loading, setLoading] = useState(true);
  const [canceling, setCanceling] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [upgradingPlan, setUpgradingPlan] = useState("");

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

      setMessage(
        data.message ||
          "Your subscription is scheduled to end after the current billing period.",
      );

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

      setMessage(data.message || "Your subscription will continue.");

      await loadBilling();
      await refreshUser();
    } catch (err) {
      setError(err.message || "Could not resume subscription.");
    } finally {
      setResuming(false);
    }
  }

  async function upgradeSubscription(plan) {
    const selectedPlan = SUBSCRIPTION_OPTIONS.find(
      (option) => option.plan === plan,
    );

    const confirmed = window.confirm(
      `Upgrade your membership to ${
        selectedPlan?.label || plan
      }? Stripe may charge a prorated amount for the remainder of the current billing period.`,
    );

    if (!confirmed) return;

    try {
      setUpgradingPlan(plan);
      setMessage("");
      setError("");

      const response = await fetch(
        `${API_BASE}/api/billing/upgrade-subscription`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            plan,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not upgrade subscription.");
      }

      setMessage(
        data.message || `Your membership has been upgraded to ${plan}.`,
      );

      await loadBilling();
      await refreshUser();
    } catch (err) {
      setError(err.message || "Could not upgrade subscription.");
    } finally {
      setUpgradingPlan("");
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

  /**
   * Trial users have the same product access as active subscribers.
   *
   * This prevents a trialing customer from seeing another
   * "Choose Your Membership" prompt while they already have
   * a valid Stripe subscription.
   */
  const hasSubscriptionAccess =
    ["active", "trialing"].includes(billing?.subscriptionStatus) &&
    Boolean(billing?.stripeSubscriptionId);

  const currentPlanLabel =
    billing?.plan && billing.plan !== "free"
      ? billing.plan.charAt(0).toUpperCase() + billing.plan.slice(1)
      : "Free";

  const currentPlanLevel = PLAN_LEVELS[billing?.plan] || 0;

  const upgradeOptions = SUBSCRIPTION_OPTIONS.filter(
    (option) => PLAN_LEVELS[option.plan] > currentPlanLevel,
  );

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

              <h2>{currentPlanLabel}</h2>

              <p className="muted">
                Status:{" "}
                <strong>{billing.subscriptionStatus || "inactive"}</strong>
              </p>

              {billing.lifetimeAccess && (
                <p className="success-text">
                  Founder lifetime access is active. No Stripe billing is
                  required.
                </p>
              )}

              {!billing.lifetimeAccess && !billing.stripeSubscriptionId && (
                <p className="muted">
                  No active Stripe subscription is connected to this account.
                </p>
              )}

              {billing.subscriptionStatus === "trialing" && (
                <p className="success-text">
                  Your {currentPlanLabel} membership is in its free trial.
                </p>
              )}

              {billing.subscriptionStatus === "active" && (
                <p className="success-text">
                  Your {currentPlanLabel} membership is active.
                </p>
              )}
            </div>

            {/**
             * Upgrades remain active-only for the first
             * trial rollout.
             *
             * Trial users keep the plan they originally
             * selected until the trial lifecycle has been
             * fully validated.
             */}
            {billing.subscriptionStatus === "active" &&
              !billing.lifetimeAccess &&
              !billing.cancelAtPeriodEnd &&
              upgradeOptions.length > 0 && (
                <div className="claim-card">
                  <p className="eyebrow">Upgrade Membership</p>

                  <p className="muted">
                    Move to a higher membership without creating a second
                    subscription. Stripe will calculate any prorated charge.
                  </p>

                  <div className="dashboard-actions">
                    {upgradeOptions.map((option) => (
                      <button
                        key={option.plan}
                        className="button-link"
                        type="button"
                        onClick={() => upgradeSubscription(option.plan)}
                        disabled={Boolean(upgradingPlan)}
                      >
                        {upgradingPlan === option.plan
                          ? `Upgrading to ${option.label}...`
                          : `Upgrade to ${option.label} — ${option.price}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {/**
             * Only show membership choices when the user
             * does not already have either an active or
             * trialing Stripe subscription.
             */}
            {!billing.lifetimeAccess && !hasSubscriptionAccess && (
              <div className="claim-card">
                <p className="eyebrow">Choose Your Membership</p>

                <div className="dashboard-actions">
                  {SUBSCRIPTION_OPTIONS.map((option) => (
                    <Link
                      key={option.plan}
                      className="button-link"
                      to={`/subscribe/${option.plan}`}
                    >
                      {option.label} — {option.price}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="dashboard-actions">
              {billing.canCancel && (
                <button
                  className="button-link secondary"
                  type="button"
                  onClick={cancelSubscription}
                  disabled={canceling || Boolean(upgradingPlan)}
                >
                  {canceling
                    ? "Scheduling Cancellation..."
                    : billing.subscriptionStatus === "trialing"
                      ? "Cancel Free Trial"
                      : "Cancel Subscription"}
                </button>
              )}

              {billing.cancelAtPeriodEnd && (
                <>
                  <div className="subscription-cancel-notice">
                    <p className="success-text">
                      Your subscription is scheduled to end
                      {billing.subscriptionEndsAt
                        ? ` on ${new Date(
                            billing.subscriptionEndsAt,
                          ).toLocaleDateString()}.`
                        : " at the end of the current billing period."}
                    </p>
                  </div>

                  <button
                    className="button-link"
                    type="button"
                    onClick={resumeSubscription}
                    disabled={resuming}
                  >
                    {resuming
                      ? "Restoring Subscription..."
                      : billing.subscriptionStatus === "trialing"
                        ? "Resume Free Trial"
                        : "Resume Subscription"}
                  </button>
                </>
              )}

              <Link className="button-link secondary" to="/dashboard">
                Back to Dashboard
              </Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
