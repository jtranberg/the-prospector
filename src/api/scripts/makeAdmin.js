/* eslint-disable no-undef */
import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import getUserModel from "../models/User.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: path.join(__dirname, "../.env"),
});

async function makeAdmin() {
  const authConnection = await mongoose
    .createConnection(process.env.MONGODB_AUTH_URI)
    .asPromise();

  const User = getUserModel(authConnection);

  const email = process.argv[2];

  if (!email) {
    console.log("Usage: node scripts/makeAdmin.js user@example.com");
    process.exit(1);
  }

  const user = await User.findOne({ email });

  if (!user) {
    console.log("User not found.");
    process.exit(1);
  }

  user.platformRole = "ADMIN";
  await user.save();

  console.log(`✅ ${email} promoted to ADMIN`);

  await authConnection.close();
  process.exit(0);
}

makeAdmin().catch((err) => {
  console.error(err);
  process.exit(1);
});