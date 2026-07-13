import {
  enrichFootballRecruiting,
} from "./enrichFootballRecruiting.js";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function enrichFootballRecruitingRange({
  startYear,
  endYear,
  delayMs = 1000,
}) {
  const safeStartYear = Number(startYear);
  const safeEndYear = Number(endYear);
  const safeDelayMs = Math.max(Number(delayMs) || 1000, 250);

  if (
    !Number.isInteger(safeStartYear) ||
    !Number.isInteger(safeEndYear)
  ) {
    throw new Error(
      "Recruiting range enrichment requires valid start and end years",
    );
  }

  if (safeStartYear > safeEndYear) {
    throw new Error("startYear cannot be greater than endYear");
  }

  const results = [];

  let totalFetched = 0;
  let totalValidRecords = 0;
  let totalUniqueAthletes = 0;
  let totalMatched = 0;
  let totalModified = 0;
  let totalInserted = 0;

  for (
    let year = safeStartYear;
    year <= safeEndYear;
    year += 1
  ) {
    try {
      console.log(`🏈 Enriching recruiting class ${year}...`);

      const result = await enrichFootballRecruiting({
        year,
      });

      results.push({
        success: true,
        ...result,
      });

      totalFetched += result.fetched || 0;
      totalValidRecords += result.validRecords || 0;
      totalUniqueAthletes += result.uniqueAthletes || 0;
      totalMatched += result.matched || 0;
      totalModified += result.modified || 0;
      totalInserted += result.inserted || 0;
    } catch (error) {
      console.error(
        `❌ Recruiting enrichment failed for ${year}:`,
        error.message,
      );

      results.push({
        success: false,
        year,
        error: error.message,
      });
    }

    if (year < safeEndYear) {
      await sleep(safeDelayMs);
    }
  }

  const successfulResults = results.filter(
    (result) => result.success,
  );

  const latestResult = successfulResults.at(-1) || null;

  return {
    source: "college_football_data",
    action: "enrich_recruiting_range",

    startYear: safeStartYear,
    endYear: safeEndYear,
    delayMs: safeDelayMs,

    requestedYears: safeEndYear - safeStartYear + 1,
    processedYears: successfulResults.length,
    failedYears: results.length - successfulResults.length,

    totalFetched,
    totalValidRecords,
    totalUniqueAthletes,
    totalMatched,
    totalModified,
    totalInserted,

    databaseCount: latestResult?.databaseCount || 0,
    enrichedCount: latestResult?.enrichedCount || 0,

    results,
  };
}