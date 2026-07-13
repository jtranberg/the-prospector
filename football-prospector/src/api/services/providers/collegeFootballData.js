/* eslint-disable no-undef */
const DEFAULT_BASE_URL = "https://api.collegefootballdata.com";

function getConfig() {
  const apiKey = process.env.COLLEGE_FOOTBALL_DATA_API_KEY;
  const baseUrl =
    process.env.COLLEGE_FOOTBALL_DATA_BASE_URL || DEFAULT_BASE_URL;

  if (!apiKey) {
    throw new Error(
      "COLLEGE_FOOTBALL_DATA_API_KEY is missing from the .env file",
    );
  }

  return {
    apiKey,
    baseUrl: baseUrl.replace(/\/+$/, ""),
  };
}

function buildUrl(path, params = {}) {
  const { baseUrl } = getConfig();
  const url = new URL(`${baseUrl}${path}`);

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") {
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((item) => {
        url.searchParams.append(key, String(item));
      });

      return;
    }

    url.searchParams.set(key, String(value));
  });

  return url;
}

async function cfbdRequest(path, params = {}) {
  const { apiKey } = getConfig();
  const url = buildUrl(path, params);

  console.log(`🏈 CFBD request: ${url.pathname}${url.search}`);

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
  });

  const rawText = await response.text();

  if (!response.ok) {
    throw new Error(
      `CollegeFootballData API error ${response.status}: ${rawText}`,
    );
  }

  if (!rawText) {
    return null;
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new Error(
      `CollegeFootballData returned invalid JSON: ${rawText.slice(0, 300)}`,
    );
  }
}

/**
 * Returns college football teams.
 *
 * Optional filters:
 * - conference
 * - year
 */
export async function getTeams({
  conference,
  year,
} = {}) {
  return cfbdRequest("/teams", {
    conference,
    year,
  });
}

/**
 * Returns one team's roster for a season.
 *
 * Example:
 * getRoster({
 *   team: "Michigan",
 *   year: 2025,
 * })
 */
export async function getRoster({
  team,
  year,
} = {}) {
  if (!team) {
    throw new Error("getRoster requires a team");
  }

  return cfbdRequest("/roster", {
    team,
    year,
  });
}

/**
 * Returns player season statistics.
 *
 * Common filters:
 * - year
 * - team
 * - conference
 * - startWeek
 * - endWeek
 * - seasonType
 * - category
 */
export async function getPlayerSeasonStats({
  year,
  team,
  conference,
  startWeek,
  endWeek,
  seasonType,
  category,
} = {}) {
  if (!year) {
    throw new Error("getPlayerSeasonStats requires a year");
  }

  return cfbdRequest("/stats/player/season", {
    year,
    team,
    conference,
    startWeek,
    endWeek,
    seasonType,
    category,
  });
}

/**
 * Returns recruiting prospect records.
 *
 * Common filters:
 * - year
 * - team
 * - position
 * - state
 * - classification
 */
export async function getRecruitingPlayers({
  year,
  team,
  position,
  state,
  classification,
  id,
} = {}) {
  return cfbdRequest("/recruiting/players", {
    year,
    team,
    position,
    state,
    classification,
    id,
  });
}
/**
 * Returns transfer portal data.
 *
 * Filters vary by provider access level.
 */
export async function getTransferPortal({
  year,
} = {}) {
  return cfbdRequest("/player/portal", {
    year,
  });
}

/**
 * Generic probe helper.
 *
 * Useful while discovering endpoints without adding a new
 * exported provider method every time.
 */
export async function probeCollegeFootballData(
  path,
  params = {},
) {
  if (!path || typeof path !== "string") {
    throw new Error("A CollegeFootballData API path is required");
  }

  const normalizedPath = path.startsWith("/")
    ? path
    : `/${path}`;

  return cfbdRequest(normalizedPath, params);
}