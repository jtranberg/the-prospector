import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fixtures = vi.hoisted(() => ({
  id: "000000000000000000000001",
  workspaceId: "000000000000000000000002",
  role: "USER",
  count: vi.fn(async (filter) => filter.enriched === true ? 1 : 3),
}));
vi.mock("../db/authDb.js", () => ({ getAuthConnection: () => ({}) }));
vi.mock("../models/User.js", () => ({
  default: () => ({
    findById: () => ({
      select: async () => ({
        _id: fixtures.id, email: "fixture@example.com", name: "Fixture",
        workspaceId: fixtures.workspaceId, isActive: true, tokenVersion: 0,
        platformRole: fixtures.role, subscriptionStatus: "active",
        lifetimeAccess: true,
      }),
    }),
  }),
}));
vi.mock("../models/Workspace.js", () => ({
  default: () => ({
    findById: async () => ({
      _id: fixtures.workspaceId, name: "Scout fixture", workspaceType: "SCOUT",
      isActive: true, members: [{ userId: fixtures.id, role: "OWNER", status: "ACTIVE" }],
    }),
  }),
}));
vi.mock("../models/Prospect.js", () => ({
  default: {
    countDocuments: fixtures.count,
    distinct: async () => ["1", "2", "3"],
    aggregate: async () => [],
  },
}));

import router from "../routes/prospects.js";

const app = express();
app.use("/api/prospects", router);
const url = "/api/prospects/stats";
const secret = "mocked-enrichment-stats-test-only-secret";
const token = () => jwt.sign({
  userId: fixtures.id, platformRole: "ADMIN", tokenVersion: 0,
}, secret, { algorithm: "HS256", expiresIn: "1h" });
const authenticated = (path) => request(app).get(path).set("Authorization", "Bearer " + token());

beforeEach(() => {
  process.env.JWT_AUTH_SECRET = secret;
  fixtures.role = "USER";
  fixtures.count.mockClear();
});

describe("Enrichment statistics access (real routes/auth, mocked database)", () => {
  it("omits the count from public responses and does not query it", async () => {
    for (const path of [url, url + "?summary=counts"]) {
      const response = await request(app).get(path).expect(200);
      expect(response.body.total).toBe(3);
      expect(response.body).not.toHaveProperty("enriched");
    }
    expect(fixtures.count.mock.calls.some(([filter]) => filter.enriched === true)).toBe(false);
  });

  it("denies unauthenticated or non-admin users including workspace owners and founders", async () => {
    await request(app).get(url + "/enrichment").expect(401);
    await request(app).get(url + "/enrichment").set("Authorization", "Bearer invalid").expect(401);
    await authenticated(url + "/enrichment?role=ADMIN").expect(403);
    expect(fixtures.count).not.toHaveBeenCalled();
  });

  it("returns the exact count only for a current platform admin and forbids caching", async () => {
    fixtures.role = "ADMIN";
    const response = await authenticated(url + "/enrichment").expect(200);
    expect(response.body).toEqual({ enriched: 1 });
    expect(response.headers["cache-control"]).toContain("no-store");
    expect(fixtures.count).toHaveBeenCalledWith(expect.objectContaining({ enriched: true }));
    fixtures.role = "USER";
    await authenticated(url + "/enrichment").expect(403);
  });
});
