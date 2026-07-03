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

    avatarUrl: { type: String, default: "" },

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
      enum: ["SUPER_ADMIN", "USER"],
      default: "USER",
    },

    emailVerified: { type: Boolean, default: false },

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

    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },

    resetPasswordToken: {
      type: String,
      default: null,
      select: false,
    },

    resetPasswordExpires: {
      type: Date,
      default: null,
      select: false,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true },
);

export default function getUserModel(connection) {
  return (
    connection.models.User ||
    connection.model("User", userSchema)
  );
}