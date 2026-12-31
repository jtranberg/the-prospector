# GA4 membership reporting

Use the **United Sports Prospects** GA4 property, not App Intelligence.ca.
The existing consent gate and production/admin exclusions remain in force.

## Create the user-scoped dimension

In GA4: Admin → Data display → Custom definitions → Create custom dimension.

- Dimension name: Membership type
- Scope: User
- User property: `membership_type`
- Description: Current verified Prospector membership category

For activity specifically while a person held a membership, also create an
event-scoped dimension called **Membership at event** using event parameter
`membership_at_event`. This is set on Prospector's manually tracked events,
rather than every automatic Google Analytics event. These definitions use different
scopes and may answer different questions after a person changes account status.

| Value | Meaning |
|---|---|
| visitor | No signed-in account |
| ambassador | Existing legacy founder plan (displayed as Ambassador) |
| trial | Trialing subscription with a stored Stripe subscription reference |
| paid | Active subscription with stored evidence of a positive payment |
| free | Other signed-in accounts without a currently active/trialing commercial subscription, including non-Ambassador complimentary access |
| unverified | Active/trialing status without sufficient billing evidence, or an older API response without classification |

Only coarse categories are sent to GA4; no additional account IDs, names,
emails, Stripe IDs or payment dates are transmitted. Category is recalculated
from the API response at login, auth restore, refresh (including billing return),
and logout. Status may lag until account refresh or a verified payment webhook.
Past anonymous activity cannot be attributed to administrators retroactively.

After deployment, test a consented Ambassador session (not an admin account)
and inspect the user property in GA4 Realtime. In Explore, add the dimension as
rows and Active users or Event count as values; filter to Ambassador.
GA4 custom dimensions generally require 24–48 hours to appear in reports.
They do not retroactively categorize data collected before setup.
