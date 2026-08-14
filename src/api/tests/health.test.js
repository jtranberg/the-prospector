import request from "supertest";
import mongoose from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";

import app from "../app.js";

describe("Health check", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 200 when the database is connected", async () => {
    vi.spyOn(mongoose.connection, "readyState", "get").mockReturnValue(1);

    const response = await request(app)
      .get("/api/health")
      .expect(200);

    expect(response.body.ok).toBe(true);
    expect(response.body.service).toBe("The Prospector API");
    expect(response.body.database).toBe("Connected");
    expect(response.body.timestamp).toBeDefined();
  });

  it("returns 503 when the database is disconnected", async () => {
    vi.spyOn(mongoose.connection, "readyState", "get").mockReturnValue(0);

    const response = await request(app)
      .get("/api/health")
      .expect(503);

    expect(response.body.ok).toBe(false);
    expect(response.body.service).toBe("The Prospector API");
    expect(response.body.database).toBe("Disconnected");
    expect(response.body.timestamp).toBeDefined();
  });
});