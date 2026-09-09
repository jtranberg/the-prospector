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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "../.env") });

const PROTECTED_EMAILS = new Set([
  "jtranberg@hotmail.ca",
  "dave.hall1289@gmail.com",
]);

function id(value) {
  return value ? String(value) : "";
}

async function auditLaunchCleanup() {
  authConnection = await mongoose
    .createConnection(process.env.MONGODB_AUTH_URI)
    .asPromise();

  await mongoose.connect(process.env.MONGODB_URI);

  const User = getUserModel(authConnection);
  const Workspace = getWorkspaceModel(authConnection);

  const users = await User.find({}).lean();
  const protectedUsers = users.filter(
    (user) =>
      PROTECTED_EMAILS.has(user.email) ||
      user.platformRole === "ADMIN" ||
      user.lifetimeAccess === true,
  );

  const removableUsers = users.filter(
    (user) => !protectedUsers.some((protectedUser) => id(protectedUser._id) === id(user._id)),
  );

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

  console.log("\n=== PROTECTED ACCOUNTS ===");
  console.table(
    protectedUsers.map((user) => ({
      name: user.name,
      email: user.email,
      role: user.platformRole,
      plan: user.plan,
      lifetimeAccess: user.lifetimeAccess,
    })),
  );

  console.log("\n=== TEST ACCOUNTS PROPOSED FOR REMOVAL ===");
  console.table(
    removableUsers.map((user) => ({
      name: user.name,
      email: user.email,
      role: user.platformRole,
      plan: user.plan,
      subscriptionStatus: user.subscriptionStatus,
      workspaceId: id(user.workspaceId),
    })),
  );

  console.log("\n=== RELATED DATA PROPOSED FOR REMOVAL ===");
  console.table([
    { collection: "Users", count: removableUsers.length },
    { collection: "Workspaces", count: removableWorkspaces.length },
    { collection: "PlayerClaims", count: claims.length },
    { collection: "PlayerProfiles", count: profiles.length },
    { collection: "ScoutNotes", count: notes.length },
    { collection: "Prospects", count: 0, note: "preserved" },
  ]);

  await authConnection.close();
  await mongoose.disconnect();
}

auditLaunchCleanup().catch((error) => {
  console.error("Audit failed:", error);
  process.exitCode = 1;
});