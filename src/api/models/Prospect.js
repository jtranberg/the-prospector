import mongoose from "mongoose";

const prospectSchema = new mongoose.Schema(
  {
    // Manual scout-entered data.
    // These fields belong to our app/MongoDB, not Elite Prospects.

    manualBirthYear: {
      type: String,
      default: null,
    },

    manualDateOfBirth: {
      type: String,
      default: null,
    },

    manualAge: {
      type: String,
      default: null,
    },

    manualPlusMinus: {
      type: String,
      default: null,
    },

    manualJerseyNumber: {
      type: String,
      default: null,
    },

    manualHeight: {
      type: String,
      default: null,
    },

    manualWeight: {
      type: String,
      default: null,
    },

    manualShoots: {
      type: String,
      default: null,
    },

    manualNotes: {
      type: String,
      default: null,
    },

    manualUpdatedAt: {
      type: Date,
      default: null,
    },

    eliteId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    enriched: {
      type: Boolean,
      default: false,
    },

    enrichedAt: {
      type: Date,
      default: null,
    },

    lastEliteSyncAt: {
      type: Date,
      default: null,
    },

    lastEnrichedBy: {
      userId: {
        type: String,
        default: null,
      },
      workspaceId: {
        type: String,
        default: null,
      },
      name: {
        type: String,
        default: null,
      },
      enrichedAt: {
        type: Date,
        default: null,
      },
    },

    preservationLock: { type: mongoose.Schema.Types.Mixed, default: undefined },
    mediaPhotoOpportunities: {
      type: [{ _id: false, id: String, startsAt: Date, expiresAt: Date, venue: { lat: Number, lon: Number } }],
      default: undefined,
    },
    preservationTotals: { type: mongoose.Schema.Types.Mixed, default: undefined },
    preservedGames: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    preservationReconciliations: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    currentPreservedPhoto: { type: String, default: undefined },
    enrichmentHistory: [
      {
        kind: String,
        enrichedAt: {
          type: Date,
          default: Date.now,
        },
        userId: {
          type: String,
          default: null,
        },
        workspaceId: {
          type: String,
          default: null,
        },
        name: {
          type: String,
          default: null,
        },
      },
    ],

    id: Number,
    name: String,
    team: String,
    league: String,
    position: String,

    playerType: String,
    statusText: String,
    gameStatus: String,

    age: Number,
    yearOfBirth: Number,
    dateOfBirth: String,

    nationality: String,
    secondaryNationality: String,
    placeOfBirth: String,

    shoots: String,
    handednessLabel: String,

    height: String,
    heightImperial: String,
    weight: String,
    weightImperial: String,

    games: Number,
    goals: Number,
    assists: Number,
    points: Number,
    pim: Number,
    ppg: Number,
    plusMinus: Number,

    season: String,
    jerseyNumber: String,
    leagueLevel: String,
    leagueType: String,
    teamCountry: String,

    imageUrl: String,
school: String,
graduationYear: String,
videoUrl: String,
coachName: String,
bio: String,

profileOwnerUserId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  default: null,
  index: true,
},

// Consent-backed contributor recognition; never expose invite tokens or contact email.
genesisInvitationId: { type: mongoose.Schema.Types.ObjectId, default: null, select: false, index: true },
genesisContributorName: { type: String, default: null },
genesisCreatedAt: { type: Date, default: null },

profileOrigin: {
  type: String,
  enum: ["elite_prospects", "player_submitted"],
  default: "elite_prospects",
},

profileVisibility: { type: String, enum: ["private", "members"] },
// Staff can suppress the public-record network feature on verified opt-out requests.
networkOptOut: { type: Boolean, default: false },
profileAuthorityVerifiedAt: Date,

profileApprovedAt: {
  type: Date,
  default: null,
},

    eliteUrl: String,
    eliteUpdatedAt: Date,

    // Store the full Elite Prospects response internally only.
    rawElite: mongoose.Schema.Types.Mixed,
    rawEliteKeys: [String],

    status: String,
    upside: String,
    source: String,

    syncedAt: Date,
  },
  { timestamps: true },
);

prospectSchema.index({ "mediaPhotoOpportunities.expiresAt": 1 }, { sparse: true });

export default mongoose.models.Prospect ||
  mongoose.model("Prospect", prospectSchema);