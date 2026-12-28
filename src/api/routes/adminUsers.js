
import express from "express";
import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { parseAdminUserSearch } from "../utils/adminUserSearch.js";

const router = express.Router();

function requireAdmin(req, res, next) {
  if (req.user?.platformRole !== "ADMIN") {
    return res.status(403).json({ error: "Admin access required." });
  }

  next();
}

router.get("/users", requireAuth, requireAdmin, async (req, res) => {
  try {
    const search = parseAdminUserSearch(req.query);
    if (!search) {
      return res.status(400).json({ error: "Invalid user search parameters." });
    }

    const authConnection = getAuthConnection();
    const User = getUserModel(authConnection);

    const { filter } = search;
    const pageSize = 25;
    const total = await User.countDocuments(filter);
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(search.page, pages);

    const users = await User.find(filter)
      .select(
        "name email platformRole plan subscriptionStatus lifetimeAccess stripeCustomerId stripeSubscriptionId createdAt",
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize);

    res.json({ users, total, page, pages, pageSize });
  } catch (error) {
    console.error("Admin user search error:", error);
    res.status(500).json({ error: "Could not load users." });
  }
});

router.patch("/users/:userId/subscription", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { userId } = req.params;
    const { plan, subscriptionStatus, lifetimeAccess } = req.body;

    const allowedPlans = ["free", "scout", "player", "family", "fan", "media", "team", "founder"];
    const allowedStatuses = ["inactive", "active", "past_due", "canceled"];

    if (!allowedPlans.includes(plan)) {
      return res.status(400).json({ error: "Invalid plan." });
    }

    if (!allowedStatuses.includes(subscriptionStatus)) {
      return res.status(400).json({ error: "Invalid subscription status." });
    }

    const authConnection = getAuthConnection();
    const User = getUserModel(authConnection);

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        plan,
        subscriptionStatus,
        lifetimeAccess: Boolean(lifetimeAccess),
        subscriptionUpdatedAt: new Date(),
      },
      { new: true },
    ).select("name email platformRole plan subscriptionStatus lifetimeAccess");

    if (!updatedUser) {
      return res.status(404).json({ error: "User not found." });
    }

    res.json({
      message: "Subscription updated.",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Admin subscription update error:", error);
    res.status(500).json({ error: "Could not update subscription." });
  }
});

export default router;