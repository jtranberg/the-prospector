import FootballProspect from "../models/FootballProspect.js";

import {
  getRecruitingPlayers,
} from "./providers/collegeFootballData.js";

function normalizeRecruitingRecord(record) {
  return {
    recruitId: String(record.id),

    recruitType: record.recruitType || null,
    recruitingYear: record.year ?? null,
    nationalRanking: record.ranking ?? null,

    stars: record.stars ?? null,
    rating: record.rating ?? null,

    highSchool: record.school || null,
    committedTo: record.committedTo || null,

    position: record.position
      ? String(record.position).toUpperCase()
      : null,

    heightInches: record.height ?? null,
    weightPounds: record.weight ?? null,

    city: record.city || null,

    state: record.stateProvince
      ? String(record.stateProvince).toUpperCase()
      : null,

    country: record.country || null,

    latitude:
      record.hometownInfo?.latitude ?? null,

    longitude:
      record.hometownInfo?.longitude ?? null,

    countyFIPS:
      record.hometownInfo?.fipsCode
        ? String(record.hometownInfo.fipsCode)
        : null,

    syncedAt: new Date(),

    rawProviderData: record,
  };
}

export async function enrichFootballRecruiting({
  year,
}) {
  const safeYear = Number(year);

  if (!Number.isInteger(safeYear) || safeYear < 1900) {
    throw new Error(
      "Recruiting enrichment requires a valid year",
    );
  }

  console.log(
    `🏈 Fetching recruiting class ${safeYear}...`,
  );

  const recruitingRecords =
    await getRecruitingPlayers({
      year: safeYear,
    });

  if (!Array.isArray(recruitingRecords)) {
    throw new Error(
      "CollegeFootballData recruiting response was not an array",
    );
  }

  const validRecords = recruitingRecords.filter(
    (record) =>
      record?.id != null &&
      record?.athleteId != null,
  );

  const uniqueRecords = Array.from(
    new Map(
      validRecords.map((record) => [
        String(record.athleteId),
        record,
      ]),
    ).values(),
  );

  const operations = uniqueRecords.map((record) => {
    const providerId = String(record.athleteId);
    const recruitId = String(record.id);

    return {
      updateOne: {
        filter: {
          provider: "college_football_data",
          providerId,
        },

        update: {
          $set: {
            recruiting:
              normalizeRecruitingRecord(record),

            recruitingSyncedAt: new Date(),
            syncedAt: new Date(),
          },

          $addToSet: {
            recruitIds: recruitId,
          },
        },

        /*
          Important:
          Recruiting enrichment only enriches roster players
          already in our database.

          It must not create a new prospect when no roster
          player exists.
        */
        upsert: false,
      },
    };
  });

  let result = null;

  if (operations.length > 0) {
    result = await FootballProspect.bulkWrite(
      operations,
      {
        ordered: false,
      },
    );
  }

  const databaseCount =
    await FootballProspect.countDocuments();

  const enrichedCount =
    await FootballProspect.countDocuments({
      "recruiting.recruitId": {
        $exists: true,
        $ne: null,
      },
    });

  const yearEnrichedCount =
    await FootballProspect.countDocuments({
      "recruiting.recruitingYear": safeYear,
    });

  return {
    source: "college_football_data",
    action: "enrich_recruiting",

    year: safeYear,

    fetched: recruitingRecords.length,
    validRecords: validRecords.length,
    uniqueAthletes: uniqueRecords.length,

    matched: result?.matchedCount || 0,
    modified: result?.modifiedCount || 0,
    inserted: result?.upsertedCount || 0,

    databaseCount,
    enrichedCount,
    yearEnrichedCount,
  };
}