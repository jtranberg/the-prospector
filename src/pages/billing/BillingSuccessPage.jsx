import "../../components/EditorialWorkspace.css";
import "../../styles/EditorialAccount.css";
// src/pages/billing/BillingSuccessPage.jsx
import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { readInvitationSession } from "../../lib/invitationSession";

const ACCESS_STATUSES = new Set(["active", "trialing"]);
const MAX_REFRESH_ATTEMPTS = 10;
const REFRESH_INTERVAL_MS = 1500;

export default function BillingSuccessPage() {
  const [searchParams] = useSearchParams();
  const { user, refreshUser } = useAuth();

  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState("");

  const sessionId = searchParams.get("session_id");
  const hasAccess = Boolean(
    user?.lifetimeAccess || ACCESS_STATUSES.has(user?.subscriptionStatus),
  );

  useEffect(() => {
    if (hasAccess) return undefined;

    let cancelled = false;
    let timeoutId;
    let attempts = 0;

    async function refreshAccount() {
      attempts += 1;

      try {
        await refreshUser();

        if (!cancelled) {
          setError("");
        }
      } catch (refreshError) {
        if (!cancelled) {
          setError(
            refreshError.message || "Could not refresh your membership.",
          );
        }
      }

      if (cancelled) return;

      if (attempts < MAX_REFRESH_ATTEMPTS) {
        timeoutId = window.setTimeout(
          refreshAccount,
          REFRESH_INTERVAL_MS,
        );
      } else {
        setRefreshing(false);
      }
    }

    timeoutId = window.setTimeout(refreshAccount, 750);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [hasAccess, refreshUser]);

  async function retryAccountRefresh() {
    try {
      setRefreshing(true);
      setError("");
      await refreshUser();
    } catch (refreshError) {
      setError(
        refreshError.message || "Could not refresh your membership.",
      );
    } finally {
      setRefreshing(false);
    }
  }

  // Return after Stripe-backed access is confirmed, never merely from a success URL.
  // The user reviews and explicitly sends or accepts the invitation.
  if (hasAccess && readInvitationSession()) return <Navigate to="/invite" replace />;

  return (
    <main className="app-shell editorial-dashboard editorial-account editorial-confirmation">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">Trial Confirmed</p>

        <h1>14-Day Free Trial Started</h1>

        <p className="muted">
          Your Prospector membership is being activated.
        </p>

        <p className="muted">
          You have full access during your 14-day free trial.
        </p>

        {sessionId && <p className="muted">Stripe checkout confirmed.</p>}

        {!hasAccess && refreshing && (
          <p className="muted">Updating your account access...</p>
        )}

        {!hasAccess && error && <p className="error-text">{error}</p>}

        {hasAccess && (
          <>
            <p className="success-text">Your membership is ready.</p>
            <Link className="button-link" to="/dashboard">
              Go to Dashboard
            </Link>
          </>
        )}

        {!hasAccess && !refreshing && (
          <>
            <p className="muted">
              Stripe confirmed your checkout, but account activation is still
              processing. Refresh access before continuing.
            </p>

            <button
              className="button-link"
              type="button"
              onClick={retryAccountRefresh}
            >
              Refresh Account Access
            </button>

            <Link className="button-link secondary" to="/billing">
              Return to Billing
            </Link>
          </>
        )}
      </section>
    </main>
  );
}