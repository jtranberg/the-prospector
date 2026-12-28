// Separate goalie screening model. Design anchors are provisional until
// validated against position-, age- and league-specific historical outcomes.
import { SCORE_POLICY, getProspectAssessment } from "./prospectScoring.js";

export const GOALIE_SCORE_VERSION = "hockey-goalie-0.1.0";
export const GOALIE_POLICY = Object.freeze({
  minGames: 3, minShots: 100, fullSampleShots: 500,
  referenceSavePercentage: 90, referenceScore: 70,
  pointsPerPercentagePoint: 8, smallSampleAnchor: 50,
});

function number(value) {
  if ((typeof value !== "number" && typeof value !== "string") || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function count(value) {
  const n = number(value);
  return Number.isSafeInteger(n) ? n : null;
}

export function isGoalie(player) {
  return SCORE_POLICY.goaliePositions.includes(String(player?.position ?? "").trim().toUpperCase());
}

// Whitelist provider regular-season goaltending fields; never return rawElite.
// Preserve missing/invalid values as null, never silently convert them to zero.
export function mapGoalieStats(stats) {
  const svp = number(stats?.SVP);
  return {
    goalieShots: count(stats?.SA),
    goalieSaves: count(stats?.SVS),
    goalieGoalsAgainst: count(stats?.GA),
    goalieSavePercentage: svp !== null && svp <= 100 ? svp : null,
    goalieGaa: number(stats?.GAA),
    goalieShutouts: count(stats?.SO),
    goalieWins: count(stats?.W),
    goalieLosses: count(stats?.L),
    goalieTies: count(stats?.T),
    goalieTimeOnIce: typeof stats?.TOI === "string" && /^\d+:[0-5]\d$/.test(stats.TOI) ? stats.TOI : null,
  };
}

const clamp = value => Math.max(0, Math.min(100, value));

export function getGoalieAssessment(player) {
  const games = count(player?.games);
  const shots = count(player?.goalieShots);
  const saves = count(player?.goalieSaves);
  const goalsAgainst = count(player?.goalieGoalsAgainst);
  const p = GOALIE_POLICY;

  const unavailable = (reason, message) => ({
    model: "goalie", version: GOALIE_SCORE_VERSION, score: null, reason, message,
    confidence: null, savePercentage: null,
  });

  if (!isGoalie(player)) return unavailable("not-goalie", "Goaltender model requires a goalie position.");
  if (games === null || shots === null || saves === null) {
    return unavailable("sample-unavailable", "Goaltender games, shots faced and saves are needed.");
  }
  if (saves > shots || (goalsAgainst !== null && saves + goalsAgainst !== shots)) {
    return unavailable("inconsistent-stats", "Goaltender shot totals are inconsistent; verify the source.");
  }
  if (games < p.minGames || shots < p.minShots) {
    return unavailable("small-sample", "At least three games and 100 shots faced are needed.");
  }

  const savePercentage = saves / shots * 100;
  const confidence = Math.min(1, shots / p.fullSampleShots);
  const production = clamp(p.referenceScore + (savePercentage - p.referenceSavePercentage) * p.pointsPerPercentagePoint);
  const score = Math.round(clamp(p.smallSampleAnchor + (production - p.smallSampleAnchor) * confidence));

  return {
    model: "goalie", version: GOALIE_SCORE_VERSION, score, reason: null,
    message: "Provisional goalie screening score; not league-adjusted or comparable to skater scores.",
    confidence, savePercentage, components: { production, sampleAnchor: p.smallSampleAnchor },
  };
}

// Display model selector. Keep the established getProspectScore() API
// skater-only for its existing leaderboard and database pipeline.
export function getAthleteAssessment(player) {
  return isGoalie(player) ? getGoalieAssessment(player) : { ...getProspectAssessment(player), model: "skater" };
}

export function getAthleteScore(player) {
  return getAthleteAssessment(player).score;
}
