import mongoose from "mongoose";

const scoutNoteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    eliteId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    playerName: {
      type: String,
      default: "Unknown Player",
      trim: true,
      maxlength: 160,
    },

    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: 5000,
    },

    status: {
      type: String,
      enum: ["watch", "follow_up", "priority", "archived"],
      default: "watch",
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

scoutNoteSchema.index(
  { userId: 1, eliteId: 1 },
  { unique: true },
);

export default mongoose.models.ScoutNote ||
  mongoose.model("ScoutNote", scoutNoteSchema);