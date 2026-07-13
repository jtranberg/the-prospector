export function normalizeFootballProspect(
  player,
  {
    rosterYear = null,
  } = {},
) {
  if (!player?.id) {
    throw new Error(
      "Football player is missing a provider ID",
    );
  }

  const firstName = String(
    player.firstName || "",
  ).trim();

  const lastName = String(
    player.lastName || "",
  ).trim();

  const name =
    `${firstName} ${lastName}`.trim() ||
    `Unknown Player ${player.id}`;

  const syncTime = new Date();

  return {
    provider: "college_football_data",
    providerId: String(player.id),

    recruitIds: Array.isArray(player.recruitIds)
      ? player.recruitIds
          .filter((id) => id != null)
          .map(String)
      : [],

    firstName,
    lastName,
    name,

    currentTeam: player.team || null,

    position: player.position
      ? String(player.position).toUpperCase()
      : null,

    jersey: player.jersey ?? null,
    classYear: player.year ?? null,

    currentMeasurements: {
      heightInches: player.height ?? null,
      weightPounds: player.weight ?? null,
    },

    hometown: {
      city: player.homeCity || null,

      state: player.homeState
        ? String(player.homeState).toUpperCase()
        : null,

      country: player.homeCountry || null,

      latitude: player.homeLatitude ?? null,
      longitude: player.homeLongitude ?? null,

      countyFIPS: player.homeCountyFIPS
        ? String(player.homeCountyFIPS)
        : null,
    },

    level: "COLLEGE",
    source: "college_football_data",

    rosterYear:
      Number.isInteger(Number(rosterYear))
        ? Number(rosterYear)
        : null,

    rosterSyncedAt: syncTime,
    rawRosterData: player,

    syncedAt: syncTime,
  };
}