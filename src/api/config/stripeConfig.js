/* eslint-disable no-undef */
import Stripe from "stripe";

const VALID_STRIPE_MODES = new Set(["test", "live"]);

export function getStripeMode() {
  const mode = String(process.env.STRIPE_MODE || "test")
    .trim()
    .toLowerCase();

  if (!VALID_STRIPE_MODES.has(mode)) {
    throw new Error(
      'STRIPE_MODE must be either "test" or "live".',
    );
  }

  return mode;
}

export function getStripe() {
  const mode = getStripeMode();

  const stripeSecretKey =
    mode === "live"
      ? process.env.STRIPE_LIVE_SECRET_KEY
      : process.env.STRIPE_TEST_SECRET_KEY ||
        process.env.STRIPE_SECRET_KEY;

  if (!stripeSecretKey) {
    throw new Error(
      `Missing Stripe ${mode} secret key in the backend environment.`,
    );
  }

  return new Stripe(stripeSecretKey);
}

export function getStripeWebhookSecret() {
  const mode = getStripeMode();

  const webhookSecret =
    mode === "live"
      ? process.env.STRIPE_LIVE_WEBHOOK_SECRET
      : process.env.STRIPE_TEST_WEBHOOK_SECRET ||
        process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    throw new Error(
      `Missing Stripe ${mode} webhook secret in the backend environment.`,
    );
  }

  return webhookSecret;
}

export function getSubscriptionPlans() {
  const mode = getStripeMode();
  const priceMode = mode.toUpperCase();

  return {
    scout: {
      priceId:
        process.env[`STRIPE_SCOUT_${priceMode}_PRICE_ID`],
      workspaceType: "SCOUT",
    },
    player: {
      priceId:
        process.env[`STRIPE_PLAYER_${priceMode}_PRICE_ID`],
      workspaceType: "PLAYER",
    },
    family: {
      priceId:
        process.env[`STRIPE_FAMILY_${priceMode}_PRICE_ID`],
      workspaceType: "FAMILY",
    },
    fan: {
      priceId:
        process.env[`STRIPE_FAN_${priceMode}_PRICE_ID`],
      workspaceType: "FAN",
    },
    media: {
      priceId:
        process.env[`STRIPE_MEDIA_${priceMode}_PRICE_ID`],
      workspaceType: "MEDIA",
    },
  };
}

/**
 * Supports both older Stripe API responses and current versions,
 * which store billing periods on the subscription item.
 */
export function getSubscriptionPeriodEnd(subscription) {
  return (
    subscription?.current_period_end ||
    subscription?.items?.data?.[0]?.current_period_end ||
    null
  );
}