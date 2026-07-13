/* eslint-disable no-undef */
import "dotenv/config";

import cors from "cors";
import express from "express";

import { connectFootballDatabase } from "./config/db.js";
import footballProspectRoutes from "./routes/footballProspects.js";

const app = express();

const PORT = Number(process.env.PORT || 5051);

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "https://the-prospector-football.netlify.app",
  "https://unitedsportsprospects.com",
  "https://www.unitedsportsprospects.com",
];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error(`CORS blocked origin: ${origin}`),
      );
    },
    credentials: true,
  }),
);

app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    service: "football-prospector-api",
    sport: "american-football",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/football/prospects", footballProspectRoutes);

async function startServer() {
  try {
    await connectFootballDatabase();

    app.listen(PORT, () => {
      console.log(
        `🏈 Football Prospector API running on http://localhost:${PORT}`,
      );
    });
  } catch (error) {
    console.error("❌ Football API startup failed:", error.message);
    process.exit(1);
  }
}

startServer();