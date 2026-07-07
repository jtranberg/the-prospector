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


import { setAuthConnection } from "./db/authDb.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.join(__dirname, ".env"),
});

const app = express();
app.set("trust proxy", 1);

const PORT = process.env.PORT || 5050;

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://the-prospector.netlify.app",
    ],
  }),
);

app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "The Prospector API",
  });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/prospects", prospectsRoutes);
app.use("/api/player-profiles", playerProfileRoutes);
app.use("/api/player-claims", playerClaimsRoutes);

async function startServer() {
  try {
    // Main Prospector database
    await mongoose.connect(process.env.MONGODB_URI);

    // Authentication / Workspace database
    const authConnection = await mongoose
      .createConnection(process.env.MONGODB_AUTH_URI)
      .asPromise();

    setAuthConnection(authConnection);

    console.log("✅ Prospector MongoDB connected");
    console.log("✅ Auth MongoDB connected");

    app.listen(PORT, () => {
      console.log(
        `🚀 The Prospector API running on http://localhost:${PORT}`,
      );
    });
  } catch (error) {
    console.error("❌ MongoDB connection failed");
    console.error(error);
    process.exit(1);
  }
}

startServer();