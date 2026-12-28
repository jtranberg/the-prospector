/* eslint-disable no-undef */
import express from "express";
import { Resend } from "resend";
import { requireAuth } from "../middleware/authMiddleware.js";
import { getAuthConnection } from "../db/authDb.js";
import getUserModel from "../models/User.js";
import PlayerInvitation, { InvitationQuota } from "../models/PlayerInvitation.js";
import PlayerClaim from "../models/PlayerClaim.js";
import {
  INVITE_ROLES, INVITE_TTL_MS, validateInvitation, invitationDailyLimit,
  hasInvitationAccess, canUseInvitationRole, makeInvitationToken, hashInvitationToken, canAcceptInvitation, validateInvitationPhoto,
} from "../lib/invitationPolicy.js";

import { buildInvitationEmail } from "../lib/invitationEmail.js";
import { readClaimConsent } from "../lib/playerConsent.js";

const router = express.Router();
router.use(requireAuth);

// Subscription status is fetched from the auth database, not from the browser,
// and is maintained by the existing verified Stripe webhook.
async function requireMembership(req, res, next) {
  try {
    const User = getUserModel(getAuthConnection());
    const user = await User.findById(req.user.id).select("isActive platformRole plan lifetimeAccess subscriptionStatus");
    if (!hasInvitationAccess(user)) return res.status(403).json({ error: "Start your 14-day trial or activate a membership first." });
    if (!INVITE_ROLES.has(req.user.workspaceType)) return res.status(403).json({ error: "Choose a supported membership role." });
    req.invitationDailyLimit = invitationDailyLimit(user);
    return next();
  } catch {
    return res.status(503).json({ error: "Could not verify membership. Please try again." });
  }
}

async function takeQuota(userId, limit) {
  const now = new Date();
  const key = userId + ":" + now.toISOString().slice(0, 10);
  // Insert the daily counter if absent, then atomically reserve one slot.
  try {
    await InvitationQuota.updateOne({ _id: key }, { $setOnInsert: {
      count: 0, expiresAt: new Date(now.getTime() + 48 * 60 * 60 * 1000),
    } }, { upsert: true });
  } catch (error) { if (error.code !== 11000) throw error; }
  const result = await InvitationQuota.updateOne({ _id: key, count: { $lt: limit } }, { $inc: { count: 1 } });
  return result.modifiedCount === 1;
}

async function sendEmail(invite, rawToken, attachment) {
  if (process.env.NODE_ENV === "test") return;
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !process.env.CLIENT_URL) {
    throw new Error("Invitation email service not configured");
  }
  const link = new URL("/invite", process.env.CLIENT_URL);
  // Fragment avoids sending the secret to servers/referrers in URLs.
  const fragment = new URLSearchParams({ invitation: rawToken });
  if (invite.recipientRole) fragment.set("role", invite.recipientRole);
  link.hash = fragment.toString();
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: [invite.recipientEmail],
    ...buildInvitationEmail(invite, link, process.env.CLIENT_URL),
    ...(attachment ? { attachments: [attachment] } : {}),
  });
  if (error) throw new Error("Invitation delivery failed");
}

router.post("/send", requireMembership, async (req, res) => {
  let fields, attachment;
  try {
    fields = validateInvitation(req.body, req.user.email);
    attachment = validateInvitationPhoto(req.body.photo, req.body.photoPermission);
  }
  catch (error) { return res.status(400).json({ error: error.message }); }
  try {
    await PlayerInvitation.init();
    if (req.invitationDailyLimit !== null) await InvitationQuota.init();
    const unique = { inviterId: req.user.id, recipientEmail: fields.recipientEmail, playerKey: fields.playerKey };
    if (await PlayerInvitation.exists(unique)) {
      return res.status(409).json({ error: "An invitation for this player and recipient already exists. Contact support if delivery failed." });
    }
    if (req.invitationDailyLimit !== null && !await takeQuota(req.user.id, req.invitationDailyLimit)) {
      return res.status(429).json({ error: "Daily invitation limit reached. Try again tomorrow." });
    }
    const rawToken = makeInvitationToken();
    const invite = await PlayerInvitation.create({
      ...unique, ...fields, inviterName: req.user.name || "A Prospector member",
      inviterRole: req.user.workspaceType, tokenHash: hashInvitationToken(rawToken),
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      purgeAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    try {
      await sendEmail(invite, rawToken, attachment);
    } catch {
      await PlayerInvitation.updateOne({ _id: invite._id }, { $set: { status: "failed" } });
      return res.status(503).json({ error: "Invitation could not be delivered. Contact support before retrying." });
    }
    await PlayerInvitation.updateOne({ _id: invite._id }, { $set: { status: "sent", sentAt: new Date() } });
    return res.status(201).json({ message: "Invitation sent.", invitationId: String(invite._id) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "This invitation already exists." });
    console.error("Invitation send failed:", error.name);
    return res.status(500).json({ error: "Could not send invitation. Try again later." });
  }
});

async function getMatchingInvite(req) {
  const tokenHash = hashInvitationToken(req.body?.token);
  if (!tokenHash) return null;
  const invite = await PlayerInvitation.findOne({ tokenHash });
  return canAcceptInvitation(invite, req.user) ? invite : null;
}

router.post("/preview", async (req, res) => {
  try {
    const invite = await getMatchingInvite(req);
    if (!invite) return res.status(404).json({ error: "Invitation unavailable. Sign in using the invited email, or ask for a new invitation." });
    return res.json({ playerName: invite.playerName, inviterName: invite.inviterName, creditRequested: invite.creditRequested, recipientRole: invite.recipientRole || null, accepted: invite.status === "accepted" });
  } catch { return res.status(503).json({ error: "Could not load invitation." }); }
});

router.post("/accept", requireMembership, async (req, res) => {
  try {
    let invite = await getMatchingInvite(req);
    if (!invite) return res.status(404).json({ error: "Invitation unavailable. Check the invited email or ask for a new invitation." });
    if (!canUseInvitationRole(invite, req.user)) {
      return res.status(403).json({ error: "A youth player invitation must be accepted by the parent or legal guardian through a Family account." });
    }
    const requestProfile = req.body.requestProfile === true;
    const { consent, error } = requestProfile ? readClaimConsent(req.body, req.user.workspaceType) : {};
    if (error && invite.status === "sent") return res.status(400).json({ error });
    if (invite.status === "sent") {
      const updated = await PlayerInvitation.findOneAndUpdate(
        { _id: invite._id, status: "sent", expiresAt: { $gt: new Date() } },
        { $set: { status: "accepted", acceptedBy: req.user.id, acceptedAt: new Date(),
          profileRequested: requestProfile,
          ...(consent ? { claimConsent: consent } : {}),
          creditConsent: requestProfile && invite.creditRequested && req.body.creditConsent === true }, $unset: { purgeAt: 1 } },
        { new: true }
      );
      if (!updated) {
        invite = await getMatchingInvite(req);
        if (!invite || invite.status !== "accepted") return res.status(409).json({ error: "Invitation is no longer available." });
      } else invite = updated;
    }
    // Idempotent: retries after an interrupted response cannot create extra claims.
    // The existing admin approval gate still controls whether a profile is created.
    if (invite.profileRequested) {
      await PlayerClaim.init();
      try {
        await PlayerClaim.updateOne({ invitationId: invite._id }, { $setOnInsert: {
          userId: req.user.id, playerName: invite.playerName, contactEmail: req.user.email,
          claimType: "new_player_profile", status: "pending",
          ...(invite.claimConsent?.consentedAt ? { consent: invite.claimConsent.toObject() } : {}),
        } }, { upsert: true, setDefaultsOnInsert: true });
      } catch (error) { if (error.code !== 11000) throw error; }
    }
    return res.json({ message: invite.profileRequested
      ? "Invitation accepted. Your player request is pending verification."
      : "Invitation accepted. Welcome to The Prospector.", profileRequested: invite.profileRequested });
  } catch (error) {
    console.error("Invitation acceptance failed:", error.name);
    return res.status(500).json({ error: "Could not complete acceptance. Please retry." });
  }
});

router.get("/mine", async (req, res) => {
  try {
    const invitations = await PlayerInvitation.find({ inviterId: req.user.id })
      .sort({ createdAt: -1 }).limit(50).select("playerName recipientEmail recipientRole status createdAt expiresAt acceptedAt").lean();
    return res.json({ invitations });
  } catch { return res.status(503).json({ error: "Could not load invitations." }); }
});

export default router;
