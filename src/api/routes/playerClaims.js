import express from "express";
import PlayerClaim from "../models/PlayerClaim.js";
import Prospect from "../models/Prospect.js";
import PlayerInvitation from "../models/PlayerInvitation.js";
import { requireAuth, requireAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

const VERIFICATION_EMAIL = "appintelligence.ca@gmail.com";

function normalizeEliteId(value) {
  const candidate = String(value || "").trim();

  if (!candidate) return "";

  const urlMatch = candidate.match(
    /eliteprospects\.com\/player\/(\d+)(?:\/|$)/i,
  );

  const resolvedId = urlMatch?.[1] || candidate;

  return /^\d+$/.test(resolvedId) ? resolvedId : "";
}

router.post("/request", requireAuth, async (req, res) => {
  try {
    const {
      prospectId,
      eliteId = "",
      playerName,
      contactEmail,
      claimType,
      jerseyNumber = "",
      dateOfBirth = "",
      nationality = "",
      placeOfBirth = "",
      position = "",
      shoots = "",
      catches = "",
      height = "",
      weight = "",
      team = "",
      league = "",
      school = "",
      graduationYear = "",
      imageUrl = "",
      videoUrl = "",
      coachName = "",
      bio = "",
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
      profileData: {
        jerseyNumber,
        dateOfBirth,
        nationality,
        placeOfBirth,
        position,
        shoots,
        catches,
        height,
        weight,
        team,
        league,
        school,
        graduationYear,
        imageUrl,
        videoUrl,
        coachName,
        bio,
      },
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
    const claims = await PlayerClaim.find({
      $or: [
        { status: "pending" },
        {
          status: "approved",
          claimType: "new_player_profile",
          eliteId: /^PLAYER-/i,
        },
        {
          status: "approved",
          claimType: "new_player_profile",
          prospectId: null,
        },
      ],
    }).sort({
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

router.patch("/:id/elite-id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const eliteId = normalizeEliteId(req.body.eliteId);

    if (!eliteId) {
      return res.status(400).json({
        error: "Enter a valid numeric Elite ID or Elite Prospects player URL.",
      });
    }

    const claim = await PlayerClaim.findById(req.params.id);

    if (!claim) {
      return res.status(404).json({
        error: "Claim not found.",
      });
    }

    if (claim.status !== "approved" || !claim.prospectId) {
      return res.status(400).json({
        error: "Approve and create the player profile before attaching an Elite ID.",
      });
    }

    const prospect = await Prospect.findById(claim.prospectId);

    if (!prospect) {
      return res.status(404).json({
        error: "Prospect not found.",
      });
    }

    const currentEliteId = String(prospect.eliteId || "").trim();

    if (currentEliteId && !currentEliteId.toUpperCase().startsWith("PLAYER-")) {
      if (currentEliteId === eliteId) {
        return res.json({
          message: "This Elite ID is already attached to the player profile.",
          claim,
          prospect,
        });
      }

      return res.status(409).json({
        error: "This player profile already has an official Elite ID.",
      });
    }

    const duplicateProspect = await Prospect.findOne({
      eliteId,
      _id: { $ne: prospect._id },
    });

    if (duplicateProspect) {
      return res.status(409).json({
        error: "That Elite ID is already attached to another player profile.",
      });
    }

    const temporaryEliteId = prospect.eliteId;

    prospect.eliteId = eliteId;
    await prospect.save();

    claim.eliteId = eliteId;
    claim.adminNotes = [
      claim.adminNotes,
      `Elite ID ${eliteId} attached; replaced ${temporaryEliteId}.`,
    ]
      .filter(Boolean)
      .join("\n");

    await claim.save();

    res.json({
      message: "Elite ID attached. Official-record enrichment is now available.",
      claim,
      prospect,
    });
  } catch (error) {
    console.error("Unable to attach Elite ID:", error);

    if (error?.code === 11000) {
      return res.status(409).json({
        error: "That Elite ID is already attached to another player profile.",
      });
    }

    res.status(500).json({
      error: "Could not attach the Elite ID.",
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

    if (claim.status === "approved" && claim.prospectId) {
      const prospect = await Prospect.findById(claim.prospectId);

      return res.json({
        message: "Claim is already approved.",
        claim,
        prospect,
      });
    }

    let prospect = null;

    if (claim.claimType === "new_player_profile") {
      const profile = claim.profileData || {};

      const resolvedEliteId =
        claim.eliteId?.trim() || `PLAYER-${claim._id.toString()}`;

      prospect = await Prospect.findOne({
        eliteId: resolvedEliteId,
      });

      if (prospect) {
        const conflictingClaim = await PlayerClaim.findOne({
          prospectId: prospect._id,
          status: "approved",
          _id: { $ne: claim._id },
        });

        if (conflictingClaim) {
          return res.status(409).json({
            error: "This player profile already has an approved claim.",
          });
        }
      } else {
        let genesis = {};
        if (claim.invitationId) {
          const invitation = await PlayerInvitation.findById(claim.invitationId);
          if (!invitation || invitation.status !== "accepted" || !invitation.profileRequested ||
              String(invitation.acceptedBy) !== String(claim.userId)) {
            return res.status(409).json({ error: "Invitation provenance is missing or invalid." });
          }
          // Admin review must resolve name collisions instead of minting a second profile.
          const duplicate = await Prospect.findOne({ name: claim.playerName }).collation({ locale: "en", strength: 2 });
          if (duplicate) return res.status(409).json({ error: "A matching name exists. Review the existing profile before approving this new-player request." });
          genesis = { genesisCreatedAt: new Date(), genesisInvitationId: invitation._id };
          if (invitation.creditRequested && invitation.creditConsent) {
            genesis.genesisContributorName = invitation.inviterName;
          }
        }
        const parsedBirthYear = profile.dateOfBirth
          ? Number.parseInt(profile.dateOfBirth.slice(0, 4), 10)
          : null;

        prospect = await Prospect.create({
          eliteId: resolvedEliteId,
          ...genesis,
          name: claim.playerName,
          team: profile.team || "",
          league: profile.league || "",
          position: profile.position || "",
          dateOfBirth: profile.dateOfBirth || "",
          yearOfBirth: Number.isFinite(parsedBirthYear)
            ? parsedBirthYear
            : undefined,
          nationality: profile.nationality || "",
          placeOfBirth: profile.placeOfBirth || "",
          shoots: profile.shoots || "",
          height: profile.height || "",
          weight: profile.weight || "",
          jerseyNumber: profile.jerseyNumber || "",
          imageUrl: profile.imageUrl || "",
          school: profile.school || "",
          graduationYear: profile.graduationYear || "",
          videoUrl: profile.videoUrl || "",
          coachName: profile.coachName || "",
          bio: profile.bio || "",

          manualDateOfBirth: profile.dateOfBirth || null,
          manualJerseyNumber: profile.jerseyNumber || null,
          manualHeight: profile.height || null,
          manualWeight: profile.weight || null,
          manualShoots: profile.shoots || null,
          manualUpdatedAt: new Date(),

          profileOwnerUserId: claim.userId,
          profileOrigin: "player_submitted",
          profileApprovedAt: new Date(),

          source: "player_submission",
          status: "active",
          statusText: "Verified Player Profile",
          enriched: false,
          syncedAt: new Date(),
        });
      }

      prospect.profileOwnerUserId = claim.userId;
      prospect.profileApprovedAt = new Date();
      await prospect.save();

      claim.prospectId = prospect._id;
      claim.eliteId = prospect.eliteId;
    } else {
      if (!claim.prospectId) {
        return res.status(400).json({
          error: "This existing-player claim is missing its prospect ID.",
        });
      }

      prospect = await Prospect.findById(claim.prospectId);

      if (!prospect) {
        return res.status(404).json({
          error: "Prospect not found.",
        });
      }

      const conflictingClaim = await PlayerClaim.findOne({
        prospectId: claim.prospectId,
        status: "approved",
        _id: { $ne: claim._id },
      });

      if (conflictingClaim) {
        return res.status(409).json({
          error: "This player profile already has an approved claim.",
        });
      }

      prospect.profileOwnerUserId = claim.userId;
      prospect.profileApprovedAt = new Date();
      await prospect.save();
    }

    claim.status = "approved";
    claim.approvedBy = req.user.id;
    claim.approvedAt = new Date();
    claim.adminNotes = req.body.adminNotes || claim.adminNotes || "";

    await claim.save();

    res.json({
      message: "Player profile created and claim approved.",
      claim,
      prospect,
    });
  } catch (error) {
    console.error("Unable to approve player claim:", error);

    if (error?.code === 11000) {
      return res.status(409).json({
        error: "A player profile already exists with this Elite ID.",
      });
    }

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
