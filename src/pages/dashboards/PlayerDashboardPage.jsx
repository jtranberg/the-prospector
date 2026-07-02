import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export default function PlayerDashboardPage() {
  const { user } = useAuth();

  return (
    <main className="app-shell">
      <section className="dashboard-card">
        <p className="eyebrow">Player Dashboard</p>
        <h1>{user?.workspaceName || "My Prospector"}</h1>

        <p className="muted">
          Build your player profile, track your career, and preserve your
          hockey journey.
        </p>

        <Link className="button-link" to="/prospects">
          Search Player Database
        </Link>
      </section>
    </main>
  );
}