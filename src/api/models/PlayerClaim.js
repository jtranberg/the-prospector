import mongoose from "mongoose";

const playerClaimSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    invitationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PlayerInvitation",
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

    profileData: {
  jerseyNumber: { type: String, default: "" },
  dateOfBirth: { type: String, default: "" },
  nationality: { type: String, default: "" },
  placeOfBirth: { type: String, default: "" },
  position: { type: String, default: "" },
  shoots: { type: String, default: "" },
  catches: { type: String, default: "" },
  height: { type: String, default: "" },
  weight: { type: String, default: "" },
  team: { type: String, default: "" },
  league: { type: String, default: "" },
  school: { type: String, default: "" },
  graduationYear: { type: String, default: "" },
  imageUrl: { type: String, default: "" },
  videoUrl: { type: String, default: "" },
  coachName: { type: String, default: "" },
  bio: { type: String, default: "" },
},

    consent: {
      capacity: { type: String, enum: ["adult_player", "parent_guardian"] },
      dateOfBirth: String,
      shareCard: { type: Boolean, default: false },
      consentedAt: Date,
    },
    authorityVerification: {
      verifiedAt: Date,
      verifiedBy: mongoose.Schema.Types.ObjectId,
      reference: String,
      sharingVerified: Boolean,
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

playerClaimSchema.index({ invitationId: 1 }, { unique: true, sparse: true });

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
