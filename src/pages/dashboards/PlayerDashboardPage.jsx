import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import ProspectCard from "../../components/ProspectCard";
import WorldProspectMap from "../../components/WorldProspectMap";
import { getProspectScore } from "../../lib/prospectScoring";
import { loadNationalityStats } from "../../lib/liveProspects";

const MY_PLAYER_KEY = "player-dashboard-my-player";
const RECENT_PLAYER_SEARCHES_KEY = "player-dashboard-recent-searches";

function loadFromStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

export default function PlayerDashboardPage() {
  const { user, token } = useAuth();

  const workspaceName = user?.workspaceName || "My Prospector";

  const [myPlayer, setMyPlayer] = useState(() =>
    loadFromStorage(MY_PLAYER_KEY, null),
  );

  const [recentSearches, setRecentSearches] = useState(() =>
    loadFromStorage(RECENT_PLAYER_SEARCHES_KEY, []),
  );

  const [nationalityStats, setNationalityStats] = useState([]);

  const [playerQuery, setPlayerQuery] = useState(() => {
    return myPlayer?.name || myPlayer?.eliteId || "";
  });

  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [enriching, setEnriching] = useState(false);

  useEffect(() => {
    async function loadMapStats() {
      try {
        const nationalityData = await loadNationalityStats();
        setNationalityStats(nationalityData);
      } catch (error) {
        console.error("Unable to load player map stats:", error);
      }
    }

    loadMapStats();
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
      },
      ...recentSearches.filter((item) => String(item.eliteId) !== eliteId),
    ].slice(0, 5);

    setRecentSearches(nextSearches);
    localStorage.setItem(
      RECENT_PLAYER_SEARCHES_KEY,
      JSON.stringify(nextSearches),
    );
  }

  function saveMyPlayer(player) {
    setMyPlayer(player);
    localStorage.setItem(MY_PLAYER_KEY, JSON.stringify(player));
    saveRecentSearch(player);
  }

  function clearMyPlayer() {
    setMyPlayer(null);
    localStorage.removeItem(MY_PLAYER_KEY);
    setPlayerQuery("");
  }

  async function searchPlayer(query) {
    const response = await fetch(
      `http://localhost:5050/api/prospects/search?q=${encodeURIComponent(
        query.trim(),
      )}&limit=1`,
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
      saveMyPlayer(player);
    } catch (err) {
      setSearchError(err.message || "Could not find player.");
    } finally {
      setSearching(false);
    }
  }

  async function handlePlayerSearch(event) {
    event.preventDefault();
    await runPlayerSearch(playerQuery);
  }

  async function handleRecentSearch(player) {
    setPlayerQuery(player.name || player.eliteId);
    await runPlayerSearch(player.eliteId || player.name);
  }

  async function handleEnrichPlayer() {
    if (!myPlayer) return;

    const playerId = myPlayer.eliteId || myPlayer.id;

    try {
      setEnriching(true);
      setSearchError("");

      const response = await fetch(
        `http://localhost:5050/api/prospects/enrich/${playerId}`,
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

      const enrichedPlayer = data.prospect || data.player || data;

      saveMyPlayer(enrichedPlayer);
    } catch (err) {
      setSearchError(err.message || "Could not enrich player.");
    } finally {
      setEnriching(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="dashboard-card player-hero-card">
  <img
    src="/playerHero.png"
    alt="Player Dashboard"
    className="hero-image"
  />

  <div className="hero-overlay">
    <h1>{workspaceName}</h1>
  </div>
</section>

<section className="dashboard-card">
  <p className="eyebrow">Player Dashboard</p>

  <h1>{workspaceName}</h1>

  <p className="muted">
    Claim your profile, build your career timeline, preserve milestones,
    and showcase your hockey journey.
  </p>

  <form
    className="family-player-search"
    onSubmit={handlePlayerSearch}
  >
    <input
      className="scout-input"
      type="text"
      value={playerQuery}
      onChange={(event) => setPlayerQuery(event.target.value)}
      placeholder="Search your name or Elite ID"
    />

    <button
      className="button-link"
      type="submit"
      disabled={searching}
    >
      {searching ? "Searching..." : "Find My Profile"}
    </button>
  </form>

  {searchError && (
    <p className="error-text">{searchError}</p>
  )}

  <p className="muted">
    Can't find yourself? You will soon be able to submit a verified player
    profile for review and inclusion.
  </p>
</section>

      {myPlayer && (
        <section className="dashboard-card">
          <div className="section-header">
            <div>
              <p className="eyebrow">My Player Card</p>
              <h2>{myPlayer.name || "My Profile"}</h2>
              <p>
                {myPlayer.nationality || "Nationality unavailable"} •{" "}
                {myPlayer.position || "Position unavailable"}
              </p>
            </div>

            <button
              className="button-link secondary"
              type="button"
              onClick={clearMyPlayer}
            >
              Change Player
            </button>
          </div>

          <ProspectCard
            player={myPlayer}
            getProspectScore={getProspectScore}
            cardMode="PLAYER"
            onEnrich={handleEnrichPlayer}
            enriching={enriching}
          />
        </section>
      )}

      {recentSearches.length > 0 && (
        <section className="dashboard-card">
          <p className="eyebrow">Recent Profile Searches</p>
          <h2>Pick Another Profile</h2>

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
            <p className="eyebrow">Where You Fit</p>
            <h2>Global Hockey Map</h2>
            <p>
              See your hockey background inside the global prospect landscape.
              Your country is part of a larger development story.
            </p>
          </div>
        </div>

        <WorldProspectMap countries={nationalityStats} />
      </section>

      <section className="dashboard-grid">
        <article className="dashboard-card">
          <p className="eyebrow">Profile</p>
          <h2>Claim Your Player Card</h2>

          <p className="muted">
            Find your existing player profile and connect it to your account so
            your career record can grow with you.
          </p>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Timeline</p>
          <h2>Preserve Your Journey</h2>

          <p className="muted">
            Track teams, seasons, milestones, achievements, photos, and moments
            that define your development.
          </p>

          <Link className="button-link secondary" to="/timeline">
            View Timeline
          </Link>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Editions</p>
          <h2>Digital Keepsakes</h2>

          <p className="muted">
            Each enriched card becomes a snapshot in time, preserving who you
            were, where you played, and how your story evolved.
          </p>
        </article>
      </section>
    </main>
  );
}