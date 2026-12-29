/* eslint-disable no-undef */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import cors from "cors";
import express from "express";
import mongoose from "mongoose";

import { errorHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";

import adminUsersRoutes from "./routes/adminUsers.js";
import founderAdminRoutes from "./routes/admin/founders.js";
import authRoutes from "./routes/auth.js";
import playerInvitationRoutes from "./routes/playerInvitations.js";
import playerProfileRoutes from "./routes/playerProfiles.js";
import playerClaimsRoutes from "./routes/playerClaims.js";
import billingRoutes from "./routes/billing.js";
import prospectsRoutes from "./routes/prospects.js";
import networkRoutes from "./routes/network.js";
import assistantRoutes from "./routes/assistant.js";
import { networkStatus } from "./db/networkDb.js";
import activityRoutes from "./routes/activity.js";
import billingWebhookRoutes from "./routes/billingWebhook.js";
import trialAnalyticsRoutes from "./routes/trialAnalytics.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.join(__dirname, ".env"),
});

const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "https://the-prospector.netlify.app",
  "https://unitedsportsprospects.com",
  "https://www.unitedsportsprospects.com",
  "https://the-observation-lounge.netlify.app",
];

app.use(
  cors({
    origin(origin, callback) {
      /*
       * Allow requests without an Origin header, including
       * server-to-server health checks and command-line tools.
       */
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked origin: ${origin}`));
    },

    credentials: true,
  }),
);

app.use("/api/billing/webhook", billingWebhookRoutes);
app.use("/api/player-invitations", express.json({ limit: "400kb" }), playerInvitationRoutes);

app.use(
  express.json({
    limit: "1mb",
  }),
);

app.use(
  express.json({
    limit: "1mb",
  }),
);

/*
 * Register request logging before application routes so every
 * API request is recorded.
 */
app.use(requestLogger);

app.get("/api/health", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  res.status(databaseConnected ? 200 : 503).json({
    ok: databaseConnected,

    service: "The Prospector API",

    environment: process.env.NODE_ENV || "development",

    status: databaseConnected ? "healthy" : "degraded",

    database: databaseConnected ? "Connected" : "Disconnected",

    networkDatabase: networkStatus(),

    uptimeSeconds: Math.floor(process.uptime()),

    timestamp: new Date().toISOString(),
  });
});

app.use("/api/activity", activityRoutes);
app.use("/api/admin/trial-analytics", trialAnalyticsRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/player-claims", playerClaimsRoutes);
app.use("/api/player-profiles", playerProfileRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/prospects", prospectsRoutes);
app.use("/api/network", networkRoutes);
app.use("/api/assistant", assistantRoutes);
app.use("/api/admin/founders", founderAdminRoutes);
app.use("/api/admin", adminUsersRoutes);

/*
 * Error handling must remain last.
 */
app.use(errorHandler);

export default app;
