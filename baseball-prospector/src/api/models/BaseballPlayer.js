/* eslint-disable no-undef */
const mongoose = require("mongoose");

const baseballPlayerSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
    },

    displayName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    primaryPosition: {
      type: String,
      required: true,
      trim: true,
    },

    secondaryPositions: {
      type: [String],
      default: [],
    },

    bats: {
      type: String,
      enum: ["Left", "Right", "Switch", "Unknown"],
      default: "Unknown",
    },

    throws: {
      type: String,
      enum: ["Left", "Right", "Unknown"],
      default: "Unknown",
    },

    jerseyNumber: {
      type: String,
      trim: true,
    },

    currentTeam: {
      name: {
        type: String,
        trim: true,
      },
      league: {
        type: String,
        trim: true,
      },
    },

    hometown: {
      city: {
        type: String,
        trim: true,
      },
      provinceState: {
        type: String,
        trim: true,
      },
      country: {
        type: String,
        trim: true,
      },
    },
    imageUrl: {
      type: String,
      trim: true,
      default: "",
    },

    currentSeasonStats: {
      season: {
        type: Number,
      },

      gamesPlayed: {
        type: Number,
        min: 0,
        default: 0,
      },

      atBats: {
        type: Number,
        min: 0,
        default: 0,
      },

      hits: {
        type: Number,
        min: 0,
        default: 0,
      },

      battingAverage: {
        type: Number,
        min: 0,
        max: 1,
        default: 0,
      },

      homeRuns: {
        type: Number,
        min: 0,
        default: 0,
      },

      runsBattedIn: {
        type: Number,
        min: 0,
        default: 0,
      },
    },

    visibility: {
      type: String,
      enum: ["public", "limited", "private"],
      default: "limited",
    },

    claimStatus: {
      type: String,
      enum: ["unclaimed", "pending", "claimed", "rejected"],
      default: "unclaimed",
    },

    source: {
      type: String,
      default: "parent-submitted",
    },
  },
  {
    timestamps: true,
    collection: "players",
  },
);

module.exports = mongoose.model("BaseballPlayer", baseballPlayerSchema);
