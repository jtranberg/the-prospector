# The Oracle of Prospects — statistical leaderboards

The Oracle of Prospects is the branded guided assistant in the Prospector.
Its portrait appears in the chat launcher and header. It uses the existing
product answers and authenticated statistical engine; it is not a human agent
or a generative AI model.

Members can ask the existing assistant for top goalies (save percentage),
most goals, assists, points, points per game, penalty minutes, goalie wins,
shutouts and lowest goals-against average. The default list is five records;
ask for top 1–10. An optional supported league and explicit season
(e.g. Most goals in NHL 2025-2026) restrict the query.

Results are based on the **latest stored regular-season record per athlete**,
not a comprehensive league leaderboard, current live feed or career totals.
Unfiltered results may include multiple leagues and seasons. Record labels
and sample requirements are shown; goalie save percentage/GAA require valid
shots/saves and at least 3 games / 100 shots; PPG requires 5 games. PIM means
penalty minutes, not number of infractions or a conduct rating. Top goalies
means highest eligible save percentage, not an overall talent ranking.

## Safety and operations

- The client recognizes a fixed vocabulary; no language model, HTML rendering,
  executable user text, arbitrary query parameters, or AI-provider credentials.
- The API requires valid authentication and active membership. It rejects
  invalid request shapes, non-allowlisted metrics/leagues/seasons and excessive
  limits. It uses an explicit projection, excludes private and submitted
  athlete profiles, does not return raw provider payloads or private notes,
  and never changes data.
- In-process limits: eight valid requests per account per minute, at most three
  concurrent aggregation queries, bounded quota map and five-second MongoDB
  query deadline. These are per API instance, not a distributed quota.
- Google trivia: stitches are not a database field. A fixed, encoded Google
  search link opens externally only on a click. No scraping, embedded Google
  results or external AI requests. Unsupported questions receive a polite
  hockey-focused redirect.
- The existing prospect search and scoring functions are unchanged. Test data
  only contains synthetic athletes and does not make external calls.
- No server-side chat transcript is stored. As before, existing platform-wide
  analytics configuration applies.

Deploy API and frontend together. Run:

```sh
node --test tests/assistant-leaderboards.node.mjs tests/prospector-assistant.node.mjs
npm test -- --run src/api/tests/assistantLeaderboards.test.js
npm run build
```
