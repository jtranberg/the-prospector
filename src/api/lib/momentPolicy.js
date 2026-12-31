import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { isKnownAdult, isOwner, isSubmitted } from "./playerConsent.js";

export const WEEK = 7 * 86400000;
export const LIMIT = 4;
export const LEASE = 15 * 60000;
export const roles = ["PLAYER", "FAMILY", "FAN", "MEDIA", "SCOUT", "TEAM"];
export const available = now => ({ $or: [
  { "preservationLock.expiresAt": { $exists: false } },
  { "preservationLock.expiresAt": { $lte: now } },
] });
export function quota(now) {
  const start = new Date(now.getTime() - WEEK);
  return { $expr: { $lt: [{ $add: [
    { $size: { $filter: { input: { $ifNull: ["$enrichmentHistory", []] }, as: "e", cond: { $gte: ["$$e.enrichedAt", start] } } } },
    { $cond: [{ $and: [
      { $gte: ["$enrichedAt", start] },
      { $not: [{ $in: ["$enrichedAt", { $map: { input: { $ifNull: ["$enrichmentHistory", []] }, as: "e", in: "$$e.enrichedAt" } }] }] },
    ] }, 1, 0] },
  ] }, LIMIT] } };
}
export function remaining(player, now = new Date()) {
  const start = now.getTime() - WEEK;
  const dates = (player.enrichmentHistory || []).map(e => +new Date(e.enrichedAt));
  const last = +new Date(player.enrichedAt || 0);
  return Math.max(0, LIMIT - dates.filter(d => d >= start).length - Number(last >= start && !dates.includes(last)));
}
export function canContribute(player, user) {
  return !!user?.membershipActive && (roles.includes(user.workspaceType) || user.platformRole === "ADMIN") &&
    (!isSubmitted(player) || isOwner(player, user));
}
export function canPhoto(player, user) {
  // Unknown age and youth require a separate verified sharing workflow.
  return canContribute(player, user) && isKnownAdult(player) &&
    (user.workspaceType !== "MEDIA" || user.mediaCertified || user.platformRole === "ADMIN");
}
export function canMediaPhoto(player, user) {
  return canPhoto(player, user) && (user.workspaceType === "MEDIA" && user.mediaCertified || user.platformRole === "ADMIN");
}
export function canEqualize(player, user) {
  return canContribute(player, user) && !!player.profileAuthorityVerifiedAt &&
    String(player.profileOwnerUserId) === user.id && ["PLAYER", "FAMILY"].includes(user.workspaceType);
}
export function scope(player, now = new Date()) {
  const year = now.getUTCFullYear() - Number(now.getUTCMonth() < 6);
  const label = player.season && player.season !== "N/A" ? String(player.season) : year + "-" + (year+1);
  return label.replace(/^(\d{4})[-/](\d{2})$/, (_, start, end) => start + "-" + start.slice(0,2) + end);
}
export function stats(player) {
  return Object.fromEntries(["games", "goals", "assists", "pim"].map(k => [k, Math.max(0, Number(player[k]) || 0)]));
}
export function currentTotals(player, now = new Date()) {
  return player.preservationTotals?.scope === scope(player, now) ? player.preservationTotals : null;
}
export function readGame(body, now = new Date()) {
  const date = body.date;
  const d = new Date(typeof date === "string" ? date + "T00:00:00Z" : NaN);
  const opponent = typeof body.opponent === "string" ? body.opponent.trim().slice(0, 120) : "";
  const opponentKey = opponent.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  if (!Number.isFinite(+d) || d.toISOString().slice(0,10) !== date || +d > +now || +d < Date.parse(now.toISOString().slice(0,10)+"T00:00:00Z") - 7 * 86400000 || !opponentKey)
    throw new Error("Enter a game date within the past seven days and an opponent.");
  if (body.notInOfficialTotals !== true) throw new Error("Confirm that the game is not already counted in the current card totals.");
  const result = { date, opponent, gameKey: date + ":" + opponentKey };
  for (const [key, max] of [["goals",99],["assists",99],["pim",300]]) {
    if (!Number.isInteger(body[key]) || body[key] < 0 || body[key] > max) throw new Error("Enter valid whole-number game statistics.");
    result[key] = body[key];
  }
  return result;
}
export function readEqualization(body) {
  if (body.confirm !== true) throw new Error("Confirm these are your final season totals.");
  for (const k of ["games","goals","assists","pim"])
    if (!Number.isInteger(body[k]) || body[k] < 0 || body[k] > 100000) throw new Error("Enter valid final season totals.");
  return stats(body);
}
export function lease(user, kind, now) {
  return { token: randomUUID(), userId: user.id, kind, expiresAt: new Date(+now + LEASE) };
}
export const held = (lock, now) => ({ "preservationLock.token": lock.token, "preservationLock.userId": lock.userId, "preservationLock.kind": lock.kind, "preservationLock.expiresAt": { $gt: now } });
export function readPhoto(body) {
  if (!body.photo) return null;
  if (body.photoConsent !== true || typeof body.photo !== "string" || body.photo.length > 80000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.photo)) throw new Error("Confirm photo rights and choose a JPEG under 60 KB.");
  const buffer = Buffer.from(body.photo, "base64");
  if (buffer.length < 4 || buffer[0] !== 255 || buffer[1] !== 216 || buffer.at(-2) !== 255 || buffer.at(-1) !== 217) throw new Error("Invalid JPEG photo.");
  return buffer.toString("base64");
}
