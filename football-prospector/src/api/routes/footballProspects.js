import express from "express";

import FootballProspect from "../models/FootballProspect.js";
import { ingestFootballRoster } from "../services/ingestFootballRoster.js";

import {
  enrichFootballRecruiting,
} from "../services/enrichFootballRecruiting.js";
import {
  ingestFootballConference,
} from "../services/ingestFootballConference.js";
import {
  enrichFootballRecruitingRange,
} from "../services/enrichFootballRecruitingRange.js";

import {
  ingestAllFbs,
} from "../services/ingestAllFbs.js";

const router = express.Router();

/*
  GET /api/football/prospects

  Examples:
  /api/football/prospects?q=payne
  /api/football/prospects?team=Michigan
  /api/football/prospects?position=QB
  /api/football/prospects?enriched=true
  /api/football/prospects?needsEnrichment=true
*/
router.get("/", async (req, res) => {
  try {
    const {
      q,
      team,
      position,
      year,
      enriched,
      needsEnrichment,
      minStars,
      limit = 50,
      page = 1,
    } = req.query;

    const filter = {};

    if (q && String(q).trim()) {
      const search = String(q).trim();

      filter.$or = [
        {
          name: {
            $regex: search,
            $options: "i",
          },
        },
        {
          firstName: {
            $regex: search,
            $options: "i",
          },
        },
        {
          lastName: {
            $regex: search,
            $options: "i",
          },
        },
        {
          currentTeam: {
            $regex: search,
            $options: "i",
          },
        },
        {
          position: {
            $regex: search,
            $options: "i",
          },
        },
        {
          "hometown.city": {
            $regex: search,
            $options: "i",
          },
        },
        {
          "hometown.state": {
            $regex: search,
            $options: "i",
          },
        },
        {
          "recruiting.highSchool": {
            $regex: search,
            $options: "i",
          },
        },
        {
          "recruiting.committedTo": {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    if (team) {
      filter.currentTeam = {
        $regex: String(team).trim(),
        $options: "i",
      };
    }

    if (position) {
      filter.position = String(position)
        .trim()
        .toUpperCase();
    }

    if (year) {
      const rosterYear = Number(year);

      if (Number.isInteger(rosterYear)) {
        filter.rosterYear = rosterYear;
      }
    }

    if (enriched === "true") {
      filter["recruiting.recruitId"] = {
        $exists: true,
        $ne: null,
      };
    }

    if (enriched === "false") {
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            {
              recruiting: null,
            },
            {
              "recruiting.recruitId": {
                $exists: false,
              },
            },
          ],
        },
      ];
    }

    if (needsEnrichment === "true") {
      filter.$and = [
        ...(filter.$and || []),
        {
          recruitIds: {
            $exists: true,
            $not: {
              $size: 0,
            },
          },
        },
        {
          $or: [
            {
              recruiting: null,
            },
            {
              "recruiting.recruitId": {
                $exists: false,
              },
            },
          ],
        },
      ];
    }

    if (minStars) {
      const stars = Number(minStars);

      if (Number.isFinite(stars)) {
        filter["recruiting.stars"] = {
          $gte: stars,
        };
      }
    }

    const safeLimit = Math.min(
      Math.max(Number(limit) || 50, 1),
      100,
    );

    const safePage = Math.max(
      Number(page) || 1,
      1,
    );

    const skip = (safePage - 1) * safeLimit;

    const [prospects, total] = await Promise.all([
      FootballProspect.find(filter)
        .sort({
          "recruiting.stars": -1,
          "recruiting.rating": -1,
          currentTeam: 1,
          position: 1,
          name: 1,
        })
        .skip(skip)
        .limit(safeLimit)
        .lean(),

      FootballProspect.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      source: "mongo",
      count: prospects.length,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit),
      filters: {
        q: q || null,
        team: team || null,
        position: position || null,
        year: year || null,
        enriched: enriched || null,
        needsEnrichment: needsEnrichment || null,
        minStars: minStars || null,
      },
      prospects,
    });
  } catch (error) {
    console.error(
      "Football prospect list error:",
      error.message,
    );

    return res.status(500).json({
      success: false,
      error: "Unable to load football prospects",
      message: error.message,
    });
  }
});

/*
  GET /api/football/prospects/stats
*/
router.get("/stats", async (req, res) => {
  try {
    const [
      total,
      teams,
      positions,
      recruitingLinked,
      recruitingEnriched,
    ] = await Promise.all([
      FootballProspect.countDocuments(),

      FootballProspect.distinct("currentTeam"),

      FootballProspect.distinct("position"),

      FootballProspect.countDocuments({
        recruitIds: {
          $exists: true,
          $not: {
            $size: 0,
          },
        },
      }),

      FootballProspect.countDocuments({
        "recruiting.recruitId": {
          $exists: true,
          $ne: null,
        },
      }),
    ]);

    return res.json({
      success: true,
      source: "mongo",
      total,
      teams: teams.filter(Boolean).length,
      positions: positions.filter(Boolean).length,
      recruitingLinked,
      recruitingEnriched,

      enrichmentPercent:
        total > 0
          ? Number(
              (
                (recruitingEnriched / total) *
                100
              ).toFixed(2),
            )
          : 0,
    });
  } catch (error) {
    console.error(
      "Football prospect stats error:",
      error.message,
    );

    return res.status(500).json({
      success: false,
      error: "Unable to load football stats",
      message: error.message,
    });
  }
});

/*
  POST /api/football/prospects/sync-roster

  Example:
  /sync-roster?team=Michigan&year=2025
*/
router.post("/sync-roster", async (req, res) => {
  try {
    const team = String(
      req.query.team || "",
    ).trim();

    const year = Number(req.query.year);

    if (!team) {
      return res.status(400).json({
        success: false,
        error: "Team is required",
      });
    }

    if (!Number.isInteger(year)) {
      return res.status(400).json({
        success: false,
        error: "A valid year is required",
      });
    }

    const result = await ingestFootballRoster({
      team,
      year,
    });

    return res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error(
      "Football roster sync error:",
      error.message,
    );

    return res.status(500).json({
      success: false,
      error: "Football roster sync failed",
      message: error.message,
    });
  }
});

/*
  POST /api/football/prospects/enrich-recruiting

  Example:
  /enrich-recruiting?year=2021
*/
router.post(
  "/enrich-recruiting",
  async (req, res) => {
    try {
      const year = Number(req.query.year);

      if (!Number.isInteger(year)) {
        return res.status(400).json({
          success: false,
          error: "A valid recruiting year is required",
        });
      }

      const result =
        await enrichFootballRecruiting({
          year,
        });

      return res.json({
        success: true,
        ...result,
      });
    } catch (error) {
      console.error(
        "Football recruiting enrichment error:",
        error.message,
      );

      return res.status(500).json({
        success: false,
        error:
          "Football recruiting enrichment failed",
        message: error.message,
      });
    }
  },
);

router.post("/sync-conference", async (req, res) => {
  try {
    const conference = String(
      req.query.conference || "",
    ).trim();

    const year = Number(req.query.year);
    const delayMs = Number(req.query.delayMs || 1000);

    if (!conference) {
      return res.status(400).json({
        success: false,
        error: "Conference is required",
      });
    }

    if (!Number.isInteger(year)) {
      return res.status(400).json({
        success: false,
        error: "A valid year is required",
      });
    }

    const result = await ingestFootballConference({
      conference,
      year,
      delayMs,
    });

    return res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error(
      "Conference roster sync failed:",
      error.message,
    );

    return res.status(500).json({
      success: false,
      error: "Conference roster sync failed",
      message: error.message,
    });
  }
});

/*
  POST /api/football/prospects/enrich-recruiting-range

  Example:
  /enrich-recruiting-range?startYear=2021&endYear=2025
*/
router.post(
  "/enrich-recruiting-range",
  async (req, res) => {
    try {
      const startYear = Number(
        req.query.startYear,
      );

      const endYear = Number(
        req.query.endYear,
      );

      const delayMs = Number(
        req.query.delayMs || 1000,
      );

      if (
        !Number.isInteger(startYear) ||
        !Number.isInteger(endYear)
      ) {
        return res.status(400).json({
          success: false,
          error:
            "Valid startYear and endYear values are required",
        });
      }

      const result =
        await enrichFootballRecruitingRange({
          startYear,
          endYear,
          delayMs,
        });

      return res.json({
        success: true,
        ...result,
      });
    } catch (error) {
      console.error(
        "Recruiting range enrichment failed:",
        error.message,
      );

      return res.status(500).json({
        success: false,
        error:
          "Recruiting range enrichment failed",
        message: error.message,
      });
    }
  },
);

/*
  POST /api/football/prospects/sync-all-fbs

  Example:
  /sync-all-fbs?year=2025&startIndex=0&maxTeams=25&delayMs=1000
*/
router.post("/sync-all-fbs", async (req, res) => {
  try {
    const year = Number(req.query.year);

    const startIndex = Number(
      req.query.startIndex || 0,
    );

    const maxTeams = Number(
      req.query.maxTeams || 25,
    );

    const delayMs = Number(
      req.query.delayMs || 1000,
    );

    if (!Number.isInteger(year)) {
      return res.status(400).json({
        success: false,
        error: "A valid year is required",
      });
    }

    const result = await ingestAllFbs({
      year,
      startIndex,
      maxTeams,
      delayMs,
    });

    return res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error(
      "All-FBS roster sync failed:",
      error.message,
    );

    return res.status(500).json({
      success: false,
      error: "All-FBS roster sync failed",
      message: error.message,
    });
  }
});

/*
  GET /api/football/prospects/stats/teams
*/
router.get("/stats/teams", async (req, res) => {
  try {
    const teams = await FootballProspect.aggregate([
      {
        $group: {
          _id: "$currentTeam",
          total: {
            $sum: 1,
          },
          enriched: {
            $sum: {
              $cond: [
                {
                  $ne: [
                    "$recruiting.recruitId",
                    null,
                  ],
                },
                1,
                0,
              ],
            },
          },
          averageWeight: {
            $avg: "$currentMeasurements.weightPounds",
          },
          averageHeight: {
            $avg: "$currentMeasurements.heightInches",
          },
        },
      },
      {
        $match: {
          _id: {
            $ne: null,
          },
        },
      },
      {
        $sort: {
          total: -1,
          _id: 1,
        },
      },
      {
        $project: {
          _id: 0,
          team: "$_id",
          total: 1,
          enriched: 1,
          enrichmentPercent: {
            $round: [
              {
                $multiply: [
                  {
                    $divide: [
                      "$enriched",
                      "$total",
                    ],
                  },
                  100,
                ],
              },
              2,
            ],
          },
          averageWeight: {
            $round: [
              "$averageWeight",
              1,
            ],
          },
          averageHeight: {
            $round: [
              "$averageHeight",
              1,
            ],
          },
        },
      },
    ]);

    return res.json({
      success: true,
      source: "mongo",
      count: teams.length,
      teams,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: "Unable to load team stats",
      message: error.message,
    });
  }
});


/*
  GET /api/football/prospects/stats/positions
*/
router.get("/stats/positions", async (req, res) => {
  try {
    const positions = await FootballProspect.aggregate([
      {
        $group: {
          _id: "$position",
          total: {
            $sum: 1,
          },
          enriched: {
            $sum: {
              $cond: [
                {
                  $ne: [
                    "$recruiting.recruitId",
                    null,
                  ],
                },
                1,
                0,
              ],
            },
          },
          averageWeight: {
            $avg: "$currentMeasurements.weightPounds",
          },
          averageHeight: {
            $avg: "$currentMeasurements.heightInches",
          },
        },
      },
      {
        $match: {
          _id: {
            $ne: null,
          },
        },
      },
      {
        $sort: {
          total: -1,
          _id: 1,
        },
      },
      {
        $project: {
          _id: 0,
          position: "$_id",
          total: 1,
          enriched: 1,
          enrichmentPercent: {
            $round: [
              {
                $multiply: [
                  {
                    $divide: [
                      "$enriched",
                      "$total",
                    ],
                  },
                  100,
                ],
              },
              2,
            ],
          },
          averageWeight: {
            $round: [
              "$averageWeight",
              1,
            ],
          },
          averageHeight: {
            $round: [
              "$averageHeight",
              1,
            ],
          },
        },
      },
    ]);

    return res.json({
      success: true,
      source: "mongo",
      count: positions.length,
      positions,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: "Unable to load position stats",
      message: error.message,
    });
  }
});

/*
  GET /api/football/prospects/:providerId

  Keep this route last.
*/
router.get("/:providerId", async (req, res) => {
  try {
    const prospect =
      await FootballProspect.findOne({
        provider: "college_football_data",
        providerId: String(req.params.providerId),
      }).lean();

    if (!prospect) {
      return res.status(404).json({
        success: false,
        error: "Football prospect not found",
      });
    }

    return res.json({
      success: true,
      source: "mongo",
      prospect,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: "Unable to load football prospect",
      message: error.message,
    });
  }
});

export default router;