/* eslint-disable no-undef */
import express from "express";
import fetch from "node-fetch";
import { getCache, setCache } from "../utils/cache.js";
import Prospect from "../models/Prospect.js";
import { requireAuth, requireAdmin, optionalAuth, requireActiveMembership } from "../middleware/authMiddleware.js";

import { legacyProspectFilter, prospectVisibilityFilter, redactProspect, isSubmitted, isOwner, isKnownAdult } from "../lib/playerConsent.js";

const router = express.Router();

const ELITE_BASE_URL = "https://api.eliteprospects.com/v1";

console.log("✅ Prospect routes loaded: /stats registered before /:eliteId");

// Small pause helper so bulk sync does not hammer Elite's API.
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Maps Elite player records into our clean Mongo/UI shape.
// Maps Elite player records into our clean Mongo/UI shape.
function mapElitePlayer(player) {
  const latestStats = player.latestStats || {};
  const stats = latestStats.regularStats || {};
  const team = latestStats.team || {};
  const league = latestStats.league || {};

  // Elite sometimes returns blank strings for unknown values.
  // This helper keeps Mongo cleaner by storing null instead of "" or fake values.
  function clean(value) {
    return value === "" || value === undefined ? null : value;
  }

  return {
    id: player.id,

    name:
      clean(player.name) ||
      `${player.firstName || ""} ${player.lastName || ""}`.trim() ||
      "Unknown Player",

    team:
      clean(player.latestStats?.teamName) ||
      clean(player.latestStats?.team?.name) ||
      clean(player.latestTeam?.name) ||
      clean(player.team?.name) ||
      "Team unavailable",

    league:
      clean(player.latestStats?.leagueName) ||
      clean(player.latestStats?.league?.name) ||
      clean(player.latestLeague?.name) ||
      clean(player.league?.name) ||
      "League unavailable",

    position: clean(player.position) || player.detailedPosition?.[0] || "N/A",

    playerType: clean(player.playerType) || null,
    statusText: clean(player.status) || null,
    gameStatus: clean(player.gameStatus) || null,

    // Missing age should be null, not 0.
    age: clean(player.age) || null,
    yearOfBirth: clean(player.yearOfBirth) || null,
    dateOfBirth: clean(player.dateOfBirth) || null,

    nationality:
      clean(player.nationality?.name) || clean(player.nationality) || "Unknown",

    secondaryNationality:
      clean(player.secondaryNationality?.name) ||
      clean(player.secondaryNationality) ||
      null,

    placeOfBirth: clean(player.placeOfBirth) || null,

    // Missing shoots/catches should be null.
    // The UI can display N/A.
    shoots: clean(player.shoots) || clean(player.catches) || null,
    handednessLabel: clean(player.catches) ? "Catches" : "Shoots",

    height: clean(player.height?.metrics) || null,
    heightImperial: clean(player.height?.imperial) || null,
    weight: clean(player.weight?.metrics) || null,
    weightImperial: clean(player.weight?.imperial) || null,

    games: stats.GP ?? 0,
    goals: stats.G ?? 0,
    assists: stats.A ?? 0,
    points: stats.PTS ?? 0,
    pim: stats.PIM ?? 0,
    ppg: stats.PPG ?? null,
    plusMinus: stats.PM ?? null,

    season: clean(latestStats.season?.slug) || "N/A",
    jerseyNumber: clean(latestStats.jerseyNumber) || null,
    leagueLevel: clean(league.leagueLevel) || null,
    leagueType:
      clean(latestStats.leagueType) || clean(league.leagueType) || null,
    teamCountry: clean(team.country?.name) || null,

    imageUrl: clean(player.imageUrl) || null,

    eliteUrl:
      clean(player.links?.eliteprospectsUrl) ||
      clean(player._links?.eliteprospectsUrl) ||
      (player.eliteprospectsUrlPath
        ? `https://www.eliteprospects.com${player.eliteprospectsUrlPath}`
        : null),

    eliteUpdatedAt: clean(player.updatedAt) || null,

    status: "Watch",
    upside: "Medium",
    source: "elite_prospects",
  };
}

function toProspectDTO(player, user) {
  if (!player) return null;

  return redactProspect({
    _id: player._id,
    profileVisibility: isSubmitted(player) ? (player.profileVisibility || "private") : undefined,
    canManageProfile: isOwner(player, user),
    eliteId: player.eliteId,
    id: player.id,

    name: player.name,
    genesisContributorName: player.genesisContributorName || null,
    genesisCreatedAt: player.genesisCreatedAt || null,
    team: player.team,
    league: player.league,
    position: player.position,

    nationality: player.nationality,
    secondaryNationality: player.secondaryNationality,

    games: player.games,
    goals: player.goals,
    assists: player.assists,
    points: player.points,
    ppg: player.ppg,
    plusMinus: player.plusMinus,
    pim: player.pim,

    age: player.age,
    yearOfBirth: player.yearOfBirth,
    dateOfBirth: player.dateOfBirth,

    shoots: player.shoots,
    handednessLabel: player.handednessLabel,

    height: player.height,
    heightImperial: player.heightImperial,
    weight: player.weight,
    weightImperial: player.weightImperial,

    season: player.season,
    jerseyNumber: player.jerseyNumber,
    leagueLevel: player.leagueLevel,
    leagueType: player.leagueType,
    teamCountry: player.teamCountry,

    imageUrl: player.imageUrl,
    eliteUrl: player.eliteUrl,

    status: player.status,
    statusText: player.statusText,
    gameStatus: player.gameStatus,
    upside: player.upside,

    enriched: player.enriched,
    enrichedAt: player.enrichedAt,

    manualHeight: player.manualHeight,
    manualWeight: player.manualWeight,
    manualShoots: player.manualShoots,
    manualBirthYear: player.manualBirthYear,
    manualDateOfBirth: player.manualDateOfBirth,
    manualAge: player.manualAge,
    manualPlusMinus: player.manualPlusMinus,
    manualJerseyNumber: player.manualJerseyNumber,
    manualNotes: player.manualNotes,
  }, player, user);
}

// Preserves our mapped fields plus the raw Elite payload.
function normalizeProspectForMongo(player) {
  const mapped = mapElitePlayer(player);

  return {
    eliteId: String(mapped.id),
    ...mapped,
    rawElite: player,
    rawEliteKeys: Object.keys(player || {}),
    syncedAt: new Date(),
  };
}

// Shared helper for one Elite /players page.
async function syncElitePage({ limit, offset }) {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
    status: "active",
    apiKey: process.env.ELITE_PROSPECTS_API_KEY,
  });

  const url = `${ELITE_BASE_URL}/players?${query.toString()}`;

  console.log(
    "🔄 Syncing Elite prospects:",
    url.replace(process.env.ELITE_PROSPECTS_API_KEY, "***"),
  );

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
  });

  const rawText = await response.text();

  console.log("Elite sync status:", response.status);

  if (!response.ok) {
    throw new Error(`Elite API error: ${response.status} ${rawText}`);
  }

  const data = JSON.parse(rawText);
  const rawPlayers = data?.data || data?.items || data?.players || [];

  const total =
    data?.total ||
    data?.meta?.total ||
    data?.pagination?.total ||
    data?.count ||
    null;

  const operations = rawPlayers.map((player) => {
    const prospect = normalizeProspectForMongo(player);

    return {
      updateOne: {
        filter: {
  eliteId: prospect.eliteId,
},
        update: {
          $set: prospect,
        },
        upsert: true,
      },
    };
  });

  let result = null;

  if (operations.length) {
    result = await Prospect.bulkWrite(operations);
  }

  return {
    fetched: rawPlayers.length,
    upserted: result?.upsertedCount || 0,
    modified: result?.modifiedCount || 0,
    matched: result?.matchedCount || 0,
    total,
    limit: Number(limit),
    offset: Number(offset),
  };
}

// The homepage needs only the two public counts. Share concurrent reads and
// avoid building the full dashboard duplicate report for each visitor.
let publicCounts;
let countsRequest;
function readPublicCounts() {
  if (publicCounts && Date.now() < publicCounts.expires) return publicCounts.data;
  if (!countsRequest) {
    countsRequest = Promise.all([
      Prospect.countDocuments(legacyProspectFilter),
      Prospect.distinct("nationality", legacyProspectFilter),
    ]).then(([total, nationalities]) => {
      const data = { total, countries: nationalities.filter(Boolean).length };
      publicCounts = { data, expires: Date.now() + 60_000 };
      return data;
    }).finally(() => { countsRequest = null; });
  }
  return countsRequest;
}

// GET /api/prospects/stats
// Dashboard database totals.
// IMPORTANT: This must stay above router.get("/:eliteId").
router.get("/stats", async (req, res) => {
  try {
    if (req.query.summary === "counts") {
      return res.json(await readPublicCounts());
    }

    const total = await Prospect.countDocuments(legacyProspectFilter);

    const uniqueIds = (await Prospect.distinct("eliteId", legacyProspectFilter)).filter(
      Boolean,
    ).length;

    const enriched = await Prospect.countDocuments({
      ...legacyProspectFilter, enriched: true,
    });

    const countries = (await Prospect.distinct("nationality", legacyProspectFilter)).filter(
      Boolean,
    ).length;

    const duplicateGroups = await Prospect.aggregate([
      { $match: legacyProspectFilter },
      {
        $group: {
          _id: "$eliteId",
          count: { $sum: 1 },
        },
      },
      {
        $match: {
          _id: { $ne: null },
          count: { $gt: 1 },
        },
      },
      {
        $count: "duplicateCount",
      },
    ]);

    res.json({
      source: "mongo",
      total,
      uniqueIds,
      enriched,
      countries,
      duplicateCount: duplicateGroups[0]?.duplicateCount || 0,
    });
  } catch (error) {
    console.error("Prospect stats error:", error.message);

    res.status(500).json({
      error: "Stats unavailable",
      message: error.message,
    });
  }
});

router.get("/countries", async (req, res) => {
  try {
    const countries = await Prospect.aggregate([
      { $match: legacyProspectFilter },
      {
        $group: {
          _id: "$nationality",
          count: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    res.json({
      totalCountries: countries.length,
      countries,
    });
  } catch (error) {
    res.status(500).json({
      error: "Failed to load countries",
      message: error.message,
    });
  }
});

// GET /api/prospects/status-summary
// Optional status breakdown endpoint.
router.get("/status-summary", async (req, res) => {
  try {
    const statuses = await Prospect.aggregate([
      { $match: legacyProspectFilter },
      {
        $group: {
          _id: "$statusText",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
    ]);

    res.json({ statuses });
  } catch (error) {
    res.status(500).json({
      error: "Status summary unavailable",
      message: error.message,
    });
  }
});

// GET /api/prospects/stats/nationalities
// Returns all nationality values currently stored in Mongo.
// IMPORTANT: Must stay above router.get("/:eliteId").
router.get("/stats/nationalities", async (req, res) => {
  try {
    const nationalities = await Prospect.aggregate([
      { $match: legacyProspectFilter },
      {
        $match: {
          nationality: {
            $exists: true,
          },
        },
      },
      {
        $match: {
          nationality: {
            $ne: null,
          },
        },
      },
      {
        $match: {
          nationality: {
            $ne: "",
          },
        },
      },
      {
        $group: {
          _id: "$nationality",
          count: { $sum: 1 },
        },
      },
      {
        $sort: {
          count: -1,
        },
      },
    ]);

    res.json({
      success: true,
      count: nationalities.length,
      nationalities: nationalities.map((item) => ({
        nationality: item._id,
        count: item.count,
      })),
    });
  } catch (error) {
    console.error("Nationality stats error:", error.message);

    res.status(500).json({
      error: "Nationality stats failed",
      message: error.message,
    });
  }
});

router.get("/stats/positions", async (req, res) => {
  try {
    const positions = await Prospect.aggregate([
      { $match: legacyProspectFilter },
      {
        $group: {
          _id: {
            $ifNull: ["$position", "Unknown"],
          },
          count: { $sum: 1 },
        },
      },
      {
        $sort: { count: -1 },
      },
    ]);

    res.json({
      success: true,
      count: positions.length,
      positions: positions.map((item) => ({
        position: item._id,
        count: item.count,
      })),
    });
  } catch (error) {
    res.status(500).json({
      error: "Position stats failed",
      message: error.message,
    });
  }
});

// POST /api/prospects/sync
// Manual one-page Mongo import.
router.post("/sync", requireAuth, requireAdmin, async (req, res) => {
  try {
    const limit = Number(req.query.limit || 100);
    const offset = Number(req.query.offset || 0);

    const cacheKey = `elite-sync-${limit}-${offset}`;
    const cached = getCache(cacheKey);

    if (cached) {
      console.log("⚡ Sync skipped from cache:", cacheKey);
      return res.json(cached);
    }

    const result = await syncElitePage({ limit, offset });

    const payload = {
      success: true,
      source: "elite_prospects",
      ...result,
    };

    setCache(cacheKey, payload, 10 * 60 * 1000);

    res.json(payload);
  } catch (error) {
    console.error("Prospect sync error:", error.message);

    res.status(500).json({
      error: "Prospect sync failed",
      message: error.message,
    });
  }
});

// POST /api/prospects/sync-range
// Controlled importer for several pages.
router.post("/sync-range", requireAuth, requireAdmin, async (req, res) => {
  try {
    const limit = Number(req.query.limit || 100);
    const start = Number(req.query.start || 0);
    const pages = Number(req.query.pages || 1);
    const delayMs = Math.max(Number(req.query.delayMs || 7000), 6500);

    const safeLimit = Math.min(limit, 100);
    const safePages = Math.min(pages, 10);

    const batches = [];
    let totalFetched = 0;
    let totalUpserted = 0;
    let totalModified = 0;
    let totalMatched = 0;
    let apiReportedTotal = null;

    for (let page = 0; page < safePages; page += 1) {
      const offset = start + page * safeLimit;

      const result = await syncElitePage({
        limit: safeLimit,
        offset,
      });

      batches.push(result);

      totalFetched += result.fetched;
      totalUpserted += result.upserted;
      totalModified += result.modified;
      totalMatched += result.matched;

      // Save total player count reported by Elite API
      if (result.total && !apiReportedTotal) {
        apiReportedTotal = result.total;
      }

      // Stop if no more players returned
      if (result.fetched === 0) {
        break;
      }

      // Respect API rate limits
      if (page < safePages - 1) {
        await sleep(delayMs);
      }
    }

    // Current database count AFTER sync completes
    const dbCount = await Prospect.countDocuments();

    const nextOffset = start + batches.length * safeLimit;

    const progressPercent = apiReportedTotal
      ? Number(((dbCount / apiReportedTotal) * 100).toFixed(2))
      : null;

    const remainingPlayers = apiReportedTotal
      ? Math.max(apiReportedTotal - dbCount, 0)
      : null;

    res.json({
      success: true,
      source: "elite_prospects",
      action: "sync_range",

      start,
      limit: safeLimit,
      requestedPages: pages,
      processedPages: batches.length,

      delayMs,

      totalFetched,
      totalUpserted,
      totalModified,
      totalMatched,

      apiReportedTotal,

      databaseCount: dbCount,
      progressPercent,
      remainingPlayers,

      nextOffset,

      recommendedCommand:
        `/api/prospects/sync-range?limit=${safeLimit}` +
        `&start=${nextOffset}` +
        `&pages=${safePages}` +
        `&delayMs=${delayMs}`,

      batches,
    });
  } catch (error) {
    console.error("Prospect sync range error:", error.message);

    res.status(500).json({
      error: "Prospect sync range failed",
      message: error.message,
    });
  }
});

// Shared Mongo prospect search/list handler.
// Used by both:
// GET /api/prospects
// GET /api/prospects/search
async function searchProspects(req, res) {
  try {
    const {
      q,
      league,
      team,
      position,
      sort = "points",
      limit = 50,
      page = 1,
    } = req.query;

    const filter = { $and: [prospectVisibilityFilter(req.user)] };

    if (q && String(q).trim()) {
      const cleanQ = String(q).trim();

      const MAX_SEARCH_QUERY_LENGTH = Number(
        process.env.MAX_SEARCH_QUERY_LENGTH || 100,
      );

      if (cleanQ.length > MAX_SEARCH_QUERY_LENGTH) {
        return res.status(400).json({
          error: "Search query too long.",
          maxLength: MAX_SEARCH_QUERY_LENGTH,
          players: [],
        });
      }

      const normalizedQ = cleanQ.replace(/[-_]+/g, " ");
      const searchRegex = { $regex: normalizedQ, $options: "i" };
      const numericQ = Number(cleanQ);

      const visibleSearch = [
        // Exact Elite ID search.
        { eliteId: cleanQ },

        // Numeric app/Elite ID search.
        ...(Number.isNaN(numericQ) ? [] : [{ id: numericQ }]),

        // Text search.
        { name: searchRegex },
        { team: searchRegex },
        { position: searchRegex },
        { league: searchRegex },
      ];
      filter.$or = [...visibleSearch, { $and: [legacyProspectFilter, { $or: [
        { nationality: searchRegex }, { secondaryNationality: searchRegex }, { teamCountry: searchRegex },
      ] }] }];
    }

    if (league) filter.league = { $regex: league, $options: "i" };
    if (team) filter.team = { $regex: team, $options: "i" };
    if (position) filter.position = { $regex: position, $options: "i" };

    const safeLimit = Math.min(Number(limit) || 50, 100);
    const safePage = Math.max(Number(page) || 1, 1);
    const skip = (safePage - 1) * safeLimit;

    let sortOption;

    switch (sort) {
      case "goals":
        sortOption = { goals: -1, points: -1, name: 1 };
        break;

      case "assists":
        sortOption = { assists: -1, points: -1, name: 1 };
        break;

      case "ppg":
        sortOption = { ppg: -1, points: -1, name: 1 };
        break;

      case "age":
        sortOption = { age: -1, points: -1, name: 1 };
        break;

      case "name":
        sortOption = { name: 1 };
        break;

      case "recent":
        sortOption = { syncedAt: -1, name: 1 };
        break;

      case "points":
      default:
        sortOption = { points: -1, goals: -1, assists: -1, name: 1 };
        break;
    }

    const [players, total] = await Promise.all([
      Prospect.find(filter).sort(sortOption).skip(skip).limit(safeLimit).lean(),
      Prospect.countDocuments(filter),
    ]);

    res.json({
      source: "mongo",
      count: players.length,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit),
      sort,
      players: players.map(player => toProspectDTO(player, req.user)),
    });
  } catch (error) {
    console.error("Mongo prospect search error:", error.message);

    res.status(500).json({
      error: "Prospect search failed",
      message: error.message,
      players: [],
    });
  }
}

// Keep these ABOVE router.get("/:eliteId")
router.get("/", optionalAuth, searchProspects);
router.get("/search", optionalAuth, searchProspects);

// GET /api/prospects/live
// Live Elite list. Costs Elite API calls unless cached.
router.get("/live", async (req, res) => {
  try {
    const limit = req.query.limit || 25;

    const cacheKey = `live-prospects-safe-active-2007-${limit}`;
    const cached = getCache(cacheKey);

    if (cached) {
      console.log("⚡ Serving live prospects from cache:", cacheKey);
      return res.json(cached);
    }

    console.log("🔍 Cache miss - calling Elite:", cacheKey);

    const response = await fetch(
      `${ELITE_BASE_URL}/players?limit=${limit}&status=active&yearOfBirth=2007&apiKey=${process.env.ELITE_PROSPECTS_API_KEY}`,
      {
        headers: { Accept: "application/json" },
      },
    );

    const rawText = await response.text();

    console.log("Elite status:", response.status);

    if (!response.ok) {
      throw new Error(`Elite API error: ${response.status} ${rawText}`);
    }

    const data = JSON.parse(rawText);
    const rawPlayers = data?.data || data?.items || data?.players || [];
    const players = rawPlayers.map(raw => { const p = mapElitePlayer(raw); return redactProspect(p, p); });

    const payload = {
      source: "elite_prospects",
      count: players.length,
      players,
    };

    setCache(cacheKey, payload, 60 * 60 * 1000);

    res.json(payload);
  } catch (error) {
    console.error("Live prospects error:", error.message);

    res.status(500).json({
      error: "Unable to load live prospects",
      message: error.message,
      players: [],
    });
  }
});

// POST /api/prospects/enrich/:id
// Enriches one player, saves Elite detail to Mongo, and stamps the current user/workspace.
// Limits:
// - 1 enrichment per player every 24 hours
// - 4 enrichments per player per rolling 7-day window
router.post("/enrich/:id", requireAuth, requireActiveMembership, async (req, res) => {
  try {
    const eliteId = String(req.params.id);

    const WEEKLY_ENRICH_LIMIT = Number(process.env.WEEKLY_ENRICH_LIMIT || 4);
    const ENRICH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
    const windowStart = new Date(Date.now() - ENRICH_WINDOW_MS);

    const ENRICH_COOLDOWN_HOURS = Number(
      process.env.ENRICH_COOLDOWN_HOURS || 24,
    );
    const ENRICH_COOLDOWN_MS = ENRICH_COOLDOWN_HOURS * 60 * 60 * 1000;

    const existingProspect = await Prospect.findOne({ eliteId }).lean();
    // Do not let live enrichment overwrite a user-submitted profile or disclose its data.
    if (existingProspect && isSubmitted(existingProspect)) {
      return res.status(403).json({ error: "Submitted profiles require administrator review for official-record enrichment." });
    }

    const recentEnrichments =
      existingProspect?.enrichmentHistory?.filter((entry) => {
        return entry.enrichedAt && new Date(entry.enrichedAt) >= windowStart;
      }) || [];

    if (existingProspect?.enrichedAt) {
      const lastEnrichedAt = new Date(existingProspect.enrichedAt);
      const nextAvailableAt = new Date(
        lastEnrichedAt.getTime() + ENRICH_COOLDOWN_MS,
      );

      if (Date.now() < nextAvailableAt.getTime()) {
        return res.status(429).json({
  error: "Player was recently enriched. Please try again later.",
  cooldownHours: ENRICH_COOLDOWN_HOURS,
  retryAfter: nextAvailableAt,
  lastEnrichedAt,
  preservedBy: existingProspect.lastEnrichedBy?.name || "Unknown workspace",
  remainingWeeklyEnrichments: Math.max(
    WEEKLY_ENRICH_LIMIT - recentEnrichments.length,
    0,
  ),
});
      }
    }

    if (recentEnrichments.length >= WEEKLY_ENRICH_LIMIT) {
      const oldestRecent = recentEnrichments
        .map((entry) => new Date(entry.enrichedAt))
        .sort((a, b) => a - b)[0];

      const retryAfter = new Date(oldestRecent.getTime() + ENRICH_WINDOW_MS);

      return res.status(429).json({
        error: "Weekly enrichment limit reached for this player.",
        limit: WEEKLY_ENRICH_LIMIT,
        windowDays: 7,
        retryAfter,
      });
    }

    console.log(`🔎 Enriching Elite player ${eliteId}`);

    const response = await fetch(
      `${ELITE_BASE_URL}/players/${eliteId}?apiKey=${process.env.ELITE_PROSPECTS_API_KEY}`,
      {
        headers: { Accept: "application/json" },
      },
    );

    const rawText = await response.text();

    console.log("Elite enrich status:", response.status);

    if (!response.ok) {
      throw new Error(`Elite API error: ${response.status} ${rawText}`);
    }

    const data = JSON.parse(rawText);
    const rawPlayer = data?.data || data;

    console.log("Enriched player keys:", Object.keys(rawPlayer || {}));

    const prospect = normalizeProspectForMongo(rawPlayer);
    const enrichmentTime = new Date();

    const enrichmentEntry = {
      enrichedAt: enrichmentTime,
      userId: req.user.id,
      workspaceId: req.user.workspaceId,
      name: req.user.name,
    };

    const saved = await Prospect.findOneAndUpdate(
      { eliteId: String(prospect.eliteId) },
      {
        $set: {
          ...prospect,

          enriched: true,
          enrichedAt: enrichmentTime,
          lastEliteSyncAt: enrichmentTime,

          lastEnrichedBy: enrichmentEntry,
        },

        $push: {
          enrichmentHistory: {
            $each: [enrichmentEntry],
            $slice: -25,
          },
        },
      },
      {
        upsert: true,
        returnDocument: "after",
      },
    ).lean();

    return res.json({
      success: true,
      source: "elite_prospects",
      action: "enriched",
      remainingWeeklyEnrichments: Math.max(
        WEEKLY_ENRICH_LIMIT - recentEnrichments.length - 1,
        0,
      ),
      prospect: toProspectDTO(saved, req.user),
    });
  } catch (error) {
    console.error("Prospect enrich error:", error.message);

    return res.status(500).json({
      error: "Prospect enrich failed",
      message: error.message,
    });
  }
});

// GET /api/prospects/live/:id
// Live Elite player detail. Does not read Mongo.
router.get("/live/:id", async (req, res) => {
  try {
    const submitted = await Prospect.exists({ eliteId: String(req.params.id), $or: [{ profileOrigin: "player_submitted" }, { source: "player_submission" }, { eliteId: /^PLAYER-/i }] });
    if (submitted) return res.status(404).json({ error: "Live player detail unavailable" });
    const cacheKey = `live-player-${req.params.id}`;
    const cached = getCache(cacheKey);

    if (cached) {
      console.log(`⚡ Serving player ${req.params.id} from cache`);
      return res.json(cached);
    }

    console.log(`🔍 Cache miss - calling Elite for player ${req.params.id}`);

    const response = await fetch(
      `${ELITE_BASE_URL}/players/${req.params.id}?apiKey=${process.env.ELITE_PROSPECTS_API_KEY}`,
      {
        headers: { Accept: "application/json" },
      },
    );

    if (!response.ok) {
      throw new Error(`Elite API error: ${response.status}`);
    }

    const data = await response.json();

    console.log("PLAYER DETAIL KEYS:", Object.keys(data?.data || data));

    const mapped = mapElitePlayer(data?.data || data);
    const player = redactProspect(mapped, mapped);

    setCache(cacheKey, player, 24 * 60 * 60 * 1000);

    res.json(player);
  } catch (error) {
    console.error("Live player detail error:", error.message);

    res.status(500).json({
      error: "Live player detail unavailable",
    });
  }
});

// GET /api/prospects/probe
// Debug helper for testing Elite API responses.
router.get("/probe", requireAuth, requireAdmin, async (req, res) => {
  try {
    const query = new URLSearchParams({
      ...req.query,
      apiKey: process.env.ELITE_PROSPECTS_API_KEY,
    });

    const url = `${ELITE_BASE_URL}/players?${query.toString()}`;

    console.log(
      "🔎 Probe URL:",
      url.replace(process.env.ELITE_PROSPECTS_API_KEY, "***"),
    );

    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });

    const data = await response.json();

    res.json({
      status: response.status,
      keys: Object.keys(data?.data?.[0] || data?.data || data),
      sample: data?.data?.slice?.(0, 3) || data,
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

// PATCH /api/prospects/:eliteId/manual
// Saves scout-entered manual data into MongoDB.
// This does NOT update Elite Prospects.
// Manual fields are our app-level scouting intelligence layer.
router.patch("/:eliteId/manual", requireAuth, requireActiveMembership, async (req, res) => {
  try {
    const { eliteId } = req.params;

    const {
      manualHeight,
      manualWeight,
      manualShoots,
      manualBirthYear,
      manualDateOfBirth,
      manualAge,
      manualPlusMinus,
      manualJerseyNumber,
      manualNotes,
    } = req.body;

    const role = req.user.workspaceType;
    const admin = req.user.platformRole === "ADMIN";
    const permitted = admin ? {} : ["PLAYER", "FAMILY"].includes(role)
      ? { profileOwnerUserId: req.user.id, profileAuthorityVerifiedAt: { $type: "date" } }
      : ["SCOUT", "TEAM"].includes(role) ? legacyProspectFilter : null;
    if (!permitted) return res.status(403).json({ error: "You cannot edit this player profile." });
    const updated = await Prospect.findOneAndUpdate(
      { $and: [{ eliteId: String(eliteId) }, permitted] },
      {
        $set: {
          manualHeight: manualHeight || null,
          manualWeight: manualWeight || null,
          manualShoots: manualShoots || null,
          manualBirthYear: manualBirthYear || null,
          manualDateOfBirth: manualDateOfBirth || null,
          manualAge: manualAge || null,
          manualPlusMinus: manualPlusMinus || null,
          manualJerseyNumber: manualJerseyNumber || null,
          manualNotes: manualNotes || null,
          manualUpdatedAt: new Date(),
        },
      },
      {
        new: true,
      },
    ).lean();

    if (!updated) {
      return res.status(404).json({
        error: "Prospect not found",
      });
    }

    res.json({
      success: true,
      source: "mongo",
      action: "manual_update",
      eliteId: String(eliteId),
      prospect: toProspectDTO(updated, req.user),
    });
  } catch (error) {
    console.error("Manual prospect update error:", error.message);

    res.status(500).json({
      error: "Manual update failed",
      message: error.message,
    });
  }
});

// GET /api/prospects/image/:eliteId
// Proxies Elite player photos through our server.
// This removes browser CORS issues and lets publisher include photos.
router.get("/image/:eliteId", async (req, res) => {
  try {
    const { eliteId } = req.params;

    // Find cached Mongo record first.
    const player = await Prospect.findOne({
      eliteId: String(eliteId),
    }).lean();

    if (!player?.imageUrl || isSubmitted(player) || !isKnownAdult(player)) {
      return res.status(404).json({
        error: "No player image available",
      });
    }

    const response = await fetch(player.imageUrl);

    if (!response.ok) {
      return res.status(response.status).end();
    }

    res.setHeader(
      "Content-Type",
      response.headers.get("content-type") || "image/jpeg",
    );

    // Browser cache for one hour
    res.setHeader("Cache-Control", "public,max-age=3600");

    response.body.pipe(res);
  } catch (err) {
    console.error(err);
    res.status(500).end();
  }
});

// GET /api/prospects/pipeline-summary
router.get("/pipeline-summary", async (req, res) => {
  try {
    const results = await Prospect.aggregate([
      { $match: legacyProspectFilter },
      {
        $project: {
          ppg: {
            $convert: {
              input: "$ppg",
              to: "double",
              onError: 0,
              onNull: 0,
            },
          },

          games: {
            $convert: {
              input: "$games",
              to: "double",
              onError: 0,
              onNull: 0,
            },
          },

          points: {
            $convert: {
              input: "$points",
              to: "double",
              onError: 0,
              onNull: 0,
            },
          },
        },
      },

      {
        $addFields: {
          score: {
            $min: [
              100,
              {
                $add: [
                  {
                    $switch: {
                      branches: [
                        {
                          case: { $gte: ["$ppg", 2] },
                          then: 50,
                        },
                        {
                          case: { $gte: ["$ppg", 1.5] },
                          then: 42,
                        },
                        {
                          case: { $gte: ["$ppg", 1] },
                          then: 34,
                        },
                        {
                          case: { $gte: ["$ppg", 0.5] },
                          then: 20,
                        },
                      ],
                      default: 0,
                    },
                  },

                  {
                    $switch: {
                      branches: [
                        {
                          case: { $gte: ["$points", 50] },
                          then: 30,
                        },
                        {
                          case: { $gte: ["$points", 25] },
                          then: 22,
                        },
                        {
                          case: { $gte: ["$points", 10] },
                          then: 14,
                        },
                      ],
                      default: 0,
                    },
                  },

                  {
                    $switch: {
                      branches: [
                        {
                          case: { $gte: ["$games", 20] },
                          then: 20,
                        },
                        {
                          case: { $gte: ["$games", 10] },
                          then: 12,
                        },
                        {
                          case: { $gt: ["$games", 0] },
                          then: 6,
                        },
                      ],
                      default: 0,
                    },
                  },
                ],
              },
            ],
          },
        },
      },

      {
        $group: {
          _id: null,

          totalScored: {
            $sum: 1,
          },

          inviteNow: {
            $sum: {
              $cond: [
                { $gte: ["$score", 70] },
                1,
                0,
              ],
            },
          },

          watchClosely: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ["$score", 45] },
                    { $lt: ["$score", 70] },
                  ],
                },
                1,
                0,
              ],
            },
          },

          needsData: {
            $sum: {
              $cond: [
                { $lt: ["$score", 45] },
                1,
                0,
              ],
            },
          },

          hiddenGems: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ["$ppg", 1] },
                    { $gte: ["$score", 70] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const summary = results[0] || {
      totalScored: 0,
      inviteNow: 0,
      watchClosely: 0,
      needsData: 0,
      hiddenGems: 0,
    };

    res.json({
      success: true,
      source: "mongo",
      totalScored: summary.totalScored,
      inviteNow: summary.inviteNow,
      watchClosely: summary.watchClosely,
      needsData: summary.needsData,
      hiddenGems: summary.hiddenGems,
    });
  } catch (error) {
    console.error("Pipeline summary error:", error.message);

    res.status(500).json({
      error: "Pipeline summary failed",
      message: error.message,
    });
  }
});

// GET /api/prospects/:eliteId
// Keep this LAST because it catches any single path segment.
router.get("/:eliteId", optionalAuth, async (req, res) => {
  try {
    const player = await Prospect.findOne({
      $and: [{ eliteId: String(req.params.eliteId) }, prospectVisibilityFilter(req.user)],
    }).lean();

    if (!player) {
      return res.status(404).json({
        error: "Prospect not found",
      });
    }

    res.json(toProspectDTO(player, req.user));
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

export default router;
