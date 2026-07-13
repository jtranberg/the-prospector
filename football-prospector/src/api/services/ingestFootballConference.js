import { getTeams } from "./providers/collegeFootballData.js";
import { ingestFootballRoster } from "./ingestFootballRoster.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeConference(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export async function ingestFootballConference({
  conference,
  year,
  delayMs = 1000,
}) {
  const requestedConference = String(
    conference || "",
  ).trim();

  const safeYear = Number(year);

  const safeDelayMs = Math.max(
    Number(delayMs) || 1000,
    250,
  );

  if (!requestedConference) {
    throw new Error(
      "Conference ingestion requires a conference",
    );
  }

  if (!Number.isInteger(safeYear)) {
    throw new Error(
      "Conference ingestion requires a valid year",
    );
  }

  console.log(
    `🏈 Loading all teams for ${safeYear}...`,
  );

  /*
    Do not depend on provider-side conference filtering.

    The provider returned zero for Big Ten even though
    the team records clearly use "Big Ten".
  */
  const allTeams = await getTeams({
    year: safeYear,
  });

  if (!Array.isArray(allTeams)) {
    throw new Error(
      "CollegeFootballData teams response was not an array",
    );
  }

  const normalizedRequestedConference =
    normalizeConference(requestedConference);

  const teams = allTeams.filter((team) => {
    return (
      normalizeConference(team?.conference) ===
      normalizedRequestedConference
    );
  });

  console.log(
    `🏈 Found ${teams.length} ${requestedConference} teams`,
  );

  const results = [];

  let totalFetched = 0;
  let totalUniquePlayers = 0;
  let totalInserted = 0;
  let totalMatched = 0;
  let totalModified = 0;

  for (
    let index = 0;
    index < teams.length;
    index += 1
  ) {
    const team = teams[index];

    if (!team?.school) {
      continue;
    }

    try {
      console.log(
        `🏈 Syncing ${team.school} ` +
          `(${index + 1}/${teams.length})`,
      );

      const result = await ingestFootballRoster({
        team: team.school,
        year: safeYear,
      });

      results.push({
        success: true,
        teamId: team.id,
        team: team.school,
        conference: team.conference,
        classification: team.classification,
        ...result,
      });

      totalFetched += result.fetched || 0;
      totalUniquePlayers +=
        result.uniquePlayers || 0;
      totalInserted += result.inserted || 0;
      totalMatched += result.matched || 0;
      totalModified += result.modified || 0;
    } catch (error) {
      console.error(
        `❌ ${team.school} roster failed:`,
        error.message,
      );

      results.push({
        success: false,
        teamId: team.id,
        team: team.school,
        conference: team.conference,
        classification: team.classification,
        error: error.message,
      });
    }

    if (index < teams.length - 1) {
      await sleep(safeDelayMs);
    }
  }

  const successfulTeams = results.filter(
    (result) => result.success,
  );

  const failedTeams = results.filter(
    (result) => !result.success,
  );

  return {
    source: "college_football_data",
    action: "sync_conference",

    conference: requestedConference,
    year: safeYear,
    delayMs: safeDelayMs,

    allTeamsReturned: allTeams.length,
    teamsFound: teams.length,
    teamsProcessed: successfulTeams.length,
    teamsFailed: failedTeams.length,

    totalFetched,
    totalUniquePlayers,
    totalInserted,
    totalMatched,
    totalModified,

    results,
  };
}