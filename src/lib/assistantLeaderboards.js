// Shared, fixed vocabulary. User text is never evaluated or forwarded as
// MongoDB syntax, HTML, or an arbitrary URL.
export const LEADERBOARD_METRICS = Object.freeze({
  goals: { label: "Goals", group: "skater" },
  assists: { label: "Assists", group: "skater" },
  points: { label: "Points", group: "skater" },
  ppg: { label: "Points per game", group: "skater" },
  pim: { label: "Penalty minutes", group: "skater" },
  svp: { label: "Save percentage", group: "goalie" },
  gaa: { label: "Goals against average", group: "goalie" },
  wins: { label: "Goalie wins", group: "goalie" },
  shutouts: { label: "Shutouts", group: "goalie" },
});
export const LEADERBOARD_LEAGUES = Object.freeze(["NHL", "AHL", "ECHL", "WHL", "OHL", "QMJHL", "USHL", "NCAA", "KHL", "SHL", "Liiga", "DEL", "NL"]);
export const LEADERBOARD_QUESTIONS = Object.freeze(["Top goalies", "Most goals", "Most assists", "Most points", "Points per game leaders", "Most penalty minutes", "Most goalie wins", "Most shutouts"]);
export const ASSISTANT_UNSAFE_TEXT = /[<>\u0000-\u0008\u000b-\u001f\u007f]|\b(?:javascript|vbscript|data)\s*:|\b(?:onerror|onload|onclick)\s*=|&(?:lt|gt|#0*60|#x0*3c);/i;

const metricPatterns = [
  ["svp", /\b(save percentage|save pct|sv%|svp|(?:top|best)(?: \d+)? (?:goalies|goaltenders))\b/],
  ["gaa", /\b(goals against average|gaa)\b/],
  ["wins", /\b(wins|winningest)\b/],
  ["shutouts", /\b(shutouts|shut outs)\b/],
  ["ppg", /\b(points per game|ppg)\b/],
  ["pim", /\b(penalty minutes|penalties|pim|most penalized)\b/],
  ["assists", /\b(assists|assist leaders)\b/],
  ["points", /\b(points|point leaders)\b/],
  ["goals", /\b(goals|goal scorers|goal leaders)\b/],
];

export function parseLeaderboardQuestion(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 280) return null;
  const text = value.normalize("NFKC").trim();
  if (ASSISTANT_UNSAFE_TEXT.test(text)) return { type: "unsafe" };
  const normalized = text.toLowerCase().replace(/[’']/g, "").replace(/[–—]/g, "-");
  if (/\b(?:most|top|record|highest|who|hockey|google|research|search)\b.*\bstitches\b|^stitches\??$/i.test(normalized)) return { type: "trivia", query: "hockey player most stitches hockey injury history" };
  if (!/\b(top|most|highest|best|leaders?|lowest|who|leading|rank|winningest)\b/.test(normalized) &&
      !/^(goals|assists|points|ppg|points per game|penalties|penalty minutes|pim|goalies|save percentage|gaa|wins|shutouts)\??$/.test(normalized)) return null;
  const metric = metricPatterns.find(([, pattern]) => pattern.test(normalized))?.[0] ||
    (/^goalies\??$/.test(normalized) ? "svp" : null);
  if (!metric) return null;
  // Historical/career, age, team and other unsupported cuts must never
  // silently become a different, broader leaderboard.
  if (/\b(all time|all-time|career|this season|last season|last year|this year|today|yesterday|since|between|among|career totals|by|from|playoffs|postseason|under|over|rookies?|women|men|junior|defen[cs]e|forwards?|canadian|canada|countries|country|team)\b/.test(normalized)) return { type: "scope" };
  const requestedCount = normalized.match(/\btop\s+(\d+)\b/);
  if (requestedCount && (+requestedCount[1] < 1 || +requestedCount[1] > 10)) return { type: "scope" };
  const season = normalized.match(/\b(\d{4})-(\d{4})\b/)?.[0];
  if (/\b\d{4}\b/.test(normalized) && !season) return { type: "scope" };
  const league = LEADERBOARD_LEAGUES.find((name) => new RegExp(`\\b${name.toLowerCase()}\\b`, "i").test(normalized));
  const remainder = normalized.replace(/\b(?:in|for|during)\s+(?:the\s+)?(?:\d{4}-\d{4}|season\s+\d{4}-\d{4})\b/g, "")
    .replace(/\b(?:in|for)\s+(?:the\s+)?(?:nhl|ahl|echl|whl|ohl|qmjhl|ushl|ncaa|khl|shl|liiga|del|nl)\b/g, "");
  if (/\b(?:in|for|during)\s+\S/.test(remainder)) return { type: "scope" };
  // Explicit metric conflict or unsupported direction: ask instead of guessing.
  const reduced = normalized.replace(/points per game/g, "ppg").replace(/goals against average/g, "gaa");
  const matches = metricPatterns.filter(([, pattern]) => pattern.test(reduced));
  if (matches.length > 1 || (/\blowest\b/.test(normalized) && metric !== "gaa") ||
      (/\b(?:highest|most)\b/.test(normalized) && metric === "gaa")) return { type: "scope" };
  return { type: "leaderboard", metric, ...(league ? { league } : {}), ...(season ? { season } : {}), limit: requestedCount ? +requestedCount[1] : 5 };
}

export function validateLeaderboardRequest(body) {
  if (!body || Array.isArray(body) || typeof body !== "object" ||
      Object.keys(body).some((key) => !["metric", "league", "season", "limit"].includes(key)) ||
      typeof body.metric !== "string" || !Object.hasOwn(LEADERBOARD_METRICS, body.metric)) return null;
  const { metric, league, season, limit = 5 } = body;
  if (league !== undefined && !LEADERBOARD_LEAGUES.includes(league) ||
      season !== undefined && (typeof season !== "string" || !/^\d{4}-\d{4}$/.test(season) ||
        +season.slice(5) !== +season.slice(0, 4) + 1 || +season.slice(0, 4) < 1900 || +season.slice(0, 4) > 2100) ||
      !Number.isInteger(limit) || limit < 1 || limit > 10) return null;
  return { metric, league, season, limit };
}

export function googleTriviaUrl(query) {
  // Only the fixed supported trivia topic is exposed in this version.
  if (query !== "hockey player most stitches hockey injury history") return null;
  const url = new URL("https://www.google.com/search");
  url.searchParams.set("q", query);
  return url.toString();
}
