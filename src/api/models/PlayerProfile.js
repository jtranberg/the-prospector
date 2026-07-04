import mongoose from "mongoose";

const playerProfileSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    eliteId: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    position: {
      type: String,
      trim: true,
      default: "",
    },

    team: {
      type: String,
      trim: true,
      default: "",
    },

    league: {
      type: String,
      trim: true,
      default: "",
    },

    nationality: {
      type: String,
      trim: true,
      default: "",
    },

    dateOfBirth: {
      type: Date,
      default: null,
    },

    shoots: {
      type: String,
      trim: true,
      default: "",
    },

    height: {
      type: String,
      trim: true,
      default: "",
    },

    weight: {
      type: String,
      trim: true,
      default: "",
    },

    imageUrl: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: ["DRAFT", "CLAIMED", "PENDING_REVIEW", "VERIFIED"],
      default: "CLAIMED",
    },
  },
  { timestamps: true },
);

export default mongoose.model("PlayerProfile", playerProfileSchema);