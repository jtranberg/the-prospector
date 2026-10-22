import mongoose from "mongoose";
import { ACTIVITY_EVENTS } from "../../lib/activityEvents.js";

const userActivitySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    index: true,
  },

  eventId: {
    type: String,
    required: true,
    maxlength: 36,
  },

  eventName: {
    type: String,
    enum: ACTIVITY_EVENTS,
    required: true,
  },

  consentVersion: {
    type: String,
    required: true,
  },

  duringTrial: {
    type: Boolean,
    required: true,
  },

  recordedAt: {
    type: Date,
    default: Date.now,
    required: true,
  },
});

// Prevent duplicate records when an event is retried.
userActivitySchema.index(
  { userId: 1, eventId: 1 },
  { unique: true },
);

// Support account activity queries.
userActivitySchema.index({
  userId: 1,
  recordedAt: -1,
});

// Automatically expire detailed activity after 180 days.
userActivitySchema.index(
  { recordedAt: 1 },
  { expireAfterSeconds: 180 * 24 * 60 * 60 },
);

export default function getUserActivityModel(connection) {
  return (
    connection.models.UserActivity ||
    connection.model("UserActivity", userActivitySchema)
  );
}