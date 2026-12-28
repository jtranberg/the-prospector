import assert from "node:assert/strict";
import { test } from "node:test";
import { invitationRoleFromHash, suggestedRegistrationRole, invitationRoleHint, INVITATION_ROLE_LABELS } from "../src/lib/invitationSession.js";

const token = "a".repeat(64);
test("role hints preselect all five membership types only for an incoming invitation", () => {
  assert.equal(INVITATION_ROLE_LABELS.SCOUT, "Coach / Scout");
  for (const role of Object.keys(INVITATION_ROLE_LABELS)) {
    assert.equal(invitationRoleFromHash(`#invitation=${token}&role=${role}`), role);
    assert.equal(suggestedRegistrationRole({ incoming: token, recipientRole: role }), role === "YOUTH_PLAYER" ? "FAMILY" : role);
    assert.equal(suggestedRegistrationRole({ draft: { recipientRole: role } }), "");
  }
});
test("old links, malformed tokens and invalid roles have no registration suggestion", () => {
  for (const hash of [`#invitation=${token}`, "#role=FAMILY", "#invitation=invalid&role=FAMILY", `#invitation=${token}&role=ADMIN`]) {
    assert.equal(invitationRoleFromHash(hash), "");
  }
  assert.equal(invitationRoleHint("__proto__"), "");
  assert.equal(suggestedRegistrationRole(null), "");
});

test("youth invitation preselects Family, not an independent youth membership", () => {
  assert.equal(invitationRoleFromHash(`#invitation=${token}&role=YOUTH_PLAYER`), "YOUTH_PLAYER");
  assert.equal(suggestedRegistrationRole({incoming: token, recipientRole:"YOUTH_PLAYER"}), "FAMILY");
  assert.equal(suggestedRegistrationRole({draft:{recipientRole:"YOUTH_PLAYER"}}), "");
});
