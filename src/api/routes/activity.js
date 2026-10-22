import express from "express";

import { requireAuth } from "../middleware/authMiddleware.js";
import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";
import getUserActivityModel from "../models/UserActivity.js";

import {
  ACTIVITY_EVENTS,
  CONSENT_VERSION,
} from "../../lib/activityEvents.js";

const router = express.Router();

const EVENT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

router.post("/", requireAuth, async (req, res, next) => {
  const {
    eventName,
    eventId,
    consentVersion,
  } = req.body || {};

  if (
    !ACTIVITY_EVENTS.includes(eventName) ||
    consentVersion !== CONSENT_VERSION ||
    typeof eventId !== "string" ||
    !EVENT_ID_PATTERN.test(eventId)
  ) {
    return res.status(400).json({
      error: "Invalid activity event or consent version.",
    });
  }

  try {
    const connection = getAuthConnection();
    const User = getUserModel(connection);
    const Activity = getUserActivityModel(connection);

    // Ensure deduplication and retention indexes exist.
    await Activity.init();

    // Account identity comes from the verified login token.
    const userId = req.user.id;

    const user = await User.findById(userId)
      .select("subscriptionStatus platformRole")
      .lean();

    if (!user) {
      return res.status(401).json({
        error: "Account not found.",
      });
    }

    // Keep administrator activity out of product usage reports.
    if (user.platformRole === "ADMIN") {
      return res.sendStatus(204);
    }

    const recentEvents = await Activity.countDocuments({
      userId,
      recordedAt: {
        $gte: new Date(Date.now() - 60_000),
      },
    });

    if (recentEvents >= 120) {
      return res.status(429).json({
        error: "Activity limit reached.",
      });
    }

    await Activity.create({
      userId,
      eventId,
      eventName,
      consentVersion,
      duringTrial: user.subscriptionStatus === "trialing",
    });

    return res.sendStatus(204);
  } catch (error) {
    // A retried event has already been recorded successfully.
    if (error.code === 11000) {
      return res.sendStatus(204);
    }

    return next(error);
  }
});

export default router;