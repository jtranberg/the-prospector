import mongoose from "mongoose";

const networkFollowSchema = new mongoose.Schema({
  athleteId: { type: String, required: true, match: /^\d{1,20}$/ },
  actorId: { type: String, required: true, match: /^[a-f0-9]{24}$/i, index: true },
}, {
  timestamps: { createdAt: true, updatedAt: false },
  versionKey: false,
  collection: "network_follows",
});

networkFollowSchema.index({ athleteId: 1, actorId: 1 }, { unique: true });

export default function getNetworkFollowModel(connection) {
  return connection.models.NetworkFollow || connection.model("NetworkFollow", networkFollowSchema);
}
