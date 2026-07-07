import mongoose from "mongoose";

const playerClaimSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    prospectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Prospect",
      default: null,
      index: true,
    },

    eliteId: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },

    claimType: {
      type: String,
      enum: ["existing_prospect", "new_player_profile"],
      default: "existing_prospect",
      index: true,
    },

    playerName: {
      type: String,
      required: true,
      trim: true,
    },

    contactEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    verificationEmailSent: {
      type: Boolean,
      default: false,
    },

    verificationRequestedAt: {
      type: Date,
      default: Date.now,
    },

    verificationDocuments: [
      {
        type: String,
      },
    ],

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    adminNotes: {
      type: String,
      default: "",
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    approvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

playerClaimSchema.index(
  { prospectId: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "approved",
      prospectId: { $type: "objectId" },
    },
  },
);

export default mongoose.model("PlayerClaim", playerClaimSchema);
