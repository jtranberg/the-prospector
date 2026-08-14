// src/pages/billing/BillingSuccessPage.jsx
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

export default function BillingSuccessPage() {
  const [searchParams] = useSearchParams();
  const { refreshUser } = useAuth();

  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState("");

  const sessionId = searchParams.get("session_id");

  useEffect(() => {
    let ignore = false;

    async function refreshAccount() {
      try {
        setError("");

        // Give the Stripe webhook a moment to update MongoDB.
        await new Promise((resolve) => setTimeout(resolve, 1500));

        await refreshUser();
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Could not refresh your membership.");
        }
      } finally {
        if (!ignore) {
          setRefreshing(false);
        }
      }
    }

    refreshAccount();

    return () => {
      ignore = true;
    };
  }, [refreshUser]);

  return (
    <main className="app-shell">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">Trial Confirmed</p>

        <h1>14-Day Free Trial Started</h1>

        <p className="muted">
          Your Prospector membership is ready.
        </p>

        <p className="muted">
          You have full access during your 14-day free trial.
        </p>

        {sessionId && (
          <p className="muted">Stripe checkout confirmed.</p>
        )}

        {refreshing && (
          <p className="muted">Updating your account access...</p>
        )}

        {error && <p className="error-text">{error}</p>}

        {!refreshing && !error && (
          <Link className="button-link" to="/dashboard">
            Go to Dashboard
          </Link>
        )}

        {!refreshing && error && (
          <Link className="button-link" to="/billing">
            Return to Billing
          </Link>
        )}
      </section>
    </main>
  );
}