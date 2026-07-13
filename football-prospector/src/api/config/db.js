/* eslint-disable no-undef */
import mongoose from "mongoose";

export async function connectFootballDatabase() {
  const mongoUri = process.env.FOOTBALL_MONGO_URI;

  if (!mongoUri) {
    throw new Error("FOOTBALL_MONGO_URI is missing from .env");
  }

  await mongoose.connect(mongoUri);

  console.log("✅ Football Prospector MongoDB connected");
}