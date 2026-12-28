import { Buffer } from "node:buffer";
import { createHash, randomBytes } from "node:crypto";

export const INVITE_ROLES = new Set(["SCOUT", "PLAYER", "FAMILY", "MEDIA", "FAN"]);
export const INVITE_RECIPIENT_ROLES = new Set([...INVITE_ROLES, "YOUTH_PLAYER"]);
export const INVITE_LIMIT = 10;
export const FOUNDER_INVITE_LIMIT = 25;

// Use only the authenticated account record. Workspace roles and client
// request fields never grant a higher invitation allowance.
export function invitationDailyLimit(user) {
  if (user?.platformRole === "ADMIN") return null;
  return user?.plan === "founder" && user?.lifetimeAccess === true
    ? FOUNDER_INVITE_LIMIT : INVITE_LIMIT;
}
export const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function hasInvitationAccess(user) {
  return Boolean(user && user.isActive !== false &&
    (user.platformRole === "ADMIN" || user.lifetimeAccess ||
      ["active", "trialing"].includes(user.subscriptionStatus)));
}

export const normalizeEmail = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";
export const normalizeName = (value) => typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";

export function validateInvitation(body, senderEmail) {
  const playerName = normalizeName(body?.playerName);
  const recipientEmail = normalizeEmail(body?.recipientEmail);
  if (playerName.length < 2 || playerName.length > 100 || [...playerName].some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) {
    throw new Error("Enter a player name between 2 and 100 characters.");
  }
  if (recipientEmail.length > 254 || !EMAIL.test(recipientEmail)) {
    throw new Error("Enter a valid recipient email address.");
  }
  if (recipientEmail === normalizeEmail(senderEmail)) throw new Error("You cannot invite your own email address.");
  const recipientRole = body?.recipientRole;
  if (recipientRole !== undefined && !INVITE_RECIPIENT_ROLES.has(recipientRole)) {
    throw new Error("Choose a valid intended recipient role.");
  }
  if (recipientRole === "YOUTH_PLAYER") {
    if (body.guardianRecipient !== true) throw new Error("Confirm this invitation is addressed to the parent or legal guardian, not the youth player.");
    if (body.photo) throw new Error("Youth invitations cannot include player photos. The guardian can manage the profile after verification.");
  }
  return { playerName, playerKey: playerName.toLowerCase(), recipientEmail, creditRequested: body?.creditRequested === true,
    ...(recipientRole ? { recipientRole } : {}),
    ...(recipientRole === "YOUTH_PLAYER" ? { guardianRecipient: true } : {}) };
}

// Recipient role hints are advisory except the guardian-only youth pathway.
export function canUseInvitationRole(invite, user) {
  return invite?.recipientRole !== "YOUTH_PLAYER" || user?.workspaceType === "FAMILY";
}

export function makeInvitationToken() { return randomBytes(32).toString("hex"); }
export function hashInvitationToken(token) {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}
export function canAcceptInvitation(invite, user, now = new Date()) {
  return Boolean(invite && user && normalizeEmail(invite.recipientEmail) === normalizeEmail(user.email) &&
    ((invite.status === "sent" && new Date(invite.expiresAt) > now) ||
      (invite.status === "accepted" && String(invite.acceptedBy) === String(user.id))));
}

// Only bounded JPEG/PNG attachments. Never accept remote URLs or SVG/HTML.
export function validateInvitationPhoto(photo, permission) {
  if (!photo) return null;
  if (permission !== true) throw new Error("Confirm permission to share the photo.");
  if (!["image/jpeg", "image/png"].includes(photo.type) ||
      typeof photo.base64 !== "string" || photo.base64.length > 350000 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(photo.base64)) {
    throw new Error("Choose a JPEG or PNG photo under 250 KB.");
  }
  const bytes = Buffer.from(photo.base64, "base64");
  const jpeg = bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff &&
    bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
  const png = bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (bytes.length > 250000 || !(photo.type === "image/jpeg" ? jpeg : png)) throw new Error("Invalid invitation photo.");
  return { filename: photo.type === "image/jpeg" ? "player-photo.jpg" : "player-photo.png", content: bytes.toString("base64") };
}
