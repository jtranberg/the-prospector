import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export default function TeamDashboardPage() {
  const { user } = useAuth();

  return (
    <main className="app-shell">
      <section className="dashboard-card">
        <p className="eyebrow">Team Dashboard</p>
        <h1>{user?.workspaceName || "Team Prospector"}</h1>

        <p className="muted">
          Manage team scouting, shared watchlists, player evaluations, and
          organizational intelligence.
        </p>

        <Link className="button-link" to="/prospects">
          Open Prospect Database
        </Link>
      </section>
    </main>
  );
}