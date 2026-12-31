import mongoose from "mongoose";
const schema = new mongoose.Schema({
  playerId: { type: String, required: true, index: true },
  content: { type: String, required: true },
  contributorUserId: { type: String, required: true },
  contributorName: String,
  opportunityId: String,
  purgeAt: Date,
  mediaEdition: { type: mongoose.Schema.Types.Mixed, default: undefined },
  kind: { type: String, enum: ["game", "media"], required: true },
  createdAt: { type: Date, default: Date.now },
  committed: { type: Boolean, default: false },
});
schema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });
schema.index({contributorUserId:1,playerId:1,createdAt:-1});
export default mongoose.models.PreservedPhoto || mongoose.model("PreservedPhoto", schema);
