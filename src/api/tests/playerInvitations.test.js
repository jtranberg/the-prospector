/* eslint-disable no-undef */
import request from "supertest";
import { beforeAll, beforeEach, afterEach, afterAll, describe, it, expect, vi } from "vitest";
import app from "../app.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./testDb.js";
import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";
import PlayerInvitation, { InvitationQuota } from "../models/PlayerInvitation.js";
import PlayerClaim from "../models/PlayerClaim.js";
import Prospect from "../models/Prospect.js";
import { makeInvitationToken, hashInvitationToken, INVITE_LIMIT, FOUNDER_INVITE_LIMIT } from "../lib/invitationPolicy.js";

beforeAll(async () => {
  process.env.JWT_AUTH_SECRET ||= "invitation-test-only-secret";
  await connectTestDb();
  await Promise.all([PlayerInvitation.init(), InvitationQuota.init(), PlayerClaim.init(), Prospect.init()]);
}, 120000);
const testChallenge = "invitation-integration-test-challenge";
const testSecret = "invitation-integration-test-secret";
beforeEach(async () => {
  await clearTestDb();
  // Simulate only the external Cloudflare response in the test process.
  // Keep production registration and its token/hostname/action checks unchanged.
  vi.stubEnv("TURNSTILE_SECRET_KEY", testSecret);
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
    if (String(url) !== "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
      throw new Error("Unexpected external fetch in invitation integration test");
    }
    const body = JSON.parse(options.body);
    return new Response(JSON.stringify({
      success: body.secret === testSecret && body.response === testChallenge,
      hostname: "unitedsportsprospects.com",
      action: "register",
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
afterAll(disconnectTestDb);

const inviteBody = { playerName: "Test Athlete", recipientEmail: "parent@example.com", creditRequested: true };
async function register(email, workspaceType = "FAN", status = "trialing", platformRole = "USER") {
  const response = await request(app).post("/api/auth/register").send({
    name: workspaceType + " Test", workspaceType, email, workspaceName: workspaceType + " Home",
    password: "Password123!", turnstileToken: testChallenge,
  }).expect(201);
  const User = getUserModel(getAuthConnection());
  await User.findByIdAndUpdate(response.body.user.id, { subscriptionStatus: status, platformRole });
  return { ...response.body.user, authToken: response.body.token };
}
const auth = (req, user) => req.set("Authorization", "Bearer " + user.authToken);
async function seed(sender, recipient, creditRequested = true, recipientRole = "FAMILY") {
  const raw = makeInvitationToken();
  const invite = await PlayerInvitation.create({
    inviterId: sender.id, inviterName: sender.name, inviterRole: "FAN",
    playerName: "Test Athlete", playerKey: "test athlete", recipientEmail: recipient.email, recipientRole,
    ...(recipientRole === "YOUTH_PLAYER" ? { guardianRecipient: true } : {}),
    creditRequested, tokenHash: hashInvitationToken(raw), status: "sent", expiresAt: new Date(Date.now() + 60000),
  });
  return { raw, invite };
}

describe("Player invitation API", () => {
  it("still rejects registration without a valid signup verification", async () => {
    const body = { name: "Unverified Test", workspaceType: "FAN", email: "unverified@example.com", password: "Password123!" };
    await request(app).post("/api/auth/register").send(body).expect(400);
    await request(app).post("/api/auth/register").send({ ...body, turnstileToken: "invalid" }).expect(400);
    expect(await getUserModel(getAuthConnection()).countDocuments({ email: body.email })).toBe(0);
  });

  it("requires auth and active or trialing membership before sending", async () => {
    await request(app).post("/api/player-invitations/send").send(inviteBody).expect(401);
    const sender = await register("sender@example.com", "FAN", "inactive");
    await auth(request(app).post("/api/player-invitations/send"), sender).send(inviteBody).expect(403);
    expect(await PlayerInvitation.countDocuments()).toBe(0);
  });

  it("sends a standard invitation without an email permission checkbox", async () => {
    const sender = await register("sender@example.com");
    await auth(request(app).post("/api/player-invitations/send"), sender)
      .send({ ...inviteBody, recipientRole: "FAN" }).expect(201);
    const saved = await PlayerInvitation.findOne({ recipientEmail: inviteBody.recipientEmail }).lean();
    expect(saved.status).toBe("sent");
    expect(saved.recipientRole).toBe("FAN");
  });

  it("requires a guardian-addressed youth invite and a Family account before acceptance", async () => {
    const sender = await register("sender@example.com");
    const fan = await register("youthfan@example.com", "FAN");
    const parent = await register("youthparent@example.com", "FAMILY");
    await auth(request(app).post("/api/player-invitations/send"), sender)
      .send({...inviteBody, recipientRole:"YOUTH_PLAYER", recipientEmail:parent.email}).expect(400);
    await auth(request(app).post("/api/player-invitations/send"), sender)
      .send({...inviteBody, recipientRole:"YOUTH_PLAYER", guardianRecipient:true, recipientEmail:"another-parent@example.com"}).expect(201);
    const saved = await PlayerInvitation.findOne({recipientEmail:"another-parent@example.com"});
    expect(saved.recipientRole).toBe("YOUTH_PLAYER");
    expect(saved.guardianRecipient).toBe(true);
    const wrong = await seed(sender, fan, true, "YOUTH_PLAYER");
    await auth(request(app).post("/api/player-invitations/accept"), fan).send({token:wrong.raw}).expect(403);
    const right = await seed(sender, parent, true, "YOUTH_PLAYER");
    await auth(request(app).post("/api/player-invitations/preview"), parent).send({token:right.raw}).expect(200);
    await auth(request(app).post("/api/player-invitations/accept"), parent).send({token:right.raw}).expect(200);
  });

  it("records one invitation, never storing the attachment or raw token", async () => {
    const sender = await register("sender@example.com");
    const photo = { type: "image/jpeg", base64: Buffer.from([255,216,255,224,0,255,217]).toString("base64") };
    await auth(request(app).post("/api/player-invitations/send"), sender)
      .send({ ...inviteBody, photo, photoPermission: false }).expect(400);
    await auth(request(app).post("/api/player-invitations/send"), sender)
      .send({ ...inviteBody, recipientRole: "FAMILY", inviterId: "spoofed-id", photo, photoPermission: true }).expect(201);
    await auth(request(app).post("/api/player-invitations/send"), sender).send(inviteBody).expect(409);
    const saved = await PlayerInvitation.findOne().lean();
    expect(saved.status).toBe("sent");
    expect(saved.recipientRole).toBe("FAMILY");
    expect(saved.inviterRole).toBe("FAN");
    expect(saved.inviterId).toBe(sender.id);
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
    const preview = await auth(request(app).post("/api/player-invitations/preview"), recipient).send({ token: raw }).expect(200);
    expect(preview.body.recipientRole).toBe("FAMILY");
    await auth(request(app).post("/api/player-invitations/accept"), recipient).send({ token: raw }).expect(403);
    await getUserModel(getAuthConnection()).findByIdAndUpdate(recipient.id, { subscriptionStatus: "trialing" });
    await auth(request(app).post("/api/player-invitations/accept"), recipient).send({ token: raw, requestProfile: true }).expect(400);
    for (let i = 0; i < 2; i++) {
      await auth(request(app).post("/api/player-invitations/accept"), recipient)
        .send({ token: raw, requestProfile: true, applicantCapacity: "parent_guardian", authorityConsent: true, dateOfBirth: new Date(Date.UTC(new Date().getUTCFullYear() - 12, 0, 1)).toISOString().slice(0,10), creditConsent: true }).expect(200);
    }
    const claim = await PlayerClaim.findOne({ invitationId: invite._id });
    expect(claim.status).toBe("pending");
    expect(await PlayerClaim.countDocuments({ invitationId: invite._id })).toBe(1);
    expect(await Prospect.countDocuments()).toBe(0);
    const admin = await register("admin@example.com", "SCOUT", "active", "ADMIN");
    await auth(request(app).patch("/api/player-claims/" + claim._id + "/approve"), admin).send({ adminNotes: "Guardian verified (test)" }).expect(400);
    const result = await auth(request(app).patch("/api/player-claims/" + claim._id + "/approve"), admin).send({ authorityVerified: true, ageVerified: true, verificationReference: "Test independent review" }).expect(200);
    const eliteId = result.body.prospect.eliteId;
    await request(app).get("/api/prospects/" + eliteId).expect(404);
    await auth(request(app).get("/api/prospects/" + eliteId), wrong).expect(404);
    await auth(request(app).get("/api/prospects/" + eliteId), recipient).expect(200);
    await auth(request(app).patch("/api/prospects/" + eliteId + "/manual"), wrong).send({manualNotes:"unauthorized"}).expect(403);
    expect(result.body.prospect.genesisContributorName).toBe(sender.name);
  });

  it("enforces the same consent on direct claims and supports limited sharing withdrawal", async () => {
    const parent = await register("guardian@example.com", "FAMILY");
    const player = await register("player@example.com", "PLAYER");
    const fan = await register("fan@example.com", "FAN");
    const unpaid = await register("unpaid@example.com", "FAN", "inactive");
    const admin = await register("admin@example.com", "SCOUT", "active", "ADMIN");
    const dateOfBirth = new Date(Date.UTC(new Date().getUTCFullYear() - 12, 0, 1)).toISOString().slice(0,10);
    const body = { playerName: "Young Athlete", dateOfBirth, authorityConsent: true, applicantCapacity: "parent_guardian", shareCard: true, team: "Test team", imageUrl: "https://example.com/private.jpg" };
    await auth(request(app).post("/api/player-claims/request"), fan).send(body).expect(400);
    await auth(request(app).post("/api/player-claims/request"), player).send({...body, applicantCapacity:"adult_player"}).expect(400);
    const result = await auth(request(app).post("/api/player-claims/request"), parent).send(body).expect(201);
    const claimId = result.body.claim._id;
    const approve = { authorityVerified: true, ageVerified: true, verificationReference: "Independent test review" };
    await auth(request(app).patch("/api/player-claims/" + claimId + "/approve"), parent).send(approve).expect(403);
    await auth(request(app).patch("/api/player-claims/" + claimId + "/approve"), admin).send(approve).expect(400);
    const approved = await auth(request(app).patch("/api/player-claims/" + claimId + "/approve"), admin).send({...approve, sharingVerified: true}).expect(200);
    const eliteId = approved.body.prospect.eliteId;
    const url = "/api/prospects/" + eliteId;
    await request(app).get(url).expect(404);
    await auth(request(app).get(url), unpaid).expect(404);
    const shared = await auth(request(app).get(url), fan).expect(200);
    expect(shared.body.name).toBe(body.playerName);
    expect(shared.body.dateOfBirth).toBeUndefined();
    expect(shared.body.imageUrl).toBeUndefined();
    const owner = await auth(request(app).get(url), parent).expect(200);
    expect(owner.body.dateOfBirth).toBe(dateOfBirth);
    await auth(request(app).patch("/api/player-claims/" + claimId + "/private"), fan).expect(404);
    await auth(request(app).patch("/api/player-claims/" + claimId + "/private"), parent).expect(200);
    await auth(request(app).get(url), fan).expect(404);
    const search = await auth(request(app).get("/api/prospects/search?q=Young%20Athlete"), fan).expect(200);
    expect(search.body.players).toHaveLength(0);
  });

  it("lets administrators send past the daily quota without weakening duplicate or youth protections", async () => {
    const admin = await register("admin@example.com", "SCOUT", "active", "ADMIN");
    const key = admin.id + ":" + new Date().toISOString().slice(0, 10);
    await InvitationQuota.create({ _id: key, count: FOUNDER_INVITE_LIMIT, expiresAt: new Date(Date.now() + 60000) });
    const body = { ...inviteBody, recipientRole: "MEDIA" };
    await auth(request(app).post("/api/player-invitations/send"), admin).send(body).expect(201);
    await auth(request(app).post("/api/player-invitations/send"), admin).send({ ...body, recipientEmail: "second@example.com" }).expect(201);
    await auth(request(app).post("/api/player-invitations/send"), admin).send(body).expect(409);
    await auth(request(app).post("/api/player-invitations/send"), admin).send({ ...body, recipientRole: "YOUTH_PLAYER" }).expect(400);
    expect((await InvitationQuota.findById(key)).count).toBe(FOUNDER_INVITE_LIMIT);
    expect(await PlayerInvitation.countDocuments({ inviterId: admin.id })).toBe(2);
  });

  it("gives verified founders a larger daily allowance, but still enforces its cap", async () => {
    const founder = await register("founder@example.com", "MEDIA", "active");
    await getUserModel(getAuthConnection()).findByIdAndUpdate(founder.id, { plan: "founder", lifetimeAccess: true });
    const key = founder.id + ":" + new Date().toISOString().slice(0, 10);
    await InvitationQuota.create({ _id: key, count: FOUNDER_INVITE_LIMIT - 1, expiresAt: new Date(Date.now() + 60000) });
    await auth(request(app).post("/api/player-invitations/send"), founder)
      .send({ ...inviteBody, recipientRole: "MEDIA" }).expect(201);
    await auth(request(app).post("/api/player-invitations/send"), founder)
      .send({ ...inviteBody, recipientEmail: "second@example.com" }).expect(429);
    expect((await InvitationQuota.findById(key)).count).toBe(FOUNDER_INVITE_LIMIT);
  });

  it("rejects expired invitations and caps sends", async () => {
    const sender = await register("sender@example.com");
    const recipient = await register("parent@example.com");
    const { raw, invite } = await seed(sender, recipient);
    await PlayerInvitation.updateOne({ _id: invite._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await auth(request(app).post("/api/player-invitations/accept"), recipient).send({ token: raw }).expect(404);
    const key = sender.id + ":" + new Date().toISOString().slice(0, 10);
    await InvitationQuota.create({ _id: key, count: INVITE_LIMIT, expiresAt: new Date(Date.now() + 60000) });
    await auth(request(app).post("/api/player-invitations/send"), sender)
      .send({ ...inviteBody, recipientEmail: "another@example.com", platformRole: "ADMIN", plan: "founder", lifetimeAccess: true }).expect(429);
  });
});
