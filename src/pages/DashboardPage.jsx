import "./DashboardRink.css";
import { getCardPreview, getFreshCard, saveCardPreview, invalidatePlayerPreviews } from "../lib/returnPreview";
import EditorialWorkspaceHeader from "../components/EditorialWorkspaceHeader";
import { getCountryCode } from "../lib/countryFlags";
import {
  cachedTotals,
  dashboardTotals,
  previousPlayer,
  rememberPlayer,
  sharedRead,
} from "../lib/dashboardSession";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import StatCard from "../components/StatCard";
import ProspectCard from "../components/ProspectCard";
import ProspectCharts from "../components/ProspectCharts";

import { getProspectScore, getPPG, getProspectDecision, isHiddenGem, SCORE_POLICY, PROSPECT_SCORE_VERSION } from "../lib/prospectScoring";
import { getAthleteScore, isGoalie } from "../lib/goalieScoring";
import { getScoutXP, getScoutLevel } from "../lib/gamification";
import { getWorkspaceDescription } from "../lib/workspaceBranding";
import { trackEvent } from "../lib/analytics";

import WorldProspectMap from "../components/WorldProspectMap";
import { publishPlayerCard } from "../lib/publisher";
import { useAuth } from "../hooks/useAuth";

import {
  loadProspectById,
  searchProspects,
  enrichProspectById,
  loadProspectStats,
  loadNationalityStats,
  loadPositionStats,
  loadPipelineSummary, // <-- add this
} from "../lib/liveProspects";

const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5050";

function getDatabaseMilestone(total) {
  if (!total) return "Building Dataset";
  if (total >= 100000) return "Global Pro Network";
  if (total >= 70000) return "Elite Global Board";
  if (total >= 50000) return "Major Scout Database";
  return "Prospect Builder";
}

function getPipelineHealth(coveragePercent) {
  if (coveragePercent >= 80) return "Game Ready";
  if (coveragePercent >= 50) return "Strong Board";
  if (coveragePercent >= 25) return "Building Intel";
  return "Needs More Enrichment";
}

function DashboardPage({ prospects = [] }) {
  const { user, token } = useAuth();
  const isAdmin =
    user?.isAdmin === true ||
    String(user?.platformRole || user?.role || "").toUpperCase() === "ADMIN";

  const owner = String(user?._id || user?.id || "");
  const [initial] = useState(cachedTotals);
  const [statsBusy, setStatsBusy] = useState(false);
  const [updated, setUpdated] = useState(initial?.time);
  const [detailError, setDetailError] = useState(false);
  const [retry, setRetry] = useState(0);
  const statsVersion = useRef(0);
  const searchVersion = useRef(0);
  const detailVersion = useRef(0);
  const workspaceName =
    user?.workspaceName?.trim() || `${user?.name || "Scout"}'s Prospector`;
  const [selectedPlayerId, setSelectedPlayerId] = useState(() =>
    previousPlayer(owner),
  );
  const [selectedPlayerDetail, setSelectedPlayerDetail] = useState(() =>
    getFreshCard(owner, token, selectedPlayerId),
  );
  const [returnCard, setReturnCard] = useState(() =>
    getCardPreview(owner, token, selectedPlayerId),
  );
  const [detailLoading, setDetailLoading] = useState(false);

  const [dbStats, setDbStats] = useState(initial?.stats ?? null);
  const [statsError, setStatsError] = useState(false);

  const [nationalityStats, setNationalityStats] = useState(
    initial?.countries ?? [],
  );
  const [positionStats, setPositionStats] = useState(initial?.positions ?? []);

  const [searchTerm, setSearchTerm] = useState("");
  const [activeSearchTerm, setActiveSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchPage, setSearchPage] = useState(1);
  const [searchTotal, setSearchTotal] = useState(0);

  const [manualEliteId, setManualEliteId] = useState("");

  const [hasSearched, setHasSearched] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [enrichLoading, setEnrichLoading] = useState(false);

  const [showScoutNotes, setShowScoutNotes] = useState(false);
  const [scoutNotes, setScoutNotes] = useState("");
  const [scoutNoteStatus, setScoutNoteStatus] = useState("watch");
  const [loadedNoteEliteId, setLoadedNoteEliteId] = useState("");
  const [scoutNoteSaving, setScoutNoteSaving] = useState(false);
  const [scoutNoteMessage, setScoutNoteMessage] = useState("");
  const [scoutNoteError, setScoutNoteError] = useState("");

  const [pipelineSummary, setPipelineSummary] = useState(
    initial?.pipeline ?? null,
  );

  const selectableProspects = hasSearched ? searchResults : prospects;
  const totalSearchPages = searchTotal ? Math.ceil(searchTotal / 100) : 1;

  const dbPlayerCount = dbStats?.total ?? null;
  const playerCountDisplay =
    statsError && !updated ? "Unavailable" : (dbPlayerCount ?? "Loading...");

  const loadedPlayerCount = prospects.length;
  const searchResultCount = searchResults.length;

  const selectedPlayer = selectableProspects.find(
    (player) =>
      String(player.eliteId || player.id) === String(selectedPlayerId),
  );

  const showingReturnCard = !selectedPlayerDetail && Boolean(returnCard);
  const displayPlayer = selectedPlayerDetail || returnCard || selectedPlayer;
  const nationality = String(displayPlayer?.nationality || "").trim();
  const flagCode =
    getCountryCode(nationality) ||
    { "United States": "US", CAN: "CA", SWE: "SE", FIN: "FI", GER: "DE" }[
      nationality
    ] ||
    (/^[a-z]{2}$/i.test(nationality) ? nationality : "");
  const selectedNoteEliteId = String(
    displayPlayer?.eliteId || displayPlayer?.id || "",
  );

  const scoutXP = getScoutXP(prospects);
  const scoutLevel = getScoutLevel(scoutXP);

  const intelligence = useMemo(() => {
    const result = {
      scoredProspects: [],
      inviteNow: [],
      watchClosely: [],
      needsData: [],
      hiddenGems: [],
      topProspect: null,
      enrichedCount: 0,
      coveragePercent: 0,
    };

    prospects.forEach((player) => {
      const score = getProspectScore(player);
      const ppg = Number(getPPG(player)) || 0;

      const scoredPlayer = {
        ...player,
        scoutScore: score,
        scoutPPG: ppg,
      };

      const decision = getProspectDecision(score);
      if (score !== null) result.scoredProspects.push(scoredPlayer);

      if (decision === "Invite Now") {
        result.inviteNow.push(scoredPlayer);
      } else if (decision === "Watch Closely") {
        result.watchClosely.push(scoredPlayer);
      } else if (score === null) {
        result.needsData.push(scoredPlayer);
      }

      if (isHiddenGem(score, player)) {
        result.hiddenGems.push(scoredPlayer);
      }

      if (player.enriched) {
        result.enrichedCount += 1;
      }

      if (score !== null && (!result.topProspect || score > result.topProspect.scoutScore)) {
        result.topProspect = scoredPlayer;
      }
    });

    result.coveragePercent = loadedPlayerCount
      ? Math.round((result.enrichedCount / loadedPlayerCount) * 100)
      : 0;

    return result;
  }, [prospects, loadedPlayerCount]);

  const positionSummary = useMemo(() => {
    const summary = {
      Forwards: 0,
      Defensemen: 0,
      Goalies: 0,
    };

    positionStats.forEach((item) => {
      const pos = String(item.position || "").toUpperCase();

      if (
        pos === "C" ||
        pos === "LW" ||
        pos === "RW" ||
        pos === "F" ||
        pos.includes("FORWARD")
      ) {
        summary.Forwards += item.count;
      } else if (
        pos === "D" ||
        pos === "LD" ||
        pos === "RD" ||
        pos.includes("DEFENSE")
      ) {
        summary.Defensemen += item.count;
      } else if (pos === "G" || pos === "GÖ" || pos.includes("GOAL")) {
        summary.Goalies += item.count;
      }
    });

    return summary;
  }, [positionStats]);

  const dbEnriched = dbStats?.enriched ?? 0;
  const dbCountries = dbStats?.countries ?? "Loading...";
  const dbDuplicates = dbStats?.duplicateCount ?? 0;

  const dbCoveragePercent =
    dbPlayerCount && dbEnriched
      ? Math.round((dbEnriched / dbPlayerCount) * 100)
      : 0;

  const decisionMessage =
    dbPlayerCount && dbPlayerCount >= 70000
      ? `${dbPlayerCount.toLocaleString()} prospects are now in the global scouting database.`
      : "The Prospector connects global player discovery with hockey intelligence.";

  const missionMessage =
    intelligence.hiddenGems.length > 0
      ? `${intelligence.hiddenGems.length} possible hidden gems are worth a second look.`
      : "Search, enrich, and add scout intel to turn the database into a decision board.";

  const databaseMilestone = getDatabaseMilestone(dbPlayerCount);
  const pipelineHealth = getPipelineHealth(dbCoveragePercent);

  const globalProgress = dbPlayerCount
    ? Math.min(Math.round((dbPlayerCount / 250000) * 100), 100)
    : 0;

  const loadStats = useCallback(async (refresh = false) => {
    const version = ++statsVersion.current;
    setStatsBusy(true);
    try {
      const data = await dashboardTotals(
        [
          loadNationalityStats,
          loadPositionStats,
          loadProspectStats,
          loadPipelineSummary,
        ],
        refresh,
      );
      if (version !== statsVersion.current) return;
      setNationalityStats(data.countries);
      setPositionStats(data.positions);
      setDbStats(data.stats);
      setPipelineSummary(data.pipeline);
      setUpdated(data.time);
      setStatsError(false);
    } catch {
      if (version === statsVersion.current) setStatsError(true);
    } finally {
      if (version === statsVersion.current) setStatsBusy(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
    return () => {
      statsVersion.current++;
      searchVersion.current++;
      detailVersion.current++;
    };
  }, [loadStats]);

  function choosePlayer(id) {
    if (id && id === selectedPlayerId && !selectedPlayerDetail)
      setRetry((n) => n + 1);
    detailVersion.current++;
    setSelectedPlayerDetail(getFreshCard(owner, token, id));
    setReturnCard(getCardPreview(owner, token, id));
    setDetailError(false);
    setSelectedPlayerId(id);
    setShowScoutNotes(false);
    setLoadedNoteEliteId("");
    rememberPlayer(owner, id);
  }

  async function handleSearch(page = 1, termOverride = null) {
    if (enrichLoading) return;
    const version = ++searchVersion.current;
    const cleanSearch = String(termOverride ?? searchTerm).trim();

    console.log("DASHBOARD SEARCH:", {
      cleanSearch,
      searchTerm,
      termOverride,
      page,
    });

    if (!cleanSearch) {
      setSearchLoading(false);
      setHasSearched(false);
      setSearchResults([]);
      setSearchTotal(0);
      setSearchPage(1);
      setActiveSearchTerm("");
      choosePlayer("");
      return;
    }

    try {
      setSearchLoading(true);
      setSearchError("");

      if (page === 1) {
        trackEvent("player_search", {
          card_mode: "scout",
        });
      }
      setHasSearched(true);
      choosePlayer("");

      const data = await searchProspects(cleanSearch, 100, page, "name");
      if (version !== searchVersion.current) return;
      const players = (data.players || []).map((player) => ({
        ...player,
        scoutScore: getProspectScore(player),
      }));

      setSearchResults(players);
      setSearchTotal(data.total || 0);
      setSearchPage(data.page || page);
      setActiveSearchTerm(cleanSearch);

      // If search finds exactly one prospect, open the card automatically.
      if (players.length === 1) {
        const player = players[0];
        const playerId = String(player.eliteId || player.id || "");

        choosePlayer(playerId);
      }
    } catch (error) {
      if (version !== searchVersion.current) return;
      console.error("Unable to search prospects:", error);

      setSearchResults([]);
      setSearchTotal(0);
      choosePlayer("");
      setSearchError("Search unavailable. Check API connection.");
    } finally {
      if (version === searchVersion.current) setSearchLoading(false);
    }
  }
  async function handleEnrich() {
    if (!selectedPlayerId || detailLoading || enrichLoading) return;
    const version = ++detailVersion.current;
    try {
      setEnrichLoading(true);

      invalidatePlayerPreviews();
      await enrichProspectById(selectedPlayerId, token);

      const detail = await loadProspectById(selectedPlayerId);
      if (version === detailVersion.current) {
        saveCardPreview(owner, token, detail);
        setSelectedPlayerDetail(detail);
      }

      trackEvent("player_enriched", {
        card_mode: "scout",
        resulting_score: getProspectScore(detail),
        enrichment_method: "official_record",
      });

      await loadStats(true);
    } catch (error) {
      console.error("Unable to enrich player:", error);
    } finally {
      setEnrichLoading(false);
    }
  }

  async function handleImportByEliteId() {
    const cleanId = manualEliteId.trim();

    if (!cleanId || searchLoading || enrichLoading) return;
    const version = ++searchVersion.current;

    try {
      setEnrichLoading(true);
      setSearchError("");
      choosePlayer("");

      invalidatePlayerPreviews();
      await enrichProspectById(cleanId, token);

      const detail = await loadProspectById(cleanId);

      if (version !== searchVersion.current) return;
      rememberPlayer(owner, cleanId);
      setSelectedPlayerId(cleanId);
      saveCardPreview(owner, token, detail);
      setSelectedPlayerDetail(detail);

      trackEvent("player_enriched", {
        card_mode: "scout",
        resulting_score: getProspectScore(detail),
        enrichment_method: "elite_id_import",
      });

      setHasSearched(true);
      setSearchResults([
        {
          ...detail,
          scoutScore: getProspectScore(detail),
        },
      ]);
      setSearchTotal(1);
      setSearchPage(1);
      setActiveSearchTerm(`Elite ID ${cleanId}`);

      await loadStats(true);

      setManualEliteId("");
    } catch (error) {
      console.error("Unable to import Elite player:", error);
      setSearchError("Could not import that Elite Prospects ID.");
    } finally {
      setEnrichLoading(false);
    }
  }

  useEffect(() => {
    if (!selectedPlayerId || selectedPlayerDetail) {
      setDetailLoading(false);
      return;
    }
    const version = ++detailVersion.current;
    setDetailLoading(true);
    setDetailError(false);
    sharedRead("player:" + owner + ":" + token + ":" + selectedPlayerId, () =>
      loadProspectById(selectedPlayerId),
    )
      .then((detail) => {
        if (version !== detailVersion.current) return;
        if (!detail) throw new Error("Player unavailable");
        saveCardPreview(owner, token, detail);
        setSelectedPlayerDetail(detail);
        setReturnCard(null);
      })
      .catch(() => {
        if (version === detailVersion.current) {
          saveCardPreview(owner, token, null);
          setReturnCard(null);
          setDetailError(true);
        }
      })
      .finally(() => {
        if (version === detailVersion.current) setDetailLoading(false);
      });
    return () => {
      detailVersion.current++;
    };
  }, [owner, token, selectedPlayerId, selectedPlayerDetail, retry]);

  useEffect(() => {
    if (
      !showScoutNotes ||
      !selectedNoteEliteId ||
      !token ||
      loadedNoteEliteId === selectedNoteEliteId
    )
      return undefined;

    const controller = new AbortController();

    fetch(
      `${API_URL}/api/scout-notes/${encodeURIComponent(selectedNoteEliteId)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      },
    )
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.error || "Could not load Scout notes.");
        }

        return data;
      })
      .then((data) => {
        const note = data.note;

        setScoutNotes(note?.notes || "");
        setScoutNoteStatus(note?.status || "watch");
        setScoutNoteMessage("");
        setScoutNoteError("");
        setLoadedNoteEliteId(selectedNoteEliteId);
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setScoutNotes("");
          setScoutNoteStatus("watch");
          setScoutNoteError(
            error instanceof TypeError
              ? "We could not reach the Scout notes service."
              : error.message || "Could not load Scout notes.",
          );
          setLoadedNoteEliteId(selectedNoteEliteId);
        }
      });

    return () => {
      controller.abort();
    };
  }, [selectedNoteEliteId, token, showScoutNotes, loadedNoteEliteId]);

  async function handleSaveScoutNote() {
    if (!selectedNoteEliteId || !displayPlayer) return;

    try {
      setScoutNoteSaving(true);
      setScoutNoteMessage("");
      setScoutNoteError("");

      const response = await fetch(
        `${API_URL}/api/scout-notes/${encodeURIComponent(selectedNoteEliteId)}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            playerName: displayPlayer.name || "Unknown Player",
            notes: scoutNotes,
            status: scoutNoteStatus,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Could not save Scout note.");
      }

      setScoutNotes(data.note?.notes || "");
      setScoutNoteStatus(data.note?.status || "watch");
      setScoutNoteMessage("Scout note saved.");
    } catch (error) {
      setScoutNoteError(
        error instanceof TypeError
          ? "We could not reach the Scout notes service."
          : error.message || "Could not save Scout note.",
      );
    } finally {
      setScoutNoteSaving(false);
    }
  }

  async function handleDeleteScoutNote() {
    if (!selectedNoteEliteId) return;

    const confirmed = window.confirm(
      "Delete your private Scout note for this player?",
    );

    if (!confirmed) return;

    try {
      setScoutNoteSaving(true);
      setScoutNoteMessage("");
      setScoutNoteError("");

      const response = await fetch(
        `${API_URL}/api/scout-notes/${encodeURIComponent(selectedNoteEliteId)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Could not delete Scout note.");
      }

      setScoutNotes("");
      setScoutNoteStatus("watch");
      setScoutNoteMessage("Scout note deleted.");
    } catch (error) {
      setScoutNoteError(
        error instanceof TypeError
          ? "We could not reach the Scout notes service."
          : error.message || "Could not delete Scout note.",
      );
    } finally {
      setScoutNoteSaving(false);
    }
  }

  return (
    <main className="app-shell rink-dashboard editorial-dashboard">
      <div className="rink-overview">
        <EditorialWorkspaceHeader role="SCOUT" workspaceName={workspaceName} />

        <div className="rink-numbers">
          <div className="rink-update">
            <span role="status">
              {statsBusy
                ? "Updating totals…"
                : statsError
                  ? "Could not refresh totals."
                  : updated
                    ? "Totals updated " +
                      new Date(updated).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : ""}
            </span>
            <button
              type="button"
              disabled={statsBusy}
              onClick={() => loadStats(true)}
            >
              Refresh totals
            </button>
          </div>
          <section className="stats-grid">
            <StatCard label="Global Prospects" value={playerCountDisplay} />
            <StatCard
              label="Countries"
              value={statsError && !updated ? "Unavailable" : dbCountries}
            />
            <StatCard
              label="DB Enriched"
              value={statsError && !updated ? "Unavailable" : dbEnriched}
            />
            <StatCard label="Loaded List" value={loadedPlayerCount} />
            <StatCard label="Search Results" value={searchResultCount} />
          </section>
        </div>
      </div>

      {isAdmin && (
        <section className="dashboard-card">
          <div className="section-header">
            <div>
              <p className="eyebrow">Admin Operations</p>
              <h2>Player Claim Approvals</h2>
              <p>
                Review new player-profile requests, verify existing-player
                claims, and approve or reject access.
              </p>
            </div>

            <Link className="button-link" to="/admin/claims">
              Review Player Claims
            </Link>
          </div>
        </section>
      )}

      <section id="editorial-player-search" className="dashboard-card player-selector-card">
        <div className="section-header">
          <h2>Find a prospect</h2>

          <p>
            Search the database, select a prospect, enrich the profile, or
            import a missing player directly by Elite Prospects ID.
          </p>
        </div>

        <div className="search-row">
          <input
            className="scout-input"
            placeholder="Search by name, country, team, or position..."
            disabled={enrichLoading || searchLoading}
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleSearch(1);
              }
            }}
          />

          <button
            className="button-link"
            type="button"
            disabled={enrichLoading || searchLoading}
            onClick={() => handleSearch(1)}
          >
            Find Prospect
          </button>
        </div>

        <div className="search-row">
          <input
            className="scout-input"
            disabled={enrichLoading || searchLoading}
            placeholder="Import by Elite ID, e.g. 201473..."
            value={manualEliteId}
            onChange={(event) => setManualEliteId(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleImportByEliteId();
              }
            }}
          />

          <button
            className="button-link"
            type="button"
            onClick={handleImportByEliteId}
            disabled={enrichLoading || searchLoading}
          >
            {enrichLoading ? "Importing..." : "Import Elite ID"}
          </button>
        </div>

        {searchLoading && <p className="muted">Searching database...</p>}

        {searchError && <p className="error-text">{searchError}</p>}

        {hasSearched && !searchLoading && (
          <p className="muted">
            Showing {searchResults.length} of {searchTotal.toLocaleString()}{" "}
            result{searchTotal === 1 ? "" : "s"} for "{activeSearchTerm}".
          </p>
        )}

        {hasSearched && !searchLoading && searchTotal > 100 && (
          <div className="pagination-row">
            <button
              className="button-link"
              type="button"
              disabled={searchPage <= 1}
              onClick={() => handleSearch(searchPage - 1, activeSearchTerm)}
            >
              ◀ Previous 100
            </button>

            <span className="muted">
              Page {searchPage} of {totalSearchPages}
            </span>

            <button
              className="button-link"
              type="button"
              disabled={searchPage >= totalSearchPages}
              onClick={() => handleSearch(searchPage + 1, activeSearchTerm)}
            >
              Next 100 ▶
            </button>
          </div>
        )}

        {/* Only show the selector when there is more than one result */}
        {selectableProspects.length > 1 && (
          <select
            className="scout-input"
            value={selectedPlayerId}
            disabled={enrichLoading || searchLoading}
            onChange={(event) => choosePlayer(event.target.value)}
          >
            {selectedPlayerId && !selectedPlayer && (
              <option value={selectedPlayerId}>
                {displayPlayer?.name || "Selected prospect"}
              </option>
            )}
            <option value="">Choose a prospect...</option>

            {selectableProspects.map((player) => {
              const playerId = player.eliteId || player.id;
              const score = getAthleteScore(player);

              return (
                <option key={playerId} value={String(playerId)}>
                  #{playerId} — {player.name || "Unknown Player"} — Score{" "}
                  {score ?? "N/A"}{isGoalie(player) ? " (G)" : ""} — {player.nationality || "Nationality unavailable"} —{" "}
                  {player.position || "N/A"}
                </option>
              );
            })}
          </select>
        )}
      </section>

      {detailLoading && !showingReturnCard && (
        <section className="dashboard-card">
          <p>Loading player details…</p>
        </section>
      )}

      {detailError && (
        <div role="alert" className="rink-update">
          Player details unavailable.
          <button type="button" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      )}
      {selectedPlayerId && (
        <div className="rink-update">
          <button
            type="button"
            disabled={enrichLoading}
            onClick={() => choosePlayer("")}
          >
            Clear selection
          </button>
        </div>
      )}
      {displayPlayer && (
        <section className="selected-player-stage">
          <div className="hockey-card-toolbar">
            <div>
              <p className="eyebrow">Selected Prospect</p>
              <h2 className="rink-player-title">
                {flagCode && /^[a-z]{2}$/i.test(flagCode) && (
                  <img
                    key={flagCode}
                    alt=""
                    width="48"
                    height="32"
                    src={`https://flagcdn.com/w80/${flagCode.toLowerCase()}.png`}
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                  />
                )}
                {displayPlayer.name || "Unknown Player"}
              </h2>
              <p>
                {displayPlayer.team || "Unknown Team"} •{" "}
                {displayPlayer.position || "N/A"} •{" "}
                {displayPlayer.nationality || "Nationality unavailable"}
              </p>
            </div>

            <div className="hockey-card-actions">
              <button
                className="button-link secondary"
                type="button"
                onClick={() => setShowScoutNotes((current) => !current)}
              >
                {showScoutNotes ? "Close Scout Notes" : "Scout Notes"}
              </button>

              <button
                className="button-link"
                type="button"
                onClick={handleEnrich}
                disabled={enrichLoading || searchLoading || detailLoading || showingReturnCard}
              >
                {enrichLoading ? "Enriching..." : "Enrich Player"}
              </button>

              <button
                className="button-link publish-button"
                type="button"
                disabled={showingReturnCard}
                onClick={() =>
                  publishPlayerCard(displayPlayer, {
                    totalProspects: dbStats?.total ?? "226,000+",
                    countries: dbStats?.countries ?? "108",
                  })
                }
              >
                Publish Card
              </button>

              {displayPlayer.eliteUrl && (
                <a
                  href={displayPlayer.eliteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="button-link"
                >
                  Elite Profile
                </a>
              )}
            </div>
          </div>

          {showScoutNotes && (
            <section className="dashboard-card scout-notes-panel">
              <p className="eyebrow">Private Scout Intelligence</p>
              <h3>Scout Notes</h3>
              <p className="muted">
                These notes are private to your Scout account and are not
                displayed on the public player card.
              </p>

              {loadedNoteEliteId !== selectedNoteEliteId ? (
                <p className="muted">Loading your Scout note...</p>
              ) : (
                <>
                  <label className="sort-control">
                    <span>Evaluation Status</span>
                    <select
                      value={scoutNoteStatus}
                      onChange={(event) =>
                        setScoutNoteStatus(event.target.value)
                      }
                    >
                      <option value="watch">Watch</option>
                      <option value="follow_up">Follow Up</option>
                      <option value="priority">Priority</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>

                  <textarea
                    className="scout-input"
                    rows="7"
                    maxLength="5000"
                    value={scoutNotes}
                    onChange={(event) => setScoutNotes(event.target.value)}
                    placeholder="Add private observations, projection, strengths, concerns, and follow-up items..."
                  />

                  <p className="muted">
                    {scoutNotes.length.toLocaleString()} / 5,000 characters
                  </p>

                  {scoutNoteMessage && (
                    <p className="success-text">{scoutNoteMessage}</p>
                  )}
                  {scoutNoteError && (
                    <p className="error-text">{scoutNoteError}</p>
                  )}

                  <div className="dashboard-actions">
                    <button
                      className="button-link"
                      type="button"
                      onClick={handleSaveScoutNote}
                      disabled={scoutNoteSaving}
                    >
                      {scoutNoteSaving ? "Saving..." : "Save Scout Note"}
                    </button>

                    <button
                      className="button-link secondary"
                      type="button"
                      onClick={handleDeleteScoutNote}
                      disabled={scoutNoteSaving || !scoutNotes}
                    >
                      Delete Note
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          <div className="hockey-card-frame">
            <ProspectCard
              key={showingReturnCard ? selectedPlayerId + ":preview" : selectedPlayerId}
              player={displayPlayer}
              showScoutIntel={showingReturnCard ? false : undefined}
              getProspectScore={getProspectScore}
              showEnrich={false}
            />
          </div>
        </section>
      )}

      <h2 className="editorial-section-title">Database and scouting analytics</h2>
      <section className="dashboard-card war-room-card">
        <div className="war-room-content">
          <div>
            <p className="eyebrow">Database coverage</p>

            <h2>{databaseMilestone}</h2>

            <p>
              {playerCountDisplay} prospects across{" "}
              {statsError && !updated ? "multiple" : dbCountries} countries. The
              board is now built for finding today&apos;s best hockey decisions,
              not just storing names.
            </p>
          </div>

          <div className="war-room-meter">
            <div
              className="war-room-ring"
              style={{ "--value": globalProgress }}
            >
              <span>{globalProgress}%</span>
            </div>

            <strong>250k Target</strong>
            <small>{pipelineHealth}</small>
          </div>
        </div>
      </section>

      <section className="dashboard-card intelligence-card">
        <div className="section-header">
          <h2>Global Database Status</h2>
          <p>{decisionMessage}</p>
        </div>

        <WorldProspectMap
          countries={nationalityStats}
          onCountryClick={(country) => {
            setSearchTerm(country);
            handleSearch(1, country);
            document.getElementById("editorial-player-search")?.scrollIntoView({ block: "start" });
          }}
        />

        <div className="selected-stat-grid">
          <StatCard label="Players" value={playerCountDisplay} compact />
          <StatCard
            label="Countries"
            value={statsError && !updated ? "Unavailable" : dbCountries}
            compact
          />
          <StatCard
            label="Enriched"
            value={statsError && !updated ? "Unavailable" : dbEnriched}
            compact
          />
          {/* <StatCard
            label="DB Coverage"
            value={`${dbCoveragePercent}%`}
            compact
          /> */}
          <StatCard
            label="Duplicates"
            value={statsError && !updated ? "Unavailable" : dbDuplicates}
            compact
          />
        </div>
      </section>

      <section className="dashboard-card scout-mission-card">
        <div className="section-header">
          <h2>Prospect Pipeline</h2>
          <p>
            The goal is no longer volume. The goal is finding who deserves a
            scout’s attention today.
          </p>
        </div>

        <section className="dashboard-card rink-pipeline-card">
          <div className="section-header">
            <h2>Skater recruiting pipeline</h2>

            <p>
              A hockey-first view of the player funnel from global pool to
              action-ready targets.
            </p>
          </div>

          <div className="rink-pipeline">
            <div className="rink-zone">
              <span>Total Pool</span>
              <strong>{playerCountDisplay}</strong>
              <small>Global database</small>
            </div>

            <div className="rink-zone">
              <span>Enriched</span>
              <strong>
                {statsError && !updated ? "Unavailable" : dbEnriched}
              </strong>
              <small>Elite detail files</small>
            </div>

            <div className="rink-zone">
              <span>Watch Closely</span>
              <strong>{pipelineSummary?.scoreVersion === PROSPECT_SCORE_VERSION ? pipelineSummary.watchClosely : "Unavailable"}</strong>
              <small>Prospector Score {SCORE_POLICY.watchThreshold}–{SCORE_POLICY.inviteThreshold - 1}</small>
            </div>

            <div className="rink-zone hot-zone">
              <span>Invite Now</span>
              <strong>{pipelineSummary?.scoreVersion === PROSPECT_SCORE_VERSION ? pipelineSummary.inviteNow : "Unavailable"}</strong>
              <small>Prospector Score {SCORE_POLICY.inviteThreshold}+</small>
            </div>
          </div>
        </section>

        <div className="selected-stat-grid">
          <StatCard label="Total Pool" value={playerCountDisplay} compact />
          <StatCard
            label="Loaded Review Set"
            value={loadedPlayerCount}
            compact
          />
          <StatCard
            label="Global"
            value={`${dbCountries} Countries`}
            compact
            valueStyle={{
              fontSize: "1rem",
              lineHeight: "1.2",
            }}
          />

          <StatCard
            label="Database Tier"
            value={databaseMilestone}
            compact
            valueStyle={{
              fontSize: "0.95rem",
              lineHeight: "1.2",
            }}
          />
          {/* <StatCard
            label="Watch Closely"
            value={pipelineSummary?.watchClosely ?? "Loading..."}
            compact
          />
          <StatCard
            label="Invite Now"
            value={pipelineSummary?.inviteNow ?? "Loading..."}
            compact
          /> */}

          <StatCard
            label="Skater Score N/A"
            value={intelligence.needsData.length}
            compact
          />
          <StatCard
            label="Hidden Gems"
            value={intelligence.hiddenGems.length}
            compact
          />
        </div>
      </section>



      <section className="dashboard-card">
        <div className="section-header">
          <h2>Position Distribution</h2>
          <p>Player makeup across the global scouting database.</p>
        </div>

        <div className="selected-stat-grid">
          <StatCard
            label="Forwards"
            value={positionSummary.Forwards.toLocaleString()}
            compact
          />

          <StatCard
            label="Defensemen"
            value={positionSummary.Defensemen.toLocaleString()}
            compact
          />

          <StatCard
            label="Goalies"
            value={positionSummary.Goalies.toLocaleString()}
            compact
          />
        </div>
      </section>

      <details className="dashboard-card editorial-activity">
        <summary>Scouting activity and account progression</summary>
        <p>{missionMessage}</p>

        <div className="selected-stat-grid">
          <StatCard label="Scout XP" value={scoutXP} compact />
          <StatCard label="Scout Level" value={scoutLevel} compact />
          <StatCard
            label="Loaded Intel Coverage"
            value={`${intelligence.coveragePercent}%`}
            compact
          />
          <StatCard
            label="Enriched Loaded"
            value={intelligence.enrichedCount}
            compact
          />
          <StatCard
            label="Top Skater Score"
            value={
              intelligence.topProspect
                ? getProspectScore(intelligence.topProspect)
                : "N/A"
            }
            compact
          />
        </div>
      </details>

      <ProspectCharts
        prospects={prospects}
        nationalityStats={nationalityStats}
        getProspectScore={getProspectScore}
      />

      <footer className="dashboard-footer">
        <div className="footer-brand">
          <strong>{workspaceName}</strong>

          <span>{getWorkspaceDescription(user?.workspaceType)}</span>
        </div>

        <div className="footer-links">
          <Link to="/about">About</Link>
          <Link to="/trust">Trust Center</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/security">Security</Link>
          <Link to="/responsible-ai">Responsible AI</Link>
          <Link to="/data-sources">Data Sources</Link>
          <Link to="/compliance">Compliance</Link>
          <Link to="/accessibility">Accessibility</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/release-notes">Release Notes</Link>
          <Link to="/cookies">Cookie Policy</Link>
          <Link to="/contact">Contact</Link>
        </div>

        <div className="footer-copy">
          <span>Version 1.0 © 2026</span>

          <a href="https://appintelligence.ca" target="_blank" rel="noreferrer">
            Powered by App Intelligence.ca
          </a>
          <a href="mailto:support@appintelligence.ca">
            support@appintelligence.ca
          </a>
        </div>
      </footer>
    </main>
  );
}

export default DashboardPage;
