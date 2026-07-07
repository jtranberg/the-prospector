import express from "express";
import PlayerClaim from "../models/PlayerClaim.js";
import Prospect from "../models/Prospect.js";
import { requireAuth, requireAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

const VERIFICATION_EMAIL = "united.sports.prospects@gmail.com";

router.post("/request", requireAuth, async (req, res) => {
  try {
    const {
      prospectId,
      eliteId = "",
      playerName,
      contactEmail,
      claimType,
    } = req.body;

    const resolvedClaimType = prospectId
      ? "existing_prospect"
      : claimType || "new_player_profile";

    if (!playerName || !contactEmail) {
      return res.status(400).json({
        error: "playerName and contactEmail are required.",
      });
    }

    let prospect = null;

    if (resolvedClaimType === "existing_prospect") {
      if (!prospectId) {
        return res.status(400).json({
          error: "prospectId is required for existing prospect claims.",
        });
      }

      prospect = await Prospect.findById(prospectId);

      if (!prospect) {
        return res.status(404).json({
          error: "Prospect not found.",
        });
      }

      const approvedClaim = await PlayerClaim.findOne({
        prospectId,
        status: "approved",
      });

      if (approvedClaim) {
        return res.status(409).json({
          error: "This player profile has already been claimed.",
        });
      }
    }

    const existingPendingClaim = await PlayerClaim.findOne({
      userId: req.user.id,
      prospectId: prospectId || null,
      playerName,
      status: "pending",
    });

    if (existingPendingClaim) {
      return res.json({
        message: "Claim request already pending.",
        verificationEmail: VERIFICATION_EMAIL,
        claim: existingPendingClaim,
      });
    }

    const claim = await PlayerClaim.create({
      userId: req.user.id,
      prospectId: prospectId || null,
      eliteId: eliteId || prospect?.eliteId || "",
      playerName,
      contactEmail,
      claimType: resolvedClaimType,
      status: "pending",
    });

    res.status(201).json({
      message: "Claim request submitted.",
      verificationEmail: VERIFICATION_EMAIL,
      claim,
    });
  } catch (error) {
    console.error("Player claim request failed:", error);

    res.status(500).json({
      error: "Could not submit claim request.",
    });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const claims = await PlayerClaim.find({ userId: req.user.id }).sort({
      createdAt: -1,
    });

    res.json({ claims });
  } catch (error) {
    console.error("Unable to load player claims:", error);

    res.status(500).json({
      error: "Could not load player claims.",
    });
  }
});

router.get("/pending", requireAuth, requireAdmin, async (req, res) => {
  try {
    const claims = await PlayerClaim.find({ status: "pending" }).sort({
      createdAt: -1,
    });

    res.json({ claims });
  } catch (error) {
    console.error("Unable to load pending player claims:", error);

    res.status(500).json({
      error: "Could not load pending player claims.",
    });
  }
});

router.patch("/:id/approve", requireAuth, requireAdmin, async (req, res) => {
  try {
    const claim = await PlayerClaim.findById(req.params.id);

    if (!claim) {
      return res.status(404).json({
        error: "Claim not found.",
      });
    }

    if (claim.status === "approved") {
      return res.json({
        message: "Claim is already approved.",
        claim,
      });
    }

    if (claim.prospectId) {
      const existingApprovedClaim = await PlayerClaim.findOne({
        prospectId: claim.prospectId,
        status: "approved",
        _id: { $ne: claim._id },
      });

      if (existingApprovedClaim) {
        return res.status(409).json({
          error: "This player profile already has an approved claim.",
        });
      }
    }

    claim.status = "approved";
    claim.approvedBy = req.user.id;
    claim.approvedAt = new Date();
    claim.adminNotes = req.body.adminNotes || claim.adminNotes || "";

    await claim.save();

    res.json({
      message: "Player claim approved.",
      claim,
    });
  } catch (error) {
    console.error("Unable to approve player claim:", error);

    res.status(500).json({
      error: "Could not approve player claim.",
    });
  }
});

router.patch("/:id/reject", requireAuth, requireAdmin, async (req, res) => {
  try {
    const claim = await PlayerClaim.findById(req.params.id);

    if (!claim) {
      return res.status(404).json({
        error: "Claim not found.",
      });
    }

    claim.status = "rejected";
    claim.adminNotes = req.body.adminNotes || claim.adminNotes || "";

    await claim.save();

    res.json({
      message: "Player claim rejected.",
      claim,
    });
  } catch (error) {
    console.error("Unable to reject player claim:", error);

    res.status(500).json({
      error: "Could not reject player claim.",
    });
  }
});

export default router;