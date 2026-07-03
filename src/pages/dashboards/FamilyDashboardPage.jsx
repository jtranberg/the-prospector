import { useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import ProspectCard from "../../components/ProspectCard";
import { getProspectScore } from "../../lib/prospectScoring";

const LAST_FAMILY_PLAYER_KEY = "family-last-player";
const RECENT_FAMILY_SEARCHES_KEY = "family-recent-searches";

function loadLastFamilyPlayer() {
  try {
    const savedPlayer = localStorage.getItem(LAST_FAMILY_PLAYER_KEY);
    return savedPlayer ? JSON.parse(savedPlayer) : null;
  } catch {
    return null;
  }
}

function loadRecentSearches() {
  try {
    const savedSearches = localStorage.getItem(RECENT_FAMILY_SEARCHES_KEY);
    return savedSearches ? JSON.parse(savedSearches) : [];
  } catch {
    return [];
  }
}

export default function FamilyDashboardPage() {
  const { user, token } = useAuth();

  const workspaceName = user?.workspaceName || "Family Hub";

  const [selectedPlayer, setSelectedPlayer] = useState(loadLastFamilyPlayer);
  const [recentSearches, setRecentSearches] = useState(loadRecentSearches);

  const [playerQuery, setPlayerQuery] = useState(() => {
    return selectedPlayer?.name || selectedPlayer?.eliteId || "";
  });

  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [enriching, setEnriching] = useState(false);

  function saveRecentSearch(player) {
    const eliteId = String(player.eliteId || player.id || "");

    if (!eliteId) return;

    const nextSearches = [
      {
        name: player.name || "Unknown Player",
        eliteId,
      },
      ...recentSearches.filter((item) => String(item.eliteId) !== eliteId),
    ].slice(0, 5);

    setRecentSearches(nextSearches);
    localStorage.setItem(
      RECENT_FAMILY_SEARCHES_KEY,
      JSON.stringify(nextSearches),
    );
  }

  function saveSelectedPlayer(player) {
    setSelectedPlayer(player);
    localStorage.setItem(LAST_FAMILY_PLAYER_KEY, JSON.stringify(player));
    saveRecentSearch(player);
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
      saveSelectedPlayer(player);
    } catch (err) {
      setSelectedPlayer(null);
      localStorage.removeItem(LAST_FAMILY_PLAYER_KEY);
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
    if (!selectedPlayer) return;

    const playerId = selectedPlayer.eliteId || selectedPlayer.id;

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

      saveSelectedPlayer(enrichedPlayer);
    } catch (err) {
      setSearchError(err.message || "Could not enrich player.");
    } finally {
      setEnriching(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="dashboard-card family-hero-card">
        <img
          src="/familyHero.png"
          alt="Family Dashboard"
          className="hero-image"
        />

        <div className="hero-overlay">
          <h1>{workspaceName}</h1>
        </div>
      </section>

      <section className="dashboard-card">
        <p className="eyebrow">Family Dashboard</p>

        <h1>{workspaceName}</h1>

        <p className="muted">
          Preserve your athlete&apos;s journey, follow milestones, and build a
          lasting digital timeline of their career.
        </p>

        <form className="family-player-search" onSubmit={handlePlayerSearch}>
          <input
            className="scout-input"
            type="text"
            value={playerQuery}
            onChange={(event) => setPlayerQuery(event.target.value)}
            placeholder="Search by player name or Elite ID"
          />

          <button className="button-link" type="submit" disabled={searching}>
            {searching ? "Searching..." : "Find Player Profile"}
          </button>
        </form>

        {recentSearches.length > 0 && (
          <div className="recent-searches">
            <p className="eyebrow">Recent Family Searches</p>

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
          </div>
        )}

        {searchError && <p className="error-text">{searchError}</p>}
      </section>

      {selectedPlayer && (
        <section className="dashboard-card">
          <p className="eyebrow">Family Athlete</p>

          <ProspectCard
            player={selectedPlayer}
            getProspectScore={getProspectScore}
            cardMode="FAMILY"
            onEnrich={handleEnrichPlayer}
            enriching={enriching}
          />
        </section>
      )}

      <section className="dashboard-grid">
        <article className="dashboard-card">
          <p className="eyebrow">Career Timeline</p>
          <h2>Build the Story</h2>
          <p className="muted">
            Track seasons, teams, photos, achievements, and important moments as
            your athlete grows.
          </p>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Memories</p>
          <h2>Upload Media</h2>
          <p className="muted">
            Add photos, game moments, articles, and keepsakes that help preserve
            the full career journey.
          </p>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Digital Keepsake</p>
          <h2>Player Card Editions</h2>
          <p className="muted">
            Each enriched card becomes a snapshot in time, preserving memories,
            milestones, and contributions throughout an athlete&apos;s career.
          </p>
        </article>
      </section>
    </main>
  );
}