import "./ProspectCard.mobile.css";
import "./ProspectCard.contrast.css";
import PreserveMoment from "./PreserveMoment";
import {momentRequest} from "../lib/momentClient";
import ProspectNetworkPanel from "./ProspectNetworkPanel";
import { useState, useEffect } from "react";
import { getPPG, getProspectAssessment, getProspectTier, getProspectDecision, isHiddenGem } from "../lib/prospectScoring";
import { getAthleteAssessment, getAthleteScore, isGoalie } from "../lib/goalieScoring";
import { API_BASE_URL } from "../lib/apiConfig";
import { buildPlayerResearchUrl } from "../lib/playerResearch";
import { getCountryCode } from "../lib/countryFlags";
import { trackEvent } from "../lib/analytics";
import { invalidateDashboardTotals } from "../lib/dashboardSession";
import { invalidatePlayerPreviews } from "../lib/returnPreview";

// Keeps display values clean and prevents blank/null fields from showing.
function formatValue(value, fallback = "N/A") {
  return value === null || value === undefined || value === ""
    ? fallback
    : value;
}

// New Prospector-created profiles use a temporary PLAYER-... identifier until
// Elite Prospects creates an official profile and assigns its permanent ID.
function isEliteIdPending(player) {
  const candidateId = String(player?.eliteId || player?.id || "").trim();

  return !candidateId || candidateId.toUpperCase().startsWith("PLAYER-");
}

// Age supports manual scout entry first, then Elite age.
function formatAge(player) {
  if (player.manualAge) return `${player.manualAge} ⭐`;
  return player.age && player.age > 0 ? player.age : "N/A";
}

// Manual scout height wins over Elite height.
function formatHeight(player) {
  if (player.manualHeight) return `${player.manualHeight} ⭐`;
  if (player.heightImperial) return player.heightImperial;
  if (player.height) return `${player.height} cm`;
  return "N/A";
}

// Manual scout weight wins over Elite weight.
function formatWeight(player) {
  if (player.manualWeight) return `${player.manualWeight} ⭐`;
  if (player.weightImperial) return `${player.weightImperial} lb`;
  if (player.weight) return `${player.weight} kg`;
  return "N/A";
}

// Manual scout shoots/catches wins over Elite value.
function formatShoots(player) {
  if (player.manualShoots) return `${player.manualShoots} ⭐`;
  return player.shoots || player.catches || "N/A";
}

// Manual scout birth year wins over Elite value.
function formatBirthYear(player) {
  if (player.manualBirthYear) return `${player.manualBirthYear} ⭐`;
  return player.yearOfBirth || "N/A";
}

// Manual scout DOB wins over Elite value.
function formatDateOfBirth(player) {
  if (player.manualDateOfBirth) return `${player.manualDateOfBirth} ⭐`;
  return player.dateOfBirth || "N/A";
}

// Manual scout plus/minus wins over Elite value.
function formatPlusMinus(player) {
  if (player.manualPlusMinus) return `${player.manualPlusMinus} ⭐`;
  return player.plusMinus ?? "N/A";
}

// Manual scout jersey wins over Elite value.
function formatJersey(player) {
  if (player.manualJerseyNumber) return `${player.manualJerseyNumber} ⭐`;
  return player.jerseyNumber || "N/A";
}

// Measures how complete the profile is.
// Manual scout fields count as completed data.
function getDataQuality(player) {
  const qualityFields = [
    player.manualHeight || player.heightImperial || player.height,
    player.manualWeight || player.weightImperial || player.weight,
    player.manualShoots || player.shoots,
    player.manualBirthYear || player.yearOfBirth,
    player.manualDateOfBirth || player.dateOfBirth,
    player.manualAge || (player.age && player.age > 0),
    player.manualPlusMinus || player.plusMinus,
    player.manualJerseyNumber || player.jerseyNumber,
    player.manualNotes,
    player.enriched,
  ];

  const completed = qualityFields.filter(Boolean).length;

  return Math.round((completed / qualityFields.length) * 100);
}

// Creates a simple human-readable scout recommendation.
function getScoutNote(player, score, ppg) {
  if (isEliteIdPending(player)) {
    return "Prospector profile. Official profile ID pending before enrichment.";
  }

  if (score === null) return getProspectAssessment(player).message;
  if (!player.enriched) return "Basic profile. Enrich before final ranking.";
  if (score >= 80) return "Strong invite signal. Move up the review board.";
  if (ppg >= 1) return "Strong production signal. Worth a deeper look.";
  if ((player.games ?? 0) === 0) return "Missing game sample. Needs more data.";
  return "Watch-list profile. Keep tracking.";
}

// Creates a gamified badge for quick scout feedback.
function getIntelBadge(player, score) {
  if (score === null) return "🧩 Unscored";
  if (score >= 85) return "🏆 Priority Target";
  if (isHiddenGem(score, player)) return "💎 Hidden Gem";
  if (player.enriched) return "🔎 Intel Verified";
  if ((player.games ?? 0) === 0) return "🧩 Needs Sample";
  return "📈 Tracking";
}

// Lightweight XP value for the selected card.
function getCardXP(player, score, ppg) {
  let xp = 10;

  if (player.enriched) xp += 20;
  if (score >= 60) xp += 15;
  if (score >= 80) xp += 25;
  if (ppg >= 1) xp += 20;
  if ((player.games ?? 0) > 0) xp += 10;

  return xp;
}

// Keeps the manual form shape consistent everywhere.
function buildManualForm(player) {
  return {
    manualHeight: player?.manualHeight || "",
    manualWeight: player?.manualWeight || "",
    manualShoots: player?.manualShoots || "",
    manualBirthYear: player?.manualBirthYear || "",
    manualDateOfBirth: player?.manualDateOfBirth || "",
    manualAge: player?.manualAge || "",
    manualPlusMinus: player?.manualPlusMinus || "",
    manualJerseyNumber: player?.manualJerseyNumber || "",
    manualNotes: player?.manualNotes || "",
  };
}

// Styling, ribbon and decision thresholds are owned by the shared score policy.
const getScoreClass = (score) => getProspectTier(score).scoreClass;
const getCardTier = (score) => getProspectTier(score).id;
const getTierLabel = (score) => getProspectTier(score).label;

// Keeps gauge values between 0 and 100.
function clampGauge(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

// Converts PPG into a gauge percentage.
// 2.00 PPG or higher becomes 100%.
function getProductionGauge(ppg) {
  return clampGauge((ppg / 2) * 100);
}

// Turns scout XP into a display label.
function getXPLevel(cardXP) {
  if (cardXP >= 90) return "Franchise Watch";
  if (cardXP >= 70) return "Top Target";
  if (cardXP >= 50) return "Scout Follow";
  return "Developing File";
}

// Converts compact position values into readable labels.
function getPositionLabel(position) {
  const pos = String(position || "").toUpperCase();

  if (pos === "D") return "🛡 DEFENSEMAN";
  if (isGoalie({ position: pos })) return "🥅 GOALTENDER";
  return "🏒 FORWARD";
}

// Creates an in-app podcast brief using only known Mongo/player data.
// This gives Dave a useful talking-point card even when Google finds very little.
function getPodcastBrief(player, ppg, score, decision, intelBadge) {
  const position = player.position || "N/A";
  const team = player.team || "Unknown Team";
  const league = player.league || "Unknown League";
  const birthplace =
    player.placeOfBirth || player.nationality || "Unknown hometown";

  const knownForParts = [];

  if (formatHeight(player) !== "N/A") {
    knownForParts.push(formatHeight(player));
  }

  if (formatShoots(player) !== "N/A") {
    knownForParts.push(`${formatShoots(player).toLowerCase()} shot`);
  }

  if (position !== "N/A") {
    knownForParts.push(position);
  }

  const goalie = isGoalie(player);
  const savePct = player.goalieSavePercentage;
  const knownFor = goalie
    ? `Goaltender with ${savePct == null ? "unknown save percentage" : `${savePct}% saves`}.`
    : knownForParts.length > 0
      ? `${knownForParts.join(" ")} with ${ppg} PPG.`
      : `Developing ${position} with ${ppg} PPG.`;

  const storyAngle = `${birthplace} prospect currently developing with ${team} in ${league}.`;

  const talkingPoints = [
    `Age: ${formatAge(player)}`,
    `Position: ${position}`,
    `Team: ${team}`,
    `League: ${league}`,
    `Birthplace: ${player.placeOfBirth || "N/A"}`,
    `Size: ${formatHeight(player)}, ${formatWeight(player)}`,
    `Shoots/Catches: ${formatShoots(player)}`,
    goalie
      ? `Goaltending: ${formatValue(savePct)} SV%, ${formatValue(player.goalieGaa)} GAA, ${formatValue(player.goalieShots)} shots faced`
      : `Production: ${player.points ?? 0} points in ${player.games ?? 0} games`,
    `Prospector Score (${goalie ? "goalie, provisional" : "skater"}): ${score ?? "Unscored"}`,
    `Recommendation: ${decision}`,
    `Intel badge: ${intelBadge}`,
  ];

  return {
    knownFor,
    storyAngle,
    talkingPoints,
  };
}

function ProspectCard({
  player,

  cardMode = "SCOUT",
  isSample = false,
  mediaMoment = "",

  showScoutIntel,
  showPodcastBrief,
  showGoogle,
  // showFamilyLink,

  showEnrich,
  onEnrich,
  enriching = false,
}) {
  const [manualFormOpen, setManualFormOpen] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [manualSaving, setManualSaving] = useState(false);
  const [savedManual, setSavedManual] = useState(null);
  const [momentState, setMomentState] = useState(null);
  const momentId = !isSample && (player?.eliteId || player?.id);
  useEffect(() => {
    if (!momentId || !localStorage.getItem("prospector-auth-token")) return;
    let cancelled = false;
    momentRequest(momentId).then(data => { if (!cancelled) setMomentState(data); }).catch(() => {});
    return () => { cancelled = true; };
  }, [momentId, player?.enrichedAt, player?.games, player?.goals, player?.assists, player?.pim]);
  const currentMoment = String(momentState?.playerId) === String(momentId) ? momentState : null;
  const [manualForm, setManualForm] = useState(() => buildManualForm(player));

  const viewedPlayerId = isSample || player?.profileVisibility ? null : player?.eliteId || player?.id;

useEffect(() => {
  if (!viewedPlayerId) return;

  trackEvent("player_profile_viewed", {
    context: String(viewedPlayerId),
  });
}, [viewedPlayerId]);

  if (!player) return null;

  const normalizedCardMode = String(cardMode || "SCOUT").toUpperCase();

  const workspaceLabels = {
    SCOUT: "Prospector",
    FAMILY: "Family Hub",
    PLAYER: "Player",
    TEAM: "Team",
    MEDIA: "Media Desk",
    FAN: "Fan Hub",
    ADMIN: "Administrator",
  };



  const canShowPodcastBrief =
    showPodcastBrief ??
    ["SCOUT", "MEDIA", "ADMIN"].includes(normalizedCardMode);

  const canShowGoogle = showGoogle ?? true;
  const canShowEnrich = showEnrich ?? true;

  // const canShowFamilyLink =
  //   showFamilyLink ?? ["FAMILY", "PLAYER"].includes(normalizedCardMode);

  // Workspace contribution permissions.
  // The Preserve Moment panel adapts based on workspace type.
  const canUpdateStats = normalizedCardMode !== "MEDIA";

  const canAddScoutNotes = ["SCOUT", "TEAM", "ADMIN"].includes(
    normalizedCardMode,
  );

  const canAddAchievements = ["PLAYER", "FAMILY"].includes(normalizedCardMode);

  const canAddMediaLinks = normalizedCardMode === "MEDIA";
  const canShowPreserveMoment = (showScoutIntel ?? true) && (
    ["SCOUT", "TEAM", "ADMIN"].includes(normalizedCardMode) && !player.profileVisibility ||
    player.canManageProfile === true
  );

  const activePlayer = {
    ...player,
    ...(savedManual || {}),
    ...(currentMoment?.totals || {}),
    ...(currentMoment?.photo ? {imageUrl:currentMoment.photo.imageUrl} : {}),
  };

  // Converts nationality name into a country code, then builds the FlagCDN image URL.
  // Example: Canada -> CA -> https://flagcdn.com/w40/ca.png
  const countryCode = getCountryCode(activePlayer.nationality);

  const flagUrl = !isSample && countryCode
    ? `https://flagcdn.com/w40/${countryCode.toLowerCase()}.png`
    : null;

  const eliteId = activePlayer.eliteId || activePlayer.id;

  

  const eliteIdPending = isEliteIdPending(activePlayer);

  const goalie = isGoalie(activePlayer);
  const assessment = getAthleteAssessment(activePlayer);
  const score = assessment.score;
  const ppg = goalie ? 0 : Number(getPPG(activePlayer)) || 0;
  const decision = goalie && score !== null ? "Goalie Review" : getProspectDecision(score);
  const goalieSave = assessment.savePercentage ?? activePlayer.goalieSavePercentage;
  const goalieSaveLabel = goalieSave == null ? "N/A" : `${Number(goalieSave).toFixed(1)}%`;
  const goalieStats = [
    ["GP", activePlayer.games], ["SV%", goalieSaveLabel],
    ["GAA", activePlayer.goalieGaa], ["W", activePlayer.goalieWins], ["SO", activePlayer.goalieShutouts],
  ];
  const goalieDetails = [...goalieStats, ["SA", activePlayer.goalieShots],
    ["SVS", activePlayer.goalieSaves], ["GA", activePlayer.goalieGoalsAgainst],
    ["L", activePlayer.goalieLosses], ["T", activePlayer.goalieTies], ["TOI", activePlayer.goalieTimeOnIce]];

  const scoutNote = isSample
    ? "With 27 assists in 42 games, watch how Mercer creates chances for his wingers."
    : goalie ? assessment.message : getScoutNote(activePlayer, score, ppg);
  const intelBadge = goalie ? (score === null ? "🧩 Unscored" : "🥅 Goalie Intel") : getIntelBadge(activePlayer, score);
  const cardXP = getCardXP(activePlayer, score, ppg);
  const dataQuality = getDataQuality(activePlayer);

  const scoreGauge = clampGauge(score);
  const productionGauge = goalie ? clampGauge(goalieSave ?? 0) : getProductionGauge(ppg);
  const qualityGauge = clampGauge(dataQuality);
  const xpLevel = getXPLevel(cardXP);

  const cardTier = getCardTier(score);
  const tierLabel = goalie && score !== null ? `${getProspectTier(score).rank} Goalie` : getTierLabel(score);

  // Builds the podcast brief once per render from the active player data.
  const podcastBrief = getPodcastBrief(
    activePlayer,
    ppg,
    score,
    decision,
    intelBadge,
  );

  // Saves manual scout intelligence back to MongoDB.
  async function handleManualSave() {
    if (!eliteId) return;

    try {
      setManualSaving(true);

      const response = await fetch(
        `${API_BASE_URL}/api/prospects/${eliteId}/manual`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("prospector-auth-token") || ""}`,
          },
          body: JSON.stringify(manualForm),
        },
      );

      if (!response.ok) {
        throw new Error("Manual scout update failed");
      }

      const data = await response.json();
      
      trackEvent("player_intel_saved", {
        card_mode: normalizedCardMode.toLowerCase(),
        resulting_tier: getCardTier(getAthleteScore(data.prospect)),
        data_quality: getDataQuality(data.prospect),
      });

      invalidateDashboardTotals();
      invalidatePlayerPreviews();
      // Save returned prospect data locally so the UI updates immediately.
      setSavedManual(data.prospect);
      setManualForm(buildManualForm(data.prospect));
      setManualFormOpen(false);
    } catch (error) {
      console.error("Unable to save manual scout data:", error);
    } finally {
      setManualSaving(false);
    }
  }

  // Placeholder for the next backend step.
  // Later this should POST to something like /api/family/players/:eliteId
  // so the athlete is permanently linked to the family/player workspace.
  // function handleFamilyLink() {
  //   console.log("Add to family:", eliteId);
  // }

  // Opens a targeted Google search for podcast research.
  // This is intentionally external for now; later it can become a Gemini/backend endpoint.
  function handlePodcastToggle() {
    const openingBrief = !briefOpen;

    setBriefOpen(openingBrief);

    if (openingBrief) {
      trackEvent("podcast_brief_opened", {
        card_mode: normalizedCardMode.toLowerCase(),
        prospect_tier: cardTier,
      });
    }
  }

  function handleStoryFinder() {
    trackEvent("external_research_clicked", {
      destination: "google",
      source: "prospect_card",
      card_mode: normalizedCardMode.toLowerCase(),
      prospect_tier: cardTier,
    });

    window.open(
      buildPlayerResearchUrl(activePlayer),
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <>
    <div className={`prospect-card hockey-card ${cardTier}`} data-moment-stats={currentMoment?.totals ? (currentMoment.reconciled ? "finalized" : "community") : undefined}>
      <div className="hockey-card-inner">
        <div className="hockey-card-ribbon">{tierLabel}</div>

        <div className="prospect-position">
          {getPositionLabel(player.position)}
        </div>

        <div className="hockey-card-photo">
          {activePlayer.imageUrl?.length > 0 ? (
            <img
              src={activePlayer.imageUrl}
              data-preserved-photo={currentMoment?.photo ? currentMoment.photo.contributorName : undefined}
              alt={activePlayer.name || "Player"}
            />
          ) : (
            <div className="hockey-card-placeholder">🏒</div>
          )}
        </div>

        <div className="hockey-card-nameplate">
          <h3>{activePlayer.name || "Unknown Player"}</h3>

          <span>
            {activePlayer.team || "Unknown Team"} •{" "}
            {activePlayer.position || "N/A"}
          </span>

          <p>{activePlayer.league || "Unknown League"}</p>
        </div>

        {activePlayer.genesisContributorName && activePlayer.genesisCreatedAt && (
          <div className="card-attribution">
            <small className="card-attribution-label">Genesis Contributor</small>
            <strong className="card-attribution-name">{activePlayer.genesisContributorName}</strong>
            <small className="card-attribution-date">{new Date(activePlayer.genesisCreatedAt).toLocaleDateString()}</small>
          </div>
        )}
        {/* Current card edition attribution */}
        {activePlayer.lastEnrichedBy && (
          <div className="card-attribution">
            <small className="card-attribution-label">
              Records Preserved By
            </small>

            <strong className="card-attribution-name">
              {activePlayer.lastEnrichedBy.workspaceName}
            </strong>

            <span className="card-attribution-role">
              {workspaceLabels[activePlayer.lastEnrichedBy.workspaceType] ||
                activePlayer.lastEnrichedBy.workspaceType}
            </span>

            <small className="card-attribution-date">
              {new Date(
                activePlayer.lastEnrichedBy.enrichedAt,
              ).toLocaleDateString()}
            </small>
          </div>
        )}
        <div className={`hockey-card-score ${getScoreClass(score)}`} title={assessment.message}>
          <span>Prospector Score</span>
          <strong>{score ?? "N/A"}</strong>
        </div>

        <div className="hockey-card-meta">
          <span>
            {flagUrl && (
              <img
                src={flagUrl}
                alt={`${activePlayer.nationality} flag`}
                className="country-flag"
              />
            )}
            {formatValue(activePlayer.nationality, "N/A")}
          </span>

          <span>Age {formatAge(activePlayer)}</span>
          <span>{formatHeight(activePlayer)}</span>
          <span>{formatWeight(activePlayer)}</span>
        </div>

        {goalie ? (
          <div className="hockey-card-stats">
            {goalieStats.map(([label, value]) => (
              <div key={label}><span>{label}</span><strong>{formatValue(value)}</strong></div>
            ))}
          </div>
        ) : (
        <div className="hockey-card-stats">
          <div>
            <span>GP</span>
            <strong>{activePlayer.games ?? 0}</strong>
          </div>

          <div>
            <span>G</span>
            <strong>{activePlayer.goals ?? 0}</strong>
          </div>

          <div>
            <span>A</span>
            <strong>{activePlayer.assists ?? 0}</strong>
          </div>

          <div>
            <span>PTS</span>
            <strong>{activePlayer.points ?? 0}</strong>
          </div>

          <div>
            <span>PPG</span>
            <strong>{getPPG(activePlayer)}</strong>
          </div>
        </div>
        )}

        {currentMoment?.totals && <small className="moment-card-credit">{currentMoment.reconciled ? "Player/guardian final season totals" : "Community-preserved season totals"}</small>}
        {currentMoment?.games?.length > 0 && <small className="moment-card-credit">Latest game preserved by {currentMoment.games[0].contributorName} · {currentMoment.games[0].date}</small>}
        <div className="hockey-card-badges">
          <span>{intelBadge}</span>
          <span>{decision}</span>
          <span>{activePlayer.enriched ? "Verified Intel" : "Basic File"}</span>
        </div>

        <div className="scout-note hockey-card-note">
          <span>Scout Recommendation</span>
          <p>{scoutNote}</p>
        </div>

        {currentMoment && <PreserveMoment key={String(momentId)+":"+mediaMoment} id={momentId} state={currentMoment} setState={setMomentState} mediaMoment={mediaMoment} />}
        {/* SCOUT / TEAM / ADMIN only: manual scouting controls. */}
        {canShowPreserveMoment && (
          <button
            className="intel-button"
            type="button"
            onClick={() => setManualFormOpen((open) => !open)}
          >
            {manualFormOpen ? "Close Profile Details" : "Edit Profile Details"}
          </button>
        )}

        {/* FAMILY / PLAYER: preserve this athlete in the workspace */}
        {/* {canShowFamilyLink && (
          <button
            className="intel-button"
            type="button"
            onClick={handleFamilyLink}
          >
            Preserve Moment
          </button>
        )} */}

        {/* All roles by default: card enrichment / edition update. */}
        {canShowEnrich && (
          <button
            className="intel-button"
            type="button"
            onClick={onEnrich}
            disabled={eliteIdPending || enriching || !onEnrich}
            title={
              eliteIdPending
                ? "An official profile ID is required before this record can be preserved."
                : "Preserve the latest official source record."
            }
          >
            {eliteIdPending
              ? "Preserve Official Record - Profile ID Required"
              : enriching
                ? "Preserving..."
                : "Preserve Official Record"}
          </button>
        )}

        {canShowEnrich && eliteIdPending && (
          <a
            className="intel-button"
            href="https://help.eliteprospects.com/help/add-a-player-staff-to-elite-prospects"
            target="_blank"
            rel="noreferrer"
          >
            Apply for Official Profile
          </a>
        )}

        {/* SCOUT / MEDIA / ADMIN only: podcast talking-point brief. */}
        {canShowPodcastBrief && (
          <button
            className="story-button"
            type="button"
            onClick={handlePodcastToggle}
          >
            🎙 {briefOpen ? "Close Podcast Brief" : "Podcast Brief"}
          </button>
        )}

        {/* All roles by default: external research stays available. */}
        {canShowGoogle && (
          <button
            className="story-button"
            type="button"
            onClick={handleStoryFinder}
          >
            🔍 Research Online
          </button>
        )}
      </div>

      {canShowPodcastBrief && briefOpen && (
        <div className="podcast-brief-panel">
          <span className="podcast-brief-title">🎙 Podcast Brief</span>

          <h4>{activePlayer.name || "Unknown Player"}</h4>

          <p className="podcast-brief-subtitle">
            {activePlayer.position || "N/A"} •{" "}
            {activePlayer.team || "Unknown Team"} •{" "}
            {activePlayer.league || "Unknown League"}
          </p>

          <div className="podcast-brief-grid">
            <div>
              <span>Age</span>
              <strong>{formatAge(activePlayer)}</strong>
            </div>

            <div>
              <span>Height</span>
              <strong>{formatHeight(activePlayer)}</strong>
            </div>

            <div>
              <span>Weight</span>
              <strong>{formatWeight(activePlayer)}</strong>
            </div>

            <div>
              <span>Shoots</span>
              <strong>{formatShoots(activePlayer)}</strong>
            </div>

            <div>
              <span>Birthplace</span>
              <strong>{activePlayer.placeOfBirth || "N/A"}</strong>
            </div>

            <div>
              <span>Nationality</span>
              <strong>{activePlayer.nationality || "N/A"}</strong>
            </div>
          </div>

          <div className="podcast-brief-section">
            <strong>Known For</strong>
            <p>{podcastBrief.knownFor}</p>
          </div>

          <div className="podcast-brief-section">
            <strong>Story Angle</strong>
            <p>{podcastBrief.storyAngle}</p>
          </div>

          <div className="podcast-brief-section">
            <strong>Talking Points</strong>
            <ul>
              {podcastBrief.talkingPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <details className="hockey-card-details" open>
        <summary>Full Scouting File</summary>

        <div className="prospect-footer">
          <span className="status-pill">{decision}</span>

          <span className="upside-pill">
            {activePlayer.enriched ? "Enriched" : "Basic"} Profile
          </span>

          <span className="upside-pill">
            {goalie ? "Goalie Model" : ppg >= 1 ? "High Production" : "Developing"}
          </span>
        </div>

        <div className="prospect-stats">
          <div>
            <span>Intel Badge</span>
            <strong>{intelBadge}</strong>
          </div>

          <div>
            <span>Card XP</span>
            <strong>+{cardXP}</strong>
          </div>

          <div>
            <span>Data Quality</span>
            <strong>{dataQuality}%</strong>
          </div>

          <div>
            <span>Signal</span>
            <strong>{goalie ? "Save Performance" : ppg >= 1 ? "Production" : "Tracking"}</strong>
          </div>

          <div>
            <span>Review Path</span>
            <strong>{decision}</strong>
          </div>
        </div>

        {goalie ? (
          <div className="prospect-stats">
            {goalieDetails.map(([label, value]) => (
              <div key={label}><span>{label}</span><strong>{formatValue(value)}</strong></div>
            ))}
          </div>
        ) : (
        <div className="prospect-stats">
          <div>
            <span>GP</span>
            <strong>{activePlayer.games ?? 0}</strong>
          </div>

          <div>
            <span>G</span>
            <strong>{activePlayer.goals ?? 0}</strong>
          </div>

          <div>
            <span>A</span>
            <strong>{activePlayer.assists ?? 0}</strong>
          </div>

          <div>
            <span>PTS</span>
            <strong>{activePlayer.points ?? 0}</strong>
          </div>

          <div>
            <span>PPG</span>
            <strong>{getPPG(activePlayer)}</strong>
          </div>

          <div>
            <span>PIM</span>
            <strong>{activePlayer.pim ?? 0}</strong>
          </div>
        </div>
        )}

        <div className="prospect-stats">
          <div>
            <span>Height</span>
            <strong>{formatHeight(activePlayer)}</strong>
          </div>

          <div>
            <span>Weight</span>
            <strong>{formatWeight(activePlayer)}</strong>
          </div>

          <div>
            <span>Shoots</span>
            <strong>{formatShoots(activePlayer)}</strong>
          </div>

          <div>
            <span>Plus/Minus</span>
            <strong>{formatPlusMinus(activePlayer)}</strong>
          </div>
        </div>

        <div className="prospect-stats">
          <div>
            <span>Birthplace</span>
            <strong>{activePlayer.placeOfBirth || "N/A"}</strong>
          </div>

          <div>
            <span>Birth Year</span>
            <strong>{formatBirthYear(activePlayer)}</strong>
          </div>

          <div>
            <span>DOB</span>
            <strong>{formatDateOfBirth(activePlayer)}</strong>
          </div>

          <div>
            <span>Age</span>
            <strong>{formatAge(activePlayer)}</strong>
          </div>
        </div>

        <div className="prospect-stats">
          <div>
            <span>Season</span>
            <strong>{activePlayer.season || "N/A"}</strong>
          </div>

          <div>
            <span>League Level</span>
            <strong>{activePlayer.leagueLevel || "N/A"}</strong>
          </div>

          <div>
            <span>League Type</span>
            <strong>{activePlayer.leagueType || "N/A"}</strong>
          </div>

          <div>
            <span>Team Country</span>
            <strong>{activePlayer.teamCountry || "N/A"}</strong>
          </div>
        </div>

        <div className="prospect-stats">
          <div>
            <span>Game Status</span>
            <strong>{activePlayer.gameStatus || "N/A"}</strong>
          </div>

          <div>
            <span>Jersey</span>
            <strong>{formatJersey(activePlayer)}</strong>
          </div>

          <div>
            <span>Official Profile ID</span>
            <strong>
              {isSample ? "N/A" : eliteIdPending
                ? "Pending"
                : activePlayer.eliteId || activePlayer.id || "N/A"}
            </strong>
          </div>

          <div>
            <span>Source</span>
            <strong>
              {isSample ? "Sample" : eliteIdPending
                ? "Prospector"
                : activePlayer.source === "elite_prospects"
                  ? "External data"
                  : "CSV"}
            </strong>
          </div>
        </div>

        <div className="scout-note">
          <span>Scout Recommendation</span>
          <p>{scoutNote}</p>
        </div>

        <div className="prospect-footer">
          <span className="status-pill">{activePlayer.status || "Watch"}</span>

          <span className="upside-pill">
            {activePlayer.upside || "Medium"} Upside
          </span>
        </div>

        <div className="hockey-gauge-grid">
          <div className="hockey-gauge-card">
            <div className="radial-gauge" style={{ "--value": scoreGauge }}>
              <span>{score === null ? "N/A" : scoreGauge}</span>
            </div>

            <strong title={assessment.version}>{goalie ? "Goalie Score (Beta)" : "Prospector Score"}</strong>
            <small title={assessment.message}>{decision}{score !== null ? ` · ${Math.round(assessment.confidence * 100)}% sample` : ""}</small>
          </div>

          <div className="hockey-gauge-card">
            <div
              className="radial-gauge"
              style={{ "--value": productionGauge }}
            >
              <span>{goalie ? goalieSaveLabel : `${productionGauge}%`}</span>
            </div>

            <strong>{goalie ? "Save Percentage" : "Production"}</strong>
            <small>{goalie ? `${formatValue(activePlayer.goalieShots)} shots faced` : `${getPPG(activePlayer)} PPG`}</small>
          </div>

          <div className="hockey-gauge-card">
            <div className="radial-gauge" style={{ "--value": qualityGauge }}>
              <span>{qualityGauge}%</span>
            </div>

            <strong>Intel Quality</strong>
            <small>
              {isSample ? "Sample data" : activePlayer.enriched ? "Verified Intel" : "Needs enrich"}
            </small>
          </div>

          <div className="hockey-gauge-card">
            <div
              className="radial-gauge"
              style={{ "--value": clampGauge(cardXP) }}
            >
              <span>{cardXP}</span>
            </div>

            <strong>Scout XP</strong>
            <small>{xpLevel}</small>
          </div>
        </div>
      </details>

      {canShowPreserveMoment && manualFormOpen && (
        <div className="scout-intel-panel">
          <span className="scout-intel-title">Edit Profile Details</span>

          {canUpdateStats && (
            <>
              <div className="scout-intel-grid">
                <input
                  className="scout-input"
                  placeholder="Height, e.g. 6 ft 1 in"
                  value={manualForm.manualHeight}
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      manualHeight: event.target.value,
                    }))
                  }
                />

                <input
                  className="scout-input"
                  placeholder="Weight, e.g. 180 lb"
                  value={manualForm.manualWeight}
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      manualWeight: event.target.value,
                    }))
                  }
                />

                <input
                  className="scout-input"
                  placeholder="Shoots, e.g. Left"
                  value={manualForm.manualShoots}
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      manualShoots: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="scout-intel-grid">
                <input
                  className="scout-input"
                  placeholder="Birth year, e.g. 2007"
                  value={manualForm.manualBirthYear}
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      manualBirthYear: event.target.value,
                    }))
                  }
                />

                <input
                  className="scout-input"
                  placeholder="DOB, e.g. 2007-04-12"
                  value={manualForm.manualDateOfBirth}
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      manualDateOfBirth: event.target.value,
                    }))
                  }
                />

                <input
                  className="scout-input"
                  placeholder="Age, e.g. 18"
                  value={manualForm.manualAge}
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      manualAge: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="scout-intel-grid">
                <input
                  className="scout-input"
                  placeholder="Plus/minus, e.g. +8"
                  value={manualForm.manualPlusMinus}
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      manualPlusMinus: event.target.value,
                    }))
                  }
                />

                <input
                  className="scout-input"
                  placeholder="Jersey, e.g. 2"
                  value={manualForm.manualJerseyNumber}
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      manualJerseyNumber: event.target.value,
                    }))
                  }
                />
              </div>
            </>
          )}

          {(canAddScoutNotes || canAddAchievements || canAddMediaLinks) && (
            <textarea
              className="scout-textarea"
              placeholder={
                canAddScoutNotes
                  ? "Private scouting observations..."
                  : canAddAchievements
                    ? "Achievements, milestones, awards..."
                    : "Approved media links or image URLs..."
              }
              value={manualForm.manualNotes}
              onChange={(event) =>
                setManualForm((current) => ({
                  ...current,
                  manualNotes: event.target.value,
                }))
              }
              rows={4}
            />
          )}

          <button
            className="scout-save-button"
            type="button"
            onClick={handleManualSave}
            disabled={manualSaving}
          >
            {manualSaving ? "Preserving..." : "Preserve Moment"}
          </button>
        </div>
      )}

      {activePlayer.manualNotes && (
        <div className="scout-note">
          <span>
            {canAddScoutNotes && "Scout Notes ⭐"}
            {canAddAchievements && "Achievements ⭐"}
            {canAddMediaLinks && "Media References ⭐"}
          </span>
          <p>{activePlayer.manualNotes}</p>
        </div>
      )}
    </div>
    {!isSample && !activePlayer.profileVisibility && /^\d{1,20}$/.test(String(eliteId ?? "")) && (
      <ProspectNetworkPanel key={String(eliteId)} athleteId={String(eliteId)} />
    )}
    </>
  );
}

export default ProspectCard;
