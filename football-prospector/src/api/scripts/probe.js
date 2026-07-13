import "dotenv/config";

import {
  getTeams,
} from "../services/providers/collegeFootballData.js";

async function runProbe() {
  try {
    const teams = await getTeams({
      year: 2025,
    });

    const conferences = Array.from(
      new Set(
        teams
          .map((team) => team.conference)
          .filter(Boolean),
      ),
    ).sort();

    console.log("Conference values:");
    console.log(conferences);

    const possibleBigTenTeams = teams.filter((team) => {
      const conference = String(
        team.conference || "",
      ).toLowerCase();

      return (
        conference.includes("big") ||
        conference.includes("ten") ||
        conference.includes("b1g")
      );
    });

    console.log("\nPossible Big Ten records:");
    console.log(
      JSON.stringify(possibleBigTenTeams, null, 2),
    );
  } catch (error) {
    console.error("❌ Conference probe failed:");
    console.error(error.message);
  }
}

runProbe();