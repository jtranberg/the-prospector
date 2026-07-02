import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export default function FanDashboardPage() {
  const { user } = useAuth();

  return (
    <main className="app-shell">
      <section className="dashboard-card">
        <p className="eyebrow">Fan Dashboard</p>
        <h1>{user?.workspaceName || "Fan Prospector"}</h1>

        <p className="muted">
          Follow players, explore rankings, discover stories, and track the
          next generation of hockey talent.
        </p>

        <Link className="button-link" to="/prospects">
          Explore Players
        </Link>
      </section>
    </main>
  );
}