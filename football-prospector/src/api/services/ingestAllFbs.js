import FootballProspect from "../models/FootballProspect.js";

import { getTeams } from "./providers/collegeFootballData.js";
import { ingestFootballRoster } from "./ingestFootballRoster.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function ingestAllFbs({
  year,
  delayMs = 1000,
  startIndex = 0,
  maxTeams = 25,
}) {
  const safeYear = Number(year);
  const safeDelayMs = Math.max(Number(delayMs) || 1000, 250);
  const safeStartIndex = Math.max(Number(startIndex) || 0, 0);
  const safeMaxTeams = Math.min(
    Math.max(Number(maxTeams) || 25, 1),
    50,
  );

  if (!Number.isInteger(safeYear)) {
    throw new Error("FBS ingestion requires a valid year");
  }

  console.log(`🏈 Loading all teams for ${safeYear}...`);

  const allTeams = await getTeams({
    year: safeYear,
  });

  if (!Array.isArray(allTeams)) {
    throw new Error(
      "CollegeFootballData teams response was not an array",
    );
  }

  const fbsTeams = allTeams
    .filter((team) => {
      return (
        String(team?.classification || "")
          .trim()
          .toLowerCase() === "fbs"
      );
    })
    .sort((a, b) => {
      return String(a.school || "").localeCompare(
        String(b.school || ""),
      );
    });

  const selectedTeams = fbsTeams.slice(
    safeStartIndex,
    safeStartIndex + safeMaxTeams,
  );

  const results = [];

  let totalFetched = 0;
  let totalUniquePlayers = 0;
  let totalInserted = 0;
  let totalMatched = 0;
  let totalModified = 0;

  for (
    let index = 0;
    index < selectedTeams.length;
    index += 1
  ) {
    const team = selectedTeams[index];

    if (!team?.school) {
      continue;
    }

    try {
      console.log(
        `🏈 FBS roster ${safeStartIndex + index + 1}/${fbsTeams.length}: ${team.school}`,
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
      totalUniquePlayers += result.uniquePlayers || 0;
      totalInserted += result.inserted || 0;
      totalMatched += result.matched || 0;
      totalModified += result.modified || 0;
    } catch (error) {
      console.error(
        `❌ ${team.school} FBS roster failed:`,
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

    if (index < selectedTeams.length - 1) {
      await sleep(safeDelayMs);
    }
  }

  const teamsProcessed = results.filter(
    (result) => result.success,
  ).length;

  const teamsFailed = results.filter(
    (result) => !result.success,
  ).length;

  const databaseCount =
    await FootballProspect.countDocuments();

  const nextIndex =
    safeStartIndex + selectedTeams.length;

  return {
    source: "college_football_data",
    action: "sync_all_fbs",

    year: safeYear,
    delayMs: safeDelayMs,

    allTeamsReturned: allTeams.length,
    totalFbsTeams: fbsTeams.length,

    startIndex: safeStartIndex,
    requestedTeams: safeMaxTeams,
    selectedTeams: selectedTeams.length,

    teamsProcessed,
    teamsFailed,

    totalFetched,
    totalUniquePlayers,
    totalInserted,
    totalMatched,
    totalModified,

    databaseCount,

    nextIndex:
      nextIndex < fbsTeams.length
        ? nextIndex
        : null,

    complete: nextIndex >= fbsTeams.length,

    recommendedCommand:
      nextIndex < fbsTeams.length
        ? `/api/football/prospects/sync-all-fbs?year=${safeYear}&startIndex=${nextIndex}&maxTeams=${safeMaxTeams}&delayMs=${safeDelayMs}`
        : null,

    results,
  };
}