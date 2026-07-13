import mongoose from "mongoose";

const recruitingSchema = new mongoose.Schema(
  {
    recruitId: {
      type: String,
      trim: true,
      default: null,
    },

    recruitType: {
      type: String,
      trim: true,
      default: null,
    },

    recruitingYear: {
      type: Number,
      default: null,
      index: true,
    },

    nationalRanking: {
      type: Number,
      default: null,
      index: true,
    },

    stars: {
      type: Number,
      min: 0,
      max: 5,
      default: null,
      index: true,
    },

    rating: {
      type: Number,
      default: null,
      index: true,
    },

    highSchool: {
      type: String,
      trim: true,
      default: null,
    },

    committedTo: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },

    position: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },

    heightInches: {
      type: Number,
      default: null,
    },

    weightPounds: {
      type: Number,
      default: null,
    },

    city: {
      type: String,
      trim: true,
      default: null,
    },

    state: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },

    country: {
      type: String,
      trim: true,
      default: null,
    },

    latitude: {
      type: Number,
      default: null,
    },

    longitude: {
      type: Number,
      default: null,
    },

    countyFIPS: {
      type: String,
      trim: true,
      default: null,
    },

    syncedAt: {
      type: Date,
      default: null,
    },

    rawProviderData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    _id: false,
  },
);

const transferHistorySchema = new mongoose.Schema(
  {
    year: {
      type: Number,
      default: null,
    },

    season: {
      type: Number,
      default: null,
    },

    fromTeam: {
      type: String,
      trim: true,
      default: null,
    },

    toTeam: {
      type: String,
      trim: true,
      default: null,
    },

    position: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },

    transferDate: {
      type: Date,
      default: null,
    },

    rating: {
      type: Number,
      default: null,
    },

    eligibility: {
      type: String,
      trim: true,
      default: null,
    },

    rawProviderData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    _id: false,
  },
);

const footballProspectSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      required: true,
      default: "college_football_data",
      index: true,
      trim: true,
    },

    providerId: {
      type: String,
      required: true,
      trim: true,
    },

    recruitIds: {
      type: [String],
      default: [],
    },

    firstName: {
      type: String,
      trim: true,
      default: "",
    },

    lastName: {
      type: String,
      trim: true,
      default: "",
    },

    name: {
      type: String,
      trim: true,
      required: true,
      index: true,
    },

    currentTeam: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },

    position: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
      index: true,
    },

    jersey: {
      type: Number,
      default: null,
    },

    classYear: {
      type: Number,
      default: null,
      index: true,
    },

    currentMeasurements: {
      heightInches: {
        type: Number,
        default: null,
      },

      weightPounds: {
        type: Number,
        default: null,
      },
    },

    hometown: {
      city: {
        type: String,
        trim: true,
        default: null,
      },

      state: {
        type: String,
        trim: true,
        uppercase: true,
        default: null,
      },

      country: {
        type: String,
        trim: true,
        default: null,
      },

      latitude: {
        type: Number,
        default: null,
      },

      longitude: {
        type: Number,
        default: null,
      },

      countyFIPS: {
        type: String,
        trim: true,
        default: null,
      },
    },

    recruiting: {
      type: recruitingSchema,
      default: null,
    },

    transferHistory: {
      type: [transferHistorySchema],
      default: [],
    },

    level: {
      type: String,
      enum: ["HIGH_SCHOOL", "COLLEGE", "PRO"],
      default: "COLLEGE",
      index: true,
    },

    source: {
      type: String,
      default: "college_football_data",
      trim: true,
    },

    rosterYear: {
      type: Number,
      default: null,
      index: true,
    },

    rosterSyncedAt: {
      type: Date,
      default: null,
    },

    recruitingSyncedAt: {
      type: Date,
      default: null,
    },

    transferSyncedAt: {
      type: Date,
      default: null,
    },

    rawRosterData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    syncedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

footballProspectSchema.index(
  {
    provider: 1,
    providerId: 1,
  },
  {
    unique: true,
  },
);

footballProspectSchema.index({
  name: "text",
  currentTeam: "text",
  position: "text",
  "hometown.city": "text",
  "hometown.state": "text",
  "recruiting.highSchool": "text",
  "recruiting.committedTo": "text",
});

footballProspectSchema.index({
  "recruiting.recruitId": 1,
});

footballProspectSchema.index({
  recruitIds: 1,
});

footballProspectSchema.index({
  currentTeam: 1,
  rosterYear: 1,
});

footballProspectSchema.virtual("heightFeetInches").get(function () {
  const totalInches = this.currentMeasurements?.heightInches;

  if (!Number.isFinite(totalInches)) {
    return null;
  }

  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;

  return `${feet}'${inches}"`;
});

footballProspectSchema.set("toJSON", {
  virtuals: true,
});

footballProspectSchema.set("toObject", {
  virtuals: true,
});

export default mongoose.model(
  "FootballProspect",
  footballProspectSchema,
);