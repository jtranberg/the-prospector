/* eslint-disable no-undef */
import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import PlayerClaim from "../models/PlayerClaim.js";
import Prospect from "../models/Prospect.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "../.env") });

const APPLY = process.argv.includes("--apply");
const TEST_EMAIL = "jayplayer3@test.com";

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);

  const claim = await PlayerClaim.findOne({
    contactEmail: TEST_EMAIL,
  }).lean();

  if (!claim) {
    throw new Error(`No claim found for ${TEST_EMAIL}.`);
  }

  const prospect = claim.prospectId
    ? await Prospect.findById(claim.prospectId).lean()
    : null;

  console.log(
    `\n=== ${APPLY ? "APPLYING" : "DRY RUN"} ORPHAN TEST CLAIM CLEANUP ===`,
  );

  console.table([
    {
      playerName: claim.playerName,
      email: claim.contactEmail,
      claimType: claim.claimType,
      claimStatus: claim.status,
      claimEliteId: claim.eliteId || "",
      prospectId: claim.prospectId ? String(claim.prospectId) : "",
      prospectName: prospect?.name || "",
      prospectEliteId: prospect?.eliteId || "",
    },
  ]);

  if (!APPLY) {
    console.log("\nDry run only. No data changed.");
    return;
  }

  if (
    claim.claimType !== "new_player_profile" ||
    claim.contactEmail !== TEST_EMAIL ||
    !claim.prospectId
  ) {
    throw new Error(
      "Refusing removal: this is not the expected Jay player3 test claim.",
    );
  }

  await Prospect.deleteOne({ _id: claim.prospectId });
  await PlayerClaim.deleteOne({ _id: claim._id });

  console.log("\n✅ Orphaned test claim and its test prospect removed.");
}

main()
  .catch((error) => {
    console.error("\nCleanup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });