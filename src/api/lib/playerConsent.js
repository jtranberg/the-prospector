// Platform safety threshold, not a determination of legal age in every jurisdiction.
export const ADULT_AGE = 19;

export function ageFromBirthDate(value, now = new Date()) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value || date > now) return null;
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  if (now.toISOString().slice(5, 10) < value.slice(5)) age--;
  return age >= 0 && age <= 120 ? age : null;
}

export function readClaimConsent(body, role, now = new Date()) {
  const capacity = body.applicantCapacity;
  const age = ageFromBirthDate(body.dateOfBirth, now);
  if (body.authorityConsent !== true || age === null) return { error: "Confirm authority and enter the athlete's valid birth date." };
  if (capacity === "adult_player" && role === "PLAYER" && age >= ADULT_AGE ||
      capacity === "parent_guardian" && role === "FAMILY" && age < ADULT_AGE) {
    return { consent: { capacity, dateOfBirth: body.dateOfBirth, shareCard: body.shareCard === true, consentedAt: now } };
  }
  return { error: "Players under 19 must have their parent or legal guardian request the profile through a Family account. Adult players must claim their own profile." };
}

export function validVerification(claim, body) {
  const consent = claim.consent;
  return Boolean(consent?.consentedAt && consent.dateOfBirth &&
    ["adult_player", "parent_guardian"].includes(consent.capacity) &&
    body.authorityVerified === true && body.ageVerified === true &&
    (consent.shareCard !== true || body.sharingVerified === true) &&
    typeof body.verificationReference === "string" &&
    body.verificationReference.trim().length >= 10 && body.verificationReference.length <= 500);
}

export const legacyProspectFilter = {
  profileOrigin: { $ne: "player_submitted" },
  source: { $ne: "player_submission" },
  eliteId: { $not: /^PLAYER-/i },
};
export function prospectVisibilityFilter(user) {
  if (user?.platformRole === "ADMIN") return {};
  if (!user) return legacyProspectFilter;
  return { $or: [legacyProspectFilter, { profileOwnerUserId: user.id },
    ...(user.membershipActive ? [{ profileVisibility: "members", profileAuthorityVerifiedAt: { $type: "date" } }] : [])] };
}
export function isSubmitted(player) {
  return player.profileOrigin === "player_submitted" || player.source === "player_submission" || /^PLAYER-/i.test(player.eliteId || "");
}
export function isOwner(player, user) {
  return Boolean(user && (user.platformRole === "ADMIN" || (player.profileAuthorityVerifiedAt && player.profileOwnerUserId && String(player.profileOwnerUserId) === user.id)));
}
export function isKnownAdult(player, now = new Date()) {
  // Prefer the original record, not user-editable manual scouting fields.
  if (player.dateOfBirth) {
    const age = ageFromBirthDate(String(player.dateOfBirth).slice(0, 10), now);
    return age !== null && age >= ADULT_AGE;
  }
  const year = Number(player.yearOfBirth);
  return Number.isInteger(year) && year >= now.getUTCFullYear() - 121 && year < now.getUTCFullYear() - ADULT_AGE;
}

export function redactProspect(dto, player, user) {
  const owner = isOwner(player, user);
  if (!owner) {
    delete dto.manualNotes;
    if (isSubmitted(player) || !isKnownAdult(player)) {
      for (const field of ["dateOfBirth", "manualDateOfBirth", "placeOfBirth", "imageUrl", "eliteUrl"]) delete dto[field];
    }
    if (isSubmitted(player)) {
      // Shared cards expose only the explicitly described limited sports fields.
      const allowed = new Set(["_id", "id", "eliteId", "name", "team", "league", "position", "genesisContributorName", "genesisCreatedAt", "profileVisibility", "canManageProfile"]);
      for (const field of Object.keys(dto)) if (!allowed.has(field)) delete dto[field];
    }
  }
  return dto;
}
