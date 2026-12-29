/* eslint-disable no-undef */

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import helmet from "helmet";

import prospectsRoutes from "./routes/prospects.js";
import authRoutes from "./routes/auth.js";
import playerProfileRoutes from "./routes/playerProfiles.js";
import playerClaimsRoutes from "./routes/playerClaims.js";
import playerInvitationRoutes from "./routes/playerInvitations.js";
import { setAuthConnection } from "./db/authDb.js";
import { connectNetworkDatabase, networkStatus } from "./db/networkDb.js";
import networkRoutes from "./routes/network.js";
import assistantRoutes from "./routes/assistant.js";

import billingRoutes from "./routes/billing.js";
import billingWebhookRoutes from "./routes/billingWebhook.js";
import adminUsersRoutes from "./routes/adminUsers.js";
import adminFounderRoutes from "./routes/admin/founders.js";
import mediaCertificationRoutes from "./routes/mediaCertificationRoutes.js";
import scoutNotesRoutes from "./routes/scoutNotesRoutes.js";
import activityRoutes from "./routes/activity.js";
import trialAnalyticsRoutes from "./routes/trialAnalytics.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load the API's src/api/.env file, regardless of the launch directory.
dotenv.config({
  path: path.join(__dirname, ".env"),
});

const app = express();
app.set("trust proxy", 1);

const PORT = process.env.PORT || 5050;

// Allow the local frontend and approved production origins.
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "https://the-prospector.netlify.app",
  "https://unitedsportsprospects.com",
  "https://www.unitedsportsprospects.com",
  "https://the-observation-lounge.netlify.app",
].map((origin) => origin.replace(/\/+$/, ""));

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }),
);

app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin?.replace(/\/+$/, "");

      if (!normalizedOrigin || allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked origin: ${normalizedOrigin}`));
    },
    credentials: true,
  }),
);

// Stripe needs the original request body to verify webhook signatures.
// Register this route before express.json() transforms the body.

app.use("/api/billing/webhook", billingWebhookRoutes);
// The invitation photo is bounded separately; other APIs retain their existing JSON limit.
app.use("/api/player-invitations", express.json({ limit: "400kb" }), playerInvitationRoutes);
app.use(express.json());

app.use("/api/activity", activityRoutes);
app.use("/api/admin/trial-analytics", trialAnalyticsRoutes);

// Report whether the main Prospector database is connected.
app.get("/api/health", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  const health = {
    ok: databaseConnected,
    service: "The Prospector API",
    environment: process.env.NODE_ENV || "development",
    database: databaseConnected ? "Connected" : "Disconnected",
    networkDatabase: networkStatus(),
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };

  res.status(databaseConnected ? 200 : 503).json(health);
});

// API routes.
app.use("/api/auth", authRoutes);
app.use("/api/prospects", prospectsRoutes);
app.use("/api/network", networkRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/player-profiles", playerProfileRoutes);
app.use("/api/player-claims", playerClaimsRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/admin", adminUsersRoutes);
app.use("/api/admin/founders", adminFounderRoutes);
app.use("/api/media-certifications", mediaCertificationRoutes);
app.use("/api/scout-notes", scoutNotesRoutes);

async function startServer() {
  try {
    // Connect to the main Prospector database first.
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Prospector MongoDB connected");

    // Connect separately to the authentication/workspace database.
    const authConnection = await mongoose
      .createConnection(process.env.MONGODB_AUTH_URI)
      .asPromise();

    setAuthConnection(authConnection);
    console.log("✅ Auth MongoDB connected");

    // Network is optional and isolated from the core athlete/auth services.
    await connectNetworkDatabase(process.env.MONGODB_NETWORK_URI);
    console.log("Prospector Network database:", networkStatus());

    // Start accepting requests after core databases and optional network initialization.
    app.listen(PORT, () => {
      console.log(`🚀 The Prospector API running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("❌ MongoDB connection failed");
    console.error(error);
    process.exit(1);
  }
}

function bytesToMB(bytes) {
  return Math.round((bytes / 1024 / 1024) * 100) / 100;
}

// Print periodic memory readings while the API is running.
setInterval(() => {
  const memory = process.memoryUsage();

  console.log("📊 Memory:", {
    rssMB: bytesToMB(memory.rss),
    heapUsedMB: bytesToMB(memory.heapUsed),
    heapTotalMB: bytesToMB(memory.heapTotal),
    externalMB: bytesToMB(memory.external),
    arrayBuffersMB: bytesToMB(memory.arrayBuffers),
    uptimeMinutes: Math.round(process.uptime() / 60),
  });
}, 30_000);

startServer();
