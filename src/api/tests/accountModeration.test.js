
import request from "supertest";
import bcrypt from "bcryptjs";
import { beforeAll, beforeEach, afterAll, describe, it, expect, vi } from "vitest";

const stripeMocks = vi.hoisted(() => ({
  retrieve: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock("../config/stripeConfig.js", () => ({
  getStripe: () => ({ subscriptions: stripeMocks }),
  getStripeMode: () => "test",
  getSubscriptionPlans: () => ({}),
  getSubscriptionPeriodEnd: () => null,
  getStripeWebhookSecret: () => "unused",
}));

import app from "../app.js";
import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";
import { getAuthConnection } from "../db/authDb.js";
import {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
} from "./testDb.js";

beforeAll(connectTestDb);

beforeEach(async () => {
  await clearTestDb();
  vi.resetAllMocks();
});

afterAll(disconnectTestDb);

const User = () => getUserModel(getAuthConnection());
const auth = (person) => "Bearer " + person.token;

// Create isolated test fixtures without calling
// external Turnstile signup verification.
// Authentication still uses the real login endpoint.
async function register(email, admin = false, workspaceType = "SCOUT") {
  const UserModel = User();
  const Workspace = getWorkspaceModel(getAuthConnection());
  const userId = new UserModel()._id;

  const workspace = await Workspace.create({
    name: email,
    slug: `test-${userId}`,
    ownerId: userId,
    workspaceType,
    plan: "SCOUT",
    members: [
      {
        userId,
        role: "OWNER",
        status: "ACTIVE",
      },
    ],
  });

  await UserModel.create({
    _id: userId,
    name: email.split("@")[0],
    email,
    passwordHash: await bcrypt.hash("Password123!", 4),
    workspaceId: workspace._id,
    platformRole: admin ? "ADMIN" : "USER",
    plan: "free",
    subscriptionStatus: "inactive",
    isActive: true,
  });

  const { body } = await request(app)
    .post("/api/auth/login")
    .send({
      email,
      password: "Password123!",
    })
    .expect(200);

  return body;
}

function act(actor, target, action, reason = "Test moderation") {
  return request(app)
    .post("/api/admin/users/" + target.user.id + "/moderation")
    .set("Authorization", auth(actor))
    .send({ action, reason });
}

function me(person) {
  return request(app)
    .get("/api/auth/me")
    .set("Authorization", auth(person));
}

function search(admin, account = "all") {
  return request(app)
    .get("/api/admin/users")
    .query({ account })
    .set("Authorization", auth(admin));
}

describe("Account moderation", () => {
  it("protects admins and requires authorization and a reason", async () => {
    const admin = await register("admin@example.com", true);
    const other = await register("other@example.com", true);
    const member = await register("member@example.com");

    await act(member, admin, "ban").expect(403);
    await act(admin, admin, "ban").expect(403);
    await act(admin, other, "remove").expect(403);
    await act(admin, member, "ban", "").expect(400);

    await request(app)
      .post("/api/admin/users/" + member.user.id + "/moderation")
      .send({ action: "ban", reason: "test" })
      .expect(401);
  });

  it("suspends, bans and restores without reviving old tokens or changing a paid membership", async () => {
    const admin = await register("admin@example.com", true);
    const member = await register("member@example.com", false, "MEDIA");

    await User().updateOne(
      { _id: member.user.id },
      { subscriptionStatus: "active", plan: "media" },
    );

    await act(admin, member, "suspend").expect(200);
    await me(member).expect(401);

    const login = await request(app)
      .post("/api/auth/login")
      .send({
        email: "member@example.com",
        password: "Password123!",
      })
      .expect(403);

    expect(login.body.error).toMatch(/locked/);

    await act(admin, member, "ban").expect(200);
    await act(admin, member, "reinstate").expect(409);
    await act(admin, member, "unban").expect(200);

    await me(member).expect(401);

    const restored = await request(app)
      .post("/api/auth/login")
      .send({
        email: "member@example.com",
        password: "Password123!",
      })
      .expect(200);

    await me(restored.body).expect(200);

    const stored = await User().findById(member.user.id);

    expect(stored.subscriptionStatus).toBe("active");
    expect(stored.moderationHistory.map((event) => event.action))
      .toEqual(["suspend", "ban", "unban"]);
  });

  it("archives bot accounts, keeps the email reserved, and excludes them from trial analytics", async () => {
    const admin = await register("admin@example.com", true);
    const member = await register("bot@example.com");

    const response = await act(admin, member, "remove").expect(200);

    expect(response.body.user.accountState).toBe("removed");

    await me(member).expect(401);
    await act(admin, member, "unban").expect(409);

    const ordinary = await search(admin).expect(200);

    expect(
      ordinary.body.users.some(
        (item) => item.email === "bot@example.com",
      ),
    ).toBe(false);

    const archive = await search(admin, "removed").expect(200);

    expect(archive.body.users.map((item) => item.email))
      .toEqual(["bot@example.com"]);

    const report = await request(app)
      .get("/api/admin/trial-analytics")
      .set("Authorization", auth(admin))
      .expect(200);

    expect(
      report.body.users.some(
        (item) => item.email === "bot@example.com",
      ),
    ).toBe(false);

    expect(
      await User().exists({ email: "bot@example.com" }),
    ).toBeTruthy();
  });

  it("requires verified Stripe trial cancellation, refuses paid subscriptions, and then permits archival", async () => {
    const admin = await register("admin@example.com", true);
    const member = await register("bot@example.com");

    await User().updateOne(
      { _id: member.user.id },
      {
        subscriptionStatus: "trialing",
        stripeSubscriptionId: "sub_1",
        stripeCustomerId: "cus_1",
      },
    );

    await act(admin, member, "remove").expect(409);

    const subscription = {
      id: "sub_1",
      status: "trialing",
      customer: "cus_1",
      metadata: {
        userId: member.user.id,
      },
    };

    stripeMocks.retrieve.mockResolvedValue({
      ...subscription,
      status: "active",
    });

    await act(admin, member, "cancel_trial").expect(409);

    expect(stripeMocks.cancel).not.toHaveBeenCalled();

    stripeMocks.retrieve.mockResolvedValue(subscription);

    stripeMocks.cancel.mockResolvedValue({
      ...subscription,
      status: "canceled",
    });

    await act(admin, member, "cancel_trial").expect(200);

    expect(stripeMocks.cancel).toHaveBeenCalledWith(
      "sub_1",
      {
        invoice_now: false,
        prorate: false,
      },
    );

    await me(member).expect(200);
    await act(admin, member, "remove").expect(200);
  });
});
