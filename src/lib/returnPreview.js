// Short-lived, tab-memory previews only. Never cache submitted profiles,
// account-specific fields, private scouting notes, or raw API responses.
const TTL = 5 * 60_000;
// Only skip a return fetch for 30 seconds; the longer TTL is display-only.
const FRESH_TTL = 30_000;
let scope = "";
const entries = new Map();

export function resetReturnPreviews() {
  entries.clear();
  scope = "";
}

export function invalidatePlayerPreviews() {
  entries.delete("card");
  entries.delete("page");
}

function selectScope(owner, token) {
  const next = owner && token ? JSON.stringify([owner, token]) : "";
  if (scope !== next) {
    entries.clear();
    scope = next;
  }
  return Boolean(scope);
}

const fields = [
  "eliteId", "id", "_id", "name", "team", "league", "position", "nationality",
  "secondaryNationality", "games", "goals", "assists", "points", "ppg", "pim",
  "goalieShots", "goalieSaves", "goalieGoalsAgainst", "goalieSavePercentage",
  "goalieGaa", "goalieShutouts", "goalieWins", "goalieLosses", "goalieTies", "goalieTimeOnIce",
  "plusMinus", "age", "yearOfBirth", "dateOfBirth", "shoots", "handednessLabel",
  "height", "heightImperial", "weight", "weightImperial", "season",
  "jerseyNumber", "leagueLevel", "leagueType", "teamCountry", "imageUrl",
  "eliteUrl", "status", "statusText", "gameStatus", "upside", "enriched",
  "enrichedAt", "manualHeight", "manualWeight", "manualShoots", "manualBirthYear",
  "manualDateOfBirth", "manualAge", "manualPlusMinus", "manualJerseyNumber",
  "source",
];

function knownAdult(player, now = new Date()) {
  if (player.dateOfBirth) {
    const date = String(player.dateOfBirth).slice(0, 10);
    const parsed = new Date(date + "T00:00:00Z");
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return false;
    const age = now.getUTCFullYear() - parsed.getUTCFullYear() -
      Number(now.toISOString().slice(5, 10) < date.slice(5, 10));
    return age >= 19 && age <= 120;
  }
  const year = Number(player.yearOfBirth);
  return Number.isInteger(year) && year >= now.getUTCFullYear() - 121 && year < now.getUTCFullYear() - 19;
}

function preview(player, adultOnly = false) {
  if (!player || !/^\d+$/.test(String(player.eliteId || "")) ||
      player.profileVisibility != null || player.profileOrigin === "player_submitted" ||
      player.source === "player_submission") return null;
  const adult = knownAdult(player);
  if (adultOnly && !adult) return null;
  const safe = {};
  for (const field of fields) {
    if (!adult && ["dateOfBirth", "manualDateOfBirth", "imageUrl", "eliteUrl"].includes(field)) continue;
    const value = player[field];
    if (value === null || ["string", "number", "boolean"].includes(typeof value)) safe[field] = value;
  }
  return safe;
}

function read(owner, token, key, maxAge = TTL) {
  if (!selectScope(owner, token)) return null;
  const entry = entries.get(key);
  if (!entry || Date.now() - entry.time >= TTL || Date.now() < entry.time) {
    entries.delete(key);
    return null;
  }
  return Date.now() - entry.time < maxAge ? entry.value : null;
}

function write(owner, token, key, value) {
  if (!selectScope(owner, token)) return;
  if (!value) entries.delete(key);
  else entries.set(key, { value, time: Date.now() });
}

export function getCardPreview(owner, token, id) {
  const result = read(owner, token, "card");
  return result && String(result.player.eliteId) === String(id) ? result.player : null;
}

export function getFreshCard(owner, token, id) {
  const result = read(owner, token, "card", FRESH_TTL);
  return result?.reusable && String(result.player.eliteId) === String(id)
    ? result.player : null;
}

export function saveCardPreview(owner, token, player) {
  const safe = preview(player, true);
  // Elevated or private details must be fetched again. Only a complete
  // public card is eligible to skip a request.
  const reusable = Boolean(safe && player.canManageProfile === false &&
    !player.manualNotes && Object.keys(player).every(key =>
      key === "canManageProfile" || key === "manualNotes" ||
      player[key] == null || Object.hasOwn(safe, key)));
  write(owner, token, "card", safe ? { player: safe, reusable } : null);
}

export function getPagePreview(owner, token, queryKey) {
  const result = read(owner, token, "page");
  return result?.queryKey === queryKey ? result : null;
}

export function getFreshPage(owner, token, queryKey) {
  const result = read(owner, token, "page", FRESH_TTL);
  return result?.queryKey === queryKey && result.reusable ? result : null;
}

export function savePagePreview(owner, token, queryKey, players, total) {
  const rows = Array.isArray(players) ? players.map(player => preview(player)) : [];
  // Do not display partial or misleading results if any submitted profile is present.
  const safe = Array.isArray(players) && rows.every(Boolean) && Number.isFinite(total);
  // The database table displays birth dates. If redaction removed any
  // visible date, refresh instead of silently replacing an authorized value.
  // Empty search results are not reused: a newly created record may appear.
  const reusable = safe && rows.length > 0 && players.every((player, index) =>
    (player.dateOfBirth || "") === (rows[index].dateOfBirth || ""));
  write(owner, token, "page", safe ? { queryKey, players: rows, total, reusable } : null);
}

export function getStatsPreview(owner, token) {
  return read(owner, token, "stats");
}

export function saveStatsPreview(owner, token, stats) {
  write(owner, token, "stats", stats ? {
    total: stats.total, countries: stats.countries, enriched: stats.enriched,
  } : null);
}
