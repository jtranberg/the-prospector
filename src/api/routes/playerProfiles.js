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

router.post("/", requireAuth, async (req, res) => {
  const {
    eliteId,
    name,
    position,
    team,
    league,
    nationality,
    dateOfBirth,
    shoots,
    height,
    weight,
    imageUrl,
  } = req.body;

  if (!name?.trim()) {
    return res.status(400).json({ error: "Player name is required" });
  }

  const profile = await PlayerProfile.create({
    workspaceId: req.user.workspaceId,
    ownerUserId: req.user.id,
    eliteId: eliteId || "",
    name,
    position,
    team,
    league,
    nationality,
    dateOfBirth: dateOfBirth || null,
    shoots,
    height,
    weight,
    imageUrl,
  });

  res.status(201).json({ profile });
});

export default router;