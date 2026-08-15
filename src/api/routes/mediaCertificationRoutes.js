import crypto from "crypto";
import express from "express";

import { getAuthConnection } from "../db/authDb.js";
import { requireAdmin, requireAuth } from "../middleware/authMiddleware.js";
import getUserModel from "../models/User.js";

const router = express.Router();

function getUserModelForAuthDb() {
  return getUserModel(getAuthConnection());
}

function getSafeCertification(user) {
  return {
    userId: user._id.toString(),
    name: user.name || "Media Member",
    email: user.email,
    plan: user.plan,
    mediaCertId: user.mediaCertId || "",
    status: user.mediaCertificationStatus || "not_requested",
    requestedAt: user.mediaCertificationRequestedAt || null,
    approvedAt: user.mediaCertificationApprovedAt || null,
    rejectedAt: user.mediaCertificationRejectedAt || null,
    adminNotes: user.mediaCertificationAdminNotes || "",
  };
}

function createMediaCertId(user) {
  const userSuffix = user._id.toString().slice(-6).toUpperCase();
  const randomSuffix = crypto.randomBytes(2).toString("hex").toUpperCase();

  return `MEDIA-${userSuffix}-${randomSuffix}`;
}

router.post("/request", requireAuth, async (req, res) => {
  try {
    const User = getUserModelForAuthDb();
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        error: "User not found.",
      });
    }

    if (user.plan !== "media" && user.platformRole !== "ADMIN") {
      return res.status(403).json({
        error: "A Media membership is required to request certification.",
      });
    }

    if (user.mediaCertificationStatus === "approved" && user.mediaCertId) {
      return res.json({
        message: "Your Media certification is already approved.",
        certification: getSafeCertification(user),
      });
    }

    if (user.mediaCertificationStatus === "pending") {
      return res.json({
        message: "Your Media certification request is already pending.",
        certification: getSafeCertification(user),
      });
    }

    user.mediaCertificationStatus = "pending";
    user.mediaCertificationRequestedAt = new Date();
    user.mediaCertificationApprovedAt = null;
    user.mediaCertificationRejectedAt = null;
    user.mediaCertificationApprovedBy = null;
    user.mediaCertificationAdminNotes = "";
    user.mediaCertId = undefined;

    await user.save();

    return res.status(201).json({
      message: "Media certification request submitted.",
      certification: getSafeCertification(user),
    });
  } catch (error) {
    console.error("Unable to request Media certification:", error);

    return res.status(500).json({
      error: "Could not submit Media certification request.",
    });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const User = getUserModelForAuthDb();
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        error: "User not found.",
      });
    }

    return res.json({
      certification: getSafeCertification(user),
    });
  } catch (error) {
    console.error("Unable to load Media certification:", error);

    return res.status(500).json({
      error: "Could not load Media certification.",
    });
  }
});

router.get("/pending", requireAuth, requireAdmin, async (_req, res) => {
  try {
    const User = getUserModelForAuthDb();
    const users = await User.find({
      mediaCertificationStatus: "pending",
    }).sort({ mediaCertificationRequestedAt: -1 });

    return res.json({
      requests: users.map(getSafeCertification),
    });
  } catch (error) {
    console.error("Unable to load pending Media certifications:", error);

    return res.status(500).json({
      error: "Could not load pending Media certifications.",
    });
  }
});

router.patch("/:userId/approve", requireAuth, requireAdmin, async (req, res) => {
  try {
    const User = getUserModelForAuthDb();
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({
        error: "Media certification request not found.",
      });
    }

    if (user.mediaCertificationStatus === "approved" && user.mediaCertId) {
      return res.json({
        message: "Media certification is already approved.",
        certification: getSafeCertification(user),
      });
    }

    if (user.mediaCertificationStatus !== "pending") {
      return res.status(409).json({
        error: "Only pending Media certification requests can be approved.",
      });
    }

    user.mediaCertId = createMediaCertId(user);
    user.mediaCertificationStatus = "approved";
    user.mediaCertificationApprovedAt = new Date();
    user.mediaCertificationRejectedAt = null;
    user.mediaCertificationApprovedBy = req.user.id;
    user.mediaCertificationAdminNotes = String(
      req.body.adminNotes || "",
    )
      .trim()
      .slice(0, 1000);

    await user.save();

    return res.json({
      message: "Media certification approved.",
      certification: getSafeCertification(user),
    });
  } catch (error) {
    console.error("Unable to approve Media certification:", error);

    return res.status(500).json({
      error: "Could not approve Media certification.",
    });
  }
});

router.patch("/:userId/reject", requireAuth, requireAdmin, async (req, res) => {
  try {
    const User = getUserModelForAuthDb();
    const user = await User.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({
        error: "Media certification request not found.",
      });
    }

    if (user.mediaCertificationStatus !== "pending") {
      return res.status(409).json({
        error: "Only pending Media certification requests can be rejected.",
      });
    }

    user.mediaCertId = undefined;
    user.mediaCertificationStatus = "rejected";
    user.mediaCertificationApprovedAt = null;
    user.mediaCertificationRejectedAt = new Date();
    user.mediaCertificationApprovedBy = null;
    user.mediaCertificationAdminNotes = String(
      req.body.adminNotes || "",
    )
      .trim()
      .slice(0, 1000);

    await user.save();

    return res.json({
      message: "Media certification rejected.",
      certification: getSafeCertification(user),
    });
  } catch (error) {
    console.error("Unable to reject Media certification:", error);

    return res.status(500).json({
      error: "Could not reject Media certification.",
    });
  }
});

export default router;