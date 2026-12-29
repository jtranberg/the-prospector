import express from "express";
import PlayerClaim from "../models/PlayerClaim.js";
import Prospect from "../models/Prospect.js";
import PlayerInvitation from "../models/PlayerInvitation.js";
import { requireAuth, requireAdmin } from "../middleware/authMiddleware.js";

import { readClaimConsent, validVerification, prospectVisibilityFilter } from "../lib/playerConsent.js";
import { requireActiveMembership } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use((req, res, next) => { res.setHeader("Cache-Control", "private, no-store"); next(); });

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

router.post("/request", requireAuth, requireActiveMembership, async (req, res) => {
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

    const { consent, error } = readClaimConsent(req.body, req.user.workspaceType);
    if (error) return res.status(400).json({ error });
    const resolvedClaimType = prospectId
      ? "existing_prospect"
      : claimType || "new_player_profile";

    if (!playerName || !req.user.email || !["existing_prospect", "new_player_profile"].includes(resolvedClaimType)) {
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

      prospect = await Prospect.findOne({ $and: [{ _id: prospectId }, prospectVisibilityFilter(req.user)] });

      if (!prospect) {
        return res.status(404).json({
          error: "Prospect not found.",
        });
      }

      if (prospect.profileOwnerUserId && String(prospect.profileOwnerUserId) !== req.user.id) return res.status(409).json({ error: "This profile already has an owner." });
      if (prospect.dateOfBirth && /^\d{4}-\d{2}-\d{2}/.test(prospect.dateOfBirth) && prospect.dateOfBirth.slice(0, 10) !== consent.dateOfBirth) return res.status(400).json({ error: "Birth date does not match the existing record. Contact support for review." });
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
      if (!existingPendingClaim.consent?.consentedAt) {
        existingPendingClaim.consent = consent;
        existingPendingClaim.contactEmail = req.user.email;
        await existingPendingClaim.save();
      }
      return res.json({
        message: "Claim request already pending.",
        verificationEmail: VERIFICATION_EMAIL,
        claim: existingPendingClaim,
      });
    }

    const claim = await PlayerClaim.create({
      userId: req.user.id,
      prospectId: prospectId || null,
      eliteId: prospect?.eliteId || normalizeEliteId(eliteId),
      playerName: prospect?.name || playerName,
      contactEmail: req.user.email,
      consent,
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
        error: "Enter a valid numeric profile ID or official player profile URL.",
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
        error: "Approve and create the player profile before attaching an official profile ID.",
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
          message: "This profile ID is already attached to the player profile.",
          claim,
          prospect,
        });
      }

      return res.status(409).json({
        error: "This player profile already has an official profile ID.",
      });
    }

    const duplicateProspect = await Prospect.findOne({
      eliteId,
      _id: { $ne: prospect._id },
    });

    if (duplicateProspect) {
      return res.status(409).json({
        error: "That profile ID is already attached to another player profile.",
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
      message: "Profile ID attached. Official-record enrichment is now available.",
      claim,
      prospect,
    });
  } catch (error) {
    console.error("Unable to attach Elite ID:", error);

    if (error?.code === 11000) {
      return res.status(409).json({
        error: "That profile ID is already attached to another player profile.",
      });
    }

    res.status(500).json({
      error: "Could not attach the profile ID.",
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

    if (claim.status === "rejected") return res.status(409).json({ error: "Rejected claims must be resubmitted." });
    if (!validVerification(claim, req.body)) return res.status(400).json({ error: "Recorded claimant consent and independent age/authority verification are required before approval. Verify sharing permission if requested." });

    let prospect = null;

    if (claim.claimType === "new_player_profile") {
      const profile = claim.profileData || {};

      const resolvedEliteId =
        claim.eliteId?.trim() || `PLAYER-${claim._id.toString()}`;

      prospect = await Prospect.findOne({
        eliteId: resolvedEliteId,
      });

      if (prospect) {
        return res.status(409).json({ error: "This record already exists. Submit an existing-player claim instead." });
      } else {
        const duplicate = await Prospect.findOne({ name: claim.playerName }).collation({ locale: "en", strength: 2 });
        if (duplicate) return res.status(409).json({ error: "A matching name exists. Review the existing profile before approving this new-player request." });
        let genesis = {};
        if (claim.invitationId) {
          const invitation = await PlayerInvitation.findById(claim.invitationId);
          if (!invitation || invitation.status !== "accepted" || !invitation.profileRequested ||
              String(invitation.acceptedBy) !== String(claim.userId)) {
            return res.status(409).json({ error: "Invitation provenance is missing or invalid." });
          }
          genesis = { genesisCreatedAt: new Date(), genesisInvitationId: invitation._id };
          if (invitation.creditRequested && invitation.creditConsent) {
            genesis.genesisContributorName = invitation.inviterName;
          }
        }
        const parsedBirthYear = claim.consent.dateOfBirth
          ? Number.parseInt(claim.consent.dateOfBirth.slice(0, 4), 10)
          : null;

        prospect = await Prospect.create({
          eliteId: resolvedEliteId,
          ...genesis,
          name: claim.playerName,
          team: profile.team || "",
          league: profile.league || "",
          position: profile.position || "",
          dateOfBirth: claim.consent.dateOfBirth,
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

          manualDateOfBirth: claim.consent.dateOfBirth,
          manualJerseyNumber: profile.jerseyNumber || null,
          manualHeight: profile.height || null,
          manualWeight: profile.weight || null,
          manualShoots: profile.shoots || null,
          manualUpdatedAt: new Date(),

          profileOwnerUserId: claim.userId,
          profileOrigin: "player_submitted",
          profileVisibility: claim.consent.shareCard ? "members" : "private",
          profileAuthorityVerifiedAt: new Date(),
          profileApprovedAt: new Date(),

          source: "player_submission",
          status: "active",
          statusText: "Verified Player Profile",
          enriched: false,
          syncedAt: new Date(),
        });
      }

      prospect.profileOwnerUserId = claim.userId;
      prospect.profileAuthorityVerifiedAt = new Date();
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

      if (prospect.dateOfBirth && /^\d{4}-\d{2}-\d{2}/.test(prospect.dateOfBirth) && prospect.dateOfBirth.slice(0, 10) !== claim.consent.dateOfBirth) return res.status(409).json({ error: "Birth date differs from the record; resolve before approval." });
      if (prospect.profileOwnerUserId && String(prospect.profileOwnerUserId) !== String(claim.userId)) return res.status(409).json({ error: "This profile already has an owner." });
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
      prospect.profileAuthorityVerifiedAt = new Date();
      prospect.profileApprovedAt = new Date();
      await prospect.save();
    }

    claim.authorityVerification = {
      verifiedAt: new Date(), verifiedBy: req.user.id,
      reference: req.body.verificationReference.trim(), sharingVerified: req.body.sharingVerified === true,
    };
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
        error: "A player profile already exists with this profile ID.",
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

    if (claim.status === "approved") return res.status(409).json({ error: "Approved claims cannot be rejected through this endpoint." });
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

// A verified owner may withdraw sharing permission without renewing a subscription.
router.patch("/:id/private", requireAuth, async (req, res) => {
  try {
    const claim = await PlayerClaim.findOne({ _id: req.params.id, userId: req.user.id,
      status: "approved", claimType: "new_player_profile" });
    if (!claim) return res.status(404).json({ error: "Approved claim not found." });
    const result = await Prospect.updateOne({ _id: claim.prospectId, profileOwnerUserId: req.user.id },
      { $set: { profileVisibility: "private" } });
    if (!result.matchedCount) return res.status(404).json({ error: "Player profile not found." });
    claim.consent.shareCard = false;
    await claim.save();
    return res.json({ claim });
  } catch {
    return res.status(500).json({ error: "Could not update visibility." });
  }
});

export default router;
