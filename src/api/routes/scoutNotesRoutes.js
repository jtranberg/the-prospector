import express from "express";

import { getAuthConnection } from "../db/authDb.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import ScoutNote from "../models/ScoutNote.js";
import getUserModel from "../models/User.js";

const router = express.Router();

const NOTE_STATUSES = new Set([
  "watch",
  "follow_up",
  "priority",
  "archived",
]);

function getSafeNote(note) {
  if (!note) return null;

  return {
    id: note._id.toString(),
    eliteId: note.eliteId,
    playerName: note.playerName,
    notes: note.notes,
    status: note.status,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}

async function requireScoutAccess(req, res, next) {
  try {
    const User = getUserModel(getAuthConnection());
    const user = await User.findById(req.user.id);

    if (!user || !user.isActive) {
      return res.status(403).json({
        error: "Active Scout access is required.",
      });
    }

    const isAdmin = user.platformRole === "ADMIN";
    const hasScoutPlan = ["scout", "founder"].includes(user.plan);
    const hasActiveAccess =
      user.lifetimeAccess ||
      ["active", "trialing"].includes(user.subscriptionStatus);

    if (!isAdmin && (!hasScoutPlan || !hasActiveAccess)) {
      return res.status(403).json({
        error: "An active Scout membership is required.",
      });
    }

    next();
  } catch (error) {
    console.error("Unable to verify Scout access:", error);

    return res.status(500).json({
      error: "Could not verify Scout access.",
    });
  }
}

router.get("/:eliteId", requireAuth, requireScoutAccess, async (req, res) => {
  try {
    const eliteId = String(req.params.eliteId || "").trim();

    if (!eliteId) {
      return res.status(400).json({
        error: "eliteId is required.",
      });
    }

    const note = await ScoutNote.findOne({
      userId: req.user.id,
      eliteId,
    });

    return res.json({
      note: getSafeNote(note),
    });
  } catch (error) {
    console.error("Unable to load Scout note:", error);

    return res.status(500).json({
      error: "Could not load Scout note.",
    });
  }
});

router.put("/:eliteId", requireAuth, requireScoutAccess, async (req, res) => {
  try {
    const eliteId = String(req.params.eliteId || "").trim();
    const playerName = String(req.body.playerName || "Unknown Player")
      .trim()
      .slice(0, 160);
    const notes = String(req.body.notes || "").trim().slice(0, 5000);
    const status = String(req.body.status || "watch").trim();

    if (!eliteId) {
      return res.status(400).json({
        error: "eliteId is required.",
      });
    }

    if (!NOTE_STATUSES.has(status)) {
      return res.status(400).json({
        error: "Invalid Scout note status.",
      });
    }

    const note = await ScoutNote.findOneAndUpdate(
      {
        userId: req.user.id,
        eliteId,
      },
      {
        $set: {
          playerName,
          notes,
          status,
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      },
    );

    return res.json({
      message: "Scout note saved.",
      note: getSafeNote(note),
    });
  } catch (error) {
    console.error("Unable to save Scout note:", error);

    return res.status(500).json({
      error: "Could not save Scout note.",
    });
  }
});

router.delete(
  "/:eliteId",
  requireAuth,
  requireScoutAccess,
  async (req, res) => {
    try {
      const eliteId = String(req.params.eliteId || "").trim();

      if (!eliteId) {
        return res.status(400).json({
          error: "eliteId is required.",
        });
      }

      await ScoutNote.findOneAndDelete({
        userId: req.user.id,
        eliteId,
      });

      return res.json({
        message: "Scout note deleted.",
      });
    } catch (error) {
      console.error("Unable to delete Scout note:", error);

      return res.status(500).json({
        error: "Could not delete Scout note.",
      });
    }
  },
);

export default router;
