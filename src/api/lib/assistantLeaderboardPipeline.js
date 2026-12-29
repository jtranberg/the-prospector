import { LEADERBOARD_METRICS } from "../../lib/assistantLeaderboards.js";
import { SCORE_POLICY } from "../../lib/prospectScoring.js";
import { GOALIE_POLICY } from "../../lib/goalieScoring.js";
import { legacyProspectFilter } from "./playerConsent.js";

const num = (input) => ({ $cond: [
  { $in: [{ $type: input }, ["int", "long", "double", "decimal", "string"]] },
  { $convert: { input, to: "double", onError: null, onNull: null } }, null,
] });
const text = (input) => ({ $convert: { input, to: "string", onError: "", onNull: "" } });
const regular = "$rawElite.latestStats.regularStats.";

export function leaderboardSample(metric) {
  if (metric === "svp" || metric === "gaa") return `At least ${GOALIE_POLICY.minGames} games and ${GOALIE_POLICY.minShots} shots faced; valid saved/shot totals.`;
  if (metric === "ppg") return "At least 5 games with recorded points.";
  return "At least 1 game with a positive recorded statistic.";
}

export function buildLeaderboardPipeline({ metric, league, season, limit }) {
  const goalie = LEADERBOARD_METRICS[metric].group === "goalie";
  const match = {
    $and: [legacyProspectFilter],
    profileVisibility: { $ne: "private" },
    name: { $type: "string", $ne: "" },
    ...(league ? { league } : {}),
    ...(season ? { season } : {}),
  };
  const project = {
    _id: 0, name: 1, eliteId: 1, team: 1, league: 1, season: 1,
    position: { $toUpper: { $trim: { input: text("$position") } } },
    games: num("$games"),
    ...(goalie ? {
      shots: num(regular + "SA"), saves: num(regular + "SVS"), ga: num(regular + "GA"),
      ...(metric === "gaa" ? { rawValue: num(regular + "GAA") } : {}),
      ...(metric === "wins" ? { rawValue: num(regular + "W") } : {}),
      ...(metric === "shutouts" ? { rawValue: num(regular + "SO") } : {}),
    } : { rawValue: num(metric === "ppg" ? "$points" : "$" + metric) }),
  };
  const rateGoalie = metric === "svp" || metric === "gaa";
  const filter = {
    position: goalie ? { $in: SCORE_POLICY.goaliePositions } : { $nin: [...SCORE_POLICY.goaliePositions, ...SCORE_POLICY.unknownPositions] },
    games: { $gte: rateGoalie ? GOALIE_POLICY.minGames : metric === "ppg" ? 5 : 1, $lte: 10000 },
    ...(rateGoalie ? {
      shots: { $gte: GOALIE_POLICY.minShots, $lte: 1000000 }, saves: { $gte: 0 },
      $expr: { $and: [
        { $lte: ["$saves", "$shots"] },
        { $or: [{ $eq: ["$ga", null] }, { $eq: [{ $add: ["$saves", "$ga"] }, "$shots"] }] },
      ] },
    } : {}),
  };
  const value = metric === "svp" ? { $multiply: [{ $divide: ["$saves", "$shots"] }, 100] }
    : metric === "ppg" ? { $divide: ["$rawValue", "$games"] } : "$rawValue";
  return [
    { $match: match }, { $project: project }, { $match: filter },
    { $set: { value } },
    { $match: { value: { $gte: metric === "gaa" ? 0 : 0.000001, $lte: metric === "svp" ? 100 : 1000000 } } },
    { $sort: { value: metric === "gaa" ? 1 : -1, games: -1, name: 1, eliteId: 1 } },
    { $limit: limit },
    { $project: { _id: 0, name: 1, eliteId: 1, team: 1, league: 1, season: 1, position: 1, games: 1, value: 1 } },
  ];
}
