/* eslint-disable no-undef */
import jwt from "jsonwebtoken";

export function createAuthToken(user) {
  if (!process.env.JWT_AUTH_SECRET) {
    throw new Error(
      "JWT_AUTH_SECRET is missing from environment variables",
    );
  }

  return jwt.sign(
    {
      userId: user._id.toString(),
      email: user.email,
      platformRole: user.platformRole,
    },
    process.env.JWT_AUTH_SECRET,
    {
      
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    },
  );
}