import FootballProspect from "../models/FootballProspect.js";

import { getRoster } from "./providers/collegeFootballData.js";
import { normalizeFootballProspect } from "./normalizeFootballProspect.js";

export async function ingestFootballRoster({
  team,
  year,
}) {
  if (!team || !String(team).trim()) {
    throw new Error("Roster ingestion requires a team");
  }

  const safeYear = Number(year);

  if (!Number.isInteger(safeYear) || safeYear < 1900) {
    throw new Error("Roster ingestion requires a valid year");
  }

  const cleanTeam = String(team).trim();

  console.log(
    `🏈 Fetching ${cleanTeam} ${safeYear} roster...`,
  );

  const rawPlayers = await getRoster({
    team: cleanTeam,
    year: safeYear,
  });

  if (!Array.isArray(rawPlayers)) {
    throw new Error("CollegeFootballData roster response was not an array");
  }

  /*
    Protect against the same athlete appearing more than once
    in a provider response.
  */
  const uniquePlayers = Array.from(
    new Map(
      rawPlayers
        .filter((player) => player?.id != null)
        .map((player) => [String(player.id), player]),
    ).values(),
  );

  const normalizedPlayers = uniquePlayers.map((player) => {
    return normalizeFootballProspect(player, {
      rosterYear: safeYear,
    });
  });

  const operations = normalizedPlayers.map((prospect) => ({
    updateOne: {
      filter: {
        provider: prospect.provider,
        providerId: prospect.providerId,
      },

      update: {
        $set: prospect,

        $setOnInsert: {
          recruiting: null,
          transferHistory: [],
        },
      },

      upsert: true,
    },
  }));

  let result = null;

  if (operations.length > 0) {
    result = await FootballProspect.bulkWrite(operations, {
      ordered: false,
    });
  }

  const databaseCount =
    await FootballProspect.countDocuments();

  const teamCount = await FootballProspect.countDocuments({
    currentTeam: cleanTeam,
    rosterYear: safeYear,
  });

  return {
    source: "college_football_data",
    action: "sync_roster",

    team: cleanTeam,
    year: safeYear,

    fetched: rawPlayers.length,
    uniquePlayers: uniquePlayers.length,

    inserted: result?.upsertedCount || 0,
    matched: result?.matchedCount || 0,
    modified: result?.modifiedCount || 0,

    databaseCount,
    teamCount,
  };
}