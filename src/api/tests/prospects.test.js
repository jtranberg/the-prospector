import request from "supertest";
import mongoose from "mongoose";
import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";
import { getAuthConnection } from "../db/authDb.js";
import { createAuthToken } from "../lib/authTokens.js";
import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";

import app from "../app.js";
import Prospect from "../models/Prospect.js";
import { getProspectScoreStages } from "../lib/prospectScorePipeline.js";
import { getProspectScore, getProspectDecision, isHiddenGem, PROSPECT_SCORE_VERSION } from "../../lib/prospectScoring.js";
import {
  connectTestDb,
  clearTestDb,
  disconnectTestDb,
} from "./testDb.js";

function getList(body) {
  return body.prospects || body.players || body.results || body.data || [];
}

beforeAll(async () => {
  process.env.JWT_AUTH_SECRET ||= "prospect-stats-test-only-secret";
  await connectTestDb();
});

beforeEach(async () => {
  await clearTestDb();

  await Prospect.create([
    {
      eliteId: "1001",
      id: 1001,
      name: "Connor Test",
      nationality: "Canada",
      position: "F",
      league: "BCHL",
      season: "2025-2026",
      goals: 20,
      assists: 30,
      points: 50,
      source: "test",
    },
    {
      eliteId: "1002",
      id: 1002,
      name: "Lukas Sample",
      nationality: "Sweden",
      position: "D",
      league: "J20 Nationell",
      season: "2025-2026",
      goals: 5,
      assists: 25,
      points: 30,
      source: "test",
    },
    {
      eliteId: "1003",
      id: 1003,
      name: "Mason Goalie",
      nationality: "USA",
      position: "G",
      league: "USHL",
      season: "2025-2026",
      goals: 0,
      assists: 2,
      points: 2,
      source: "test",
    },
  ]);
});

afterAll(async () => {
  await disconnectTestDb();
});

describe("Prospects API", () => {
  it("returns prospects from the database", async () => {
    const response = await request(app)
      .get("/api/prospects?limit=10&page=1")
      .expect(200);

    const results = getList(response.body);

    expect(results.length).toBe(3);
  });

  it("searches prospects by name", async () => {
    const response = await request(app)
      .get("/api/prospects/search?q=Connor&limit=10&page=1")
      .expect(200);

    const results = getList(response.body);

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe("Connor Test");
  });

  it("searches prospects by nationality", async () => {
    const response = await request(app)
      .get("/api/prospects/search?q=Canada&limit=10&page=1")
      .expect(200);

    const results = getList(response.body);

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].nationality).toBe("Canada");
  });

  it("searches prospects by elite id", async () => {
    const response = await request(app)
      .get("/api/prospects/search?q=1002&limit=10&page=1")
      .expect(200);

    const results = getList(response.body);

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].eliteId).toBe("1002");
  });

  it("filters prospects by position", async () => {
    const response = await request(app)
      .get("/api/prospects?position=G&limit=10&page=1")
      .expect(200);

    const results = getList(response.body);

    expect(results.length).toBe(1);
    expect(results[0].position).toBe("G");
  });

  it("returns stats", async () => {
    const response = await request(app)
      .get("/api/prospects/stats")
      .expect(200);

    expect(response.body.total).toBe(3);
    expect(response.body).not.toHaveProperty("enriched");
  });

  it("returns enrichment counts only through the authenticated platform-admin route", async () => {
    await Prospect.updateOne({ eliteId: "1001" }, { enriched: true });
    const User = getUserModel(getAuthConnection());
    const Workspace = getWorkspaceModel(getAuthConnection());
    async function actor(platformRole, workspaceType, lifetimeAccess = false) {
      const uid = new mongoose.Types.ObjectId();
      const wid = new mongoose.Types.ObjectId();
      await Workspace.create({
        _id: wid, name: "Stats fixture", slug: "stats-" + wid, ownerId: uid,
        workspaceType, members: [{ userId: uid, role: "OWNER", status: "ACTIVE" }],
      });
      const user = await User.create({
        _id: uid, name: "Stats tester", email: uid + "@example.com",
        passwordHash: "fixture", workspaceId: wid, platformRole,
        subscriptionStatus: "active", lifetimeAccess,
      });
      return { id: uid, token: createAuthToken(user) };
    }
    const admin = await actor("ADMIN", "SCOUT");
    const scout = await actor("USER", "SCOUT");
    const founder = await actor("USER", "SCOUT", true);
    const player = await actor("USER", "PLAYER");
    const url = "/api/prospects/stats/enrichment";
    const publicUrl = "/api/prospects/stats";
    const get = (path, who) => request(app).get(path).set("Authorization", "Bearer " + who.token);
    await request(app).get(url).expect(401);
    await request(app).get(url).set("Authorization", "Bearer invalid").expect(401);
    for (const who of [scout, founder, player]) {
      await get(url + "?role=ADMIN&q=enriched", who).expect(403);
      expect((await get(publicUrl, who).expect(200)).body).not.toHaveProperty("enriched");
    }
    expect((await get(publicUrl, admin).expect(200)).body).not.toHaveProperty("enriched");
    expect((await request(app).get(publicUrl + "?summary=counts").expect(200)).body).not.toHaveProperty("enriched");
    const response = await get(url, admin).expect(200);
    expect(response.body).toEqual({ enriched: 1 });
    expect(response.headers["cache-control"]).toContain("no-store");
    await User.findByIdAndUpdate(admin.id, { platformRole: "USER" });
    await get(url, admin).expect(403);
  });
});
describe("Prospector Score pipeline parity", () => {
  it("matches the card score and decision counts in MongoDB", async () => {
    const baseline = { position: "C", age: 17, upside: "Medium", games: 20, points: 30, pim: 0 };
    const rows = [
      baseline,
      { ...baseline, games: 1, points: 2 },
      { ...baseline, games: 5, points: 10 },
      { ...baseline, games: 10, points: 20 },
      { ...baseline, games: 20, points: 40 },
      { ...baseline, position: "D", age: 16, upside: "High", points: 25, pim: 36 },
      { ...baseline, position: "G" },
      { ...baseline, position: "N/A" },
      { ...baseline, points: null },
      { ...baseline, games: 0 },
      { ...baseline, points: 0, age: null },
      { ...baseline, position: " c ", upside: " elite " },
    ];
    await Prospect.deleteMany({});
    await Prospect.create(rows.map((row, i) => ({ ...row, eliteId: String(2000 + i), name: `Fixture ${i}` })));
    const records = await Prospect.find().sort({ eliteId: 1 }).lean();
    const mongo = await Prospect.aggregate([...getProspectScoreStages(), { $sort: { _id: 1 } }]);
    const byId = new Map(records.map(row => [String(row._id), row]));
    for (const row of mongo) {
      expect(row.score).toBe(getProspectScore(byId.get(String(row._id))));
    }
    const scores = records.map(getProspectScore);
    const response = await request(app).get("/api/prospects/pipeline-summary").expect(200);
    expect(response.body).toMatchObject({
      scoreVersion: PROSPECT_SCORE_VERSION,
      totalScored: scores.filter(Number.isFinite).length,
      inviteNow: scores.filter(s => getProspectDecision(s) === "Invite Now").length,
      watchClosely: scores.filter(s => getProspectDecision(s) === "Watch Closely").length,
      needsData: scores.filter(s => s === null).length,
      belowReview: scores.filter(s => Number.isFinite(s) && s < 60).length,
      hiddenGems: records.filter(row => isHiddenGem(getProspectScore(row), row)).length,
    });
  });
});

describe("Goaltender statistics", () => {
  it("maps the saved provider payload onto the official goalie DTO without exposing raw fields", async () => {
    await Prospect.create({
      eliteId: "4001", name: "Goalie Fixture", yearOfBirth: 1993,
      position: "G", games: 22, source: "elite_prospects",
      rawElite: { latestStats: { regularStats: {
        GP: 22, SA: 545, SVS: 493, GA: 52, SVP: 90.5, GAA: 2.45,
        SO: 1, W: 16, L: 5, T: 0, TOI: "1271:52", privateField: "not for DTO",
      } } },
    });
    const response = await request(app).get("/api/prospects/4001").expect(200);
    expect(response.body).toMatchObject({
      goalieShots: 545, goalieSaves: 493, goalieGoalsAgainst: 52,
      goalieSavePercentage: 90.5, goalieGaa: 2.45, goalieWins: 16,
      goalieShutouts: 1, goalieTimeOnIce: "1271:52",
    });
    expect(response.body).not.toHaveProperty("rawElite");
    expect(response.body).not.toHaveProperty("privateField");
  });
});
