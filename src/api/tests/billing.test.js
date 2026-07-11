/* eslint-disable no-undef */
import request from "supertest";
import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
  vi,
} from "vitest";

// Shared Stripe mocks.
// Vitest hoists vi.mock(), allowing the application to receive this
// mocked Stripe client when billing routes are imported.
const stripeMocks = vi.hoisted(() => ({
  checkoutCreate: vi.fn(),
  subscriptionUpdate: vi.fn(),
}));

vi.mock("stripe", () => {
  class MockStripe {
    constructor() {
      this.checkout = {
        sessions: {
          create: stripeMocks.checkoutCreate,
        },
      };

      this.subscriptions = {
        update: stripeMocks.subscriptionUpdate,
      };
    }
  }

  return {
    default: MockStripe,
  };
});

import app from "../app.js";
import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";

import {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
} from "./testDb.js";

beforeAll(async () => {
  await connectTestDb();
});

beforeEach(async () => {
  await clearTestDb();

  vi.clearAllMocks();

  process.env.STRIPE_SECRET_KEY = "sk_test_mock_key";
  process.env.STRIPE_SCOUT_TEST_PRICE_ID = "price_test_scout";
  process.env.CLIENT_URL = "http://localhost:5173";
});

afterAll(async () => {
  await disconnectTestDb();
});

async function registerTestUser(overrides = {}) {
  return request(app)
    .post("/api/auth/register")
    .send({
      name: "Billing Test Scout",
      email: "billing@example.com",
      password: "Password123!",
      workspaceName: "Billing Test Workspace",
      workspaceType: "SCOUT",
      ...overrides,
    })
    .expect(201);
}

async function updateTestUser(userId, update) {
  const User = getUserModel(getAuthConnection());

  return User.findByIdAndUpdate(
    userId,
    update,
    {
      returnDocument: "after",
      runValidators: true,
    },
  );
}

describe("Billing API", () => {
  it("rejects checkout without authentication", async () => {
    const response = await request(app)
      .post("/api/billing/create-checkout-session")
      .expect(401);

    expect(response.body.error).toBe("Authentication required");
    expect(stripeMocks.checkoutCreate).not.toHaveBeenCalled();
  });

  it("creates a Stripe checkout session for an authenticated user", async () => {
    const registerResponse = await registerTestUser();

    stripeMocks.checkoutCreate.mockResolvedValue({
      id: "cs_test_123",
      url: "https://checkout.stripe.com/test-session",
    });

    const response = await request(app)
      .post("/api/billing/create-checkout-session")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(200);

    expect(response.body.url).toBe(
      "https://checkout.stripe.com/test-session",
    );

    expect(stripeMocks.checkoutCreate).toHaveBeenCalledTimes(1);

    expect(stripeMocks.checkoutCreate).toHaveBeenCalledWith({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: "price_test_scout",
          quantity: 1,
        },
      ],
      success_url:
        "http://localhost:5173/billing/success?session_id={CHECKOUT_SESSION_ID}",
      cancel_url:
        "http://localhost:5173/billing/cancel",
      customer_email: "billing@example.com",
      metadata: {
        userId: registerResponse.body.user.id,
        plan: "scout",
        app: "united_sports_prospects",
      },
      subscription_data: {
        metadata: {
          userId: registerResponse.body.user.id,
          plan: "scout",
          app: "united_sports_prospects",
        },
      },
    });
  });

  it("returns an error when the Stripe price ID is missing", async () => {
    const registerResponse = await registerTestUser();

    delete process.env.STRIPE_SCOUT_TEST_PRICE_ID;

    const response = await request(app)
      .post("/api/billing/create-checkout-session")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(500);

    expect(response.body.error).toBe(
      "Missing STRIPE_SCOUT_TEST_PRICE_ID in backend .env file.",
    );

    expect(stripeMocks.checkoutCreate).not.toHaveBeenCalled();
  });

  it("returns the authenticated user's billing information", async () => {
    const registerResponse = await registerTestUser();

    await updateTestUser(
      registerResponse.body.user.id,
      {
        plan: "scout",
        subscriptionStatus: "active",
        stripeCustomerId: "cus_test_123",
        stripeSubscriptionId: "sub_test_123",
        cancelAtPeriodEnd: false,
        lifetimeAccess: false,
      },
    );

    const response = await request(app)
      .get("/api/billing/me")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(200);

    expect(response.body.billing).toEqual(
      expect.objectContaining({
        plan: "scout",
        subscriptionStatus: "active",
        lifetimeAccess: false,
        stripeCustomerId: "cus_test_123",
        stripeSubscriptionId: "sub_test_123",
        cancelAtPeriodEnd: false,
        canCancel: true,
      }),
    );
  });

  it("returns canCancel false when cancellation is already scheduled", async () => {
    const registerResponse = await registerTestUser();

    await updateTestUser(
      registerResponse.body.user.id,
      {
        plan: "scout",
        subscriptionStatus: "active",
        stripeSubscriptionId: "sub_test_123",
        cancelAtPeriodEnd: true,
      },
    );

    const response = await request(app)
      .get("/api/billing/me")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(200);

    expect(response.body.billing.canCancel).toBe(false);
    expect(response.body.billing.cancelAtPeriodEnd).toBe(true);
  });

  it("schedules an active subscription for cancellation", async () => {
    const registerResponse = await registerTestUser();

    await updateTestUser(
      registerResponse.body.user.id,
      {
        plan: "scout",
        subscriptionStatus: "active",
        stripeCustomerId: "cus_test_123",
        stripeSubscriptionId: "sub_test_123",
        cancelAtPeriodEnd: false,
        lifetimeAccess: false,
      },
    );

    const currentPeriodEnd = 1798761600;

    stripeMocks.subscriptionUpdate.mockResolvedValue({
      id: "sub_test_123",
      status: "active",
      cancel_at_period_end: true,
      current_period_end: currentPeriodEnd,
    });

    const response = await request(app)
      .post("/api/billing/cancel-subscription")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(200);

    expect(stripeMocks.subscriptionUpdate).toHaveBeenCalledWith(
      "sub_test_123",
      {
        cancel_at_period_end: true,
      },
    );

    expect(response.body.ok).toBe(true);
    expect(response.body.billing.subscriptionStatus).toBe("active");
    expect(response.body.billing.cancelAtPeriodEnd).toBe(true);
    expect(response.body.billing.subscriptionEndsAt).toBeTruthy();

    const User = getUserModel(getAuthConnection());

    const updatedUser = await User.findById(
      registerResponse.body.user.id,
    );

    expect(updatedUser.cancelAtPeriodEnd).toBe(true);
    expect(updatedUser.subscriptionStatus).toBe("active");
    expect(updatedUser.subscriptionEndsAt).toEqual(
      new Date(currentPeriodEnd * 1000),
    );
  });

  it("rejects cancellation when no Stripe subscription is connected", async () => {
    const registerResponse = await registerTestUser();

    const response = await request(app)
      .post("/api/billing/cancel-subscription")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(400);

    expect(response.body.error).toBe(
      "No Stripe subscription is connected to this account.",
    );

    expect(stripeMocks.subscriptionUpdate).not.toHaveBeenCalled();
  });

  it("rejects cancellation for a Founder account", async () => {
    const registerResponse = await registerTestUser();

    await updateTestUser(
      registerResponse.body.user.id,
      {
        plan: "founder",
        lifetimeAccess: true,
        subscriptionStatus: "active",
        stripeSubscriptionId: "sub_should_not_be_used",
      },
    );

    const response = await request(app)
      .post("/api/billing/cancel-subscription")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(400);

    expect(response.body.error).toBe(
      "Founder accounts do not have a Stripe subscription to cancel.",
    );

    expect(stripeMocks.subscriptionUpdate).not.toHaveBeenCalled();
  });

  it("rejects a second cancellation request", async () => {
    const registerResponse = await registerTestUser();

    await updateTestUser(
      registerResponse.body.user.id,
      {
        plan: "scout",
        subscriptionStatus: "active",
        stripeSubscriptionId: "sub_test_123",
        cancelAtPeriodEnd: true,
      },
    );

    const response = await request(app)
      .post("/api/billing/cancel-subscription")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(400);

    expect(response.body.error).toBe(
      "This subscription is already scheduled for cancellation.",
    );

    expect(stripeMocks.subscriptionUpdate).not.toHaveBeenCalled();
  });

  it("returns 404 when Stripe cannot find the subscription", async () => {
    const registerResponse = await registerTestUser();

    await updateTestUser(
      registerResponse.body.user.id,
      {
        plan: "scout",
        subscriptionStatus: "active",
        stripeSubscriptionId: "sub_missing",
        cancelAtPeriodEnd: false,
      },
    );

    const stripeError = new Error(
      "No such subscription: sub_missing",
    );

    stripeError.code = "resource_missing";

    stripeMocks.subscriptionUpdate.mockRejectedValue(
      stripeError,
    );

    const response = await request(app)
      .post("/api/billing/cancel-subscription")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(404);

    expect(response.body.error).toBe(
      "The Stripe subscription could not be found.",
    );
  });

  it("resumes a subscription scheduled for cancellation", async () => {
    const registerResponse = await registerTestUser();

    await updateTestUser(
      registerResponse.body.user.id,
      {
        plan: "scout",
        subscriptionStatus: "active",
        stripeSubscriptionId: "sub_test_123",
        cancelAtPeriodEnd: true,
      },
    );

    const currentPeriodEnd = 1798761600;

    stripeMocks.subscriptionUpdate.mockResolvedValue({
      id: "sub_test_123",
      status: "active",
      cancel_at_period_end: false,
      current_period_end: currentPeriodEnd,
    });

    const response = await request(app)
      .post("/api/billing/resume-subscription")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(200);

    expect(stripeMocks.subscriptionUpdate).toHaveBeenCalledWith(
      "sub_test_123",
      {
        cancel_at_period_end: false,
      },
    );

    expect(response.body.ok).toBe(true);
    expect(response.body.message).toBe(
      "Your Scout subscription will continue.",
    );

    const User = getUserModel(getAuthConnection());

    const updatedUser = await User.findById(
      registerResponse.body.user.id,
    );

    expect(updatedUser.cancelAtPeriodEnd).toBe(false);
    expect(updatedUser.subscriptionStatus).toBe("active");
    expect(updatedUser.subscriptionEndsAt).toEqual(
      new Date(currentPeriodEnd * 1000),
    );
  });

  it("rejects resume when cancellation is not scheduled", async () => {
    const registerResponse = await registerTestUser();

    await updateTestUser(
      registerResponse.body.user.id,
      {
        plan: "scout",
        subscriptionStatus: "active",
        stripeSubscriptionId: "sub_test_123",
        cancelAtPeriodEnd: false,
      },
    );

    const response = await request(app)
      .post("/api/billing/resume-subscription")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .expect(400);

    expect(response.body.error).toBe(
      "This subscription is not scheduled for cancellation.",
    );

    expect(stripeMocks.subscriptionUpdate).not.toHaveBeenCalled();
  });
});