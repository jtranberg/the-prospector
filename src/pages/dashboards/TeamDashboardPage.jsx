import { invalidateDashboardTotals } from "../../lib/dashboardSession";
import { invalidatePlayerPreviews } from "../../lib/returnPreview";
import EditorialWorkspaceHeader from "../../components/EditorialWorkspaceHeader";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import ProspectCard from "../../components/ProspectCard";
import WorldProspectMap from "../../components/WorldProspectMap";
import { getProspectScore, PROSPECT_SCORE_VERSION } from "../../lib/prospectScoring";
import { getAthleteAssessment, GOALIE_SCORE_VERSION, isGoalie } from "../../lib/goalieScoring";
import { loadNationalityStats } from "../../lib/liveProspects";
import { trackEvent } from "../../lib/analytics";

const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5050";

const LAST_TEAM_PLAYER_KEY = "team-last-player";
const RECENT_TEAM_SEARCHES_KEY = "team-recent-searches";
const TEAM_WATCHLIST_KEY = "team-watchlist";

function loadFromStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

export default function TeamDashboardPage() {
  const { user, token } = useAuth();

  const workspaceName = user?.workspaceName || "Team Prospector";

  const [selectedPlayer, setSelectedPlayer] = useState(() =>
    loadFromStorage(LAST_TEAM_PLAYER_KEY, null),
  );

  const [recentSearches, setRecentSearches] = useState(() =>
    loadFromStorage(RECENT_TEAM_SEARCHES_KEY, []),
  );

  const [watchlist, setWatchlist] = useState(() =>
    loadFromStorage(TEAM_WATCHLIST_KEY, []),
  );

  const [nationalityStats, setNationalityStats] = useState([]);

  const [playerQuery, setPlayerQuery] = useState(() => {
    return selectedPlayer?.name || selectedPlayer?.eliteId || "";
  });

  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [enriching, setEnriching] = useState(false);

  useEffect(() => {
    async function loadTeamMapStats() {
      try {
        const nationalityData = await loadNationalityStats();
        setNationalityStats(nationalityData);
      } catch (error) {
        console.error("Unable to load team map stats:", error);
      }
    }

    loadTeamMapStats();
  }, []);

  function getPlayerId(player) {
    return String(player?.eliteId || player?.id || "");
  }

  function saveRecentSearch(player) {
    const eliteId = getPlayerId(player);

    if (!eliteId) return;

    const nextSearches = [
      {
        name: player.name || "Unknown Player",
        eliteId,
        nationality: player.nationality || "",
        position: player.position || "",
        team: player.team || "",
      },
      ...recentSearches.filter((item) => String(item.eliteId) !== eliteId),
    ].slice(0, 6);

    setRecentSearches(nextSearches);
    localStorage.setItem(
      RECENT_TEAM_SEARCHES_KEY,
      JSON.stringify(nextSearches),
    );
  }

  function saveSelectedPlayer(player) {
    setSelectedPlayer(player);
    localStorage.setItem(LAST_TEAM_PLAYER_KEY, JSON.stringify(player));
    saveRecentSearch(player);
  }

  function addToWatchlist(player) {
    const eliteId = getPlayerId(player);

    if (!eliteId) return;

    const assessment = getAthleteAssessment(player);
    const nextWatchlist = [
      {
        name: player.name || "Unknown Player",
        eliteId,
        nationality: player.nationality || "",
        position: player.position || "",
        team: player.team || "",
        score: assessment.score,
        scoreVersion: assessment.version,
        addedAt: new Date().toISOString(),
      },
      ...watchlist.filter((item) => String(item.eliteId) !== eliteId),
    ].slice(0, 20);

    setWatchlist(nextWatchlist);
    localStorage.setItem(TEAM_WATCHLIST_KEY, JSON.stringify(nextWatchlist));
  }

  function removeFromWatchlist(eliteId) {
    const nextWatchlist = watchlist.filter(
      (item) => String(item.eliteId) !== String(eliteId),
    );

    setWatchlist(nextWatchlist);
    localStorage.setItem(TEAM_WATCHLIST_KEY, JSON.stringify(nextWatchlist));
  }

  async function searchPlayer(query) {
    const response = await fetch(
      `${API_URL}/api/prospects/search?q=${encodeURIComponent(
        query.trim(),
      )}&limit=1`,
      { headers: token ? { Authorization: `Bearer ${token}` } : {} },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Player not found");
    }

    const player =
      data.prospects?.[0] || data.players?.[0] || data.results?.[0];

    if (!player) {
      throw new Error("No player found.");
    }

    return player;
  }

  async function runPlayerSearch(query) {
    if (!query.trim()) return;

    try {
      setSearching(true);
      setSearchError("");

      const player = await searchPlayer(query);

      setPlayerQuery(player.name || player.eliteId || query);
      saveSelectedPlayer(player);
    } catch (err) {
      setSelectedPlayer(null);
      localStorage.removeItem(LAST_TEAM_PLAYER_KEY);
      setSearchError(err.message || "Could not find player.");
    } finally {
      setSearching(false);
    }
  }

  async function handlePlayerSearch(event) {
  event.preventDefault();

  if (playerQuery.trim()) {
    trackEvent("player_search", {
      card_mode: "team",
    });
  }

  await runPlayerSearch(playerQuery);
}

  async function handleRecentSearch(player) {
    setPlayerQuery(player.name || player.eliteId);
    await runPlayerSearch(player.eliteId || player.name);
  }

  async function handleEnrichPlayer() {
    if (!selectedPlayer) return;

    const playerId = selectedPlayer.eliteId || selectedPlayer.id;

    try {
      setEnriching(true);
      setSearchError("");

      const response = await fetch(
        `${API_URL}/api/prospects/enrich/${playerId}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not enrich player.");
      }

      invalidateDashboardTotals();
      invalidatePlayerPreviews();
      const enrichedPlayer = data.prospect || data.player || data;

      saveSelectedPlayer(enrichedPlayer);

      trackEvent("player_enriched", {
        card_mode: "team",
        resulting_score: getProspectScore(enrichedPlayer),
        enrichment_method: "official_record",
      });
    } catch (err) {
      setSearchError(err.message || "Could not enrich player.");
    } finally {
      setEnriching(false);
    }
  }

  return (
    <main className="app-shell editorial-dashboard">
      <EditorialWorkspaceHeader role="TEAM" workspaceName={workspaceName} />

<section className="dashboard-card">
  <h2>Find an evaluation target</h2>

  <form className="family-player-search" onSubmit={handlePlayerSearch}>
    <input
      className="scout-input"
      type="text"
      value={playerQuery}
      onChange={(event) => setPlayerQuery(event.target.value)}
      placeholder="Search player, country, team, or Profile ID"
    />

    <button className="button-link" type="submit" disabled={searching}>
      {searching ? "Searching..." : "Search Team Target"}
    </button>
  </form>

  <div className="dashboard-actions">
    <Link className="button-link secondary" to="/prospects">
      Open Prospect Database
    </Link>
  </div>

  {searchError && <p className="error-text">{searchError}</p>}
</section>


      {selectedPlayer && (
        <section className="dashboard-card">
          <div className="section-header">
            <div>
              <p className="eyebrow">Evaluation Target</p>
              <h2>{selectedPlayer.name || "Selected Player"}</h2>
              <p>
                {selectedPlayer.team || "Team unavailable"} •{" "}
                {selectedPlayer.position || "Position unavailable"} •{" "}
                {selectedPlayer.nationality || "Nationality unavailable"}
              </p>
            </div>

            <button
              className="button-link secondary"
              type="button"
              onClick={() => addToWatchlist(selectedPlayer)}
            >
              Add to Watchlist
            </button>
          </div>

          <ProspectCard
            player={selectedPlayer}
            getProspectScore={getProspectScore}
            cardMode="TEAM"
            onEnrich={handleEnrichPlayer}
            enriching={enriching}
          />
        </section>
      )}

      {watchlist.length > 0 && (
        <section className="dashboard-card">
          <p className="eyebrow">Team Watchlist</p>
          <h2>Saved Evaluation Targets</h2>

          <div className="dashboard-grid">
            {watchlist.map((player) => (
              <article className="dashboard-card" key={player.eliteId}>
                <p className="eyebrow">
                  Score {player.scoreVersion === (isGoalie(player) ? GOALIE_SCORE_VERSION : PROSPECT_SCORE_VERSION) ? player.score ?? "N/A" : "Refresh"}{isGoalie(player) ? " (G)" : ""} • {player.position || "Player"}
                </p>

                <h3>{player.name}</h3>

                <p className="muted">
                  {player.team || "Team unavailable"} •{" "}
                  {player.nationality || "Nationality unavailable"}
                </p>

                <div className="dashboard-actions">
                  <button
                    className="button-link secondary"
                    type="button"
                    onClick={() => handleRecentSearch(player)}
                  >
                    View
                  </button>

                  <button
                    className="button-link secondary"
                    type="button"
                    onClick={() => removeFromWatchlist(player.eliteId)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {recentSearches.length > 0 && (
        <section className="dashboard-card">
          <p className="eyebrow">Recent Team Searches</p>
          <h2>Continue Evaluation</h2>

          <div className="dashboard-actions">
            {recentSearches.map((player) => (
              <button
                key={player.eliteId}
                className="button-link secondary"
                type="button"
                onClick={() => handleRecentSearch(player)}
                disabled={searching}
              >
                {player.name}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="dashboard-card intelligence-card">
        <div className="section-header">
          <div>
            <p className="eyebrow">Team Territory</p>
            <h2>Global Scouting Map</h2>
            <p>
              Explore where talent is developing and identify countries worth
              deeper organizational attention.
            </p>
          </div>
        </div>

        <WorldProspectMap countries={nationalityStats} />
      </section>

      <section className="dashboard-grid">
        <article className="dashboard-card">
          <p className="eyebrow">Scouting</p>
          <h2>Prospect Intelligence</h2>

          <p className="muted">
            Search players worldwide, compare prospects, and identify emerging
            talent for your organization.
          </p>

          <Link className="button-link secondary" to="/prospects">
            Open Database
          </Link>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Collaboration</p>
          <h2>Shared Evaluations</h2>

          <p className="muted">
            Prepare for shared notes, evaluations, watchlists, and
            organizational insights across coaches and scouts.
          </p>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Career Tracking</p>
          <h2>Follow Development</h2>

          <p className="muted">
            Monitor player growth through timelines, enrichments, media
            contributions, and career milestones across every stage of
            development.
          </p>
        </article>
      </section>
    </main>
  );
}
