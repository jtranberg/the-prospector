import request from "supertest";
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
import getWorkspaceModel from "../models/Workspace.js";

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
});

afterAll(async () => {
  await disconnectTestDb();
});

async function registerTestUser(overrides = {}) {
  const registration = {
    name: "Test Scout",
    email: "test@example.com",
    password: "Password123!",
    workspaceName: "Test Scouting Workspace",
    workspaceType: "SCOUT",
    ...overrides,
  };

  return request(app)
    .post("/api/auth/register")
    .send(registration)
    .expect(201);
}

describe("Workspace API", () => {
  it("updates the workspace name for the owner", async () => {
    const registerResponse = await registerTestUser();

    const response = await request(app)
      .patch("/api/auth/workspace")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .send({
        name: "Northern Hockey Intelligence",
      })
      .expect(200);

    expect(response.body.ok).toBe(true);
    expect(response.body.workspace.name).toBe(
      "Northern Hockey Intelligence",
    );
  });

  it("updates the workspace type", async () => {
    const registerResponse = await registerTestUser();

    const response = await request(app)
      .patch("/api/auth/workspace")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .send({
        workspaceType: "MEDIA",
      })
      .expect(200);

    expect(response.body.ok).toBe(true);
    expect(response.body.workspace.workspaceType).toBe("MEDIA");
  });

  it("updates and sanitizes workspace branding", async () => {
    const registerResponse = await registerTestUser();

    const response = await request(app)
      .patch("/api/auth/workspace")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .send({
        branding: {
          logoUrl: "https://example.com/logo.png",
          heroImageUrl: "https://example.com/hero.png",
          primaryColor: "#123456",
          secondaryColor: "#abcdef",
          tagline: "Global hockey intelligence for modern scouts.",
          website: "https://example.com",
        },
      })
      .expect(200);

    expect(response.body.ok).toBe(true);

    expect(response.body.workspace.branding).toEqual(
      expect.objectContaining({
        logoUrl: "https://example.com/logo.png",
        heroImageUrl: "https://example.com/hero.png",
        primaryColor: "#123456",
        secondaryColor: "#abcdef",
        tagline:
          "Global hockey intelligence for modern scouts.",
        website: "https://example.com/",
      }),
    );
  });

  it("removes unsafe branding URLs and applies color fallbacks", async () => {
    const registerResponse = await registerTestUser();

    const response = await request(app)
      .patch("/api/auth/workspace")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .send({
        branding: {
          logoUrl: "javascript:alert('unsafe')",
          heroImageUrl: "not-a-valid-url",
          primaryColor: "red",
          secondaryColor: "#101827",
          website: "file:///local/path",
        },
      })
      .expect(200);

    expect(response.body.workspace.branding.logoUrl).toBe("");
    expect(response.body.workspace.branding.heroImageUrl).toBe("");
    expect(response.body.workspace.branding.website).toBe("");

    expect(
      response.body.workspace.branding.primaryColor,
    ).toBe("#5cc489");

    expect(
      response.body.workspace.branding.secondaryColor,
    ).toBe("#101827");
  });

  it("updates workspace feature settings", async () => {
    const registerResponse = await registerTestUser();

    const response = await request(app)
      .patch("/api/auth/workspace")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .send({
        settings: {
          allowSharedWatchlists: true,
          allowCardExports: true,
          allowMediaUploads: false,
          allowProspectEnrichment: true,
          allowAIReports: false,
          allowExports: true,
          allowAPI: false,
        },
      })
      .expect(200);

    expect(response.body.workspace.settings).toEqual(
      expect.objectContaining({
        allowSharedWatchlists: true,
        allowCardExports: true,
        allowMediaUploads: false,
        allowProspectEnrichment: true,
        allowAIReports: false,
        allowExports: true,
        allowAPI: false,
      }),
    );
  });

  it("rejects an unsupported workspace type", async () => {
    const registerResponse = await registerTestUser();

    const response = await request(app)
      .patch("/api/auth/workspace")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .send({
        workspaceType: "INVALID_TYPE",
      })
      .expect(400);

    expect(response.body.error).toBe(
      "Invalid workspace type",
    );
  });

  it("rejects invalid branding data", async () => {
    const registerResponse = await registerTestUser();

    const response = await request(app)
      .patch("/api/auth/workspace")
      .set(
        "Authorization",
        `Bearer ${registerResponse.body.token}`,
      )
      .send({
        branding: [],
      })
      .expect(400);

    expect(response.body.error).toBe(
      "Invalid branding settings",
    );
  });

  it("rejects workspace updates from a non-owner member", async () => {
  const registerResponse = await registerTestUser();

  const Workspace = getWorkspaceModel(getAuthConnection());

  await Workspace.updateOne(
    {
      _id: registerResponse.body.user.workspaceId,
      "members.userId": registerResponse.body.user.id,
    },
    {
      $set: {
        "members.$.role": "MEMBER",
      },
    },
  );

  const updatedWorkspace = await Workspace.findById(
    registerResponse.body.user.workspaceId,
  );

  expect(updatedWorkspace.members[0].role).toBe("MEMBER");

  const response = await request(app)
    .patch("/api/auth/workspace")
    .set(
      "Authorization",
      `Bearer ${registerResponse.body.token}`,
    )
    .send({
      name: "Unauthorized Workspace Change",
    })
    .expect(403);

  expect(response.body.error).toBe("Insufficient permissions");
});
});