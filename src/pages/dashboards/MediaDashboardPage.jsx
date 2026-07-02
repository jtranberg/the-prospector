import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export default function MediaDashboardPage() {
  const { user } = useAuth();

  return (
    <main className="app-shell">
      <section className="dashboard-card">
        <p className="eyebrow">Media Dashboard</p>
        <h1>{user?.workspaceName || "Media Prospector"}</h1>

        <p className="muted">
          Contribute professional media, document athletic moments, and build
          verified historical records.
        </p>

        <Link className="button-link" to="/prospects">
          Attach Media to Player
        </Link>
      </section>
    </main>
  );
}