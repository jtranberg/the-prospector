/* eslint-disable no-undef */
import express from "express";
import Stripe from "stripe";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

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

    if (!process.env.STRIPE_SCOUT_TEST_PRICE_ID) {
      throw new Error(
        "Missing STRIPE_SCOUT_TEST_PRICE_ID in backend .env file.",
      );
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: process.env.STRIPE_SCOUT_TEST_PRICE_ID,
          quantity: 1,
        },
      ],
      success_url: `${process.env.CLIENT_URL}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/billing/cancel`,
      customer_email: user.email,
      metadata: {
        userId: user.userId || user.id,
        plan: "scout",
        app: "united_sports_prospects",
      },
      subscription_data: {
        metadata: {
          userId: user.userId || user.id,
          plan: "scout",
          app: "united_sports_prospects",
        },
      },
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error("Stripe checkout error:", error);
    res
      .status(500)
      .json({ error: error.message || "Unable to create checkout session" });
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
      message:
        "Your subscription will remain active until the end of the current billing period.",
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
      message: "Your Scout subscription will continue.",
    });
  } catch (error) {
    console.error("Resume subscription error:", error);

    res.status(500).json({
      error: error.message || "Could not resume subscription.",
    });
  }
});

export default router;
