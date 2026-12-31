import test from "node:test";
import assert from "node:assert/strict";
import { isAnalyticsTrafficAllowed } from "../src/lib/analyticsTraffic.js";
import { membershipLabel } from "../src/lib/membershipLabel.js";

const production = {
  production: true,
  hostname: "unitedsportsprospects.com",
  token: null,
  verifiedToken: null,
  platformRole: null,
};
const allowed = (overrides = {}) => isAnalyticsTrafficAllowed({ ...production, ...overrides });

test("allows anonymous production visitors and verified members including Ambassadors", () => {
  assert.equal(allowed(), true);
  assert.equal(allowed({ token: "member", verifiedToken: "member", platformRole: "USER", plan: "founder" }), true);
});

test("excludes local development and locally previewed production builds", () => {
  assert.equal(allowed({ production: false }), false);
  for (const hostname of ["localhost", "app.localhost", "127.0.0.1", "[::1]"]) {
    assert.equal(allowed({ hostname }), false);
  }
});

test("blocks authenticated administrators, pending sessions, failed verification and stale tokens", () => {
  assert.equal(allowed({ token: "admin", verifiedToken: "admin", platformRole: "ADMIN" }), false);
  assert.equal(allowed({ token: "pending" }), false);
  assert.equal(allowed({ token: "failed", verifiedToken: "failed" }), false);
  assert.equal(allowed({ token: "new", verifiedToken: "old", platformRole: "USER" }), false);
  assert.equal(allowed({ verifiedToken: "old", platformRole: "ADMIN" }), false);
});

test("labels the legacy founder plan Ambassador without changing its identifier", () => {
  assert.equal(membershipLabel("founder"), "Ambassador");
  assert.equal(membershipLabel("scout"), "Scout");
  assert.equal(membershipLabel("free"), "Free");
  assert.equal(membershipLabel(null), "Unknown");
});
