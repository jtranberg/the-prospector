import request from "supertest";
import bcrypt from "bcryptjs";
import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
} from "vitest";

import app from "../app.js";

import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";

import {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
} from "./testDb.js";

const CREATE_FOUNDER_ROUTE = "/api/admin/founders";

beforeAll(async () => {
  await connectTestDb();
});

beforeEach(async () => {
  await clearTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

function getModels() {
  const authDb = getAuthConnection();

  return {
    User: getUserModel(authDb),
    Workspace: getWorkspaceModel(authDb),
  };
}

async function registerUser({
  name = "Test User",
  email = "user@example.com",
  password = "Password123!",
} = {}) {
  return request(app)
    .post("/api/auth/register")
    .send({
      name,
      email,
      password,
      workspaceName: `${name} Workspace`,
      workspaceType: "SCOUT",
    })
    .expect(201);
}

async function createAdmin() {
  const registration = await registerUser({
    name: "Platform Admin",
    email: "admin@example.com",
  });

  const { User } = getModels();

  await User.findByIdAndUpdate(
    registration.body.user.id,
    {
      platformRole: "ADMIN",
    },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );

  return registration;
}

function founderPayload(overrides = {}) {
  return {
    name: "Founding Scout",
    email: "founder@example.com",
    workspaceName: "Founding Scout Workspace",
    ...overrides,
  };
}

describe("Admin Founder API", () => {
  it("rejects unauthenticated Founder account creation", async () => {
    const response = await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .send(founderPayload())
      .expect(401);

    expect(response.body.error).toBe("Authentication required");
  });

  it("rejects Founder creation by a normal user", async () => {
    const normalUser = await registerUser();

    const response = await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${normalUser.body.token}`,
      )
      .send(founderPayload())
      .expect(403);

    expect(response.body.error).toBe("Admin access required.");
  });

  it("allows an admin to create a Founder account", async () => {
    const admin = await createAdmin();

    const response = await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(founderPayload())
      .expect(201);

    expect(response.body.message).toBe(
      "Ambassador account created.",
    );

    expect(response.body.founder).toEqual(
      expect.objectContaining({
        name: "Founding Scout",
        email: "founder@example.com",
        plan: "founder",
        subscriptionStatus: "active",
        lifetimeAccess: true,
      }),
    );

    expect(response.body.temporaryPassword).toBeTruthy();
  });

  it("stores the Founder with lifetime access", async () => {
    const admin = await createAdmin();

    await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(founderPayload())
      .expect(201);

    const { User } = getModels();

    const founder = await User.findOne({
      email: "founder@example.com",
    });

    expect(founder).toBeTruthy();
    expect(founder.plan).toBe("founder");
    expect(founder.subscriptionStatus).toBe("active");
    expect(founder.lifetimeAccess).toBe(true);
    expect(founder.platformRole).toBe("USER");
    expect(founder.emailVerified).toBe(true);
    expect(founder.isActive).toBe(true);
  });

  it("requires the Founder to change the temporary password", async () => {
    const admin = await createAdmin();

    await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(founderPayload())
      .expect(201);

    const { User } = getModels();

    const founder = await User.findOne({
      email: "founder@example.com",
    });

    expect(founder.mustChangePassword).toBe(true);
    expect(founder.passwordChangedAt).toBeNull();
  });

  it("creates a Scout workspace owned by the Founder", async () => {
    const admin = await createAdmin();

    await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(founderPayload())
      .expect(201);

    const { User, Workspace } = getModels();

    const founder = await User.findOne({
      email: "founder@example.com",
    });

    const workspace = await Workspace.findById(
      founder.workspaceId,
    );

    expect(workspace).toBeTruthy();
    expect(workspace.name).toBe(
      "Founding Scout Workspace",
    );
    expect(workspace.plan).toBe("SCOUT");
    expect(workspace.workspaceType).toBe("SCOUT");

    expect(workspace.ownerId.toString()).toBe(
      founder._id.toString(),
    );
  });

  it("assigns the Founder as an active workspace owner", async () => {
    const admin = await createAdmin();

    await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(founderPayload())
      .expect(201);

    const { User, Workspace } = getModels();

    const founder = await User.findOne({
      email: "founder@example.com",
    });

    const workspace = await Workspace.findById(
      founder.workspaceId,
    );

    const membership = workspace.members.find(
      (member) =>
        member.userId.toString() === founder._id.toString(),
    );

    expect(membership).toBeTruthy();
    expect(membership.role).toBe("OWNER");
    expect(membership.status).toBe("ACTIVE");
  });

  it("uses the default Founder workspace name when none is supplied", async () => {
    const admin = await createAdmin();

    await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(
        founderPayload({
          workspaceName: "",
        }),
      )
      .expect(201);

    const { User, Workspace } = getModels();

    const founder = await User.findOne({
      email: "founder@example.com",
    });

    const workspace = await Workspace.findById(
      founder.workspaceId,
    );

    expect(workspace.name).toBe(
      "Founding Scout's Prospector",
    );
  });

  it("returns a temporary password that matches the stored hash", async () => {
    const admin = await createAdmin();

    const response = await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(founderPayload())
      .expect(201);

    const { User } = getModels();

    const founder = await User.findOne({
      email: "founder@example.com",
    }).select("+passwordHash");

    const passwordMatches = await bcrypt.compare(
      response.body.temporaryPassword,
      founder.passwordHash,
    );

    expect(passwordMatches).toBe(true);

    expect(founder.passwordHash).not.toBe(
      response.body.temporaryPassword,
    );
  });

  it("allows the Founder to log in with the temporary password", async () => {
    const admin = await createAdmin();

    const createResponse = await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(founderPayload())
      .expect(201);

    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send({
        email: "founder@example.com",
        password: createResponse.body.temporaryPassword,
      })
      .expect(200);

    expect(loginResponse.body.token).toBeTruthy();

    expect(loginResponse.body.user).toEqual(
      expect.objectContaining({
        email: "founder@example.com",
        plan: "founder",
        subscriptionStatus: "active",
        lifetimeAccess: true,
        mustChangePassword: true,
      }),
    );

    expect(loginResponse.body.user.workspaceRole).toBe(
      "OWNER",
    );
  });

  it("rejects a duplicate Founder email", async () => {
    const admin = await createAdmin();

    await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(founderPayload())
      .expect(201);

    const response = await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(
        founderPayload({
          name: "Second Founder",
        }),
      )
      .expect(409);

    expect(response.body.error).toBe(
      "A user with that email already exists.",
    );
  });

  it("normalizes the Founder email", async () => {
    const admin = await createAdmin();

    await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(
        founderPayload({
          email: "  FOUNDER@EXAMPLE.COM  ",
        }),
      )
      .expect(201);

    const { User } = getModels();

    const founder = await User.findOne({
      email: "founder@example.com",
    });

    expect(founder).toBeTruthy();
    expect(founder.email).toBe("founder@example.com");
  });

  it("trims the Founder name and workspace name", async () => {
    const admin = await createAdmin();

    await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(
        founderPayload({
          name: "  Founding Scout  ",
          workspaceName: "  Founder Workspace  ",
        }),
      )
      .expect(201);

    const { User, Workspace } = getModels();

    const founder = await User.findOne({
      email: "founder@example.com",
    });

    const workspace = await Workspace.findById(
      founder.workspaceId,
    );

    expect(founder.name).toBe("Founding Scout");
    expect(workspace.name).toBe("Founder Workspace");
  });

  it("rejects a missing email", async () => {
    const admin = await createAdmin();

    const response = await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(
        founderPayload({
          email: "",
        }),
      )
      .expect(400);

    expect(response.body.error).toBe("Email is required.");
  });

  it("does not connect a Founder account to Stripe", async () => {
    const admin = await createAdmin();

    await request(app)
      .post(CREATE_FOUNDER_ROUTE)
      .set(
        "Authorization",
        `Bearer ${admin.body.token}`,
      )
      .send(founderPayload())
      .expect(201);

    const { User } = getModels();

    const founder = await User.findOne({
      email: "founder@example.com",
    });

    expect(founder.stripeCustomerId || null).toBeNull();
    expect(founder.stripeSubscriptionId || null).toBeNull();
    expect(founder.cancelAtPeriodEnd).not.toBe(true);
  });
});