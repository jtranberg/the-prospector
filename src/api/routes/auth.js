/* eslint-disable no-undef */
import express from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { Resend } from "resend";

import getUserModel from "../models/User.js";
import getWorkspaceModel from "../models/Workspace.js";
import { createAuthToken } from "../lib/authTokens.js";
import { analyticsMembershipType } from "../lib/analyticsMembership.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { getAuthConnection } from "../db/authDb.js";
import { removeNetworkFollowsForUser } from "../db/networkDb.js";
import getUserActivityModel from "../models/UserActivity.js";
import PlayerInvitation, { InvitationQuota } from "../models/PlayerInvitation.js";
import PlayerClaim from "../models/PlayerClaim.js";
import Prospect from "../models/Prospect.js";

const router = express.Router();

// Supported workspace experiences.
// Keep this list synchronized with the frontend registration page.
const ALLOWED_WORKSPACE_TYPES = [
  "SCOUT",
  "PLAYER",
  "FAMILY",
  "MEDIA",
  // "TEAM",
  "FAN",
  // "AGENCY",
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MINIMUM_PASSWORD_LENGTH = 8;
const MAXIMUM_PASSWORD_LENGTH = 128;
const MAXIMUM_EMAIL_LENGTH = 254;
const MAXIMUM_NAME_LENGTH = 80;
const MAXIMUM_WORKSPACE_NAME_LENGTH = 100;

const COMMON_EMAIL_SUFFIXES = ["com", "net", "org", "ca", "co", "io"];

function hasDuplicatedEmailSuffix(email) {
  const domain = String(email).split("@")[1] || "";

  return COMMON_EMAIL_SUFFIXES.some((suffix) =>
    domain.endsWith(`.${suffix}${suffix}`),
  );
}

async function sendPasswordResetEmail({ to, resetUrl }) {
  // Tests validate the reset-token flow without sending a real email.
  if (process.env.NODE_ENV === "test") {
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is missing");
  }

  const resend = new Resend(apiKey);

  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: [to],
    subject: "Reset your Prospector password",
    text: `Reset your password: ${resetUrl}\n\nThis link expires in 30 minutes.`,
    html: `
      <p>You requested a password reset for The Prospector.</p>
      <p><a href="${resetUrl}">Reset your password</a></p>
      <p>This link expires in 30 minutes. If you did not request it, you can ignore this email.</p>
    `,
  });

  if (error) {
    throw new Error(error.message || "Email delivery failed");
  }

  return data;
}
function getDefaultWorkspaceName(name, workspaceType) {
  const ownerName = name || "My";

  switch (workspaceType) {
    case "PLAYER":
      return `${ownerName}'s Career`;
    case "FAMILY":
      return `${ownerName}'s Family Hub`;
    case "MEDIA":
      return `${ownerName}'s Media Desk`;
    case "TEAM":
      return `${ownerName}'s Team HQ`;
    case "FAN":
      return `${ownerName}'s Fan Hub`;
    case "SCOUT":
    default:
      return `${ownerName}'s Prospector`;
  }
}

function getPlanFromWorkspaceType(workspaceType) {
  switch (workspaceType) {
    case "PLAYER":
      return "player";
    case "FAMILY":
      return "family";
    case "MEDIA":
      return "media";
    case "TEAM":
      return "team";
    case "FAN":
      return "fan";
    case "SCOUT":
    default:
      return "scout";
  }
}

function getModels() {
  const authDb = getAuthConnection();

  return {
    User: getUserModel(authDb),
    Workspace: getWorkspaceModel(authDb),
  };
}

function createSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function cleanUrl(value) {
  const url = String(value || "").trim();

  if (!url) return "";

  try {
    const parsed = new URL(url);

    if (!["http:", "https:"].includes(parsed.protocol)) {
      return "";
    }

    return parsed.toString();
  } catch {
    return "";
  }
}

function cleanHexColor(value, fallback) {
  const color = String(value || "").trim();

  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : fallback;
}

function sanitizeBranding(branding = {}) {
  return {
    logoUrl: cleanUrl(branding.logoUrl),
    heroImageUrl: cleanUrl(branding.heroImageUrl),
    primaryColor: cleanHexColor(branding.primaryColor, "#5cc489"),
    secondaryColor: cleanHexColor(branding.secondaryColor, "#101827"),
    tagline: String(branding.tagline || "")
      .trim()
      .slice(0, 120),
    website: cleanUrl(branding.website),
  };
}

function sanitizeSettings(settings = {}) {
  return {
    allowSharedWatchlists: Boolean(settings.allowSharedWatchlists),
    allowCardExports: Boolean(settings.allowCardExports),
    allowMediaUploads: Boolean(settings.allowMediaUploads),
    allowProspectEnrichment: Boolean(settings.allowProspectEnrichment),
    allowAIReports: Boolean(settings.allowAIReports),
    allowExports: Boolean(settings.allowExports),
    allowAPI: Boolean(settings.allowAPI),
  };
}

function getSafeWorkspace(workspace) {
  if (!workspace) return null;

  return {
    id: workspace._id.toString(),
    name: workspace.name,
    slug: workspace.slug,
    workspaceType: workspace.workspaceType,
    plan: workspace.plan,
    branding: workspace.branding,
    settings: workspace.settings,
  };
}

function getSafeUser(user, workspace = null) {
  let workspaceRole = "";

  if (workspace && Array.isArray(workspace.members)) {
    const membership = workspace.members.find((member) => {
      return member.userId && member.userId.toString() === user._id.toString();
    });

    workspaceRole = membership ? membership.role : "MEMBER";
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl || "",

    workspaceId: user.workspaceId ? user.workspaceId.toString() : "",

    workspaceName: workspace ? workspace.name : "",
    workspaceType: workspace ? workspace.workspaceType : "",
    workspaceRole,

    platformRole: user.platformRole,
    plan: user.plan,
    subscriptionStatus: user.subscriptionStatus,
    lifetimeAccess: user.lifetimeAccess,
    analyticsMembershipType: analyticsMembershipType(user),
    mustChangePassword: user.mustChangePassword,

    mediaCertId: user.mediaCertId || "",
    mediaCertificationStatus: user.mediaCertificationStatus || "not_requested",
    mediaCertificationRequestedAt: user.mediaCertificationRequestedAt || null,
    mediaCertificationApprovedAt: user.mediaCertificationApprovedAt || null,
    mediaCertificationRejectedAt: user.mediaCertificationRejectedAt || null,

    workspace: getSafeWorkspace(workspace),
  };
}

function hashResetToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

const SIGNUP_HOSTNAMES = new Set([
  "unitedsportsprospects.com",
  "www.unitedsportsprospects.com",
]);

async function verifySignupChallenge(token) {
  if (typeof token !== "string" || !token.trim() || token.length > 2048) {
    return false;
  }

  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) throw new Error("TURNSTILE_SECRET_KEY is missing");

  const response = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    },
  );

  if (!response.ok) throw new Error("Turnstile verification failed");

  const result = await response.json();
  const errors = result["error-codes"] || [];
  if (
    errors.includes("internal-error") ||
    errors.includes("invalid-input-secret") ||
    errors.includes("missing-input-secret")
  ) {
    throw new Error("Turnstile verification unavailable");
  }

  return (
    result.success === true &&
    SIGNUP_HOSTNAMES.has(result.hostname) &&
    result.action === "register"
  );
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, workspaceName, workspaceType, turnstileToken } =
      req.body || {};

    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();
    const cleanName = String(name || "").trim();
    const cleanWorkspaceType = String(workspaceType || "")
      .trim()
      .toUpperCase();
    const cleanWorkspaceName = String(workspaceName || "").trim();

    if (!cleanName) {
      return res.status(400).json({
        error: "Name is required.",
      });
    }

    if (cleanName.length > MAXIMUM_NAME_LENGTH) {
      return res.status(400).json({
        error: `Name must be ${MAXIMUM_NAME_LENGTH} characters or fewer.`,
      });
    }

    if (!cleanEmail) {
      return res.status(400).json({
        error: "Email is required.",
      });
    }

    if (
      cleanEmail.length > MAXIMUM_EMAIL_LENGTH ||
      !EMAIL_PATTERN.test(cleanEmail) ||
      hasDuplicatedEmailSuffix(cleanEmail)
    ) {
      return res.status(400).json({
        error:
          "Please check your email address. The domain ending may have been entered twice.",
      });
    }

    if (typeof password !== "string" || !password) {
      return res.status(400).json({
        error: "Password is required.",
      });
    }

    if (password.length < MINIMUM_PASSWORD_LENGTH) {
      return res.status(400).json({
        error: `Password must be at least ${MINIMUM_PASSWORD_LENGTH} characters.`,
      });
    }

    if (password.length > MAXIMUM_PASSWORD_LENGTH) {
      return res.status(400).json({
        error: `Password must be ${MAXIMUM_PASSWORD_LENGTH} characters or fewer.`,
      });
    }

    if (!ALLOWED_WORKSPACE_TYPES.includes(cleanWorkspaceType)) {
      return res.status(400).json({
        error: "Choose a valid account type.",
      });
    }

    if (cleanWorkspaceName.length > MAXIMUM_WORKSPACE_NAME_LENGTH) {
      return res.status(400).json({
        error: `Workspace name must be ${MAXIMUM_WORKSPACE_NAME_LENGTH} characters or fewer.`,
      });
    }

    let verified;
    try {
      verified = await verifySignupChallenge(turnstileToken);
    } catch {
      return res.status(503).json({
        error: "Signup verification is temporarily unavailable. Please try again.",
      });
    }

    if (!verified) {
      return res.status(400).json({
        error: "Complete the signup verification and try again.",
      });
    }

    const { User, Workspace } = getModels();
    const resolvedWorkspaceName =
      cleanWorkspaceName ||
      getDefaultWorkspaceName(cleanName, cleanWorkspaceType);

    const existingUser = await User.findOne({ email: cleanEmail });

    if (existingUser) {
      return res.status(409).json({
        error: "An account already exists for that email.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const baseSlug =
      createSlug(resolvedWorkspaceName) || "prospector-workspace";
    let slug = baseSlug;
    let suffix = 2;

    while (await Workspace.findOne({ slug })) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const userId = new User()._id;

    const workspacePlan = cleanWorkspaceType === "TEAM" ? "TEAM" : "SCOUT";

    const workspace = await Workspace.create({
      name: resolvedWorkspaceName,
      slug,
      ownerId: userId,
      workspaceType: cleanWorkspaceType,
      plan: workspacePlan,
      members: [
        {
          userId,
          role: "OWNER",
          status: "ACTIVE",
        },
      ],
    });

    const initialPlan = getPlanFromWorkspaceType(cleanWorkspaceType);

    const user = await User.create({
      _id: userId,
      name: cleanName,
      email: cleanEmail,
      workspaceId: workspace._id,
      passwordHash,
      platformRole: "USER",
      plan: initialPlan,
      subscriptionStatus: "inactive",
      lifetimeAccess: false,
    });

    const token = createAuthToken(user);

    return res.status(201).json({
      user: getSafeUser(user, workspace),
      token,
    });
  } catch (error) {
    console.error("Register error:", error);

    if (
      error?.code === 11000 &&
      (error?.keyPattern?.email || error?.keyValue?.email)
    ) {
      return res.status(409).json({
        error: "An account already exists for that email.",
      });
    }

    return res.status(500).json({
      error: "Registration is temporarily unavailable.",
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { User, Workspace } = getModels();

    const { email, password } = req.body;
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({
        error: "Email and password are required",
      });
    }

    const user = await User.findOne({ email: cleanEmail }).select(
      "+passwordHash",
    );

    if (!user) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    if (!user.isActive || ["suspended", "banned", "removed"].includes(user.moderationStatus)) {
      const locked = ["suspended", "banned", "removed"].includes(user.moderationStatus);
      return res.status(locked ? 403 : 401).json({
        error: locked ? "Account access is locked. Contact Prospector support." : "Invalid email or password",
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const workspace = await Workspace.findById(user.workspaceId);
    const token = createAuthToken(user);

    return res.json({
      user: getSafeUser(user, workspace),
      token,
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      error: "Login failed",
    });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const { User, Workspace } = getModels();

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        error: "User not found",
      });
    }

    const workspace = await Workspace.findById(user.workspaceId);

    return res.json({
      user: getSafeUser(user, workspace),
    });
  } catch (error) {
    console.error("Current user error:", error);

    return res.status(500).json({
      error: "Unable to load current user",
    });
  }
});

router.patch("/workspace", requireAuth, async (req, res) => {
  try {
    const { Workspace } = getModels();

    if (req.user.workspaceRole !== "OWNER") {
      return res.status(403).json({
        error: "Insufficient permissions",
      });
    }

    const { name, workspaceType, branding, settings } = req.body;

    const update = {};

    if (name !== undefined) {
      const cleanName = String(name || "").trim();

      if (!cleanName) {
        return res.status(400).json({
          error: "Workspace name is required",
        });
      }

      if (cleanName.length > 100) {
        return res.status(400).json({
          error: "Workspace name must be 100 characters or less",
        });
      }

      update.name = cleanName;
    }

    if (workspaceType !== undefined) {
      const cleanWorkspaceType = String(workspaceType || "")
        .trim()
        .toUpperCase();

      if (!ALLOWED_WORKSPACE_TYPES.includes(cleanWorkspaceType)) {
        return res.status(400).json({
          error: "Invalid workspace type",
        });
      }

      update.workspaceType = cleanWorkspaceType;
    }

    if (branding !== undefined) {
      if (
        !branding ||
        typeof branding !== "object" ||
        Array.isArray(branding)
      ) {
        return res.status(400).json({
          error: "Invalid branding settings",
        });
      }

      update.branding = sanitizeBranding(branding);
    }

    if (settings !== undefined) {
      if (
        !settings ||
        typeof settings !== "object" ||
        Array.isArray(settings)
      ) {
        return res.status(400).json({
          error: "Invalid workspace settings",
        });
      }

      update.settings = sanitizeSettings(settings);
    }

    const workspace = await Workspace.findByIdAndUpdate(
      req.user.workspaceId,
      update,
      {
        returnDocument: "after",
        runValidators: true,
      },
    );

    if (!workspace) {
      return res.status(404).json({
        error: "Workspace not found",
      });
    }

    return res.json({
      ok: true,
      workspace: getSafeWorkspace(workspace),
    });
  } catch (error) {
    console.error("Update workspace error:", error);

    return res.status(500).json({
      error: "Could not update workspace settings",
    });
  }
});

router.post("/change-password", requireAuth, async (req, res) => {
  try {
    const { User } = getModels();

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        error: "Current password and new password are required",
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        error: "New password must be at least 8 characters",
      });
    }

    const user = await User.findById(req.user.id).select("+passwordHash");

    if (!user || !user.isActive) {
      return res.status(401).json({
        error: "User not found",
      });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );

    if (!passwordMatches) {
      return res.status(401).json({
        error: "Current password is incorrect",
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.passwordChangedAt = new Date();
    user.mustChangePassword = false;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.$inc("tokenVersion", 1);

    await user.save();

    return res.json({
      ok: true,
      message: "Password updated successfully",
    });
  } catch (error) {
    console.error("Change password error:", error);

    return res.status(500).json({
      error: "Could not change password",
    });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const { User } = getModels();

    const { email } = req.body;
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();

    if (!cleanEmail) {
      return res.status(400).json({
        error: "Email is required",
      });
    }

    const user = await User.findOne({ email: cleanEmail });

    if (!user || !user.isActive) {
      return res.json({
        ok: true,
        message:
          "If an account exists for that email, password reset instructions have been sent.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = hashResetToken(resetToken);

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 1000 * 60 * 30);

    await user.save();

    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

    const resetUrl = `${clientUrl}/reset-password?token=${resetToken}`;

    // Keep the reset link available during local development,
    // but prevent sensitive tokens from appearing in test output.
    try {
      await sendPasswordResetEmail({
        to: user.email,
        resetUrl,
      });
    } catch (error) {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save();

      console.error("Password-reset email delivery failed:", error);
    }

    return res.json({
      ok: true,
      message:
        "If an account exists for that email, password reset instructions have been sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(500).json({
      error: "Could not process password reset request",
    });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const { User } = getModels();

    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        error: "Reset token and new password are required",
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        error: "New password must be at least 8 characters",
      });
    }

    const hashedToken = hashResetToken(token);

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select("+passwordHash +resetPasswordToken +resetPasswordExpires");

    if (!user || !user.isActive) {
      return res.status(400).json({
        error: "Password reset link is invalid or has expired",
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.passwordChangedAt = new Date();
    user.mustChangePassword = false;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.$inc("tokenVersion", 1);

    await user.save();

    return res.json({
      ok: true,
      message: "Password reset successfully",
    });
  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      error: "Could not reset password",
    });
  }
});

router.delete("/delete-my-data", requireAuth, async (req, res) => {
  try {
    const { User } = getModels();

    const userId = req.user.id || req.user._id;

    const Activity = getUserActivityModel(getAuthConnection());

    await removeNetworkFollowsForUser(userId);
    await Activity.deleteMany({ userId });
    // Remove invitation contact data and consent-backed recognition on account deletion.
    const invitationFilter = { $or: [{ inviterId: String(userId) }, { recipientEmail: req.user.email.toLowerCase() }, { acceptedBy: String(userId) }] };
    const invitations = await PlayerInvitation.find(invitationFilter).select("_id").lean();
    const invitationIds = invitations.map(({ _id }) => _id);
    if (invitationIds.length) {
      await Prospect.updateMany({ genesisInvitationId: { $in: invitationIds } }, { $unset: { genesisInvitationId: 1, genesisContributorName: 1 } });
      await PlayerClaim.deleteMany({ invitationId: { $in: invitationIds }, userId, status: "pending" });
      await PlayerClaim.updateMany({ invitationId: { $in: invitationIds } }, { $unset: { invitationId: 1 } });
      await PlayerInvitation.deleteMany(invitationFilter);
    }
    await InvitationQuota.deleteMany({ _id: { $regex: "^" + String(userId) + ":" } });
    await User.findByIdAndDelete(userId);

    res.clearCookie("token");

    return res.json({
      ok: true,
      message: "Your private account data has been deleted.",
    });
  } catch (error) {
    console.error("Delete my data error:", error);

    return res.status(500).json({
      error: "Unable to delete account data right now.",
    });
  }
});

export default router;
