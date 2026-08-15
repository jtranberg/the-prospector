import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import ProspectCard from "../components/ProspectCard";
import { loadProspectById } from "../lib/liveProspects";
import { getProspectScore } from "../lib/prospectScoring";

export default function ProspectProfilePage() {
  const { eliteId } = useParams();
  const [player, setPlayer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadPlayer() {
      try {
        setLoading(true);
        setError("");

        const result = await loadProspectById(eliteId);

        if (!cancelled) {
          setPlayer(result.prospect || result.player || result);
        }
      } catch (loadError) {
        console.error("Unable to load player profile:", loadError);

        if (!cancelled) {
          setError("This player profile could not be loaded. Please return to the database and try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadPlayer();

    return () => {
      cancelled = true;
    };
  }, [eliteId]);

  return (
    <main className="app-shell">
      <section className="dashboard-card">
        <div className="section-header">
          <div>
            <p className="eyebrow">Player Profile</p>
            <h1>{player?.name || "Prospect Profile"}</h1>
          </div>

          <Link className="button-link secondary" to="/prospects">
            Back to Prospect Database
          </Link>
        </div>

        {loading && <p className="muted">Loading player profile...</p>}
        {error && <p className="error-text">{error}</p>}

        {!loading && !error && player && (
          <ProspectCard
            player={player}
            getProspectScore={getProspectScore}
          />
        )}
      </section>
    </main>
  );
}