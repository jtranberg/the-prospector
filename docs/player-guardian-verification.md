# Player and Family claims — release checklist

A Player account can claim its own profile at age 19 or older. A Family account can claim for a minor only as their legal parent/guardian. This is the platform's conservative safety threshold, not a legal age determination for all regions.

Claimant confirmation is not proof. An administrator must independently verify the athlete's identity and age, the account holder's identity and authority, and the optional member-sharing permission. Use an appropriate secure verification channel, not the invitation email or screenshots as sole proof. Record the method and a non-sensitive case reference in Admin Claims; never enter ID document numbers or scans into the notes. Do not approve when evidence is incomplete, conflicting, or authority is disputed.

New profiles default to private. The verified owner and administrator can access the full card. The separately opt-in members-only card shows limited sports information and consented Genesis recognition, not personal photos, exact birth dates or scout notes. Existing official records remain searchable; unknown-age and minor records have their exact dates and photos redacted to non-owners. Existing player-submitted records without verified sharing settings are private by default. Review legacy approvals individually before granting any new authority. Older pending claims without recorded consent must be resubmitted. Family and Player can withdraw sharing for approved new cards.

Do not import identity documents or evidence into the profile. For existing records, a name collision or conflicting birth date requires administrator review instead of creating a duplicate. Youth consent must be revisited when the athlete reaches adulthood; automated age-transition and external sharing controls are not part of this release.

## Before deploying

- Run `node --test tests/player-consent.node.mjs` and `npm run build`.
- Run `npx vitest run src/api/tests/playerInvitations.test.js src/api/tests/prospects.test.js` with a working MongoMemoryServer.
- In staging, test adult Player, underage Player (blocked), Family guardian, non-claimant Fan, and administrator. Verify private cards are absent from signed-out and other-user search and direct URL access. Verify explicit member sharing, then withdrawal. Verify the existing checkout and invitation link continue to work.
- Verify the admin review process with test accounts before handing flyers out to families.
