import express from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { getAuthConnection } from "../../db/authDb.js";
import getUserModel from "../../models/User.js";
import getWorkspaceModel from "../../models/Workspace.js";
import { requireAuth } from "../../middleware/authMiddleware.js";

const router = express.Router();

function requireAdmin(req, res, next) {
  if (req.user?.platformRole !== "ADMIN") {
    return res.status(403).json({ error: "Admin access required." });
  }

  next();
}

function createTemporaryPassword() {
  return crypto.randomBytes(9).toString("base64url");
}

router.post("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name = "", email = "", workspaceName = "" } = req.body;

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (!cleanEmail) {
      return res.status(400).json({ error: "Email is required." });
    }

    const authConnection = getAuthConnection();
    const User = getUserModel(authConnection);
    const Workspace = getWorkspaceModel(authConnection);

    const existingUser = await User.findOne({ email: cleanEmail });

    if (existingUser) {
      return res.status(409).json({
        error: "A user with that email already exists.",
      });
    }

    const temporaryPassword = createTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    const placeholderWorkspaceId = new mongoose.Types.ObjectId();

    const founder = await User.create({
      name: cleanName,
      email: cleanEmail,
      workspaceId: placeholderWorkspaceId,
      passwordHash,
      platformRole: "USER",
      plan: "founder",
      subscriptionStatus: "active",
      lifetimeAccess: true,
      emailVerified: true,
      passwordChangedAt: null,
      isActive: true,
      mustChangePassword: true,
    });

    const workspace = await Workspace.create({
      name:
        workspaceName.trim() ||
        (cleanName ? `${cleanName}'s Prospector` : "Ambassador Prospector"),
      slug: `${cleanEmail.split("@")[0]}-${founder._id.toString().slice(-6)}`,
      ownerId: founder._id,
      plan: "SCOUT",
      workspaceType: "SCOUT",
      members: [
        {
          userId: founder._id,
          role: "OWNER",
          status: "ACTIVE",
        },
      ],
    });

    founder.workspaceId = workspace._id;
    await founder.save();

    res.status(201).json({
      message: "Ambassador account created.",
      founder: {
        id: founder._id,
        name: founder.name,
        email: founder.email,
        plan: founder.plan,
        subscriptionStatus: founder.subscriptionStatus,
        lifetimeAccess: founder.lifetimeAccess,
        workspaceId: founder.workspaceId,
      },
      temporaryPassword,
    });
  } catch (error) {
    console.error("Create Ambassador error:", error);
    res.status(500).json({ error: "Could not create Ambassador account." });
  }
});

export default router;