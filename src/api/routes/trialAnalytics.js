import express from "express";

import {
  requireAuth,
  requireAdmin,
} from "../middleware/authMiddleware.js";

import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";
import getUserActivityModel from "../models/UserActivity.js";

const router = express.Router();

const STAGES = [
  "all",
  "registered",
  "trialing",
  "canceling",
  "converted",
  "ended",
  "unconfirmed",
];

const ROLES = [
  "all",
  "SCOUT",
  "PLAYER",
  "FAMILY",
  "MEDIA",
  "FAN",
  "TEAM",
];

export function trialStageExpression(now = new Date()) {
  return {
    $switch: {
      branches: [
        {
          case: {
            $and: [
              {
                $ne: [
                  { $ifNull: ["$trialStartedAt", null] },
                  null,
                ],
              },
              {
                $ne: [
                  { $ifNull: ["$trialConvertedAt", null] },
                  null,
                ],
              },
            ],
          },
          then: "converted",
        },
        {
          case: {
            $and: [
              { $eq: ["$subscriptionStatus", "trialing"] },
              { $eq: ["$cancelAtPeriodEnd", true] },
            ],
          },
          then: "canceling",
        },
        {
          case: {
            $eq: ["$subscriptionStatus", "trialing"],
          },
          then: "trialing",
        },
        {
          case: {
            $and: [
              {
                $ne: [
                  { $ifNull: ["$trialStartedAt", null] },
                  null,
                ],
              },
              {
                $or: [
                  {
                    $eq: ["$subscriptionStatus", "canceled"],
                  },
                  {
                    $lt: ["$trialEndsAt", now],
                  },
                ],
              },
            ],
          },
          then: "ended",
        },
        {
          case: {
            $and: [
              { $eq: ["$plan", "free"] },
              { $eq: ["$subscriptionStatus", "inactive"] },
            ],
          },
          then: "registered",
        },
      ],
      default: "unconfirmed",
    },
  };
}

router.get(
  "/",
  requireAuth,
  requireAdmin,
  async (req, res, next) => {
    const validQueryTypes = [
      "search",
      "stage",
      "role",
      "page",
    ].every(
      (key) =>
        req.query[key] === undefined ||
        typeof req.query[key] === "string",
    );

    if (!validQueryTypes) {
      return res.status(400).json({
        error: "Invalid report filters.",
      });
    }

    const {
      search = "",
      stage = "all",
      role = "all",
      page = "1",
    } = req.query;

    if (
      !STAGES.includes(stage) ||
      !ROLES.includes(role) ||
      !/^[1-9]\d{0,5}$/.test(page) ||
      search.length > 100
    ) {
      return res.status(400).json({
        error: "Invalid report filters.",
      });
    }

    try {
      const connection = getAuthConnection();

      const User = getUserModel(connection);
      const Workspace = getWorkspaceModel(connection);
      const Activity = getUserActivityModel(connection);

      const pageSize = 20;
      const pageNumber = Number(page);

      const match = {
        platformRole: { $ne: "ADMIN" },
        moderationStatus: { $ne: "removed" },
        lifetimeAccess: { $ne: true },
        plan: { $ne: "founder" },
      };

      if (search.trim()) {
        // Treat search text literally, not as a regular expression.
        const literal = search
          .trim()
          .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        match.$or = [
          {
            email: {
              $regex: literal,
              $options: "i",
            },
          },
          {
            name: {
              $regex: literal,
              $options: "i",
            },
          },
        ];
      }

      const filters = {};

      if (stage !== "all") {
        filters.stage = stage;
      }

      if (role !== "all") {
        filters.role = role;
      }

      const [report] = await User.aggregate([
        { $match: match },

        {
          $lookup: {
            from: Workspace.collection.name,
            localField: "workspaceId",
            foreignField: "_id",
            as: "workspace",
          },
        },

        {
          $addFields: {
            stage: trialStageExpression(),
            role: {
              $arrayElemAt: [
                "$workspace.workspaceType",
                0,
              ],
            },
          },
        },

        { $match: filters },

        {
          $facet: {
            rows: [
              {
                $sort: {
                  createdAt: -1,
                  _id: -1,
                },
              },
              {
                $skip: (pageNumber - 1) * pageSize,
              },
              { $limit: pageSize },
              {
                $project: {
                  name: 1,
                  email: 1,
                  createdAt: 1,
                  lastLoginAt: 1,
                  role: 1,
                  stage: 1,
                  plan: 1,
                  subscriptionStatus: 1,
                  trialStartedAt: 1,
                  trialEndsAt: 1,
                  firstPaidAt: 1,
                  trialConvertedAt: 1,
                  cancellationRequestedAt: 1,
                  subscriptionCanceledAt: 1,
                  cancelAtPeriodEnd: 1,
                },
              },
            ],

            counts: [
              {
                $group: {
                  _id: "$stage",
                  count: { $sum: 1 },
                },
              },
            ],
          },
        },
      ]);

      const users = report.rows;

      const activity = await Activity.aggregate([
        {
          $match: {
            userId: {
              $in: users.map((user) => user._id),
            },
            recordedAt: {
              $gte: new Date(
                Date.now() - 180 * 86_400_000,
              ),
            },
          },
        },
        {
          $group: {
            _id: {
              userId: "$userId",
              eventName: "$eventName",
            },

            count: { $sum: 1 },

            trialCount: {
              $sum: {
                $cond: ["$duringTrial", 1, 0],
              },
            },

            firstAt: { $min: "$recordedAt" },
            lastAt: { $max: "$recordedAt" },

            days: {
              $addToSet: {
                $dateToString: {
                  date: "$recordedAt",
                  format: "%Y-%m-%d",
                  timezone: "UTC",
                },
              },
            },
          },
        },
      ]);

      const counts = Object.fromEntries(
        report.counts.map((item) => [
          item._id,
          item.count,
        ]),
      );

      const total = report.counts.reduce(
        (sum, item) => sum + item.count,
        0,
      );

      return res.json({
        users: users.map((user) => ({
          ...user,
          activity: activity.filter(
            (item) =>
              String(item._id.userId) ===
              String(user._id),
          ),
        })),
        counts,
        total,
        page: pageNumber,
        pageSize,
        pages: Math.max(
          1,
          Math.ceil(total / pageSize),
        ),
      });
    } catch (error) {
      return next(error);
    }
  },
);

export default router;