import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import ProspectCard from "../../components/ProspectCard";
import WorldProspectMap from "../../components/WorldProspectMap";
import { getProspectScore } from "../../lib/prospectScoring";
import { loadNationalityStats } from "../../lib/liveProspects";
import { trackEvent } from "../../lib/analytics";

const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5050";

const LAST_FAN_PLAYER_KEY = "fan-last-player";
const RECENT_FAN_SEARCHES_KEY = "fan-recent-searches";
const SAVED_FAN_CARDS_KEY = "fan-saved-player-cards";

function loadFromStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

export default function FanDashboardPage() {
  const { user, token } = useAuth();

  const workspaceName = user?.workspaceName || "Fan Prospector";
  const storageIdentity = user?._id || user?.id || user?.email || "anonymous";
  const lastFanPlayerKey = `${LAST_FAN_PLAYER_KEY}:${storageIdentity}`;
  const recentFanSearchesKey = `${RECENT_FAN_SEARCHES_KEY}:${storageIdentity}`;
  const savedFanCardsKey = `${SAVED_FAN_CARDS_KEY}:${storageIdentity}`;

  const [selectedPlayer, setSelectedPlayer] = useState(() =>
    loadFromStorage(lastFanPlayerKey, null),
  );

  const [recentSearches, setRecentSearches] = useState(() =>
    loadFromStorage(recentFanSearchesKey, []),
  );

  const [savedCards, setSavedCards] = useState(() =>
    loadFromStorage(savedFanCardsKey, []),
  );

  const [nationalityStats, setNationalityStats] = useState([]);

  const [playerQuery, setPlayerQuery] = useState(() => {
    return selectedPlayer?.name || selectedPlayer?.eliteId || "";
  });

  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [enriching, setEnriching] = useState(false);

  useEffect(() => {
    async function loadFanMapStats() {
      try {
        const nationalityData = await loadNationalityStats();
        setNationalityStats(nationalityData);
      } catch (error) {
        console.error("Unable to load fan map stats:", error);
      }
    }

    loadFanMapStats();
  }, []);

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
        nationality: player.nationality || "",
        position: player.position || "",
      },
      ...recentSearches.filter((item) => String(item.eliteId) !== eliteId),
    ].slice(0, 6);

    setRecentSearches(nextSearches);
    localStorage.setItem(recentFanSearchesKey, JSON.stringify(nextSearches));
  }

  function saveSelectedPlayer(player) {
    setSelectedPlayer(player);
    localStorage.setItem(lastFanPlayerKey, JSON.stringify(player));
    saveRecentSearch(player);
  }

  function saveCard(player) {
    const eliteId = getPlayerId(player);

    if (!eliteId) return;

    const nextCards = [
      {
        name: player.name || "Unknown Player",
        eliteId,
        nationality: player.nationality || "",
        position: player.position || "",
        team: player.team || "",
        imageUrl: player.imageUrl || "",
        savedAt: new Date().toISOString(),
      },
      ...savedCards.filter((card) => String(card.eliteId) !== eliteId),
    ].slice(0, 12);

    trackEvent("player_card_saved", {
      card_mode: "fan",
    });

    setSavedCards(nextCards);
    localStorage.setItem(savedFanCardsKey, JSON.stringify(nextCards));
  }

  function removeSavedCard(eliteId) {
    const nextCards = savedCards.filter(
      (card) => String(card.eliteId) !== String(eliteId),
    );

    setSavedCards(nextCards);
    localStorage.setItem(savedFanCardsKey, JSON.stringify(nextCards));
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
      localStorage.removeItem(lastFanPlayerKey);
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
        card_mode: "fan",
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

      const enrichedPlayer = data.prospect || data.player || data;

      saveSelectedPlayer(enrichedPlayer);

      trackEvent("player_enriched", {
        card_mode: "fan",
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
      <section className="dashboard-card fan-hero-card">
        <img src="/fanHero.png" width="1536" height="1024" alt="Fan Dashboard" className="hero-image" />

        <div className="hero-overlay">
          <h1>{workspaceName}</h1>
        </div>
      </section>

      <section className="dashboard-card">
        <p className="eyebrow">Fan Dashboard</p>

        <p className="muted">
          Discover players, follow career journeys, save favorite cards, and
          explore the global hockey community.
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
            {searching ? "Searching..." : "Find Player"}
          </button>
        </form>

        {searchError && <p className="error-text">{searchError}</p>}
      </section>

      <section className="dashboard-card intelligence-card">
        <div className="section-header">
          <div>
            <p className="eyebrow">World Map</p>
            <h2>Explore Global Hockey Talent</h2>
            <p>
              Browse global hockey talent by country and discover where
              prospects are coming from.
            </p>
          </div>
        </div>

        <WorldProspectMap countries={nationalityStats} />
      </section>

      {recentSearches.length > 0 && (
        <section className="dashboard-card">
          <p className="eyebrow">Recently Viewed</p>
          <h2>Jump Back In</h2>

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

      {selectedPlayer && (
        <section className="dashboard-card">
          <div className="section-header">
            <div>
              <p className="eyebrow">Featured Player</p>
              <h2>{selectedPlayer.name || "Selected Player"}</h2>
            </div>

            <button
              className="button-link secondary"
              type="button"
              onClick={() => saveCard(selectedPlayer)}
            >
              Save Card
            </button>
          </div>

          <ProspectCard
            player={selectedPlayer}
            getProspectScore={getProspectScore}
            cardMode="FAN"
            onEnrich={handleEnrichPlayer}
            enriching={enriching}
          />
        </section>
      )}

      {savedCards.length > 0 && (
        <section className="dashboard-card">
          <p className="eyebrow">Saved Collection</p>
          <h2>My Player Cards</h2>

          <div className="dashboard-grid">
            {savedCards.map((card) => (
              <article className="dashboard-card" key={card.eliteId}>
                <p className="eyebrow">{card.position || "Player"}</p>
                <h3>{card.name}</h3>

                <p className="muted">
                  {card.team || "Team unavailable"} â€¢{" "}
                  {card.nationality || "Nationality unavailable"}
                </p>

                <div className="dashboard-actions">
                  <button
                    className="button-link secondary"
                    type="button"
                    onClick={() => handleRecentSearch(card)}
                  >
                    View
                  </button>

                  <button
                    className="button-link secondary"
                    type="button"
                    onClick={() => removeSavedCard(card.eliteId)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="dashboard-grid">
        <article className="dashboard-card">
          <p className="eyebrow">Discover</p>
          <h2>Browse Players</h2>

          <p className="muted">
            Search hundreds of thousands of players from around the world and
            discover rising talent at every level.
          </p>

          <Link className="button-link secondary" to="/prospects">
            Browse Players
          </Link>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Follow</p>
          <h2>Career Timelines</h2>

          <p className="muted">
            Watch careers unfold through teams, seasons, milestones, awards, and
            memorable moments.
          </p>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Collect</p>
          <h2>Digital Player Cards</h2>

          <p className="muted">
            Save favorite player cards locally and build a personal fan
            collection.
          </p>
        </article>
      </section>
    </main>
  );
}
