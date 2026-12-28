// Short-lived, tab-memory previews only. Never cache submitted profiles,
// account-specific fields, private scouting notes, or raw API responses.
const TTL = 5 * 60_000;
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

function read(owner, token, key) {
  if (!selectScope(owner, token)) return null;
  const entry = entries.get(key);
  if (!entry || Date.now() - entry.time >= TTL || Date.now() < entry.time) {
    entries.delete(key);
    return null;
  }
  return entry.value;
}

function write(owner, token, key, value) {
  if (!selectScope(owner, token)) return;
  if (!value) entries.delete(key);
  else entries.set(key, { value, time: Date.now() });
}

export function getCardPreview(owner, token, id) {
  const result = read(owner, token, "card");
  return result && String(result.eliteId) === String(id) ? result : null;
}

export function saveCardPreview(owner, token, player) {
  write(owner, token, "card", preview(player, true));
}

export function getPagePreview(owner, token, queryKey) {
  const result = read(owner, token, "page");
  return result?.queryKey === queryKey ? result : null;
}

export function savePagePreview(owner, token, queryKey, players, total) {
  const rows = Array.isArray(players) ? players.map(player => preview(player)) : [];
  // Do not display partial or misleading results if any submitted profile is present.
  const safe = Array.isArray(players) && rows.every(Boolean) && Number.isFinite(total);
  write(owner, token, "page", safe ? { queryKey, players: rows, total } : null);
}

export function getStatsPreview(owner, token) {
  return read(owner, token, "stats");
}

export function saveStatsPreview(owner, token, stats) {
  write(owner, token, "stats", stats ? {
    total: stats.total, countries: stats.countries, enriched: stats.enriched,
  } : null);
}
