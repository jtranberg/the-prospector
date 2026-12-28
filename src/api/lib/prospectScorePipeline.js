// MongoDB equivalent of the shared browser scoring policy. Keep calculation in
// MongoDB so the full database summary does not load all player rows into Node.
import { SCORE_POLICY as p } from "../../lib/prospectScoring.js";

const num = (input) => ({ $convert: { input, to: "double", onError: null, onNull: null } });
const upper = (input) => ({
  $toUpper: { $trim: { input: { $convert: { input, to: "string", onError: "", onNull: "" } } } },
});
const choose = (branches, fallback) => ({ $switch: { branches: branches.map(([condition, value]) => ({ case: condition, then: value })), default: fallback } });

export function getProspectScoreStages() {
  return [
    { $project: {
      games: num("$games"), points: num("$points"), age: num("$age"),
      pim: num("$pim"), position: upper("$position"), upside: upper("$upside"),
    } },
    { $set: {
      ppg: { $cond: [{ $and: [{ $gt: ["$games", 0] }, { $gte: ["$points", 0] }] }, { $divide: ["$points", "$games"] }, 0] },
      confidence: choose(p.confidence.map(([min, value]) => [{ $gte: ["$games", min] }, value]), 0),
      eligible: { $and: [
        { $gte: ["$games", 1] }, { $gte: ["$points", 0] },
        { $not: [{ $in: ["$position", [...p.goaliePositions, ...p.unknownPositions]] }] },
      ] },
    } },
    { $set: {
      score: { $cond: ["$eligible",
        { $max: [0, { $min: [100, { $floor: { $add: [
          { $multiply: ["$ppg", p.productionWeight, "$confidence"] },
          choose([[{ $and: [{ $gt: ["$age", 0] }, { $lte: ["$age", 16] }] }, p.age.young], [{ $eq: ["$age", 17] }, p.age.seventeen]], p.age.other),
          choose([[{ $eq: ["$upside", "ELITE"] }, p.upside.elite], [{ $eq: ["$upside", "HIGH"] }, p.upside.high]], p.upside.other),
          choose([[{ $eq: ["$position", "C"] }, p.position.centre], [{ $eq: ["$position", "D"] }, p.position.defence]], p.position.other),
          { $cond: [{ $gt: ["$pim", p.penaltyThreshold] }, -p.penaltyRisk, 0] }, 0.5,
        ] } }] }] },
        null,
      ] },
    } },
  ];
}

export function getProspectSummaryStage() {
  const count = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });
  return { $group: {
    _id: null,
    totalScored: count("$eligible"),
    inviteNow: count({ $and: ["$eligible", { $gte: ["$score", p.inviteThreshold] }] }),
    watchClosely: count({ $and: ["$eligible", { $gte: ["$score", p.watchThreshold] }, { $lt: ["$score", p.inviteThreshold] }] }),
    needsData: count({ $not: ["$eligible"] }),
    belowReview: count({ $and: ["$eligible", { $lt: ["$score", p.watchThreshold] }] }),
    hiddenGems: count({ $and: ["$eligible", { $gte: ["$score", p.hiddenGemThreshold] }, { $gte: ["$ppg", p.hiddenGemPPG] }] }),
  } };
}
