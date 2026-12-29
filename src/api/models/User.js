import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 80 },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    avatarUrl: {
      type: String,
      default: "",
    },

    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    platformRole: {
      type: String,
      enum: ["ADMIN", "USER"],
      default: "USER",
    },

    // ==========================
    // Subscription
    // ==========================

    plan: {
      type: String,
      enum: [
        "free",
        "scout",
        "player",
        "family",
        "fan",
        "media",
        "team",
        "founder",
      ],
      default: "free",
      index: true,
    },

    subscriptionStatus: {
      type: String,
      enum: [
        "inactive",
        "active",
        "past_due",
        "canceled",
        "unpaid",
        "incomplete",
        "incomplete_expired",
        "trialing",
        "paused",
      ],
      default: "inactive",
      index: true,
    },

    // Trial and payment history from verified Stripe events.
    // Missing dates remain unknown rather than being estimated.
    trialStartedAt: {
      type: Date,
      index: true,
    },

    trialEndsAt: {
      type: Date,
    },

    trialLifecycleEventAt: {
      type: Date,
    },

    firstPaidAt: {
      type: Date,
    },

    trialConvertedAt: {
      type: Date,
    },

    cancellationRequestedAt: {
      type: Date,
    },

    subscriptionCanceledAt: {
      type: Date,
    },

    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },

    subscriptionEndsAt: {
      type: Date,
      default: null,
    },

    lifetimeAccess: {
      type: Boolean,
      default: false,
    },

    stripeCustomerId: {
      type: String,
      default: null,
      index: true,
    },

    stripeSubscriptionId: {
      type: String,
      default: null,
      index: true,
    },

    subscriptionUpdatedAt: {
      type: Date,
      default: null,
    },

    // ==========================
    // Media Certification
    // ==========================

    mediaCertId: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
      index: true,
    },

    mediaCertificationStatus: {
      type: String,
      enum: ["not_requested", "pending", "approved", "rejected"],
      default: "not_requested",
      index: true,
    },

    mediaCertificationRequestedAt: {
      type: Date,
      default: null,
    },

    mediaCertificationApprovedAt: {
      type: Date,
      default: null,
    },

    mediaCertificationRejectedAt: {
      type: Date,
      default: null,
    },

    mediaCertificationApprovedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    mediaCertificationAdminNotes: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },

    // ==========================
    // Email Verification
    // ==========================

    emailVerified: {
      type: Boolean,
      default: false,
    },

    emailVerificationToken: {
      type: String,
      default: null,
      select: false,
    },

    emailVerificationExpires: {
      type: Date,
      default: null,
      select: false,
    },

    // ==========================
    // Password & Login
    // ==========================

    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },

    passwordChangedAt: {
      type: Date,
      default: null,
    },

    resetPasswordToken: {
      type: String,
      default: null,
      select: false,
    },

    mustChangePassword: {
      type: Boolean,
      default: false,
    },

    resetPasswordExpires: {
      type: Date,
      default: null,
      select: false,
    },

    // ==========================
    // Account Status
    // ==========================

    moderationStatus: {
      type: String,
      enum: ["active", "suspended", "banned", "removed"],
      default: "active",
      index: true,
    },

    // Append-only through guarded administrator updates. No credentials or
    // payment details are stored in these records.
    moderationHistory: [{
      _id: false,
      action: { type: String, required: true },
      reason: { type: String, required: true, maxlength: 500 },
      actorId: { type: mongoose.Schema.Types.ObjectId, required: true },
      at: { type: Date, required: true },
    }],

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

export default function getUserModel(connection) {
  return connection.models.User || connection.model("User", userSchema);
}
