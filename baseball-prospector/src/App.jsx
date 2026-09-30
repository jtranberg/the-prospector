import { useState } from "react";
import "./App.css";
import AddPlayerForm from "./components/AddPlayerForm";
import AdminPage from './components/AdminPage'



const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5070";

function formatBattingAverage(value) {
  if (value === undefined || value === null) {
    return "—";
  }

  return Number(value).toFixed(3).replace(/^0/, "");
}

function HomePage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [players, setPlayers] = useState([]);
  const [showAddPlayer, setShowAddPlayer] = useState(false);

  async function handleSearch(event) {
    event.preventDefault();

    const query = searchTerm.trim();

    if (!query) {
      setMessage("Enter a player, team, league, or location.");
      return;
    }

    setIsLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/baseball/prospects?q=${encodeURIComponent(query)}`,
      );

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      const data = await response.json();
      setPlayers(data.prospects || []);

      setMessage(
        `${data.count} ${data.count === 1 ? "player" : "players"} found for "${query}".`,
      );
    } catch (error) {
      console.error("Baseball search failed:", error);
      setMessage("Unable to connect to the Baseball Prospector API.");
    } finally {
      setIsLoading(false);
    }
  }
  const featuredPlayer = players[0];
  function handlePlayerCreated(player) {
    setPlayers([player]);
    setSearchTerm(player.displayName);
    setMessage(
      `${player.displayName} was submitted privately and is pending review.`,
    );
    setShowAddPlayer(false);
  }

  return (
    <div className="baseball-app">
      <header className="site-header">
        <a className="brand" href="/">
          <span className="brand-mark">USP</span>

          <span>
            <strong>Baseball Prospector</strong>
            <small>United Sports Prospects</small>
          </span>
        </a>

        <nav aria-label="Main navigation">
          <a href="/admin">Admin</a>
          <a href="#search">Find Players</a>
          <a href="#features">Platform</a>
          <button type="button" className="nav-button">
            My Account
          </button>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-content">
            <p className="eyebrow">Your Player = Your Play</p>

            <h1>
              Every season tells a story.
              <span> Make yours discoverable.</span>
            </h1>

            <p className="hero-copy">
              Search baseball players, follow development, preserve seasonal
              statistics, and build a verified player journey.
            </p>

            <form id="search" className="player-search" onSubmit={handleSearch}>
              <label htmlFor="player-search">Search Baseball Prospector</label>

              <div className="search-row">
                <input
                  id="player-search"
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Player, team, league, or location"
                />

                <button type="submit" disabled={isLoading}>
                  {isLoading ? "Searching…" : "Search Players"}
                </button>
              </div>
            </form>

            {message && (
              <p className="search-message" role="status">
                {message}
              </p>
            )}

            <div className="hero-actions">
              <button type="button" className="primary-action">
                Start Your 14-Day Free Trial
              </button>

              <button
                type="button"
                className="secondary-action"
                onClick={() => setShowAddPlayer((current) => !current)}
              >
                {showAddPlayer ? "Close Player Form" : "Add Your Player"}
              </button>
            </div>
          </div>

          <aside className="player-card-preview">
            <div className="card-topline">
              <span>{featuredPlayer ? "Search Result" : "Player Card"}</span>

              <span className="jersey-number">
                {featuredPlayer?.jerseyNumber
                  ? `No. ${featuredPlayer.jerseyNumber}`
                  : "Season 2026"}
              </span>
            </div>

            <div
              className={`player-photo-placeholder ${
                featuredPlayer?.imageUrl ? "has-player-image" : ""
              }`}
            >
              {featuredPlayer?.imageUrl ? (
                <img
                  src={featuredPlayer.imageUrl}
                  alt={`${featuredPlayer.displayName} player profile`}
                />
              ) : (
                <div className="photo-fallback">
                  <span className="player-initials">
                    {featuredPlayer
                      ? featuredPlayer.displayName
                          .split(" ")
                          .map((name) => name[0])
                          .join("")
                          .slice(0, 2)
                      : "⚾"}
                  </span>

                  <small>Player image</small>
                </div>
              )}
            </div>

            <div className="player-summary">
              <p className="position">
                {featuredPlayer
                  ? `${featuredPlayer.primaryPosition} • ${
                      featuredPlayer.currentTeam?.name || "Independent"
                    }`
                  : "Position • Team"}
              </p>

              <h2>{featuredPlayer?.displayName || "Your Player"}</h2>

              <p>
                {featuredPlayer
                  ? `${
                      featuredPlayer.bats || "Unknown"
                    } bats • ${featuredPlayer.throws || "Unknown"} throws`
                  : "Verified statistics, milestones and season history."}
              </p>
            </div>

            <div className="card-stats">
              <div>
                <strong>
                  {featuredPlayer
                    ? formatBattingAverage(
                        featuredPlayer.currentSeasonStats?.battingAverage,
                      )
                    : "—"}
                </strong>
                <span>AVG</span>
              </div>

              <div>
                <strong>
                  {featuredPlayer?.currentSeasonStats?.homeRuns ?? "—"}
                </strong>
                <span>HR</span>
              </div>

              <div>
                <strong>
                  {featuredPlayer?.currentSeasonStats?.runsBattedIn ?? "—"}
                </strong>
                <span>RBI</span>
              </div>
            </div>
          </aside>
        </section>
        {showAddPlayer && (
          <AddPlayerForm
            apiUrl={API_URL}
            onCreated={handlePlayerCreated}
            onCancel={() => setShowAddPlayer(false)}
            
          />
        )}
        <section id="features" className="feature-grid">
          <article>
            <span>01</span>
            <h2>Discover Players</h2>
            <p>
              Search across teams, leagues, locations, seasons and positions.
            </p>
          </article>

          <article>
            <span>02</span>
            <h2>Track Development</h2>
            <p>
              Preserve game results, seasonal statistics and career milestones.
            </p>
          </article>

          <article>
            <span>03</span>
            <h2>Build Their Story</h2>
            <p>
              Create player cards that families can maintain and safely share.
            </p>
          </article>
        </section>
      </main>
    </div>
  );
}

function App() {
  if (window.location.pathname === '/admin') {
    return <AdminPage apiUrl={API_URL} />
  }

  return <HomePage />
}

export default App;
