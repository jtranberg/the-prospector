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

const PROTECTED_EMAILS = new Set([
  "jtranberg@hotmail.ca",
  "dave.hall1289@gmail.com",
]);

let authConnection;

function isProtected(user) {
  return (
    PROTECTED_EMAILS.has(user.email) ||
    user.platformRole === "ADMIN" ||
    user.lifetimeAccess === true
  );
}

async function main() {
  authConnection = await mongoose
    .createConnection(process.env.MONGODB_AUTH_URI)
    .asPromise();

  await mongoose.connect(process.env.MONGODB_URI);

  const User = getUserModel(authConnection);
  const Workspace = getWorkspaceModel(authConnection);

  const users = await User.find({}).lean();
  const protectedUsers = users.filter(isProtected);
  const removableUsers = users.filter((user) => !isProtected(user));
  const removableUserIds = removableUsers.map((user) => user._id);

  const removableWorkspaces = await Workspace.find({
    ownerId: { $in: removableUserIds },
  }).lean();

  const removableWorkspaceIds = removableWorkspaces.map(
    (workspace) => workspace._id,
  );

  const [claims, profiles, notes] = await Promise.all([
    PlayerClaim.find({ userId: { $in: removableUserIds } }).lean(),
    PlayerProfile.find({
      $or: [
        { ownerUserId: { $in: removableUserIds } },
        { workspaceId: { $in: removableWorkspaceIds } },
      ],
    }).lean(),
    ScoutNote.find({ userId: { $in: removableUserIds } }).lean(),
  ]);

  console.log(`\n=== ${APPLY ? "APPLYING" : "DRY RUN"} LAUNCH CLEANUP ===`);
  console.log("Stripe mode:", getStripeMode());

  if (APPLY && getStripeMode() !== "live") {
  throw new Error(
    "Refusing cleanup: run --apply only with Render's live Stripe environment.",
  );
}

  console.log("\nProtected accounts:");
  console.table(
    protectedUsers.map((user) => ({
      email: user.email,
      role: user.platformRole,
      plan: user.plan,
      lifetimeAccess: user.lifetimeAccess,
    })),
  );

  console.log("\nTest accounts to remove:", removableUsers.length);
  console.table(
    removableUsers.map((user) => ({
      email: user.email,
      plan: user.plan,
      status: user.subscriptionStatus,
      stripeSubscriptionId: user.stripeSubscriptionId || "",
    })),
  );

  console.table([
    { collection: "Users", count: removableUsers.length },
    { collection: "Workspaces", count: removableWorkspaces.length },
    { collection: "PlayerClaims", count: claims.length },
    { collection: "PlayerProfiles", count: profiles.length },
    { collection: "ScoutNotes", count: notes.length },
    { collection: "Prospects", count: 0, action: "PRESERVED" },
  ]);

  if (!APPLY) {
    console.log("\nDry run only. No Stripe or MongoDB data changed.");
    return;
  }

  const stripe = getStripe();

  for (const user of removableUsers) {
    if (!user.stripeSubscriptionId) continue;

  try {
  const subscription = await stripe.subscriptions.retrieve(
    user.stripeSubscriptionId,
  );

  const cancellableStatuses = new Set([
    "active",
    "trialing",
    "past_due",
    "unpaid",
    "incomplete",
  ]);

  if (!cancellableStatuses.has(subscription.status)) {
    console.log(
      `Skipped ${user.email}: Stripe subscription is already ${subscription.status}`,
    );
    continue;
  }

  await stripe.subscriptions.cancel(subscription.id);
  console.log(`Canceled Stripe subscription for ${user.email}`);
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

  await Promise.all([
    PlayerClaim.deleteMany({ userId: { $in: removableUserIds } }),
    PlayerProfile.deleteMany({
      $or: [
        { ownerUserId: { $in: removableUserIds } },
        { workspaceId: { $in: removableWorkspaceIds } },
      ],
    }),
    ScoutNote.deleteMany({ userId: { $in: removableUserIds } }),
  ]);

  await Workspace.updateMany(
    {
      ownerId: { $nin: removableUserIds },
      "members.userId": { $in: removableUserIds },
    },
    {
      $pull: {
        members: { userId: { $in: removableUserIds } },
      },
    },
  );

  await Workspace.deleteMany({ _id: { $in: removableWorkspaceIds } });
  await User.deleteMany({ _id: { $in: removableUserIds } });

  console.log("\n✅ Launch test data removed. Protected accounts preserved.");
}

main()
  .catch((error) => {
    console.error("\nCleanup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
  if (authConnection) {
    await authConnection.close();
  }

  await mongoose.disconnect();
});