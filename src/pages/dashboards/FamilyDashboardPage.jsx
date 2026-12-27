import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import GuardianClaimForm from "../../components/GuardianClaimForm";
import ProspectCard from "../../components/ProspectCard";
import { getProspectScore } from "../../lib/prospectScoring";
import { trackEvent } from "../../lib/analytics";

const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5050";

const LAST_FAMILY_PLAYER_KEY = "family-last-player";
const RECENT_FAMILY_SEARCHES_KEY = "family-recent-searches";

function loadFromStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

export default function FamilyDashboardPage() {
  const { user, token } = useAuth();

  const workspaceName = user?.workspaceName || "Family Hub";
  const storageIdentity = user?._id || user?.id || user?.email || "anonymous";
  const lastFamilyPlayerKey = `${LAST_FAMILY_PLAYER_KEY}:${storageIdentity}`;
  const recentFamilySearchesKey = `${RECENT_FAMILY_SEARCHES_KEY}:${storageIdentity}`;

  const [selectedPlayer, setSelectedPlayer] = useState(() =>
    loadFromStorage(lastFamilyPlayerKey, null),
  );

  const [recentSearches, setRecentSearches] = useState(() =>
    loadFromStorage(recentFamilySearchesKey, []),
  );

  const [playerQuery, setPlayerQuery] = useState(() => {
    return selectedPlayer?.name || selectedPlayer?.eliteId || "";
  });

  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [enriching, setEnriching] = useState(false);

  function getPlayerId(player) {
    return String(player?.eliteId || player?.id || player?._id || "");
  }

  function saveRecentSearch(player) {
    const eliteId = getPlayerId(player);

    if (!eliteId) return;

    const nextSearches = [
      {
        name: player.name || "Unknown Player",
        eliteId,
      },
      ...recentSearches.filter((item) => String(item.eliteId) !== eliteId),
    ].slice(0, 5);

    setRecentSearches(nextSearches);
    localStorage.setItem(recentFamilySearchesKey, JSON.stringify(nextSearches));
  }

  function saveSelectedPlayer(player) {
    setSelectedPlayer(player);
    if (!player.canManageProfile && !player.profileVisibility) localStorage.setItem(lastFamilyPlayerKey, JSON.stringify(player));
    else localStorage.removeItem(lastFamilyPlayerKey);
    saveRecentSearch(player);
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
      localStorage.removeItem(lastFamilyPlayerKey);
      setSearchError(
        err instanceof TypeError
          ? "We could not reach the player service. Please try again."
          : err.message || "Could not find player.",
      );
    } finally {
      setSearching(false);
    }
  }

  async function handlePlayerSearch(event) {
    event.preventDefault();

    if (playerQuery.trim()) {
      trackEvent("player_search", {
        card_mode: "family",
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

    const playerId = getPlayerId(selectedPlayer);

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

      const enrichedPlayer = data.prospect || data.player || data;
      saveSelectedPlayer(enrichedPlayer);
      trackEvent("player_enriched", {
        card_mode: "family",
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
    <main className="app-shell">
      <section className="dashboard-card family-hero-card">
        <img
          src="/familyHero.png" width="1536" height="1024"
          alt="Family Dashboard"
          className="hero-image"
        />

        <div className="hero-overlay">
          <h1>{workspaceName}</h1>
        </div>
      </section>

      <section className="dashboard-card">
        <p className="eyebrow">Family Dashboard</p>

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

      <GuardianClaimForm apiUrl={API_URL} token={token} selectedPlayer={selectedPlayer} />

      <section className="dashboard-grid">
        <article className="dashboard-card">
          <p className="eyebrow">Career Timeline</p>
          <h2>Follow the Story</h2>
          <span className="status-pill">View-Only Access Planned</span>
          <p className="muted">
            Follow approved seasons, teams, achievements, and important moments
            as your athlete&apos;s career grows.
          </p>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Memories</p>
          <h2>Media Archive</h2>
          <span className="status-pill">Media Membership Required</span>
          <p className="muted">
            Media members can contribute photographs, game moments, articles,
            and approved keepsakes. Family members can view published media.
          </p>

          <Link className="button-link secondary" to="/subscribe/media">
            Explore Media Membership
          </Link>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Digital Keepsake</p>
          <h2>Player Card Editions</h2>
          <span className="status-pill">Coming Soon</span>
          <p className="muted">
            Each enriched card becomes a snapshot in time, preserving memories,
            milestones, and contributions throughout an athlete&apos;s career.
          </p>
        </article>
      </section>
    </main>
  );
}
