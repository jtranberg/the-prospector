import mongoose from "mongoose";

const schema = new mongoose.Schema({
  inviterId: { type: String, required: true, index: true },
  inviterName: { type: String, required: true },
  inviterRole: { type: String, required: true },
  recipientRole: { type: String, enum: ["SCOUT", "PLAYER", "FAMILY", "MEDIA", "FAN", "YOUTH_PLAYER"] },
  guardianRecipient: Boolean,
  playerName: { type: String, required: true },
  playerKey: { type: String, required: true },
  recipientEmail: { type: String, required: true },
  tokenHash: { type: String, required: true, unique: true },
  status: { type: String, enum: ["sending", "sent", "failed", "accepted"], default: "sending", index: true },
  creditRequested: { type: Boolean, default: false },
  expiresAt: { type: Date, required: true },
  // Unaccepted records automatically expire after the delivery/recovery window.
  purgeAt: Date,
  sentAt: Date,
  acceptedAt: Date,
  acceptedBy: String,
  creditConsent: { type: Boolean, default: false },
  claimConsent: {
    capacity: String, dateOfBirth: String, shareCard: Boolean, consentedAt: Date,
  },
  profileRequested: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ inviterId: 1, recipientEmail: 1, playerKey: 1 }, { unique: true });
schema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });
// Accepted provenance is retained for verified claims and consent withdrawal.
export default mongoose.models.PlayerInvitation || mongoose.model("PlayerInvitation", schema);

const quotaSchema = new mongoose.Schema({
  _id: String,
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
}, { versionKey: false });
quotaSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const InvitationQuota = mongoose.models.InvitationQuota || mongoose.model("InvitationQuota", quotaSchema);
