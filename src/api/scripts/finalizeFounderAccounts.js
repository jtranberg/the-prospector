/* eslint-disable no-undef */
import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";
import PlayerClaim from "../models/PlayerClaim.js";
import PlayerProfile from "../models/PlayerProfile.js";
import ScoutNote from "../models/ScoutNote.js";
import { getStripe, getStripeMode } from "../config/stripeConfig.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "../.env") });

const APPLY = process.argv.includes("--apply");

const JAY_EMAIL = "jtranberg@hotmail.ca";
const DAVE_EMAIL = "dave.hall1289@gmail.com";

const RETIRE_EMAILS = [
  "jayadmin@test.com",
  "jayscout3@test.com",
];

let authConnection;

async function main() {
  authConnection = await mongoose
    .createConnection(process.env.MONGODB_AUTH_URI)
    .asPromise();

  await mongoose.connect(process.env.MONGODB_URI);

  const User = getUserModel(authConnection);
  const Workspace = getWorkspaceModel(authConnection);

  const [jay, dave, retiringUsers] = await Promise.all([
    User.findOne({ email: JAY_EMAIL }).lean(),
    User.findOne({ email: DAVE_EMAIL }).lean(),
    User.find({ email: { $in: RETIRE_EMAILS } }).lean(),
  ]);

  if (!jay || !dave) {
    throw new Error("Jay or Dave founder account was not found.");
  }

  if (retiringUsers.length !== RETIRE_EMAILS.length) {
    throw new Error("Expected both retired @test.com accounts to exist.");
  }

  const subscriptionUsers = retiringUsers.filter(
    (user) => user.stripeSubscriptionId,
  );

  const retiringIds = retiringUsers.map((user) => user._id);

  const retiringWorkspaces = await Workspace.find({
    ownerId: { $in: retiringIds },
  }).lean();

  const retiringWorkspaceIds = retiringWorkspaces.map(
    (workspace) => workspace._id,
  );

  const [claims, profiles, notes] = await Promise.all([
    PlayerClaim.find({ userId: { $in: retiringIds } }).lean(),
    PlayerProfile.find({
      $or: [
        { ownerUserId: { $in: retiringIds } },
        { workspaceId: { $in: retiringWorkspaceIds } },
      ],
    }).lean(),
    ScoutNote.find({ userId: { $in: retiringIds } }).lean(),
  ]);

  console.log(
    `\n=== ${APPLY ? "APPLYING" : "DRY RUN"} FOUNDER FINALIZATION ===`,
  );
  console.log("Stripe mode:", getStripeMode());

  console.table([
    {
      email: JAY_EMAIL,
      resultingRole: "ADMIN",
      resultingPlan: "founder",
      lifetimeAccess: true,
    },
    {
      email: DAVE_EMAIL,
      resultingRole: "USER",
      resultingPlan: "founder",
      lifetimeAccess: true,
    },
  ]);

  console.log("\nAccounts to retire:");
  console.table(
    retiringUsers.map((user) => ({
      email: user.email,
      stripeSubscriptionId: user.stripeSubscriptionId || "",
    })),
  );

  console.table([
    { collection: "Users", count: retiringUsers.length },
    { collection: "Workspaces", count: retiringWorkspaces.length },
    { collection: "PlayerClaims", count: claims.length },
    { collection: "PlayerProfiles", count: profiles.length },
    { collection: "ScoutNotes", count: notes.length },
  ]);

  if (!APPLY) {
    console.log("\nDry run only. No data changed.");
    return;
  }

  if (getStripeMode() !== "live") {
    throw new Error(
      "Refusing founder finalization: run --apply only with live Stripe.",
    );
  }

  const stripe = getStripe();

  for (const user of subscriptionUsers) {
    try {
      const subscription = await stripe.subscriptions.retrieve(
        user.stripeSubscriptionId,
      );

      if (subscription.status !== "canceled") {
        await stripe.subscriptions.cancel(subscription.id);
        console.log(`Canceled Stripe subscription for ${user.email}`);
      }
    } catch (error) {
      if (error?.code === "resource_missing") {
        console.log(
          `No live Stripe subscription found for ${user.email}; continuing.`,
        );
        continue;
      }

      throw error;
    }
  }

  await User.updateOne(
    { _id: jay._id },
    {
      $set: {
        platformRole: "ADMIN",
        plan: "founder",
        lifetimeAccess: true,
        subscriptionStatus: "inactive",
        cancelAtPeriodEnd: false,
        subscriptionEndsAt: null,
      },
    },
  );

  await User.updateOne(
    { _id: dave._id },
    {
      $set: {
        platformRole: "USER",
        plan: "founder",
        lifetimeAccess: true,
        subscriptionStatus: "inactive",
        cancelAtPeriodEnd: false,
        subscriptionEndsAt: null,
      },
    },
  );

  await Promise.all([
    PlayerClaim.deleteMany({ userId: { $in: retiringIds } }),
    PlayerProfile.deleteMany({
      $or: [
        { ownerUserId: { $in: retiringIds } },
        { workspaceId: { $in: retiringWorkspaceIds } },
      ],
    }),
    ScoutNote.deleteMany({ userId: { $in: retiringIds } }),
  ]);

  await Workspace.deleteMany({ _id: { $in: retiringWorkspaceIds } });
  await User.deleteMany({ _id: { $in: retiringIds } });

  console.log("\n✅ Jay and Dave are founders; obsolete test accounts removed.");
}

main()
  .catch((error) => {
    console.error("\nFounder finalization failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (authConnection) await authConnection.close();
    await mongoose.disconnect();
  });