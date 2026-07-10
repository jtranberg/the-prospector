// src/pages/billing/BillingSuccessPage.jsx
import { Link, useSearchParams } from "react-router-dom";

export default function BillingSuccessPage() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");

  return (
    <main className="app-shell">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">Subscription Confirmed</p>

        <h1>Welcome to Scout Membership</h1>

        <p className="muted">
          Your sandbox subscription checkout was completed successfully.
        </p>

        {sessionId && (
          <p className="muted">
            Stripe session confirmed.
          </p>
        )}

        <Link className="button-link" to="/">
          Go to Dashboard
        </Link>
      </section>
    </main>
  );
}