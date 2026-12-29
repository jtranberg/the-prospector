
import express from "express";
import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { getStripe } from "../config/stripeConfig.js";
import { removeNetworkFollowsForUser } from "../db/networkDb.js";
import { accountState, removalEligible, moderationTransition, validModerationReason, verifiedTrial } from "../lib/accountModeration.js";
import { parseAdminUserSearch } from "../utils/adminUserSearch.js";

const router = express.Router();
const USER_FIELDS = "name email platformRole plan subscriptionStatus lifetimeAccess stripeCustomerId stripeSubscriptionId createdAt workspaceId isActive moderationStatus moderationHistory firstPaidAt trialConvertedAt";

function serializeUser(user) {
  const value = user.toObject();
  return { ...value, accountState: accountState(value), removalEligible: removalEligible(value) && accountState(value) !== "removed" };
}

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
      .select(USER_FIELDS)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize);

    const Workspace = getWorkspaceModel(authConnection);
    const workspaces = await Workspace.find({ _id: { $in: users.map((user) => user.workspaceId) } })
      .select("workspaceType").lean();
    const roles = new Map(workspaces.map((workspace) => [String(workspace._id), workspace.workspaceType]));
    res.json({ users: users.map((user) => ({
      ...serializeUser(user), workspaceType: roles.get(String(user.workspaceId)) || null,
    })), total, page, pages, pageSize });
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
    const allowedStatuses = ["inactive", "active", "past_due", "canceled", "trialing", "unpaid", "incomplete", "incomplete_expired", "paused"];

    if (!allowedPlans.includes(plan)) {
      return res.status(400).json({ error: "Invalid plan." });
    }

    if (!allowedStatuses.includes(subscriptionStatus)) {
      return res.status(400).json({ error: "Invalid subscription status." });
    }

    const authConnection = getAuthConnection();
    const User = getUserModel(authConnection);

    const updatedUser = await User.findOneAndUpdate(
      { _id: userId, moderationStatus: { $ne: "removed" } },
      {
        plan,
        subscriptionStatus,
        lifetimeAccess: Boolean(lifetimeAccess),
        subscriptionUpdatedAt: new Date(),
      },
      { new: true },
    ).select(USER_FIELDS);

    if (!updatedUser) {
      return res.status(404).json({ error: "User not found." });
    }

    res.json({
      message: "Subscription updated.",
      user: serializeUser(updatedUser),
    });
  } catch (error) {
    console.error("Admin subscription update error:", error);
    res.status(500).json({ error: "Could not update subscription." });
  }
});

// Keep account moderation independent of billing. Archive, rather than
// delete, so the same email cannot sign up again and payment history remains.
router.post("/users/:userId/moderation", requireAuth, requireAdmin, async (req, res) => {
  const { userId } = req.params;
  const { action, reason } = req.body || {};
  if (!/^[a-f0-9]{24}$/i.test(userId) ||
      !["suspend", "ban", "reinstate", "unban", "remove", "cancel_trial"].includes(action) ||
      !validModerationReason(reason)) {
    return res.status(400).json({ error: "Choose a valid action and enter a reason (3–500 characters)." });
  }
  if (userId.toLowerCase() === req.user.id.toLowerCase()) {
    return res.status(403).json({ error: "You cannot moderate your own account." });
  }
  try {
    const User = getUserModel(getAuthConnection());
    const target = await User.findById(userId);
    if (!target) return res.status(404).json({ error: "User not found." });
    if (target.platformRole === "ADMIN") return res.status(403).json({ error: "Administrator accounts are protected." });
    const event = { action, reason: reason.trim(), actorId: req.user.id, at: new Date() };

    if (action === "cancel_trial") {
      if (!target.stripeSubscriptionId || !target.stripeCustomerId) {
        return res.status(409).json({ error: "No linked Stripe subscription to cancel. Verify Stripe before removing the account." });
      }
      const stripe = getStripe();
      const subscription = await stripe.subscriptions.retrieve(target.stripeSubscriptionId);
      if (!verifiedTrial(subscription, target)) {
        return res.status(409).json({ error: "Stripe did not confirm an owned, unpaid trial. Review billing in Stripe." });
      }
      const canceled = await stripe.subscriptions.cancel(subscription.id, { invoice_now: false, prorate: false });
      if (canceled.status !== "canceled") {
        return res.status(502).json({ error: "Stripe has not confirmed cancellation. Do not remove the account yet." });
      }
      // The deletion webhook may already have cleared the subscription ID.
      const updated = await User.findOneAndUpdate({
        _id: target._id, platformRole: { $ne: "ADMIN" },
        stripeSubscriptionId: { $in: [subscription.id, null] },
      }, {
        $set: { subscriptionStatus: "canceled", stripeSubscriptionId: null,
          cancelAtPeriodEnd: false, subscriptionEndsAt: new Date(), subscriptionUpdatedAt: new Date() },
        $min: { subscriptionCanceledAt: new Date() },
        $push: { moderationHistory: event },
      }, { new: true, runValidators: true }).select(USER_FIELDS);
      if (!updated) return res.status(409).json({ error: "Stripe trial canceled, but account billing changed. Reload and reconcile the account." });
      return res.json({ message: "Stripe trial canceled. Account access is unchanged.", user: serializeUser(updated) });
    }

    const state = moderationTransition(target, action);
    if (!state) return res.status(409).json({ error: action === "remove"
      ? "Removal is limited to unpaid accounts without a linked subscription. Cancel any live trial first."
      : "That action is not available for this account state." });

    // Atomic compare-and-set prevents stale moderator actions from undoing
    // a newer ban, or archiving a user whose billing changed in the meantime.
    const filter = { _id: target._id, platformRole: { $ne: "ADMIN" },
      isActive: target.isActive ? { $in: [true, null] } : false, tokenVersion: target.tokenVersion ? target.tokenVersion : { $in: [0, null] } };
    filter.moderationStatus = target.moderationStatus === "active" ? { $in: ["active", null] } : target.moderationStatus;
    if (action === "remove") Object.assign(filter, {
      stripeSubscriptionId: null, firstPaidAt: null, trialConvertedAt: null,
      lifetimeAccess: { $ne: true }, plan: { $ne: "founder" },
      subscriptionStatus: { $in: ["inactive", "canceled", "incomplete_expired"] },
    });
    const updated = await User.findOneAndUpdate(filter, {
      $set: { moderationStatus: state, isActive: state === "active",
        resetPasswordToken: null, resetPasswordExpires: null },
      $inc: { tokenVersion: 1 },
      $push: { moderationHistory: event },
    }, { new: true, runValidators: true }).select(USER_FIELDS);
    if (!updated) return res.status(409).json({ error: "Account changed. Reload before retrying." });

    let message = "Account " + state + ". Existing sessions have been revoked.";
    if (state === "removed") {
      try { await removeNetworkFollowsForUser(String(target._id)); }
      catch { message += " Network cleanup unavailable; review archived follows when the network reconnects."; }
    }
    return res.json({ message, user: serializeUser(updated) });
  } catch (error) {
    console.error("Admin moderation failed:", error.message);
    return res.status(502).json({ error: "Moderation could not be confirmed. Reload the account and check Stripe if applicable." });
  }
});

export default router;