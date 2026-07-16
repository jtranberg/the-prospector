/* eslint-disable no-undef */
import express from "express";
import Stripe from "stripe";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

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

const PLAN_LEVELS = {
  player: 1,
  family: 2,
  fan: 2,
  media: 3,
  scout: 4,
};

function getStripe() {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

  if (!stripeSecretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY in backend .env file.");
  }

  return new Stripe(stripeSecretKey);
}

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

      metadata: {
        userId: String(userId),
        plan: requestedPlan,
        workspaceType: planConfig.workspaceType,
        app: "united_sports_prospects",
      },

      subscription_data: {
        metadata: {
          userId: String(userId),
          plan: requestedPlan,
          workspaceType: planConfig.workspaceType,
          app: "united_sports_prospects",
        },
      },
    });

    res.json({
      url: session.url,
    });
  } catch (error) {
    console.error("Stripe checkout error:", error);

    res.status(500).json({
      error: error.message || "Unable to create checkout session",
    });
  }
});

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

    if (user.subscriptionStatus !== "active" || !user.stripeSubscriptionId) {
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
    user.cancelAtPeriodEnd = Boolean(updatedSubscription.cancel_at_period_end);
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
        error: "Founder accounts do not have a Stripe subscription to cancel.",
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

    res.json({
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

    res.status(500).json({
      error: error.message || "Could not cancel subscription.",
    });
  }
});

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

    // console.log("Billing user from DB:", {
    //   email: user?.email,
    //   plan: user?.plan,
    //   subscriptionStatus: user?.subscriptionStatus,
    //   lifetimeAccess: user?.lifetimeAccess,
    // });

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    res.json({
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
          user.subscriptionStatus === "active" &&
          !user.cancelAtPeriodEnd &&
          !user.lifetimeAccess &&
          user.plan !== "founder",
      },
    });
  } catch (error) {
    console.error("Billing me error:", error);
    res.status(500).json({ error: "Could not load billing information." });
  }
});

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

    res.json({
      ok: true,
      message: "Your subscription will continue.",
    });
  } catch (error) {
    console.error("Resume subscription error:", error);

    res.status(500).json({
      error: error.message || "Could not resume subscription.",
    });
  }
});

export default router;
