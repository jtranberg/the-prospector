import express from "express";
import Prospect from "../models/Prospect.js";
import { requireAuth, requireActiveMembership } from "../middleware/authMiddleware.js";
import { LEADERBOARD_METRICS, validateLeaderboardRequest } from "../../lib/assistantLeaderboards.js";
import { buildLeaderboardPipeline, leaderboardSample } from "../lib/assistantLeaderboardPipeline.js";
import { leaderboardFailureDetails } from "../lib/assistantLeaderboardDiagnostics.js";

const router = express.Router();
const quotas = new Map();
let activeQueries = 0;
const WINDOW = 60_000;

router.use((_req, res, next) => { res.set("Cache-Control", "private, no-store"); next(); });

function allow(id, now = Date.now()) {
  for (const [key, quota] of quotas) if (quota.until <= now) quotas.delete(key);
  if (!quotas.has(id)) {
    if (quotas.size >= 5000) return false;
    quotas.set(id, { count: 0, until: now + WINDOW });
  }
  const quota = quotas.get(id);
  if (quota.count >= 8) return false;
  quota.count++;
  return true;
}

router.post("/leaderboard", requireAuth, requireActiveMembership, async (req, res) => {
  const choice = validateLeaderboardRequest(req.body);
  if (!choice) return res.status(400).json({ error: "Invalid leaderboard request." });
  if (!allow(req.user.id)) return res.status(429).json({ error: "Too many requests. Try again in a minute." });
  if (activeQueries >= 3) return res.status(429).json({ error: "Leaderboard service is busy. Try again shortly." });
  activeQueries++;
  const startedAt = Date.now();
  try {
    const rows = await Prospect.aggregate(buildLeaderboardPipeline(choice)).option({ maxTimeMS: 5000 });
    const payload = {
      metric: choice.metric, label: LEADERBOARD_METRICS[choice.metric].label,
      league: choice.league || null, season: choice.season || null,
      sample: leaderboardSample(choice.metric),
      scope: "Stored latest regular-season records, not a complete league ranking or career totals. Records may be incomplete or from different leagues and seasons.",
      rows: rows.map(({ name, eliteId, team, league, season, position, games, value }) => ({
        name, profileId: String(eliteId || ""), team, league, season, position, games, value,
      })),
    };
    res.json(payload);
  } catch (error) {
    console.error("Assistant leaderboard query failed",
      leaderboardFailureDetails(choice.metric, error, Date.now() - startedAt));
    res.status(503).json({ error: "Leaderboard unavailable. Try again shortly." });
  } finally {
    activeQueries--;
  }
});

export default router;
