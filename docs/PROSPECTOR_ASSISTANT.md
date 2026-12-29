# Prospector Assistant — guided support release

The React application has a floating **Ask Prospector** launcher for visitors
and signed-in members. It opens a compact conversation panel with suggested
questions, typed questions, product navigation, clear conversation and close.
Individual account transitions remount the assistant. It is hidden on admin
routes and while the cookie notice is visible, to avoid obstructing those workflows.

## Knowledge and cost

This release is a deterministic product guide, not a generative AI model.
The pricing answers import the same `subscriptionOptions` used by Pricing.
Other answers reflect the public product pages and established platform
workflows. It does not make external chatbot requests, query MongoDB, send
emails, perform account operations, or generate athlete statistics. No AI key,
new API route, package, database or paid usage is required.

Chat history is held in current component memory only, capped at 24 messages,
and can be cleared. No separate chat transcript storage or chat analytics
are added. Existing platform-wide consent/analytics behavior is unchanged.
Users are reminded not to enter passwords, payment information or private
player information. The assistant never builds a link or query from message text.

Signed-in membership context changes the destination of support links, not
the user's permissions. All underlying authenticated pages and APIs continue
to enforce their normal access restrictions. Public comparison pages generated
as standalone static HTML are not modified by this release.

## Validation

```sh
node --test tests/prospector-assistant.node.mjs
npm run build
```

In a browser, verify the launcher on the public homepage after dismissing
the cookie notice. Ask about pricing, trial cancellation, player search and
account access. Sign in with an active member and confirm player research links
lead to the normal protected pages. Sign out and confirm the transcript resets.
Check a narrow/mobile viewport, keyboard focus, Escape, clear and close.

## Next step: authenticated live assistant

Before adding a generative model, select the provider and budget, add server-side
rate limits, define narrowly scoped authenticated read-only tools, enforce role
and privacy restrictions on every tool call, and return only approved fields.
Never send account tokens, private notes, payment information or unapproved
youth data to a model. Keep score explanations grounded in the versioned scoring
functions, and distinguish missing data from verified statistics.
