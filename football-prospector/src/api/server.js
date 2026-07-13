/* eslint-disable no-undef */
import "dotenv/config";

import cors from "cors";
import express from "express";

import { connectFootballDatabase } from "./config/db.js";
import footballProspectRoutes from "./routes/footballProspects.js";

const app = express();

const PORT = Number(process.env.PORT || 5051);

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://localhost:5174",
    ],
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