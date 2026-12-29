import express from "express";

import {
  getStripe,
  getStripeWebhookSecret,
  getSubscriptionPeriodEnd,
} from "../config/stripeConfig.js";
import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";
import { recordTrialLifecycle } from "../lib/trialLifecycle.js";

const router = express.Router();

const VALID_SUBSCRIPTION_PLANS = new Set([
  "scout",
  "player",
  "family",
  "fan",
  "media",
]);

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
        getStripeWebhookSecret(),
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

          let subscription = await stripe.subscriptions.retrieve(
            session.subscription,
          );

          const subscriptionPeriodEnd = getSubscriptionPeriodEnd(subscription);

          user.plan = requestedPlan;
          user.subscriptionStatus = subscription.status;
          user.stripeCustomerId = session.customer;
          user.stripeSubscriptionId = subscription.status === "canceled" ? null : session.subscription;
          user.cancelAtPeriodEnd = Boolean(subscription.cancel_at_period_end);

          user.subscriptionEndsAt = subscriptionPeriodEnd
            ? new Date(subscriptionPeriodEnd * 1000)
            : null;

          user.subscriptionUpdatedAt = new Date();

          await user.save();

          // A checkout opened before archival can finish on Stripe. Re-read
          // after attaching the subscription: a concurrent archive either
          // sees the attached billing and refuses removal or is detected here.
          const account = await User.findById(userId).select("moderationStatus");
          if (account?.moderationStatus === "removed" && subscription.status === "trialing") {
            const customer = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id;
            if (subscription.metadata?.userId !== String(userId) || customer !== session.customer) {
              throw new Error("Archived checkout ownership could not be verified");
            }
            subscription = await stripe.subscriptions.cancel(subscription.id, { invoice_now: false, prorate: false });
            if (subscription.status !== "canceled") throw new Error("Archived checkout trial cancellation not confirmed");
            await User.updateOne({ _id: userId, stripeSubscriptionId: { $in: [subscription.id, null] } }, {
              $set: { subscriptionStatus: "canceled", stripeSubscriptionId: null, cancelAtPeriodEnd: false,
                subscriptionEndsAt: new Date(), subscriptionUpdatedAt: new Date() },
              $min: { subscriptionCanceledAt: new Date() },
            });
          }

          // Unexpected paid billing is retained for manual reconciliation;
          // never cancel a paid subscription as a side effect of moderation.
          await recordTrialLifecycle(User, subscription, event);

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

          const subscriptionPeriodEnd = getSubscriptionPeriodEnd(subscription);

          const authConnection = getAuthConnection();
          const User = getUserModel(authConnection);
          await recordTrialLifecycle(User, subscription, event);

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

          if (subscriptionPeriodEnd) {
            update.subscriptionEndsAt = new Date(subscriptionPeriodEnd * 1000);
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
          await recordTrialLifecycle(User, subscription, event);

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

        case "invoice.paid": {
          const invoice = event.data.object;

          // A zero-value trial invoice is not a paid conversion.
          if (!(invoice.amount_paid > 0)) {
            break;
          }

          // Support both newer and older Stripe invoice structures.
          const reference =
            invoice.parent?.subscription_details?.subscription ||
            invoice.subscription;

          const subscriptionId =
            typeof reference === "string" ? reference : reference?.id;

          if (!subscriptionId) {
            break;
          }

          const subscription =
            await getStripe().subscriptions.retrieve(subscriptionId);

          const User = getUserModel(getAuthConnection());

          const userId = subscription.metadata?.userId;

          const filter = /^[0-9a-f]{24}$/i.test(userId || "")
            ? { _id: userId }
            : { stripeSubscriptionId: subscriptionId };

          await recordTrialLifecycle(User, subscription, event);

          const paidAtSeconds =
            invoice.status_transitions?.paid_at || event.created;

          const paymentDates = {
            firstPaidAt: new Date(paidAtSeconds * 1000),
          };

          // Count conversion only when payment occurs at or after trial end.
          if (
            subscription.trial_start &&
            subscription.trial_end &&
            paidAtSeconds >= subscription.trial_end
          ) {
            paymentDates.trialConvertedAt = new Date(paidAtSeconds * 1000);
          }

          await User.updateOne(filter, {
            $min: paymentDates,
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
