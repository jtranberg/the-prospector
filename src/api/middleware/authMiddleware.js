/* eslint-disable no-undef */

import jwt from "jsonwebtoken";

import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";

import { getAuthConnection } from "../db/authDb.js";

function getModels() {
  const authDb = getAuthConnection();

  return {
    User: getUserModel(authDb),
    Workspace: getWorkspaceModel(authDb),
  };
}

export async function requireAuth(req, res, next) {
  try {
    const { User, Workspace } = getModels();

    const authHeader = req.headers.authorization || "";

    if (!authHeader.startsWith("Bearer ")) {
      console.log("AUTH HEADER:", req.headers.authorization);
      console.log("AUTH ERROR:", error?.message);
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    const token = authHeader.replace("Bearer ", "").trim();

    if (!token) {
      return res.status(401).json({
        error: "Authentication token missing",
      });
    }

    if (!process.env.JWT_AUTH_SECRET) {
      throw new Error("JWT_AUTH_SECRET is missing from environment variables");
    }

    const decoded = jwt.verify(token, process.env.JWT_AUTH_SECRET);

    const user = await User.findById(decoded.userId).select(
      "_id name email avatarUrl workspaceId platformRole isActive",
    );

    if (!user || !user.isActive) {
      return res.status(401).json({
        error: "Invalid or inactive user",
      });
    }

    const workspace = await Workspace.findById(user.workspaceId);

    if (!workspace || !workspace.isActive) {
      return res.status(401).json({
        error: "Invalid or inactive workspace",
      });
    }

    const member = workspace.members.find(
      (item) => item.userId.toString() === user._id.toString(),
    );

    if (!member || member.status !== "ACTIVE") {
      return res.status(403).json({
        error: "Workspace access denied",
      });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl || "",
      workspaceId: workspace._id.toString(),
      workspaceName: workspace.name,
      workspaceType: workspace.workspaceType,
      workspaceRole: member.role,
      platformRole: user.platformRole,
    };

    next();
  } catch (error) {
    console.error("Auth middleware error:", error.message);

    return res.status(401).json({
      error: "Invalid or expired authentication token",
    });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    if (!allowedRoles.includes(req.user.workspaceRole)) {
      return res.status(403).json({
        error: "Insufficient permissions",
      });
    }

    next();
  };
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: "Authentication required",
    });
  }

  if (req.user.platformRole !== "ADMIN") {
    return res.status(403).json({
      error: "Admin access required",
    });
  }

  next();
}
