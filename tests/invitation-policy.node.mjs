import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { invitationDailyLimit, INVITE_LIMIT, FOUNDER_INVITE_LIMIT, hasInvitationAccess, validateInvitation, validateInvitationPhoto, makeInvitationToken, hashInvitationToken, canAcceptInvitation, canUseInvitationRole, INVITE_ROLES, INVITE_RECIPIENT_ROLES } from "../src/api/lib/invitationPolicy.js";

const form = { playerName: "  Alex   Smith  ", recipientEmail: " Parent@Example.com ", creditRequested: true };
describe("Invitation policy", () => {
  it("allows all five roles and paid or trialing memberships", () => {
    assert.equal(INVITE_ROLES.size, 5);
    assert.equal(hasInvitationAccess({ subscriptionStatus: "trialing" }), true);
    assert.equal(hasInvitationAccess({ subscriptionStatus: "active" }), true);
    assert.equal(hasInvitationAccess({ lifetimeAccess: true }), true);
    assert.equal(hasInvitationAccess({ platformRole: "ADMIN" }), true);
  });
  it("assigns quotas from the verified platform role and founder membership", () => {
    assert.equal(invitationDailyLimit({ platformRole: "ADMIN" }), null);
    assert.equal(invitationDailyLimit({ platformRole: "USER", plan: "founder", lifetimeAccess: true }), FOUNDER_INVITE_LIMIT);
    assert.equal(FOUNDER_INVITE_LIMIT, 25);
    assert.equal(invitationDailyLimit({ platformRole: "USER", plan: "founder" }), INVITE_LIMIT);
    assert.equal(invitationDailyLimit({ platformRole: "USER", plan: "media", lifetimeAccess: true, workspaceRole: "OWNER" }), INVITE_LIMIT);
    assert.equal(invitationDailyLimit({ platformRole: "USER", workspaceType: "ADMIN" }), INVITE_LIMIT);
    assert.equal(invitationDailyLimit(null), 10);
  });
  it("rejects inactive accounts and unverified membership", () => {
    for (const status of ["inactive", "canceled", "incomplete", "past_due", "unpaid"]) {
      assert.equal(hasInvitationAccess({ subscriptionStatus: status }), false);
    }
    assert.equal(hasInvitationAccess({ isActive: false, subscriptionStatus: "active" }), false);
    assert.equal(hasInvitationAccess(null), false);
  });
  it("normalizes names and email without trusting client fields", () => {
    assert.deepEqual(validateInvitation({ ...form, inviterId: "fake", status: "accepted" }, "scout@example.com"),
      { playerName: "Alex Smith", playerKey: "alex smith", recipientEmail: "parent@example.com", creditRequested: true });
  });
  it("validates the intended recipient role independently of the sender", () => {
    for (const recipientRole of INVITE_ROLES) {
      assert.equal(validateInvitation({ ...form, recipientRole, inviterRole: "MEDIA" }, "scout@example.com").recipientRole, recipientRole);
    }
    assert.throws(() => validateInvitation({ ...form, recipientRole: "ADMIN" }, "scout@example.com"));
    assert.throws(() => validateInvitation({ ...form, recipientRole: ["PLAYER"] }, "scout@example.com"));
  });
  it("allows a standard invitation without an email permission checkbox", () => {
    assert.equal(validateInvitation(form, "scout@example.com").recipientEmail, "parent@example.com");
    assert.equal(validateInvitation({ ...form, permission: false }, "scout@example.com").recipientEmail, "parent@example.com");
  });
  it("rejects self-invitations and invalid input", () => {
    assert.throws(() => validateInvitation(form, "PARENT@example.com"));
    assert.throws(() => validateInvitation({ ...form, recipientEmail: "invalid" }, "scout@example.com"));
    assert.throws(() => validateInvitation({ ...form, playerName: "x".repeat(101) }, "scout@example.com"));
  });
  it("uses random high-entropy tokens and stores only a hash", () => {
    const raw = makeInvitationToken();
    const other = makeInvitationToken();
    assert.match(raw, /^[a-f0-9]{64}$/);
    assert.notEqual(raw, other);
    assert.notEqual(hashInvitationToken(raw), raw);
    assert.equal(hashInvitationToken(raw), hashInvitationToken(raw));
    assert.equal(hashInvitationToken("invalid"), null);
  });
  it("requires matching recipient email and an unexpired sent invitation", () => {
    const user = { id: "1", email: "parent@example.com" };
    const invite = { recipientEmail: "parent@example.com", status: "sent", expiresAt: new Date(Date.now() + 10000) };
    assert.equal(canAcceptInvitation(invite, user), true);
    assert.equal(canAcceptInvitation(invite, { ...user, email: "other@example.com" }), false);
    assert.equal(canAcceptInvitation({ ...invite, expiresAt: new Date(Date.now() - 1) }, user), false);
    assert.equal(canAcceptInvitation({ ...invite, status: "failed" }, user), false);
    assert.equal(canAcceptInvitation({ ...invite, status: "accepted", acceptedBy: "1" }, user), true);
    assert.equal(canAcceptInvitation({ ...invite, status: "accepted", acceptedBy: "2" }, user), false);
  });
  it("accepts an optional explicitly permitted bounded photo; rejects arbitrary or oversized payloads", () => {
    const jpeg = { type: "image/jpeg", base64: Buffer.from([255,216,255,224,0,255,217]).toString("base64") };
    assert.equal(validateInvitationPhoto(null, false), null);
    assert.equal(validateInvitationPhoto(jpeg, true).filename, "player-photo.jpg");
    assert.throws(() => validateInvitationPhoto(jpeg, false));
    assert.throws(() => validateInvitationPhoto({ ...jpeg, type: "image/svg+xml" }, true));
    assert.throws(() => validateInvitationPhoto({ ...jpeg, base64: "A".repeat(350004) }, true));
    assert.throws(() => validateInvitationPhoto({ ...jpeg, base64: "aGVsbG8=" }, true));
  });
});

it("requires youth invitations to go to a guardian; blocks youth attachments and non-Family acceptance", () => {
  assert.equal(INVITE_ROLES.size, 5);
  assert.equal(INVITE_RECIPIENT_ROLES.size, 6);
  const youth = {...form, recipientRole: "YOUTH_PLAYER"};
  assert.throws(() => validateInvitation(youth, "sender@example.com"), /guardian/);
  assert.equal(validateInvitation({...youth, guardianRecipient:true}, "sender@example.com").guardianRecipient, true);
  assert.throws(() => validateInvitation({...youth, guardianRecipient:true, photo:{}}, "sender@example.com"), /photos/);
  assert.equal(canUseInvitationRole(youth, {workspaceType:"FAMILY"}), true);
  for (const role of ["PLAYER","FAN","SCOUT","MEDIA"]) assert.equal(canUseInvitationRole(youth, {workspaceType:role}), false);
  assert.equal(canUseInvitationRole({recipientRole:"FAN"}, {workspaceType:"SCOUT"}), true);
});
