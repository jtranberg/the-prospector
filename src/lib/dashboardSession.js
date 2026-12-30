import { resetReturnPreviews } from "./returnPreview.js";
import { clearPublicReads, publicReadTime } from "./publicReadCache.js";
import { PROSPECT_SCORE_VERSION } from "./prospectScoring.js";

// Store aggregate counts only in session storage. Fresh individual profiles and scout notes always come
// from the API. Remember just the selection for this account in this tab.
const totalsKey = "usp:dashboard:totals:v3";
const legacyTotalsKeys = ["usp:dashboard:totals:v1", "usp:dashboard:totals:v2"];
const selectionKey = "usp:dashboard:selection:v1";
const cacheLife = 5 * 60 * 1000;

function read(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be disabled. The dashboard still works without it.
  }
}

export function clearSelection() {
  resetReturnPreviews();
  write(selectionKey, null);
}

export function rememberPlayer(owner, id) {
  if (!owner || !id) return write(selectionKey, null);
  write(selectionKey, { owner, id: String(id) });
}

export function previousPlayer(owner) {
  const saved = read(selectionKey);
  return owner &&
    saved?.owner === owner &&
    /^[a-z0-9_-]{1,100}$/i.test(saved.id)
    ? saved.id
    : "";
}

export function cachedTotals() {
  // Discard legacy snapshots which could contain the now-private count.
  legacyTotalsKeys.forEach(key => write(key, null));
  const saved = read(totalsKey);
  const age = Date.now() - saved?.time;
  if (
    !(age >= 0 && age < cacheLife) ||
    !saved.stats ||
    saved.pipeline?.scoreVersion !== PROSPECT_SCORE_VERSION ||
    !Array.isArray(saved.countries) ||
    !Array.isArray(saved.positions)
  )
    return null;
  return saved;
}

let pending;
export function invalidateDashboardTotals() {
  write(totalsKey, null);
  legacyTotalsKeys.forEach(key => write(key, null));
  pending = null;
  clearPublicReads();
}

export function dashboardTotals(loaders, refresh = false) {
  if (refresh) invalidateDashboardTotals();
  if (!refresh) {
    const saved = cachedTotals();
    if (saved) return Promise.resolve(saved);
    if (pending) return pending;
  }
  write(totalsKey, null);
  const request = Promise.all(loaders.map((load) => load()))
    .then(([countries, positions, stats, pipeline]) => {
      const result = {
        time: Math.min(Date.now(), ...["nationalities", "positions", "stats", "pipeline"]
          .map(publicReadTime).filter(time => time !== null)),
        countries: countries.map((item) => ({
          nationality:
            item.nationality ||
            item.country ||
            item._id ||
            item.name ||
            item.label,
          count: item.count ?? item.value ?? item.total ?? 0,
        })),
        positions: positions.map(({ position, count }) => ({
          position,
          count,
        })),
        stats: {
          total: stats.total,
          countries: stats.countries,
          duplicateCount: stats.duplicateCount,
        },
        pipeline: {
          scoreVersion: pipeline.scoreVersion,
          totalScored: pipeline.totalScored,
          inviteNow: pipeline.inviteNow,
          watchClosely: pipeline.watchClosely,
          needsData: pipeline.needsData,
          belowReview: pipeline.belowReview,
          hiddenGems: pipeline.hiddenGems,
        },
      };
      if (pending === request && result.pipeline.scoreVersion === PROSPECT_SCORE_VERSION) {
        write(totalsKey, result);
      }
      return result;
    })
    .finally(() => {
      if (pending === request) pending = null;
    });
  pending = request;
  return request;
}

// React Strict Mode can mount two readers before the first fetch completes.
// Coalesce only concurrent reads. Do not retain responses or failures.
const pendingReads = new Map();
export function sharedRead(key, load) {
  if (pendingReads.has(key)) return pendingReads.get(key);
  const request = Promise.resolve()
    .then(load)
    .finally(() => pendingReads.delete(key));
  pendingReads.set(key, request);
  return request;
}
