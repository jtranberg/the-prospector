/* eslint-disable no-undef */
import express from "express";
import Stripe from "stripe";

import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";

const router = express.Router();

const VALID_SUBSCRIPTION_PLANS = new Set([
  "scout",
  "player",
  "family",
  "fan",
  "media",
]);

function getStripe() {
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

  if (!stripeSecretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY in backend .env file.");
  }

  return new Stripe(stripeSecretKey);
}

// Stripe requires the raw request body.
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
    } catch (error) {
      console.error("Webhook signature verification failed.");
      console.error(error.message);

      return res.status(400).send(`Webhook Error: ${error.message}`);
    }

    try {
      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object;

          const authConnection = getAuthConnection();
          const User = getUserModel(authConnection);

          const userId = session.metadata?.userId;
          const requestedPlan = String(session.metadata?.plan || "")
            .trim()
            .toLowerCase();

          if (!userId) {
            console.error("Missing userId in Stripe metadata.");
            break;
          }

          if (!VALID_SUBSCRIPTION_PLANS.has(requestedPlan)) {
            console.error(
              "Missing or invalid subscription plan in Stripe metadata:",
              requestedPlan,
            );
            break;
          }

          const user = await User.findById(userId);

          if (!user) {
            console.error("User not found:", userId);
            break;
          }

          const stripe = getStripe();

          const subscription = await stripe.subscriptions.retrieve(
            session.subscription,
          );

          user.plan = requestedPlan;
          user.subscriptionStatus = subscription.status;
          user.stripeCustomerId = session.customer;
          user.stripeSubscriptionId = session.subscription;
          user.cancelAtPeriodEnd = Boolean(subscription.cancel_at_period_end);

          user.subscriptionEndsAt = subscription.current_period_end
            ? new Date(subscription.current_period_end * 1000)
            : null;

          user.subscriptionUpdatedAt = new Date();

          await user.save();

          console.log("Stripe subscription connected:", {
            email: user.email,
            plan: requestedPlan,
            status: subscription.status,
            subscriptionId: subscription.id,
          });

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

          const subscriptionPlan = String(subscription.metadata?.plan || "")
            .trim()
            .toLowerCase();

          if (VALID_SUBSCRIPTION_PLANS.has(subscriptionPlan)) {
            update.plan = subscriptionPlan;
          }

          if (subscription.current_period_end) {
            update.subscriptionEndsAt = new Date(
              subscription.current_period_end * 1000,
            );
          } else {
            update.subscriptionEndsAt = null;
          }

          const user = await User.findOneAndUpdate(
            {
              stripeSubscriptionId: subscription.id,
            },
            update,
            {
              new: true,
            },
          );

          if (!user) {
            console.error(
              "No user found for updated Stripe subscription:",
              subscription.id,
            );
            break;
          }

          console.log("Subscription updated:", {
            email: user.email,
            plan: user.plan,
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

          const user = await User.findOneAndUpdate(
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
            {
              new: true,
            },
          );

          if (!user) {
            console.error(
              "No user found for deleted Stripe subscription:",
              subscription.id,
            );
            break;
          }

          console.log("Subscription ended:", {
            email: user.email,
            plan: user.plan,
            id: subscription.id,
          });

          break;
        }

        default:
          console.log(`Unhandled Stripe event: ${event.type}`);
      }

      return res.json({
        received: true,
      });
    } catch (error) {
      console.error("Webhook processing error:", error);

      return res.status(500).json({
        error: "Webhook processing failed.",
      });
    }
  },
);

export default router;
