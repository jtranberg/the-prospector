/* eslint-disable no-undef */
import express from "express";
import Stripe from "stripe";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

/**
 * ------------------------------------------------------------
 * Stripe subscription plan configuration
 * ------------------------------------------------------------
 *
 * These are currently the Stripe TEST price IDs used while the
 * Prospector is still running through sandbox validation.
 *
 * When Stripe is moved to live mode, these environment variables
 * will need to be replaced with the corresponding live Price IDs.
 */
function getSubscriptionPlans() {
  return {
    scout: {
      priceId: process.env.STRIPE_SCOUT_TEST_PRICE_ID,
      workspaceType: "SCOUT",
    },
    player: {
      priceId: process.env.STRIPE_PLAYER_TEST_PRICE_ID,
      workspaceType: "PLAYER",
    },
    family: {
      priceId: process.env.STRIPE_FAMILY_TEST_PRICE_ID,
      workspaceType: "FAMILY",
    },
    fan: {
      priceId: process.env.STRIPE_FAN_TEST_PRICE_ID,
      workspaceType: "FAN",
    },
    media: {
      priceId: process.env.STRIPE_MEDIA_TEST_PRICE_ID,
      workspaceType: "MEDIA",
    },
  };
}

/**
 * Subscription hierarchy.
 *
 * Used by the upgrade route to make sure this endpoint only
 * supports upward plan movement.
 */
const PLAN_LEVELS = {
  player: 1,
  family: 2,
  fan: 2,
  media: 3,
  scout: 4,
};

/**
 * Create the Stripe client only when needed.
 *
 * This lets the application boot normally while still producing
 * a clear error if the Stripe secret key has not been configured.
 */
function getStripe() {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

  if (!stripeSecretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY in backend .env file.");
  }

  return new Stripe(stripeSecretKey);
}

/**
 * ------------------------------------------------------------
 * CREATE CHECKOUT SESSION
 * ------------------------------------------------------------
 *
 * Creates a Stripe subscription checkout for the requested plan.
 *
 * IMPORTANT:
 * Every new subscription currently begins with a 14-day trial.
 *
 * Stripe will create the subscription with:
 *
 *   subscription.status = "trialing"
 *
 * During the trial, the user should still receive normal product
 * access. When the trial ends successfully, Stripe will transition
 * the subscription to "active".
 *
 * The Stripe webhook is responsible for keeping MongoDB synchronized
 * with the real Stripe subscription status.
 */
router.post("/create-checkout-session", requireAuth, async (req, res) => {
  try {
    const user = req.user;
    const stripe = getStripe();

    const requestedPlan = String(req.body?.plan || "")
      .trim()
      .toLowerCase();

    const planConfig = getSubscriptionPlans()[requestedPlan];

    if (!planConfig) {
      return res.status(400).json({
        error: "Invalid subscription plan.",
      });
    }

    if (!planConfig.priceId) {
      throw new Error(
        `Missing Stripe test price ID for the ${requestedPlan} plan.`,
      );
    }

    const userId = user.userId || user.id || user._id;

    if (!userId) {
      return res.status(400).json({
        error: "Authenticated user ID is missing.",
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],

      line_items: [
        {
          price: planConfig.priceId,
          quantity: 1,
        },
      ],

      success_url: `${process.env.CLIENT_URL}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/billing/cancel`,

      customer_email: user.email,

      /**
       * Checkout Session metadata.
       *
       * This lets the checkout-completed webhook reconnect the
       * Stripe session to the correct Prospector user and plan.
       */
      metadata: {
        userId: String(userId),
        plan: requestedPlan,
        workspaceType: planConfig.workspaceType,
        app: "united_sports_prospects",
      },

      /**
       * --------------------------------------------------------
       * 14-DAY FREE TRIAL
       * --------------------------------------------------------
       *
       * This creates a real Stripe subscription immediately, but
       * Stripe places it in "trialing" status for 14 days.
       *
       * The customer will automatically move into normal billing
       * when the trial expires unless the subscription is canceled.
       *
       * Metadata is also copied directly onto the Subscription so
       * future subscription webhook events still know which plan
       * and Prospector user they belong to.
       */
      subscription_data: {
        trial_period_days: 14,

        metadata: {
          userId: String(userId),
          plan: requestedPlan,
          workspaceType: planConfig.workspaceType,
          app: "united_sports_prospects",
        },
      },
    });

    return res.json({
      url: session.url,
    });
  } catch (error) {
    console.error("Stripe checkout error:", error);

    return res.status(500).json({
      error: error.message || "Unable to create checkout session",
    });
  }
});

/**
 * ------------------------------------------------------------
 * UPGRADE SUBSCRIPTION
 * ------------------------------------------------------------
 *
 * Moves an existing paid subscription to a higher Prospector plan.
 *
 * NOTE:
 * For the initial trial rollout, upgrades remain restricted to
 * subscriptions whose Stripe status is already "active".
 *
 * Trial users will complete their initial 14-day trial on the plan
 * they originally selected. We can add trial-plan switching later
 * after the basic trial lifecycle has been validated.
 */
router.post("/upgrade-subscription", requireAuth, async (req, res) => {
  try {
    const stripe = getStripe();

    const userId = req.user.id || req.user.userId || req.user._id;

    const requestedPlan = String(req.body?.plan || "")
      .trim()
      .toLowerCase();

    const planConfig = getSubscriptionPlans()[requestedPlan];

    if (!planConfig) {
      return res.status(400).json({
        error: "Invalid subscription plan.",
      });
    }

    if (!planConfig.priceId) {
      throw new Error(
        `Missing Stripe test price ID for the ${requestedPlan} plan.`,
      );
    }

    const { getAuthConnection } = await import("../db/authDb.js");
    const getUserModel = (await import("../models/User.js")).default;

    const authConnection = getAuthConnection();
    const User = getUserModel(authConnection);

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        error: "User not found.",
      });
    }

    if (user.lifetimeAccess || user.plan === "founder") {
      return res.status(400).json({
        error: "Founder accounts do not require subscription upgrades.",
      });
    }

    /**
     * Keep upgrades active-only during the first trial release.
     *
     * This avoids introducing mid-trial price changes while we are
     * validating the simpler signup -> trial -> active lifecycle.
     */
    if (
      user.subscriptionStatus !== "active" ||
      !user.stripeSubscriptionId
    ) {
      return res.status(400).json({
        error: "An active Stripe subscription is required to upgrade.",
      });
    }

    if (user.cancelAtPeriodEnd) {
      return res.status(400).json({
        error:
          "Resume your current subscription before upgrading your membership.",
      });
    }

    const currentPlan = String(user.plan || "")
      .trim()
      .toLowerCase();

    if (currentPlan === requestedPlan) {
      return res.status(400).json({
        error: `You already have the ${requestedPlan} membership.`,
      });
    }

    const currentLevel = PLAN_LEVELS[currentPlan];
    const requestedLevel = PLAN_LEVELS[requestedPlan];

    if (!currentLevel || !requestedLevel) {
      return res.status(400).json({
        error: "The current or requested subscription plan is invalid.",
      });
    }

    if (requestedLevel <= currentLevel) {
      return res.status(400).json({
        error: "This route only supports subscription upgrades.",
      });
    }

    const subscription = await stripe.subscriptions.retrieve(
      user.stripeSubscriptionId,
    );

    const subscriptionItem = subscription.items.data[0];

    if (!subscriptionItem) {
      return res.status(400).json({
        error: "The Stripe subscription does not contain a subscription item.",
      });
    }

    const updatedSubscription = await stripe.subscriptions.update(
      user.stripeSubscriptionId,
      {
        items: [
          {
            id: subscriptionItem.id,
            price: planConfig.priceId,
            quantity: 1,
          },
        ],

        proration_behavior: "create_prorations",

        metadata: {
          userId: String(userId),
          plan: requestedPlan,
          workspaceType: planConfig.workspaceType,
          app: "united_sports_prospects",
        },
      },
    );

    user.plan = requestedPlan;
    user.subscriptionStatus = updatedSubscription.status;
    user.cancelAtPeriodEnd = Boolean(
      updatedSubscription.cancel_at_period_end,
    );
    user.subscriptionUpdatedAt = new Date();

    if (updatedSubscription.current_period_end) {
      user.subscriptionEndsAt = new Date(
        updatedSubscription.current_period_end * 1000,
      );
    }

    await user.save();

    return res.json({
      ok: true,
      message: `Your membership has been upgraded to ${requestedPlan}.`,
      billing: {
        plan: requestedPlan,
        subscriptionStatus: updatedSubscription.status,
      },
    });
  } catch (error) {
    console.error("========== STRIPE UPGRADE ERROR ==========");
    console.error(error);
    console.error("message:", error.message);
    console.error("type:", error.type);
    console.error("code:", error.code);
    console.error("raw:", error.raw);
    console.error("statusCode:", error.statusCode);
    console.error("==========================================");

    if (error?.code === "resource_missing") {
      return res.status(404).json({
        error: "The Stripe subscription could not be found.",
      });
    }

    return res.status(500).json({
      error: error.message || "Could not upgrade subscription.",
    });
  }
});

/**
 * ------------------------------------------------------------
 * CANCEL SUBSCRIPTION
 * ------------------------------------------------------------
 *
 * Schedules the subscription to end at the end of its current
 * billing/trial period instead of canceling immediately.
 *
 * Trial users use this same route. That lets someone cancel during
 * the free trial before their first normal payment is due.
 */
router.post("/cancel-subscription", requireAuth, async (req, res) => {
  try {
    const stripe = getStripe();

    const userId = req.user.id || req.user.userId || req.user._id;

    const { getAuthConnection } = await import("../db/authDb.js");
    const getUserModel = (await import("../models/User.js")).default;

    const authConnection = getAuthConnection();
    const User = getUserModel(authConnection);

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        error: "User not found.",
      });
    }

    if (user.lifetimeAccess || user.plan === "founder") {
      return res.status(400).json({
        error:
          "Founder accounts do not have a Stripe subscription to cancel.",
      });
    }

    if (!user.stripeSubscriptionId) {
      return res.status(400).json({
        error: "No Stripe subscription is connected to this account.",
      });
    }

    if (user.cancelAtPeriodEnd) {
      return res.status(400).json({
        error: "This subscription is already scheduled for cancellation.",
      });
    }

    /**
     * Stripe keeps the subscription alive until the end of the
     * current period.
     *
     * During a trial, that normally means access continues until the
     * trial ends, then the subscription terminates instead of billing.
     */
    const subscription = await stripe.subscriptions.update(
      user.stripeSubscriptionId,
      {
        cancel_at_period_end: true,
      },
    );

    user.cancelAtPeriodEnd = true;
    user.subscriptionStatus = subscription.status;
    user.subscriptionUpdatedAt = new Date();

    if (subscription.current_period_end) {
      user.subscriptionEndsAt = new Date(
        subscription.current_period_end * 1000,
      );
    }

    await user.save();

    return res.json({
      ok: true,
      message: "You may choose to resume your subscription.",
      billing: {
        subscriptionStatus: user.subscriptionStatus,
        cancelAtPeriodEnd: user.cancelAtPeriodEnd,
        subscriptionEndsAt: user.subscriptionEndsAt,
      },
    });
  } catch (error) {
    console.error("Cancel subscription error:", error);

    if (error?.code === "resource_missing") {
      return res.status(404).json({
        error: "The Stripe subscription could not be found.",
      });
    }

    return res.status(500).json({
      error: error.message || "Could not cancel subscription.",
    });
  }
});

/**
 * ------------------------------------------------------------
 * CURRENT BILLING STATE
 * ------------------------------------------------------------
 *
 * Returns the billing information used by the Prospector frontend.
 *
 * A subscription is cancellable when it is either:
 *
 *   active
 *   trialing
 *
 * This is important because trial users must be able to cancel
 * before their first paid billing cycle begins.
 */
router.get("/me", requireAuth, async (req, res) => {
  try {
    const userId = req.user.id || req.user.userId || req.user._id;

    const { getAuthConnection } = await import("../db/authDb.js");
    const getUserModel = (await import("../models/User.js")).default;

    const authConnection = getAuthConnection();
    const User = getUserModel(authConnection);

    const user = await User.findById(userId).select(
      [
        "email",
        "plan",
        "subscriptionStatus",
        "lifetimeAccess",
        "stripeCustomerId",
        "stripeSubscriptionId",
        "subscriptionUpdatedAt",
        "cancelAtPeriodEnd",
        "subscriptionEndsAt",
      ].join(" "),
    );

    // Helpful during billing debugging if needed:
    //
    // console.log("Billing user from DB:", {
    //   email: user?.email,
    //   plan: user?.plan,
    //   subscriptionStatus: user?.subscriptionStatus,
    //   lifetimeAccess: user?.lifetimeAccess,
    // });

    if (!user) {
      return res.status(404).json({
        error: "User not found.",
      });
    }

    /**
     * Stripe considers a free-trial subscription "trialing".
     *
     * We intentionally allow both active and trialing users to
     * schedule cancellation.
     */
    const cancellableStatuses = new Set(["active", "trialing"]);

    return res.json({
      billing: {
        plan: user.plan,
        subscriptionStatus: user.subscriptionStatus,
        lifetimeAccess: user.lifetimeAccess,
        stripeCustomerId: user.stripeCustomerId,
        stripeSubscriptionId: user.stripeSubscriptionId,
        subscriptionUpdatedAt: user.subscriptionUpdatedAt,
        cancelAtPeriodEnd: user.cancelAtPeriodEnd,
        subscriptionEndsAt: user.subscriptionEndsAt,

        canCancel:
          Boolean(user.stripeSubscriptionId) &&
          cancellableStatuses.has(user.subscriptionStatus) &&
          !user.cancelAtPeriodEnd &&
          !user.lifetimeAccess &&
          user.plan !== "founder",
      },
    });
  } catch (error) {
    console.error("Billing me error:", error);

    return res.status(500).json({
      error: "Could not load billing information.",
    });
  }
});

/**
 * ------------------------------------------------------------
 * RESUME SUBSCRIPTION
 * ------------------------------------------------------------
 *
 * Removes cancel_at_period_end from a subscription that was
 * previously scheduled for cancellation.
 *
 * This also works for a trial subscription if the customer changes
 * their mind before the trial/cancellation period ends.
 */
router.post("/resume-subscription", requireAuth, async (req, res) => {
  try {
    const stripe = getStripe();

    const userId = req.user.id || req.user.userId || req.user._id;

    const { getAuthConnection } = await import("../db/authDb.js");
    const getUserModel = (await import("../models/User.js")).default;

    const authConnection = getAuthConnection();
    const User = getUserModel(authConnection);

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        error: "User not found.",
      });
    }

    if (!user.stripeSubscriptionId) {
      return res.status(400).json({
        error: "No Stripe subscription is connected to this account.",
      });
    }

    if (!user.cancelAtPeriodEnd) {
      return res.status(400).json({
        error: "This subscription is not scheduled for cancellation.",
      });
    }

    const subscription = await stripe.subscriptions.update(
      user.stripeSubscriptionId,
      {
        cancel_at_period_end: false,
      },
    );

    user.subscriptionStatus = subscription.status;
    user.cancelAtPeriodEnd = false;

    user.subscriptionEndsAt = subscription.current_period_end
      ? new Date(subscription.current_period_end * 1000)
      : null;

    user.subscriptionUpdatedAt = new Date();

    await user.save();

    return res.json({
      ok: true,
      message: "Your subscription will continue.",
    });
  } catch (error) {
    console.error("Resume subscription error:", error);

    return res.status(500).json({
      error: error.message || "Could not resume subscription.",
    });
  }
});

export default router;