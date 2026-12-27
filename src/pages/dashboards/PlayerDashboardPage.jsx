import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import ProspectCard from "../../components/ProspectCard";
import WorldProspectMap from "../../components/WorldProspectMap";
import { getProspectScore } from "../../lib/prospectScoring";
import { loadNationalityStats } from "../../lib/liveProspects";
import { trackEvent } from "../../lib/analytics";

import { ChevronDown, ChevronUp } from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5050";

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
  const storageIdentity = String(
    user?._id || user?.id || user?.email || "anonymous",
  )
    .trim()
    .toLowerCase();
  const myPlayerKey = `${MY_PLAYER_KEY}:${storageIdentity}`;
  const recentPlayerSearchesKey = `${RECENT_PLAYER_SEARCHES_KEY}:${storageIdentity}`;

  const [myPlayer, setMyPlayer] = useState(() =>
    loadFromStorage(myPlayerKey, null),
  );

  const [recentSearches, setRecentSearches] = useState(() =>
    loadFromStorage(recentPlayerSearchesKey, []),
  );

  const [nationalityStats, setNationalityStats] = useState([]);

  const [playerQuery, setPlayerQuery] = useState(() => {
    return myPlayer?.name || myPlayer?.eliteId || "";
  });

  const [searchError, setSearchError] = useState("");
  const [profileRequestStatus, setProfileRequestStatus] = useState("");
  const [playerClaims, setPlayerClaims] = useState([]);
  const [claimsLoading, setClaimsLoading] = useState(true);
  const [claimsLoadError, setClaimsLoadError] = useState("");
  const [requestingClaim, setRequestingClaim] = useState(false);
  const [claimBirthDate, setClaimBirthDate] = useState("");
  const [claimAuthority, setClaimAuthority] = useState(false);
  const [searching, setSearching] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [creatingProfile, setCreatingProfile] = useState(false);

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

  useEffect(() => {
    let ignore = false;

    async function loadMyClaims() {
      if (!token) return;

      try {
        const response = await fetch(`${API_URL}/api/player-claims/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.error || "Could not load verification status.");
        }

        if (!ignore) {
          setPlayerClaims(data.claims || []);
          setClaimsLoadError("");
        }
      } catch (error) {
        if (!ignore) {
          setClaimsLoadError(
            error.message || "Could not load verification status.",
          );
        }
      } finally {
        if (!ignore) {
          setClaimsLoading(false);
        }
      }
    }

    void loadMyClaims();

    return () => {
      ignore = true;
    };
  }, [token]);

  function getPlayerId(player) {
    return String(player?.eliteId || player?.id || "");
  }

  function claimMatchesPlayer(claim, player) {
    if (!claim || !player) return false;

    const claimProspectId = String(
      claim.prospectId?._id || claim.prospectId || "",
    );
    const playerProspectId = String(player._id || "");

    if (claimProspectId && playerProspectId) {
      return claimProspectId === playerProspectId;
    }

    const claimEliteId = String(claim.eliteId || "");
    const playerEliteId = getPlayerId(player);

    return Boolean(
      claimEliteId && playerEliteId && claimEliteId === playerEliteId,
    );
  }

  function saveClaim(claim) {
    if (!claim?._id) return;

    setPlayerClaims((current) => [
      claim,
      ...current.filter((item) => item._id !== claim._id),
    ]);
  }

  const selectedPlayerClaim = myPlayer
    ? playerClaims.find((claim) => claimMatchesPlayer(claim, myPlayer))
    : null;

  const selectedClaimStatus = selectedPlayerClaim?.status || "";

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
    localStorage.setItem(recentPlayerSearchesKey, JSON.stringify(nextSearches));
  }

  function saveMyPlayer(player) {
    setMyPlayer(player);
    if (!player.canManageProfile && !player.profileVisibility) localStorage.setItem(myPlayerKey, JSON.stringify(player));
    else localStorage.removeItem(myPlayerKey);
    saveRecentSearch(player);
  }

  function clearMyPlayer() {
    setMyPlayer(null);
    localStorage.removeItem(myPlayerKey);
    setPlayerQuery("");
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
      if (response.status === 404) {
        throw new Error(
          "No approved player profile was found. If you recently submitted a new profile, it will become searchable after administrator approval.",
        );
      }

      throw new Error(data.error || "Player not found");
    }

    const player =
      data.prospects?.[0] || data.players?.[0] || data.results?.[0];

    if (!player) {
      throw new Error(
        "No approved player profile was found. If you recently submitted a new profile, it will become searchable after administrator approval.",
      );
    }

    return player;
  }

  async function runPlayerSearch(query) {
    if (!query.trim()) return;

    try {
      setSearching(true);
      setSearchError("");
      setProfileRequestStatus("");

      const player = await searchPlayer(query);

      setPlayerQuery(player.name || player.eliteId || query);
      saveMyPlayer(player);
    } catch (err) {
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
        card_mode: "player",
      });
    }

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

      saveMyPlayer(enrichedPlayer);

      trackEvent("player_enriched", {
        card_mode: "player",
        resulting_score: getProspectScore(enrichedPlayer),
        enrichment_method: "official_record",
      });
    } catch (err) {
      setSearchError(err.message || "Could not enrich player.");
    } finally {
      setEnriching(false);
    }
  }

  function openPlayerVerificationEmail({
    claimType,
    playerName,
    contactEmail,
    eliteId = "",
  }) {
    const isNewProfile = claimType === "new_player_profile";
    const emailSubject = isNewProfile
      ? `New Player Profile Approval Request - ${playerName}`
      : `Player Claim Verification Request - ${playerName}`;
    const emailBody = [
      "Hello United Sports Prospects,",
      "",
      isNewProfile
        ? "I am requesting approval for a new player profile."
        : "I am requesting verification of an existing player profile claim.",
      "",
      `Player: ${playerName}`,
      `Account name: ${user?.name || "Player Member"}`,
      `Account email: ${contactEmail || user?.email || "Not provided"}`,
      `Workspace: ${workspaceName}`,
      `Elite ID: ${eliteId || "Not provided"}`,
      "Request status: Pending Admin approval",
      "",
      "This request has also been recorded in the Prospector Admin dashboard.",
    ].join("\n");

    window.location.href =
      "mailto:appintelligence.ca@gmail.com" +
      `?subject=${encodeURIComponent(emailSubject)}` +
      `&body=${encodeURIComponent(emailBody)}`;
  }

  async function makeCardPrivate(claim) {
    try {
      const response = await fetch(`${API_URL}/api/player-claims/${claim._id}/private`, {
        method: "PATCH", headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      saveClaim(data.claim);
      setProfileRequestStatus("Card made private.");
    } catch (error) { setSearchError(error.message || "Could not make card private."); }
  }

  async function requestPlayerClaim() {
    if (!myPlayer || !token) return;
    if (!claimBirthDate || !claimAuthority) { setSearchError("Confirm your authority and enter your birth date."); return; }

    try {
      setRequestingClaim(true);
      setSearchError("");

      const requestPromise = fetch(`${API_URL}/api/player-claims/request`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          claimType: "existing_prospect",
          applicantCapacity: "adult_player", authorityConsent: claimAuthority, dateOfBirth: claimBirthDate,
          prospectId: myPlayer._id,
          eliteId: myPlayer.eliteId || myPlayer.id || "",
          playerName: myPlayer.name || "Unknown Player",
          contactEmail: user?.email || "",
        }),
        keepalive: true,
      });

      openPlayerVerificationEmail({
        claimType: "existing_prospect",
        playerName: myPlayer.name || "Unknown Player",
        contactEmail: user?.email || "",
        eliteId: myPlayer.eliteId || myPlayer.id || "",
      });

      const response = await requestPromise;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not request verification.");
      }

      saveClaim(data.claim);

      setProfileRequestStatus(
        "Your verification request has been submitted. We'll notify you after administrator approval.",
      );
    } catch (err) {
      setSearchError(err.message || "Could not request verification.");
    } finally {
      setRequestingClaim(false);
    }
  }

  async function handleCreateProfile(event) {
    event.preventDefault();

    if (!token) {
      setSearchError("Please log in before creating a player profile.");
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);

    const playerName = formData.get("name")?.trim();
    const contactEmail =
      formData.get("contactEmail")?.trim() || user?.email || "";

    if (!playerName || !contactEmail) {
      setSearchError("Player name and contact email are required.");
      return;
    }

    try {
      setSearchError("");
      setProfileRequestStatus("");
      setCreatingProfile(true);

      const eliteId = formData.get("eliteId")?.trim() || "";

      const requestPromise = fetch(`${API_URL}/api/player-claims/request`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          claimType: "new_player_profile",
          applicantCapacity: "adult_player", authorityConsent: formData.has("authorityConsent"), shareCard: formData.has("shareCard"),
          playerName,
          contactEmail,
          eliteId,
          jerseyNumber: formData.get("jerseyNumber") || "",
          dateOfBirth: formData.get("dateOfBirth") || "",
          nationality: formData.get("nationality")?.trim() || "",
          placeOfBirth: formData.get("placeOfBirth")?.trim() || "",
          position: formData.get("position") || "",
          shoots: formData.get("shoots") || "",
          catches: formData.get("catches") || "",
          height: formData.get("height")?.trim() || "",
          weight: formData.get("weight") || "",
          team: formData.get("team")?.trim() || "",
          league: formData.get("league")?.trim() || "",
          school: formData.get("school")?.trim() || "",
          graduationYear: formData.get("graduationYear") || "",
          imageUrl: formData.get("imageUrl")?.trim() || "",
          videoUrl: formData.get("videoUrl")?.trim() || "",
          coachName: formData.get("coachName")?.trim() || "",
          bio: formData.get("bio")?.trim() || "",
        }),
        keepalive: true,
      });

      openPlayerVerificationEmail({
        claimType: "new_player_profile",
        playerName,
        contactEmail,
        eliteId,
      });

      const response = await requestPromise;

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not create profile request.");
      }

      saveClaim(data.claim);

      form.reset();
      setShowCreateProfile(false);
      setProfileRequestStatus(
        "Your player profile was submitted successfully and is awaiting administrator approval. We'll notify you when it becomes available.",
      );
    } catch (err) {
      setSearchError(
        err instanceof TypeError
          ? "We could not reach the player service. Please try again."
          : err.message || "Could not create profile request.",
      );
    } finally {
      setCreatingProfile(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="dashboard-card player-hero-card">
        <img
          src="/playerHero.png" width="1536" height="1024"
          alt="Player Dashboard"
          className="hero-image"
        />

        <div className="hero-overlay">
          <h1>{workspaceName}</h1>
        </div>
      </section>

      <section className="dashboard-card">
        <p className="eyebrow">Player Dashboard</p>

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
        {profileRequestStatus && (
          <p className="success-text" role="status">
            {profileRequestStatus}
          </p>
        )}
      </section>

      <section className="dashboard-card">
        {/* Accordion header for the full create-profile form */}
        <button
          className={`section-toggle ${showCreateProfile ? "open" : ""}`}
          onClick={() => setShowCreateProfile(!showCreateProfile)}
        >
          <div>
            <p className="eyebrow">Create My Athlete Profile</p>
            <h2>Add Your Player Card</h2>
          </div>

          <span className="toggle-icon">
            {showCreateProfile ? (
              <ChevronUp size={22} />
            ) : (
              <ChevronDown size={22} />
            )}
          </span>
        </button>

        <p className="muted">
          Can't find your player profile? Create your own verified player
          profile and begin building your permanent hockey record. If you don't
          yet have an Elite ID, simply leave it blank &mdash; you can link it
          later.
        </p>

        {/* Keep the dashboard compact until the player opens this section */}
        {showCreateProfile && (
          <form className="player-profile-form" onSubmit={handleCreateProfile}>
            <p className="muted">Under 19? Ask your legal parent or guardian to request your profile from a Family account. New profiles are private by default.</p>
            <label><input type="checkbox" name="authorityConsent" required /> I am the athlete, age 19 or older, and authorize independent verification.</label>
            <label><input type="checkbox" name="shareCard" /> After verification, allow active members to see a limited card (name, team, league, position and consented Genesis credit).</label>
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
                    required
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
              <button
                className="button-link"
                type="submit"
                disabled={creatingProfile}
              >
                {creatingProfile
                  ? "Submitting Profile..."
                  : "Create My Hockey Profile"}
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
                {myPlayer.nationality || "Nationality unavailable"}
                {" \u2022 "}
                {myPlayer.position || "Position unavailable"}
              </p>
            </div>

            {claimsLoading && (
              <button className="button-link" type="button" disabled>
                Checking Verification...
              </button>
            )}

            {!claimsLoading && claimsLoadError && (
              <button
                className="button-link"
                type="button"
                disabled
                title={claimsLoadError}
              >
                Verification Status Unavailable
              </button>
            )}

            {!claimsLoading &&
              !claimsLoadError &&
              selectedClaimStatus === "approved" && (
                <span className="success-text" role="status">
                  Profile Approved
                </span>
              )}

            {selectedClaimStatus === "approved" && selectedPlayerClaim?.claimType === "new_player_profile" && selectedPlayerClaim?.consent?.shareCard && (
              <button className="button-link secondary" onClick={() => makeCardPrivate(selectedPlayerClaim)}>Make card private</button>
            )}
            {!claimsLoading &&
              !claimsLoadError &&
              selectedClaimStatus === "pending" && selectedPlayerClaim?.consent?.consentedAt && (
                <button className="button-link" type="button" disabled>
                  Verification Pending
                </button>
              )}

            {!claimsLoading &&
              !claimsLoadError &&
              selectedClaimStatus !== "approved" && (selectedClaimStatus !== "pending" || !selectedPlayerClaim?.consent?.consentedAt) && (
                <>
                <label>Birth date (private)<input className="scout-input" type="date" value={claimBirthDate} onChange={e => setClaimBirthDate(e.target.value)} /></label>
                <label><input type="checkbox" checked={claimAuthority} onChange={e => setClaimAuthority(e.target.checked)} /> I am the athlete, 19 or older, and authorize independent verification.</label>
                <button
                  className="button-link"
                  type="button"
                  onClick={requestPlayerClaim}
                  disabled={requestingClaim}
                >
                  {requestingClaim
                    ? "Submitting..."
                    : selectedClaimStatus === "rejected"
                      ? "Request Verification Again"
                      : "Request Verification"}
                </button>
                </>
              )}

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
            that define your development. New profiles begin with an empty
            timeline and grow as your career progresses.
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
