import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import ProspectCard from "../components/ProspectCard";
import { loadProspectById, enrichProspectById } from "../lib/liveProspects";
import { getProspectScore } from "../lib/prospectScoring";
import { useAuth } from "../hooks/useAuth";
import { trackEvent } from "../lib/analytics";

export default function ProspectProfilePage() {
  const { eliteId } = useParams();
  const { user, token } = useAuth();
  const [searchParams] = useSearchParams();
  const mediaMoment=searchParams.get("mediaMoment") || "";
  return <ProspectProfile key={eliteId + ":" + (user?.id || user?._id || "")} eliteId={eliteId} user={user} token={token} mediaMoment={mediaMoment} />;
}

function ProspectProfile({ eliteId, user, token, mediaMoment }) {
  const [player, setPlayer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [enriching, setEnriching] = useState(false);
  const [enrichError, setEnrichError] = useState("");
  const [enrichMessage, setEnrichMessage] = useState("");
  const inFlight = useRef(false);

  const playerId = String(player?.eliteId || player?.id || "").trim();
  const mediaAllowed = user?.platformRole === "ADMIN" ||
    user?.workspaceType !== "MEDIA" || Boolean(user?.mediaCertId || user?.prospectorCertId);
  const canEnrich = Boolean(token && player && !player.profileVisibility &&
    /^\d{1,20}$/.test(playerId) && mediaAllowed);

  async function handleEnrich() {
    if (!canEnrich || inFlight.current) return;
    inFlight.current = true;
    setEnriching(true);
    setEnrichError("");
    setEnrichMessage("");
    try {
      // The authorized API returns the saved, privacy-filtered prospect and
      // invalidates public totals and previews through the shared client.
      const result = await enrichProspectById(playerId, token);
      const updated = result.prospect || result.player;
      if (!updated) throw new Error("The record was saved, but the updated profile was not returned. Reload the page to check it.");
      setPlayer(updated);
      setEnrichMessage("Official record preserved.");
      trackEvent("player_enriched");
    } catch (err) {
      setEnrichError(err.message || "Unable to preserve this official record. Please try again.");
    } finally {
      inFlight.current = false;
      setEnriching(false);
    }
  }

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
          <>
            {enrichError && <p className="error-text" role="alert">{enrichError}</p>}
            {enrichMessage && <p className="success-text" role="status">{enrichMessage}</p>}
            {!mediaAllowed && <p className="muted">Media certification is required to preserve an official record.</p>}
            {player.profileVisibility && /^\d{1,20}$/.test(playerId) && (
              <p className="muted">Submitted profiles require review before official-record enrichment.</p>
            )}
            <ProspectCard
              player={player}
              mediaMoment={mediaMoment}
              getProspectScore={getProspectScore}
              onEnrich={canEnrich ? handleEnrich : undefined}
              enriching={enriching}
            />
          </>
        )}
      </section>
    </main>
  );
}