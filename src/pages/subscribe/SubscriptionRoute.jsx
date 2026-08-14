import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export default function SubscriptionRoute({ children }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <main className="app-shell">
        <section className="dashboard-card">
          <p className="muted">Loading subscription...</p>
        </section>
      </main>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  const hasAccess =
    user.platformRole === "ADMIN" ||
    user.lifetimeAccess ||
    ["active", "trialing"].includes(user.subscriptionStatus);

  if (!hasAccess) {
    return (
      <Navigate
        to="/billing"
        replace
        state={{ from: location }}
      />
    );
  }

  return children;
}