/* eslint-disable no-undef */
import express from "express";
import Stripe from "stripe";

import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";

const router = express.Router();

function getStripe() {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

  if (!stripeSecretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY in backend .env file.");
  }

  return new Stripe(stripeSecretKey);
}

// Stripe requires the raw request body
router.post(
  "/",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];

    let event;

    try {
      const stripe = getStripe();
      event = stripe.webhooks.constructEvent(
        req.body,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET,
      );
    } catch (err) {
      console.error("❌ Webhook signature verification failed");
      console.error(err.message);

      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object;

          const authConnection = getAuthConnection();
          const User = getUserModel(authConnection);

          const userId = session.metadata?.userId;

          if (!userId) {
            console.error("Missing userId in Stripe metadata.");
            break;
          }

          const user = await User.findById(userId);

          if (!user) {
            console.error("User not found:", userId);
            break;
          }

          user.plan = "scout";
          user.subscriptionStatus = "active";
          user.stripeCustomerId = session.customer;
          user.stripeSubscriptionId = session.subscription;
          user.subscriptionUpdatedAt = new Date();

          await user.save();

          console.log(`✅ Scout subscription activated for ${user.email}`);

          break;
        }

       case "customer.subscription.updated": {
  const subscription = event.data.object;

  const authConnection = getAuthConnection();
  const User = getUserModel(authConnection);

  const update = {
    subscriptionStatus: subscription.status,
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
    subscriptionUpdatedAt: new Date(),
  };

  if (subscription.current_period_end) {
    update.subscriptionEndsAt = new Date(
      subscription.current_period_end * 1000,
    );
  }

  await User.findOneAndUpdate(
    {
      stripeSubscriptionId: subscription.id,
    },
    update,
  );

  console.log("Subscription updated:", {
    id: subscription.id,
    status: subscription.status,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
  });

  break;
}

        case "customer.subscription.deleted": {
  const subscription = event.data.object;

  const authConnection = getAuthConnection();
  const User = getUserModel(authConnection);

  await User.findOneAndUpdate(
    {
      stripeSubscriptionId: subscription.id,
    },
    {
      subscriptionStatus: "canceled",
      cancelAtPeriodEnd: false,
      subscriptionEndsAt: new Date(),
      stripeSubscriptionId: null,
      subscriptionUpdatedAt: new Date(),
    },
  );

  console.log("Subscription ended:", subscription.id);

  break;
}

        default:
          console.log(`Unhandled event: ${event.type}`);
      }

      res.json({ received: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        error: "Webhook processing failed.",
      });
    }
  },
);

export default router;
