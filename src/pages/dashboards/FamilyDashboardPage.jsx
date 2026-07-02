import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export default function FamilyDashboardPage() {
  const { user } = useAuth();

  return (
    <main className="app-shell">
      <section className="dashboard-card">
        <p className="eyebrow">Family Dashboard</p>
        <h1>{user?.workspaceName || "Family Prospector"}</h1>

        <p className="muted">
          Follow milestones, preserve memories, and support your athlete's
          development.
        </p>

        <Link className="button-link" to="/prospects">
          Find Player Profile
        </Link>
      </section>
    </main>
  );
}