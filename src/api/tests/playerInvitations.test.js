/* eslint-disable no-undef */
import request from "supertest";
import { beforeAll, beforeEach, afterAll, describe, it, expect } from "vitest";
import app from "../app.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";
import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";
import PlayerInvitation, { InvitationQuota } from "../models/PlayerInvitation.js";
import PlayerClaim from "../models/PlayerClaim.js";
import Prospect from "../models/Prospect.js";
import { makeInvitationToken, hashInvitationToken } from "../lib/invitationPolicy.js";

beforeAll(async () => {
  process.env.JWT_AUTH_SECRET ||= "invitation-test-only-secret";
  await connectTestDb();
  await Promise.all([PlayerInvitation.init(), InvitationQuota.init(), PlayerClaim.init(), Prospect.init()]);
}, 120000);
beforeEach(clearTestDb);
afterAll(disconnectTestDb);

const inviteBody = { playerName: "Test Athlete", recipientEmail: "parent@example.com", permission: true, creditRequested: true };
async function register(email, workspaceType = "FAN", status = "trialing", platformRole = "USER") {
  const response = await request(app).post("/api/auth/register").send({
    name: workspaceType + " Test", workspaceType, email, workspaceName: workspaceType + " Home",
    password: "Password123!",
  }).expect(201);
  const User = getUserModel(getAuthConnection());
  await User.findByIdAndUpdate(response.body.user.id, { subscriptionStatus: status, platformRole });
  return { ...response.body.user, authToken: response.body.token };
}
const auth = (req, user) => req.set("Authorization", "Bearer " + user.authToken);
async function seed(sender, recipient, creditRequested = true) {
  const raw = makeInvitationToken();
  const invite = await PlayerInvitation.create({
    inviterId: sender.id, inviterName: sender.name, inviterRole: "FAN",
    playerName: "Test Athlete", playerKey: "test athlete", recipientEmail: recipient.email,
    creditRequested, tokenHash: hashInvitationToken(raw), status: "sent", expiresAt: new Date(Date.now() + 60000),
  });
  return { raw, invite };
}

describe("Player invitation API", () => {
  it("requires auth and active or trialing membership before sending", async () => {
    await request(app).post("/api/player-invitations/send").send(inviteBody).expect(401);
    const sender = await register("sender@example.com", "FAN", "inactive");
    await auth(request(app).post("/api/player-invitations/send"), sender).send(inviteBody).expect(403);
    expect(await PlayerInvitation.countDocuments()).toBe(0);
  });

  it("records one invitation, never storing the attachment or raw token", async () => {
    const sender = await register("sender@example.com");
    const photo = { type: "image/jpeg", base64: Buffer.from([255,216,255,224,0,255,217]).toString("base64") };
    await auth(request(app).post("/api/player-invitations/send"), sender)
      .send({ ...inviteBody, photo, photoPermission: false }).expect(400);
    await auth(request(app).post("/api/player-invitations/send"), sender)
      .send({ ...inviteBody, photo, photoPermission: true }).expect(201);
    await auth(request(app).post("/api/player-invitations/send"), sender).send(inviteBody).expect(409);
    const saved = await PlayerInvitation.findOne().lean();
    expect(saved.status).toBe("sent");
    expect(saved.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(saved.photo).toBeUndefined();
    expect(saved.token).toBeUndefined();
  });

  it("enforces recipient identity and membership, with idempotent verified-profile request", async () => {
    const sender = await register("sender@example.com");
    const recipient = await register("parent@example.com", "FAMILY", "inactive");
    const wrong = await register("wrong@example.com");
    const { raw, invite } = await seed(sender, recipient);
    await auth(request(app).post("/api/player-invitations/preview"), wrong).send({ token: raw }).expect(404);
    await auth(request(app).post("/api/player-invitations/accept"), recipient).send({ token: raw }).expect(403);
    await getUserModel(getAuthConnection()).findByIdAndUpdate(recipient.id, { subscriptionStatus: "trialing" });
    await auth(request(app).post("/api/player-invitations/accept"), recipient).send({ token: raw, requestProfile: true }).expect(400);
    for (let i = 0; i < 2; i++) {
      await auth(request(app).post("/api/player-invitations/accept"), recipient)
        .send({ token: raw, requestProfile: true, adultOrGuardian: true, creditConsent: true }).expect(200);
    }
    const claim = await PlayerClaim.findOne({ invitationId: invite._id });
    expect(claim.status).toBe("pending");
    expect(await PlayerClaim.countDocuments({ invitationId: invite._id })).toBe(1);
    expect(await Prospect.countDocuments()).toBe(0);
    const admin = await register("admin@example.com", "SCOUT", "active", "ADMIN");
    const result = await auth(request(app).patch("/api/player-claims/" + claim._id + "/approve"), admin).send({ adminNotes: "Guardian verified (test)" }).expect(200);
    expect(result.body.prospect.genesisContributorName).toBe(sender.name);
  });

  it("rejects expired invitations and caps sends", async () => {
    const sender = await register("sender@example.com");
    const recipient = await register("parent@example.com");
    const { raw, invite } = await seed(sender, recipient);
    await PlayerInvitation.updateOne({ _id: invite._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await auth(request(app).post("/api/player-invitations/accept"), recipient).send({ token: raw }).expect(404);
    const key = sender.id + ":" + new Date().toISOString().slice(0, 10);
    await InvitationQuota.create({ _id: key, count: 5, expiresAt: new Date(Date.now() + 60000) });
    await auth(request(app).post("/api/player-invitations/send"), sender)
      .send({ ...inviteBody, recipientEmail: "another@example.com" }).expect(429);
  });
});
