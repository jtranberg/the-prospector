import express from "express";
import PlayerProfile from "../models/PlayerProfile.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/mine", requireAuth, async (req, res) => {
  const profile = await PlayerProfile.findOne({
    ownerUserId: req.user.id,
    workspaceId: req.user.workspaceId,
  }).sort({ createdAt: -1 });

  res.json({ profile });
});

// Profiles must go through the verified claim flow; no alternate creation path.
router.post("/", requireAuth, (req, res) => {
  res.status(403).json({ error: "Submit an adult player or guardian claim for verification via /api/player-claims/request." });
});

export default router;