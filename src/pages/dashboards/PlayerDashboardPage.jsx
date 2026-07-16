import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import ProspectCard from "../../components/ProspectCard";
import WorldProspectMap from "../../components/WorldProspectMap";
import { getProspectScore } from "../../lib/prospectScoring";
import { loadNationalityStats } from "../../lib/liveProspects";

import { ChevronDown, ChevronUp } from "lucide-react";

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

  // Controls whether the long player profile creation form is visible.
  // Keeps the dashboard clean until the player chooses to create a profile.
  const [showCreateProfile, setShowCreateProfile] = useState(false);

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

  async function requestPlayerClaim() {
    if (!myPlayer || !token) return;

    try {
      setSearchError("");

      const response = await fetch(
        "http://localhost:5050/api/player-claims/request",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            claimType: "existing_prospect",
            prospectId: myPlayer._id,
            eliteId: myPlayer.eliteId || myPlayer.id || "",
            playerName: myPlayer.name || "Unknown Player",
            contactEmail: user?.email || "",
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not request verification.");
      }

      const adminEmail =
        data.verificationEmail || "united.sports.prospects@gmail.com";

      const subject = encodeURIComponent(
        `Player Profile Verification Request - ${myPlayer.name}`,
      );

      const body = encodeURIComponent(`
Hello United Sports Prospects,

I would like to request verification of my player profile.

Player Name: ${myPlayer.name || ""}
Elite ID: ${myPlayer.eliteId || myPlayer.id || ""}
Nationality: ${myPlayer.nationality || ""}
Position: ${myPlayer.position || ""}
Team: ${myPlayer.team || ""}
League: ${myPlayer.league || ""}

I confirm that I am the athlete represented by this profile.

Thank you,

${user?.name || ""}
${user?.email || ""}
`);

      window.location.href = `mailto:${adminEmail}?subject=${subject}&body=${body}`;
      event.currentTarget.reset();

      setShowCreateProfile(false);

      alert(
        "Your player profile request has been submitted. Our team will verify your information before activating your profile.",
      );
    } catch (err) {
      setSearchError(err.message || "Could not request verification.");
    }
  }

  async function handleCreateProfile(event) {
    event.preventDefault();

    if (!token) {
      setSearchError("Please log in before creating a player profile.");
      return;
    }

    const formData = new FormData(event.currentTarget);

    const playerName = formData.get("name")?.trim();
    const contactEmail =
      formData.get("contactEmail")?.trim() || user?.email || "";

    if (!playerName || !contactEmail) {
      setSearchError("Player name and contact email are required.");
      return;
    }

    try {
      setSearchError("");

      const response = await fetch(
        "http://localhost:5050/api/player-claims/request",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            claimType: "new_player_profile",
            playerName,
            contactEmail,
            eliteId: formData.get("eliteId")?.trim() || "",
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not create profile request.");
      }

      const adminEmail =
        data.verificationEmail || "united.sports.prospects@gmail.com";

      const subject = encodeURIComponent(
        `New Athlete Profile Request - ${playerName}`,
      );

      const body = encodeURIComponent(`
Hello United Sports Prospects,

I would like to request a new verified athlete profile.

Player Name: ${playerName}
Elite ID: ${formData.get("eliteId") || "Not provided"}
Jersey Number: ${formData.get("jerseyNumber") || ""}
Date of Birth: ${formData.get("dateOfBirth") || ""}
Nationality: ${formData.get("nationality") || ""}
Place of Birth: ${formData.get("placeOfBirth") || ""}
Position: ${formData.get("position") || ""}
Shoots: ${formData.get("shoots") || ""}
Catches: ${formData.get("catches") || ""}
Height: ${formData.get("height") || ""}
Weight: ${formData.get("weight") || ""}
Current Team: ${formData.get("team") || ""}
League: ${formData.get("league") || ""}
School: ${formData.get("school") || ""}
Graduation Year: ${formData.get("graduationYear") || ""}
Profile Image URL: ${formData.get("imageUrl") || ""}
Highlight Video URL: ${formData.get("videoUrl") || ""}
Coach Name: ${formData.get("coachName") || ""}

About Me:
${formData.get("bio") || ""}

Submitted by:
${user?.name || ""}
${user?.email || ""}
`);

      window.location.href = `mailto:${adminEmail}?subject=${subject}&body=${body}`;
    } catch (err) {
      setSearchError(err.message || "Could not create profile request.");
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

        <form className="family-player-search" onSubmit={handlePlayerSearch}>
          <input
            className="scout-input"
            type="text"
            value={playerQuery}
            onChange={(event) => setPlayerQuery(event.target.value)}
            placeholder="Search your name or Elite ID"
          />

          <button className="button-link" type="submit" disabled={searching}>
            {searching ? "Searching..." : "Find My Profile"}
          </button>
        </form>

        {searchError && <p className="error-text">{searchError}</p>}
      </section>

      <section className="dashboard-card">
        {/* Accordion header for the full create-profile form */}
        <button
          className={`section-toggle ${showCreateProfile ? "open" : ""}`}
          onClick={() => setShowCreateProfile(!showCreateProfile)}
        >
          <div>
            <p className="eyebrow">👤➕  Create My Athlete Profile</p>
            <h2>Add Your Player Card</h2>
          </div>

          <span className="toggle-icon">
  {showCreateProfile ? <ChevronUp size={22} /> : <ChevronDown size={22} />}
</span>
        </button>

        <p className="muted">
          Can't find your player profile? Create your own verified player
          profile and begin building your permanent hockey record. If you don't
          yet have an Elite ID, simply leave it blank — you can link it later.
        </p>

        {/* Keep the dashboard compact until the player opens this section */}
        {showCreateProfile && (
          <form className="player-profile-form" onSubmit={handleCreateProfile}>
            <div className="form-section">
              <h3>Player Information</h3>

              <div className="form-grid">
                <label>
                  Player Name *
                  <input
                    className="scout-input"
                    type="text"
                    name="name"
                    placeholder="John Smith"
                    required
                  />
                </label>

                <label>
                  Elite ID (optional)
                  <input
                    className="scout-input"
                    type="text"
                    name="eliteId"
                    placeholder="123456"
                  />
                </label>

                <label>
                  Jersey Number
                  <input
                    className="scout-input"
                    type="number"
                    name="jerseyNumber"
                    placeholder="17"
                  />
                </label>

                <label>
                  Date of Birth
                  <input
                    className="scout-input"
                    type="date"
                    name="dateOfBirth"
                  />
                </label>

                <label>
                  Nationality
                  <input
                    className="scout-input"
                    type="text"
                    name="nationality"
                    placeholder="Canada"
                  />
                </label>

                <label>
                  Place of Birth
                  <input
                    className="scout-input"
                    type="text"
                    name="placeOfBirth"
                    placeholder="Victoria, BC"
                  />
                </label>
              </div>
            </div>

            <div className="form-section">
              <h3>Hockey Details</h3>

              <div className="form-grid">
                <label>
                  Position
                  <select className="scout-input" name="position">
                    <option value="">Select Position</option>
                    <option>Forward</option>
                    <option>Defence</option>
                    <option>Goalie</option>
                  </select>
                </label>

                <label>
                  Shoots
                  <select className="scout-input" name="shoots">
                    <option value="">Select</option>
                    <option>Left</option>
                    <option>Right</option>
                  </select>
                </label>

                <label>
                  Catches
                  <select className="scout-input" name="catches">
                    <option value="">Goalies only</option>
                    <option>Left</option>
                    <option>Right</option>
                  </select>
                </label>

                <label>
                  Height
                  <input
                    className="scout-input"
                    type="text"
                    name="height"
                    placeholder={`6'1"`}
                  />
                </label>

                <label>
                  Weight (lbs)
                  <input
                    className="scout-input"
                    type="number"
                    name="weight"
                    placeholder="185"
                  />
                </label>

                <label>
                  Current Team
                  <input
                    className="scout-input"
                    type="text"
                    name="team"
                    placeholder="Victoria Grizzlies"
                  />
                </label>

                <label>
                  League
                  <input
                    className="scout-input"
                    type="text"
                    name="league"
                    placeholder="BCHL"
                  />
                </label>
              </div>
            </div>

            <div className="form-section">
              <h3>Education & Media</h3>

              <div className="form-grid">
                <label>
                  School
                  <input
                    className="scout-input"
                    type="text"
                    name="school"
                    placeholder="Belmont Secondary"
                  />
                </label>

                <label>
                  Graduation Year
                  <input
                    className="scout-input"
                    type="number"
                    name="graduationYear"
                    placeholder="2028"
                  />
                </label>

                <label className="form-span-2">
                  Profile Image URL
                  <input
                    className="scout-input"
                    type="url"
                    name="imageUrl"
                    placeholder="https://..."
                  />
                </label>

                <label className="form-span-2">
                  Highlight Video URL
                  <input
                    className="scout-input"
                    type="url"
                    name="videoUrl"
                    placeholder="YouTube, Hudl or Vimeo"
                  />
                </label>
              </div>
            </div>

            <div className="form-section">
              <h3>Contact & Verification</h3>

              <div className="form-grid">
                <label>
                  Contact Email
                  <input
                    className="scout-input"
                    type="email"
                    name="contactEmail"
                    placeholder="player@example.com"
                  />
                </label>

                <label>
                  Coach Name
                  <input
                    className="scout-input"
                    type="text"
                    name="coachName"
                    placeholder="Coach name"
                  />
                </label>

                <label className="form-span-2">
                  About Me
                  <textarea
                    className="scout-input"
                    rows={5}
                    name="bio"
                    placeholder="Tell scouts about your playing style, goals, achievements, and hockey journey..."
                  />
                </label>
              </div>
            </div>

            <div className="dashboard-actions">
              <button className="button-link" type="submit">
                Create My Hockey Profile
              </button>
            </div>
          </form>
        )}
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
              className="button-link"
              type="button"
              onClick={requestPlayerClaim}
            >
              Request Verification
            </button>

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
            Each enriched card preserves a snapshot in time, preserving who you
            were, where you played, and how your story evolved.
          </p>
        </article>
      </section>
    </main>
  );
}
