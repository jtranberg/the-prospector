import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, it, expect } from "vitest";
import app from "../app.js";
import Prospect from "../models/Prospect.js";
import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";
import { getAuthConnection } from "../db/authDb.js";
import { createAuthToken } from "../lib/authTokens.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";

beforeAll(connectTestDb);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

async function member(email, status = "active", moderationStatus = "active") {
  const db = getAuthConnection();
  const User = getUserModel(db);
  const Workspace = getWorkspaceModel(db);
  const userId = new User()._id;
  const workspace = await Workspace.create({
    name: email, slug: `assistant-${userId}`, ownerId: userId, workspaceType: "SCOUT",
    plan: "SCOUT", members: [{ userId, role: "OWNER", status: "ACTIVE" }],
  });
  const user = await User.create({
    _id: userId, email, name: email.split("@")[0], workspaceId: workspace._id,
    passwordHash: "unused-test-fixture-hash", plan: "scout",
    subscriptionStatus: status, moderationStatus, isActive: moderationStatus === "active",
  });
  return createAuthToken(user);
}

function ask(token, body) {
  const req = request(app).post("/api/assistant/leaderboard");
  return (token ? req.set("Authorization", "Bearer " + token) : req).send(body);
}

const skater = (eliteId, name, goals, extra = {}) => ({
  eliteId, name, goals, points: goals + 5, games: 20, position: "C",
  league: "NHL", season: "2025-2026", source: "elite_prospects", ...extra,
});

describe("Assistant leaderboard API", () => {
  it("requires a current member and rejects suspended accounts", async () => {
    await ask(null, { metric: "goals" }).expect(401);
    await ask(await member("inactive@example.com", "inactive"), { metric: "goals" }).expect(403);
    await ask(await member("locked@example.com", "active", "banned"), { metric: "goals" }).expect(401);
  });
  it("returns only eligible sports fields in the requested scope", async () => {
    const token = await member("scout@example.com");
    await Prospect.insertMany([
      skater("1", "Second skater", 20),
      skater("2", "First skater", 30, { manualNotes: "private note", dateOfBirth: "1990-01-01" }),
      skater("3", "Other season", 99, { season: "2024-2025" }),
      skater("4", "Private profile", 100, { profileVisibility: "private" }),
      skater("PLAYER-5", "Submitted profile", 100, { profileOrigin: "player_submitted", source: "player_submission" }),
      skater("6", "Other league", 100, { league: "AHL" }),
    ]);
    const res = await ask(token, { metric: "goals", league: "NHL", season: "2025-2026", limit: 5 }).expect(200);
    expect(res.body.rows.map(row => [row.name, row.value])).toEqual([["First skater", 30], ["Second skater", 20]]);
    expect(res.body.rows[0]).not.toHaveProperty("manualNotes");
    expect(res.body.rows[0]).not.toHaveProperty("dateOfBirth");
    expect(res.body.rows[0]).not.toHaveProperty("rawElite");
  });
  it("ranks valid goalie samples and excludes insufficient or inconsistent shots", async () => {
    const token = await member("goalies@example.com");
    const goalie = (id, name, shots, saves, ga) => ({
      eliteId: id, name, games: 10, position: "G", source: "elite_prospects", league: "NHL",
      rawElite: { latestStats: { regularStats: { SA: shots, SVS: saves, GA: ga } } },
    });
    await Prospect.insertMany([
      goalie("10", "Ninety percent", 200, 180, 20),
      goalie("11", "Ninety-five percent", 200, 190, 10),
      goalie("12", "Small sample", 20, 20, 0),
      goalie("13", "Inconsistent sample", 200, 200, 2),
    ]);
    const res = await ask(token, { metric: "svp" }).expect(200);
    expect(res.body.rows.map(row => [row.name, row.value])).toEqual([["Ninety-five percent", 95], ["Ninety percent", 90]]);
  });
  it("rejects arbitrary filters and limits", async () => {
    const token = await member("safety@example.com");
    await ask(token, { metric: { $ne: null } }).expect(400);
    await ask(token, { metric: "goals", league: { $regex: ".*" } }).expect(400);
    await ask(token, { metric: "goals", limit: 1000 }).expect(400);
    await ask(token, { metric: "goals", $where: "true" }).expect(400);
  });
});
