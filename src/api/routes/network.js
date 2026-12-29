import express from "express";
import Prospect from "../models/Prospect.js";
import getNetworkFollowModel from "../models/NetworkFollow.js";
import { getNetworkConnection } from "../db/networkDb.js";
import { requireAuth, requireActiveMembership, requireAdmin } from "../middleware/authMiddleware.js";
import { isNetworkEligible, validNetworkAthleteId } from "../lib/networkPolicy.js";
import { describeNetworkReach } from "../../lib/networkMilestones.js";

const router = express.Router();
router.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});

async function eligibleAthlete(athleteId) {
  if (!validNetworkAthleteId(athleteId)) return false;
  const player = await Prospect.findOne({ eliteId: athleteId })
    .select("eliteId profileOrigin source profileVisibility dateOfBirth yearOfBirth networkOptOut").lean();
  return isNetworkEligible(player);
}

function availableModel(res) {
  const connection = getNetworkConnection();
  if (!connection) {
    res.status(503).json({ error: "Network temporarily unavailable" });
    return null;
  }
  return getNetworkFollowModel(connection);
}

async function summary(Follow, athleteId, actorId) {
  const [count, relationship] = await Promise.all([
    Follow.countDocuments({ athleteId }),
    Follow.exists({ athleteId, actorId }),
  ]);
  return { athleteId, following: Boolean(relationship), reach: describeNetworkReach(count) };
}

function guarded(action) {
  return async (req, res) => {
    try {
      await action(req, res);
    } catch {
      console.error("Prospector Network request failed");
      res.status(503).json({ error: "Network temporarily unavailable" });
    }
  };
}

router.get("/athletes/:id", requireAuth, requireActiveMembership, guarded(async (req, res) => {
  const athleteId = req.params.id;
  if (!(await eligibleAthlete(athleteId))) return res.status(404).json({ error: "Network profile unavailable" });
  const Follow = availableModel(res);
  if (!Follow) return;
  res.json(await summary(Follow, athleteId, req.user.id));
}));

router.put("/athletes/:id/follow", requireAuth, requireActiveMembership, guarded(async (req, res) => {
  const athleteId = req.params.id;
  if (!(await eligibleAthlete(athleteId))) return res.status(404).json({ error: "Network profile unavailable" });
  const Follow = availableModel(res);
  if (!Follow) return;
  // Identity always comes from verified auth, not request data.
  const actorId = req.user.id;
  try {
    await Follow.updateOne({ athleteId, actorId }, { $setOnInsert: { athleteId, actorId } }, { upsert: true, runValidators: true });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    // A concurrent idempotent follow may have won the unique-index race.
  }
  // If a staff opt-out raced with the insertion, remove the new relationship
  // instead of returning a count or leaving a follow on a suppressed profile.
  if (!(await eligibleAthlete(athleteId))) {
    await Follow.deleteOne({ athleteId, actorId });
    return res.status(404).json({ error: "Network profile unavailable" });
  }
  res.json(await summary(Follow, athleteId, actorId));
}));

// Permit removal even after membership expires or the athlete is opted out.
router.delete("/athletes/:id/follow", requireAuth, guarded(async (req, res) => {
  const athleteId = req.params.id;
  if (!validNetworkAthleteId(athleteId)) return res.status(404).json({ error: "Network profile unavailable" });
  const Follow = availableModel(res);
  if (!Follow) return;
  await Follow.deleteOne({ athleteId, actorId: req.user.id });
  if (!req.user.membershipActive || !(await eligibleAthlete(athleteId))) {
    return res.json({ athleteId, following: false });
  }
  res.json(await summary(Follow, athleteId, req.user.id));
}));

// Staff-only suppression after verifying an athlete's opt-out request.
// Hide the profile first so even a network DB outage cannot expose its counts.
router.post("/athletes/:id/opt-out", requireAuth, requireAdmin, guarded(async (req, res) => {
  const athleteId = req.params.id;
  if (!validNetworkAthleteId(athleteId)) return res.status(404).json({ error: "Network profile unavailable" });
  const player = await Prospect.findOneAndUpdate(
    { eliteId: athleteId, source: "elite_prospects", profileOrigin: { $ne: "player_submitted" } },
    { $set: { networkOptOut: true } },
  );
  if (!player) return res.status(404).json({ error: "Network profile unavailable" });
  const Follow = availableModel(res);
  if (!Follow) return;
  await Follow.deleteMany({ athleteId });
  res.json({ optedOut: true });
}));

export default router;
