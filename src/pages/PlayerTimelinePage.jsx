import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

const LOCAL_DEV_ACCESS =
  import.meta.env.DEV &&
  ["localhost", "127.0.0.1", "[::1]", "::1"].includes(
    window.location.hostname,
  );

export default function PlayerTimelinePage() {
  const { user } = useAuth();
  const playerName = user?.name || "Your player";

  return (
    <main className="app-shell">
      <section className="dashboard-card">
        <p className="eyebrow">Career Timeline</p>
        <h1>{playerName}&apos;s Hockey Journey</h1>

        <div className="timeline-empty-state" role="status">
          <h2>Your story starts here</h2>

          <p className="muted">
            No career milestones have been added yet. That is completely
            normal for a new player profile.
          </p>

          <p className="muted">
            Teams, seasons, achievements, photographs, and defining moments
            will appear here as your hockey journey grows.
          </p>
        </div>

        <div className="dashboard-actions">
          <Link
            className="button-link secondary"
            to={LOCAL_DEV_ACCESS ? "/dev/player" : "/dashboard"}
          >
            Back to Player Dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}