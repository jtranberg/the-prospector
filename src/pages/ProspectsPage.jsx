import { useEffect, useMemo, useState } from "react";
import { cachedTotals, sharedRead, invalidateDashboardTotals } from "../lib/dashboardSession";
import { getPagePreview, getFreshPage, savePagePreview, getStatsPreview, saveStatsPreview, invalidatePlayerPreviews } from "../lib/returnPreview";
import { Link } from "react-router-dom";

import ProspectTable from "../components/ProspectTable";
import EditorialWorkspaceHeader from "../components/EditorialWorkspaceHeader";
import "../styles/EditorialPages.css";
import StatCard from "../components/StatCard";
import { getProspectScore, getPPG } from "../lib/prospectScoring";
import { loadProspectStats, loadProspectPage, loadAdminEnrichmentCount } from "../lib/liveProspects";

import { useAuth } from "../hooks/useAuth";
import { trackEvent } from "../lib/analytics";

const PAGE_SIZE = 50;

const PROSPECT_LIST_STATE_KEY = "prospect-database-list-state";

function loadProspectListState(owner) {
  try {
    const saved = sessionStorage.getItem(PROSPECT_LIST_STATE_KEY + ":" + owner);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}

function ProspectsPage() {
  const { user, token } = useAuth();
  const owner = String(user?._id || user?.id || "");
  const initialListState = useMemo(() => loadProspectListState(owner), [owner]);
  const initialQueryKey = JSON.stringify([initialListState.page || 1, initialListState.sort || "points", initialListState.activeSearchTerm || ""]);
  const [initialPreview] = useState(() => getPagePreview(owner, token, initialQueryKey));
  const [dbStats, setDbStats] = useState(() => cachedTotals()?.stats ?? getStatsPreview(owner, token));
  const [adminCount, setAdminCount] = useState(null);
  const isAdmin = user?.platformRole === "ADMIN" && Boolean(token);
  const [prospects, setProspects] = useState(initialPreview?.players ?? []);
  const [page, setPage] = useState(initialListState.page || 1);
  const [sort, setSort] = useState(initialListState.sort || "points");

  const [searchTerm, setSearchTerm] = useState(
    initialListState.searchTerm || "",
  );

  const [activeSearchTerm, setActiveSearchTerm] = useState(
    initialListState.activeSearchTerm || "",
  );
  const [searchTotal, setSearchTotal] = useState(initialPreview?.total ?? 0);

  const [loadingPage, setLoadingPage] = useState(!initialPreview);
  const [pageError, setPageError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  const workspaceName =
    user?.workspaceName?.trim() ||
    (user?.name ? `${user.name}'s Prospector` : "Prospect Database");

  useEffect(() => {
    let active = true;
    async function loadStats() {
      try {
        const stats = cachedTotals()?.stats ?? await loadProspectStats();
        if (!active) return;
        saveStatsPreview(owner, token, stats);
        setDbStats(stats);
      } catch (error) {
        console.error("Unable to load prospect stats:", error);
      }
    }
    loadStats();
    return () => { active = false; };
  }, [owner, token, refreshVersion]);

  useEffect(() => {
    setAdminCount(null);
    if (!isAdmin) return;
    let active = true;
    loadAdminEnrichmentCount(token)
      .then(count => { if (active) setAdminCount({ owner, token, count }); })
      .catch(() => { if (active) setAdminCount({ owner, token, count: "Unavailable" }); });
    return () => { active = false; };
  }, [isAdmin, owner, token, refreshVersion]);

  useEffect(() => {
    let active = true;
    const queryKey = JSON.stringify([page, sort, activeSearchTerm]);
    const saved = getPagePreview(owner, token, queryKey);
    setPageError("");
    setProspects(saved?.players ?? []);
    setSearchTotal(saved?.total ?? 0);
    setLoadingPage(!saved);
    // Skip the background request for a recently fetched public-only page.
    if (getFreshPage(owner, token, queryKey)) return;
    async function loadPage() {
      try {
        const data = await sharedRead("database:" + JSON.stringify([owner, token, queryKey, refreshVersion]), () =>
          loadProspectPage({ page, limit: PAGE_SIZE, sort, q: activeSearchTerm }),
        );

        if (!active) return;
        const players = data.players || data.prospects || [];
        const total = data.total || 0;
        savePagePreview(owner, token, queryKey, players, total);
        setProspects(players);
        setSearchTotal(total);
      } catch (error) {
        if (!active) return;
        console.error("Unable to load prospect page:", error);
        savePagePreview(owner, token, queryKey, null, 0);
        setPageError("Unable to load prospects. Please try again.");
        setProspects([]);
        setSearchTotal(0);
      } finally {
        if (active) setLoadingPage(false);
      }
    }
    loadPage();
    return () => { active = false; };
  }, [owner, token, page, sort, activeSearchTerm, refreshVersion]);

  useEffect(() => {
    if (!owner) return;
    try {
      sessionStorage.setItem(
        PROSPECT_LIST_STATE_KEY + ":" + owner,
        JSON.stringify({
          page,
          sort,
          searchTerm,
          activeSearchTerm,
        }),
      );
    } catch { /* storage may be disabled */ }
  }, [owner, page, sort, searchTerm, activeSearchTerm]);

  const activeTotal = activeSearchTerm ? searchTotal : dbStats?.total || 0;

  const totalPages = useMemo(() => {
    if (!activeTotal) return 1;
    return Math.ceil(activeTotal / PAGE_SIZE);
  }, [activeTotal]);

  const topProspect = prospects.reduce((best, player) => {
    if (getProspectScore(player) === null) return best;
    if (!best) return player;
    return getProspectScore(player) > getProspectScore(best) ? player : best;
  }, null);

  const topScorer = prospects.reduce((best, player) => {
    if (!best) return player;
    return (player.points ?? 0) > (best.points ?? 0) ? player : best;
  }, null);

  const topPPG = prospects.reduce((best, player) => {
    if (!best) return player;
    return Number(getPPG(player)) > Number(getPPG(best)) ? player : best;
  }, null);

  function refreshDatabase() {
    invalidateDashboardTotals();
    invalidatePlayerPreviews();
    setRefreshVersion(value => value + 1);
  }

  function handleSortChange(event) {
    setSort(event.target.value);
    setPage(1);
  }

  function handleSearch(event) {
    event.preventDefault();

    const query = searchTerm.trim();

    if (query) {
      trackEvent("player_search");
    }

    setActiveSearchTerm(query);
    setPage(1);
  }

  function clearSearch() {
    setSearchTerm("");
    setActiveSearchTerm("");
    setPage(1);
  }

  function goToPreviousPage() {
    setPage((current) => Math.max(current - 1, 1));
  }

  function goToNextPage() {
    setPage((current) => Math.min(current + 1, totalPages));
  }

  return (
    <main className="app-shell editorial-dashboard editorial-database">
      <EditorialWorkspaceHeader
        role="DATABASE"
        workspaceName={workspaceName}
        title="Prospect Database"
        kicker={workspaceName === "Prospect Database" ? undefined : workspaceName}
      />

      <section className="dashboard-card editorial-database-search">
        <h2>Find a prospect</h2>

        <form className="family-player-search" onSubmit={handleSearch}>
          <input
            className="scout-input"
            type="text"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            aria-label="Search by player, country, team, league, position, or Profile ID"
            placeholder="Search by player, country, team, league, position, or Profile ID"
          />

          <button className="button-link" type="submit" disabled={loadingPage}>
            {loadingPage ? "Searching..." : "Search Database"}
          </button>

          {activeSearchTerm && (
            <button
              className="button-link secondary"
              type="button"
              onClick={clearSearch}
              disabled={loadingPage}
            >
              Clear
            </button>
          )}
        </form>

        {activeSearchTerm && (
          <p className="muted">
            Searching Database for "{activeSearchTerm}" —{" "}
            {activeTotal.toLocaleString()} result
            {activeTotal === 1 ? "" : "s"}.
          </p>
        )}
      </section>

      <section className="stats-grid editorial-database-totals" aria-label="Database totals">
        <StatCard label="Prospects" value={dbStats?.total ?? "Loading..."} />

        <StatCard
          label="Countries"
          value={dbStats?.countries ?? "Loading..."}
        />

        {isAdmin && (
          <StatCard label="Preserved" value={adminCount?.owner === owner && adminCount?.token === token
            ? adminCount.count : "Loading..."} />
        )}
      </section>

      <section className="dashboard-card editorial-database-results">
        <div className="section-header">
          <div>
            <h2>
              {activeSearchTerm ? "Search Results" : "All Synced Prospects"}
            </h2>

            <p>
              Showing {activeTotal ? (page - 1) * PAGE_SIZE + 1 : 0}–
              {Math.min(page * PAGE_SIZE, activeTotal || 0)}
              {" • "}
              Page {page} of {totalPages}
              {" • "}
              {activeTotal.toLocaleString()} Total Prospects
            </p>
          </div>

          <div className="pagination-controls">
            <button className="button-link secondary" type="button" onClick={refreshDatabase} disabled={loadingPage}>
              Refresh
            </button>
            <label className="sort-control">
              <span>Sort</span>

              <select value={sort} onChange={handleSortChange}>
                <option value="points">Points</option>
                <option value="goals">Goals</option>
                <option value="assists">Assists</option>
                <option value="ppg">PPG</option>
                <option value="age">Age</option>
                <option value="name">Name A-Z</option>
                <option value="recent">Recently Synced</option>
              </select>
            </label>

            <button
              type="button"
              className="button-link"
              onClick={goToPreviousPage}
              disabled={page === 1 || loadingPage}
            >
              ← Previous
            </button>

            <span>
              Page <strong>{page}</strong> / {totalPages}
            </span>

            <button
              type="button"
              className="button-link"
              onClick={goToNextPage}
              disabled={page === totalPages || loadingPage}
            >
              Next →
            </button>
          </div>
        </div>

        {pageError ? (
          <p className="error-text" role="alert">{pageError}</p>
        ) : loadingPage ? (
          <p className="muted">Loading prospects...</p>
        ) : prospects.length > 0 ? (
          <div
            className="editorial-results-scroll"
            role="region"
            aria-label="Prospect results"
            tabIndex={0}
          >
            <ProspectTable prospects={prospects} />
          </div>
        ) : (
          <div>
            <p className="muted">No prospects found.</p>
            <Link className="button-link secondary" to="/invite">Can’t find your player? Invite them</Link>
          </div>
        )}
      </section>
      <section className="dashboard-card editorial-page-summary">
        <h2>Current page statistics</h2>
        <div className="stats-grid">
          <StatCard label="Loaded Page" value={prospects.length} />

          <StatCard
            label="Top Points"
            value={topScorer ? (topScorer.points ?? 0) : 0}
          />

          <StatCard
            label="Top Skater Score"
            value={topProspect ? getProspectScore(topProspect) : "N/A"}
          />

          <StatCard
            label="Best Loaded PPG"
            value={topPPG ? getPPG(topPPG) : "0.00"}
          />
        </div>
      </section>
    </main>
  );
}

export default ProspectsPage;
