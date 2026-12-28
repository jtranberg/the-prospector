import test from "node:test";
import assert from "node:assert/strict";
import { buildInvitationEmail } from "../src/api/lib/invitationEmail.js";

test("invitation email is branded, role-aware and includes the personal invitation in both formats", () => {
  const url = "https://unitedsportsprospects.com/invite#invitation=abc&role=FAMILY";
  const { text, html } = buildInvitationEmail({ inviterName: 'Jay <script>', playerName: 'A & B "Player"', recipientRole: "FAMILY" }, url, "https://unitedsportsprospects.com");
  assert.ok(text.includes(url));
  assert.ok(html.includes('href="https://unitedsportsprospects.com/invite#invitation=abc&amp;role=FAMILY"'));
  assert.ok(html.includes("Jay &lt;script&gt;"));
  assert.ok(html.includes("A &amp; B &quot;Player&quot;"));
  assert.ok(!html.includes("Jay <script>"));
  assert.ok(html.includes("Parent / guardian"));
  assert.ok(text.includes("14-day free trial"));
  assert.ok(text.includes("global hockey player discovery and athlete archive"));
  assert.ok(html.includes("What is The Prospector?"));
  assert.ok(html.includes("260,000+"));
  assert.ok(html.includes("Genesis Card"));
  assert.ok(html.includes("Plans renew monthly unless canceled"));
  assert.ok(html.includes('src="https://unitedsportsprospects.com/rink/invitation-family.jpg"'));
  assert.ok(!html.match(/src="[^"]*invitation=abc/));
});

test("legacy invitations still render without a suggested role", () => {
  const { html, text } = buildInvitationEmail({ inviterName: "Jay", playerName: "Player" }, "https://example.com/invite#invitation=abc", "https://example.com");
  assert.ok(!html.includes("SUGGESTED MEMBERSHIP"));
  assert.ok(!text.includes("Suggested membership:"));
});

test("all five invite roles have distinct headlines, images and benefits", () => {
  const expected = {
    PLAYER: ["Your game. Your story.", "player", "Build your hockey identity."],
    FAMILY: ["Their game. Your memories.", "family", "Follow your athlete’s journey."],
    SCOUT: ["Discover the next prospect.", "scout", "Research talent with confidence."],
    FAN: ["Your player. Your play.", "fans", "Follow the players you love."],
    MEDIA: ["Every player has a story.", "media", "Discover the people behind the game."],
  };
  for (const [role, [headline, image, benefit]] of Object.entries(expected)) {
    const email = buildInvitationEmail({ inviterName: "Jay", playerName: "Athlete", recipientRole: role }, "https://example.com/invite#invitation=abc", "https://example.com");
    assert.ok(email.subject.includes(headline));
    assert.ok(email.text.includes(benefit));
    assert.ok(email.html.includes(headline));
    assert.ok(email.html.includes("invitation-" + image + ".jpg"));
    assert.ok(email.html.includes(benefit));
  }
});

test("youth invitation speaks to guardian, includes the updated reach and safe independent verification option", () => {
  const {html,text} = buildInvitationEmail({inviterName:"Jay",playerName:"Youth Athlete",recipientRole:"YOUTH_PLAYER"}, "https://unitedsportsprospects.com/invite#invitation=abc&role=YOUTH_PLAYER","https://unitedsportsprospects.com");
  for (const content of [html,text]) {
    assert.ok(content.includes("Big dreams start on the ice."));
    assert.ok(content.includes("parent or legal guardian"));
    assert.ok(content.includes("Family Hub"));
    assert.ok(content.includes("hockeycards.online"));
    assert.ok(content.includes("110"));
    assert.ok(!content.includes("100+"));
    assert.ok(content.includes("do not need to click any email link"));
  }
});
