// Prospector Score: transparent hockey skater screening heuristic.
export const PROSPECT_SCORE_VERSION = "hockey-skater-1.1.0";

export const SCORE_POLICY = Object.freeze({
  productionWeight: 40,
  confidence: Object.freeze([[20, 1], [10, 0.65], [5, 0.45], [1, 0.25]].map(Object.freeze)),
  age: Object.freeze({ young: 20, seventeen: 12, other: 5 }),
  upside: Object.freeze({ elite: 25, high: 15, other: 8 }),
  position: Object.freeze({ centre: 8, defence: 6, other: 3 }),
  penaltyThreshold: 35,
  penaltyRisk: 8,
  inviteThreshold: 80,
  watchThreshold: 60,
  hiddenGemThreshold: 70,
  hiddenGemPPG: 1,
  goaliePositions: Object.freeze(["G", "GK", "GOALIE", "GOALTENDER"]),
  unknownPositions: Object.freeze(["", "N/A", "NA", "UNKNOWN", "-"]),
});

const TIERS = Object.freeze([
  { min: 90, id: "platinum", rank: "Platinum", label: "👑 Platinum Elite", scoreClass: "score-elite" },
  { min: SCORE_POLICY.inviteThreshold, id: "diamond", rank: "Diamond", label: "💎 Diamond Target", scoreClass: "score-great" },
  { min: SCORE_POLICY.watchThreshold, id: "gold", rank: "Gold", label: "🏅 Gold Prospect", scoreClass: "score-good" },
  { min: 40, id: "silver", rank: "Silver", label: "🥈 Silver Watch", scoreClass: "score-watch" },
  { min: 0, id: "bronze", rank: "Bronze", label: "🥉 Bronze File", scoreClass: "score-low" },
].map(Object.freeze));

const UNSCORED_TIER = Object.freeze({
  id: "bronze", rank: "Unscored", label: "Unscored", scoreClass: "score-low",
});

function numeric(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalized(value) {
  return String(value ?? "").trim().toUpperCase();
}

export function getPPGValue(player) {
  const games = numeric(player?.games);
  const points = numeric(player?.points);
  return games > 0 && points !== null && points >= 0 ? points / games : 0;
}

export function getPPG(player) {
  return getPPGValue(player).toFixed(2);
}

export function getProspectAssessment(player) {
  const games = numeric(player?.games);
  const points = numeric(player?.points);
  const position = normalized(player?.position);
  const age = numeric(player?.age);
  const upside = normalized(player?.upside);
  const ppg = getPPGValue(player);
  const confidence = SCORE_POLICY.confidence.find(([minimum]) => games >= minimum)?.[1] ?? 0;

  const unavailable = (reason, message) => ({
    version: PROSPECT_SCORE_VERSION, score: null, reason, message, confidence: null, components: null,
  });

  if (SCORE_POLICY.goaliePositions.includes(position)) {
    return unavailable("goalie-model-pending", "Goaltender model pending; skater points do not measure goaltending.");
  }
  if (SCORE_POLICY.unknownPositions.includes(position)) {
    return unavailable("position-unavailable", "Position needed before scoring.");
  }
  if (!(games >= 1) || points === null || points < 0) {
    return unavailable("sample-unavailable", "Game and point data needed before scoring.");
  }

  const components = {
    production: ppg * SCORE_POLICY.productionWeight * confidence,
    age: age > 0 && age <= 16 ? SCORE_POLICY.age.young : age === 17 ? SCORE_POLICY.age.seventeen : SCORE_POLICY.age.other,
    upside: upside === "ELITE" ? SCORE_POLICY.upside.elite : upside === "HIGH" ? SCORE_POLICY.upside.high : SCORE_POLICY.upside.other,
    position: position === "C" ? SCORE_POLICY.position.centre : position === "D" ? SCORE_POLICY.position.defence : SCORE_POLICY.position.other,
    penalty: (numeric(player?.pim) ?? 0) > SCORE_POLICY.penaltyThreshold ? -SCORE_POLICY.penaltyRisk : 0,
  };
  const raw = Object.values(components).reduce((sum, value) => sum + value, 0);
  return {
    version: PROSPECT_SCORE_VERSION,
    score: Math.max(0, Math.min(100, Math.round(raw))),
    reason: null,
    message: "Skater screening heuristic, not a draft probability.",
    confidence,
    components,
  };
}

export function getProspectScore(player) {
  return getProspectAssessment(player).score;
}

export function getProspectTier(score) {
  if (!Number.isFinite(score)) return UNSCORED_TIER;
  return TIERS.find(({ min }) => score >= min) ?? UNSCORED_TIER;
}

export function getProspectRank(score) {
  return getProspectTier(score).rank;
}

export function getProspectDecision(score) {
  if (!Number.isFinite(score)) return "Needs Data";
  if (score >= SCORE_POLICY.inviteThreshold) return "Invite Now";
  if (score >= SCORE_POLICY.watchThreshold) return "Watch Closely";
  return score >= 40 ? "Monitor" : "Low Signal";
}

export function isHiddenGem(score, player) {
  return Number.isFinite(score) && score >= SCORE_POLICY.hiddenGemThreshold && getPPGValue(player) >= SCORE_POLICY.hiddenGemPPG;
}
