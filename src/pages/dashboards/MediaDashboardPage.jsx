import { useEffect, useState } from "react";
// import { Link } from "react-router-dom";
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

const LAST_MEDIA_PLAYER_KEY = "media-last-player";
const RECENT_MEDIA_SEARCHES_KEY = "media-recent-searches";
const MEDIA_CONTRIBUTIONS_KEY = "media-contributions";

function loadFromStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function getTrustedContributorTier(contributionCount) {
  if (contributionCount >= 20) {
    return {
      name: "Diamond",
      className: "diamond",
      progressMessage: "Highest contributor tier achieved.",
    };
  }

  if (contributionCount >= 10) {
    return {
      name: "Gold",
      className: "gold",
      progressMessage: `${20 - contributionCount} more submission${
        20 - contributionCount === 1 ? "" : "s"
      } to Diamond.`,
    };
  }

  return {
    name: "Bronze",
    className: "bronze",
    progressMessage: `${10 - contributionCount} more submission${
      10 - contributionCount === 1 ? "" : "s"
    } to Gold.`,
  };
}

export default function MediaDashboardPage() {
  const { user, token, refreshUser } = useAuth();

  const workspaceName = user?.workspaceName || "Media Prospector";

  // Prefer the role-specific certification field. Keep the legacy field as a
  // temporary fallback so previously certified media accounts remain valid.
  const mediaCertId = user?.mediaCertId || user?.prospectorCertId || "";
  const isCertifiedMedia = Boolean(mediaCertId);
  const storageIdentity = user?._id || user?.id || user?.email || "anonymous";
  const lastMediaPlayerKey = `${LAST_MEDIA_PLAYER_KEY}:${storageIdentity}`;
  const recentMediaSearchesKey = `${RECENT_MEDIA_SEARCHES_KEY}:${storageIdentity}`;
  const mediaContributionsKey = `${MEDIA_CONTRIBUTIONS_KEY}:${storageIdentity}`;

  const [selectedPlayer, setSelectedPlayer] = useState(() =>
    loadFromStorage(lastMediaPlayerKey, null),
  );

  const [recentSearches, setRecentSearches] = useState(() =>
    loadFromStorage(recentMediaSearchesKey, []),
  );

  const [contributions, setContributions] = useState(() =>
    loadFromStorage(mediaContributionsKey, []),
  );

  const contributionCount = contributions.length;
  const trustedContributorTier = getTrustedContributorTier(contributionCount);

  const [nationalityStats, setNationalityStats] = useState([]);

  const [playerQuery, setPlayerQuery] = useState(() => {
    return selectedPlayer?.name || selectedPlayer?.eliteId || "";
  });

  const [mediaForm, setMediaForm] = useState({
    title: "",
    type: "Photo",
    credit: user?.name || "",
    notes: "",
    fileName: "",
  });

  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [certificationStatus, setCertificationStatus] = useState(
    user?.mediaCertificationStatus || "not_requested",
  );
  const [requestingCertification, setRequestingCertification] = useState(false);
  const [certificationMessage, setCertificationMessage] = useState("");

  useEffect(() => {
    async function loadMediaMapStats() {
      try {
        const nationalityData = await loadNationalityStats();
        setNationalityStats(nationalityData);
      } catch (error) {
        console.error("Unable to load media map stats:", error);
      }
    }

    loadMediaMapStats();
  }, []);

  function getPlayerId(player) {
    return String(player?.eliteId || player?.id || player?._id || "");
  }

  function updateMediaField(event) {
    const { name, value } = event.target;

    setMediaForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function handleMediaFile(event) {
    const file = event.target.files?.[0];

    setMediaForm((current) => ({
      ...current,
      fileName: file?.name || "",
    }));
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
    localStorage.setItem(recentMediaSearchesKey, JSON.stringify(nextSearches));
  }

  function saveSelectedPlayer(player) {
    setSelectedPlayer(player);
    localStorage.setItem(lastMediaPlayerKey, JSON.stringify(player));
    saveRecentSearch(player);
  }

  function saveContribution(event) {
    event.preventDefault();

    if (!selectedPlayer || !isCertifiedMedia) return;

    const contribution = {
      id: crypto.randomUUID(),
      playerName: selectedPlayer.name || "Unknown Player",
      eliteId: getPlayerId(selectedPlayer),
      title: mediaForm.title || "Untitled Media",
      type: mediaForm.type,
      credit: mediaForm.credit || user?.name || "Media Contributor",
      notes: mediaForm.notes,
      fileName: mediaForm.fileName,
      certId: mediaCertId,
      createdAt: new Date().toISOString(),
      status: "Pending Review",
    };

    const nextContributions = [contribution, ...contributions].slice(0, 50);

    setContributions(nextContributions);
    localStorage.setItem(
      mediaContributionsKey,
      JSON.stringify(nextContributions),
    );

    setMediaForm({
      title: "",
      type: "Photo",
      credit: user?.name || "",
      notes: "",
      fileName: "",
    });
  }

  function getCertificationEmailUrl() {
    const emailSubject = "Prospector Media Certification Request";

    const emailBody = [
      "Hello App Intelligence,",
      "",
      "I am requesting Prospector Certified Media approval.",
      "",
      `Name: ${user?.name || "Media Member"}`,
      `Account email: ${user?.email || "Not provided"}`,
      `Workspace: ${workspaceName}`,
      "Request status: Pending Admin approval",
      "",
      "This request has also been recorded in the Prospector Admin dashboard.",
    ].join("\n");

    return (
      "mailto:appintelligence.ca@gmail.com" +
      `?subject=${encodeURIComponent(emailSubject)}` +
      `&body=${encodeURIComponent(emailBody)}`
    );
  }

  async function handleCertificationRequest() {
    try {
      setRequestingCertification(true);
      setCertificationMessage("");

      const requestPromise = fetch(
        `${API_URL}/api/media-certifications/request`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          keepalive: true,
        },
      );

      const response = await requestPromise;

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || "Could not submit certification request.",
        );
      }

      setCertificationStatus(data.certification?.status || "pending");
      setCertificationMessage(
        data.message || "Media certification request submitted.",
      );

      if (refreshUser) {
        await refreshUser();
      }
    } catch (error) {
      setCertificationMessage(
        error instanceof TypeError
          ? "We could not reach the certification service. Please try again."
          : error.message || "Could not submit certification request.",
      );
    } finally {
      setRequestingCertification(false);
    }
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
      localStorage.removeItem(lastMediaPlayerKey);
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
        card_mode: "media",
      });
    }

    await runPlayerSearch(playerQuery);
  }

  async function handleRecentSearch(player) {
    setPlayerQuery(player.name || player.eliteId);
    await runPlayerSearch(player.eliteId || player.name);
  }

  async function handleEnrichPlayer() {
    if (!selectedPlayer || !isCertifiedMedia) return;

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
        card_mode: "media",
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
      <section className="dashboard-card media-hero-card">
        <img
          src="/mediaHero.png" width="1536" height="1024"
          alt="Media Dashboard"
          className="hero-image"
        />

        <div className="hero-overlay">
          <h1>{workspaceName}</h1>
        </div>
      </section>

      <section className="dashboard-card">
        <p className="eyebrow">Media Dashboard</p>

        <p className="muted">
          Help preserve athletic careers through verified media, professional
          photography, articles, interviews, and historical documentation.
        </p>

        {isCertifiedMedia && (
          <div
            className={`media-certification-badge prospect-card ${trustedContributorTier.className}`}
            role="status"
          >
            <p className="eyebrow">Prospector Certified Media</p>
            <h2>{trustedContributorTier.name} Trusted Contributor</h2>
            <span className="status-pill">Certification Approved</span>
            <p className="muted">
              Media Cert ID: <strong>{mediaCertId}</strong>
            </p>
            <p className="muted">
              {contributionCount} career-media submission
              {contributionCount === 1 ? "" : "s"}.{" "}
              {trustedContributorTier.progressMessage}
            </p>
          </div>
        )}

        {!isCertifiedMedia && (
          <div className="dashboard-card">
            <p className="eyebrow">Certification Required</p>

            <h2>Prospector Certified Media ID</h2>

            <p className="muted">
              Uploading media and publishing enrichments requires a verified
              Prospector Certification. Every approved contribution becomes part
              of a trusted permanent player record.
            </p>

            {certificationStatus === "pending" ? (
              <p className="status-pill">Certification Pending</p>
            ) : (
              <a
                className="button-link"
                href={getCertificationEmailUrl()}
                onClick={(event) => {
                  if (requestingCertification) {
                    event.preventDefault();
                    return;
                  }

                  void handleCertificationRequest();
                }}
                aria-disabled={requestingCertification}
              >
                {requestingCertification
                  ? "Submitting..."
                  : certificationStatus === "rejected"
                    ? "Request Certification Again"
                    : "Request Certification"}
              </a>
            )}

            {certificationMessage && (
              <p className="muted">{certificationMessage}</p>
            )}
          </div>
        )}

        <form className="family-player-search" onSubmit={handlePlayerSearch}>
          <input
            className="scout-input"
            type="text"
            value={playerQuery}
            onChange={(event) => setPlayerQuery(event.target.value)}
            placeholder="Search player name or Elite ID"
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
            <p className="eyebrow">Media Coverage Map</p>
            <h2>Global Hockey Storylines</h2>
            <p>
              Explore countries, find players, and identify where verified media
              can help preserve more hockey journeys.
            </p>
          </div>
        </div>

        <WorldProspectMap countries={nationalityStats} />
      </section>

      {selectedPlayer && (
        <section className="dashboard-card">
          <div className="section-header">
            <div>
              <p className="eyebrow">Media Target</p>
              <h2>{selectedPlayer.name || "Selected Player"}</h2>
              <p>
                {selectedPlayer.team || "Team unavailable"} •{" "}
                {selectedPlayer.position || "Position unavailable"} •{" "}
                {selectedPlayer.nationality || "Nationality unavailable"}
              </p>
            </div>
          </div>

          <ProspectCard
            player={selectedPlayer}
            getProspectScore={getProspectScore}
            cardMode="MEDIA"
            onEnrich={isCertifiedMedia ? handleEnrichPlayer : undefined}
            enriching={enriching}
          />
        </section>
      )}

      {selectedPlayer && (
        <section className="dashboard-card">
          <p className="eyebrow">Media Upload</p>
          <h2>Contribute Verified Career Media</h2>

          <form className="media-upload-form" onSubmit={saveContribution}>
            <input
              className="scout-input"
              name="title"
              value={mediaForm.title}
              onChange={updateMediaField}
              placeholder="Media title or moment name"
              disabled={!isCertifiedMedia}
            />

            <select
              className="scout-input"
              name="type"
              value={mediaForm.type}
              onChange={updateMediaField}
              disabled={!isCertifiedMedia}
            >
              <option>Photo</option>
              <option>Game Moment</option>
              <option>Article</option>
              <option>Interview</option>
              <option>Milestone</option>
            </select>

            <input
              className="scout-input"
              name="credit"
              value={mediaForm.credit}
              onChange={updateMediaField}
              placeholder="Credit / photographer / publication"
              disabled={!isCertifiedMedia}
            />

            <input
              className="scout-input"
              type="file"
              accept="image/*,video/*,.pdf"
              onChange={handleMediaFile}
              disabled={!isCertifiedMedia}
            />

            <textarea
              className="scout-input"
              name="notes"
              value={mediaForm.notes}
              onChange={updateMediaField}
              placeholder="Context, event, game, date, or verification notes"
              disabled={!isCertifiedMedia}
            />

            <button
              className="button-link"
              type="submit"
              disabled={!isCertifiedMedia}
            >
              Save Contribution for Review
            </button>
          </form>

          {!isCertifiedMedia && (
            <p className="muted">
              Upload is locked until this account has a Prospector Cert ID.
            </p>
          )}
        </section>
      )}

      {recentSearches.length > 0 && (
        <section className="dashboard-card">
          <p className="eyebrow">Recent Media Searches</p>
          <h2>Continue Working</h2>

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

      {contributions.length > 0 && (
        <section className="dashboard-card">
          <p className="eyebrow">My Contributions</p>
          <h2>Pending Media Submissions</h2>

          <div className="dashboard-grid">
            {contributions.map((item) => (
              <article className="dashboard-card" key={item.id}>
                <p className="eyebrow">
                  {item.type} • {item.status}
                </p>

                <h3>{item.title}</h3>

                <p className="muted">
                  {item.playerName} • #{item.eliteId}
                </p>

                <p className="muted">
                  Credit: {item.credit}
                  {item.fileName ? ` • ${item.fileName}` : ""}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="dashboard-grid">
        <article className="dashboard-card">
          <p className="eyebrow">Images</p>
          <h2>Upload Career Media</h2>

          <p className="muted">
            Add professional photos and important moments that become part of a
            player&apos;s career timeline after review.
          </p>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Enrichment</p>
          <h2>Update Player Cards</h2>

          <p className="muted">
            Certified contributors can enrich profiles with verified media and
            career context.
          </p>
        </article>

        <article className="dashboard-card">
          <p className="eyebrow">Legacy</p>
          <h2>Career Preservation</h2>

          <p className="muted">
            Your contributions help build a trusted historical record players,
            families, teams, and fans can revisit.
          </p>
        </article>
      </section>
    </main>
  );
}
