/**
 * ------------------------------------------------------------------
 * Observation Lounge
 * Health Service
 * ------------------------------------------------------------------
 *
 * Performs a health check against the Prospector API and returns a
 * normalized health object used throughout the Observation Lounge.
 *
 * Responsibilities:
 * - Measure API response time
 * - Detect offline/timeouts
 * - Normalize different backend health formats
 * - Return a consistent object for the UI
 *
 * Future:
 * - Support multiple applications (Fan7, Syndicator, Snowman, etc.)
 * - Add latency history
 * - Add SSL / DNS / CDN health
 * - Add authentication for protected health endpoints
 * ------------------------------------------------------------------
 */

// Base URL for the monitored Prospector API.
// Uses the environment variable when available, otherwise defaults
// to the local development server.
const PROSPECTOR_API_URL =
  import.meta.env.VITE_PROSPECTOR_API_URL ||
  "http://localhost:5050";

/**
 * Performs a single health check against the Prospector API.
 *
 * Returns a normalized health object regardless of whether the
 * request succeeds or fails.
 */
export async function fetchProspectorHealth() {

  // Abort requests that exceed the timeout.
  const controller = new AbortController();

  // Maximum amount of time we'll wait for a response.
  const timeout = setTimeout(() => controller.abort(), 8000);

  // Used to calculate total request latency.
  const startedAt = performance.now();

  try {

    //--------------------------------------------------------------
    // Request health information from the API
    //--------------------------------------------------------------
    const response = await fetch(
      `${PROSPECTOR_API_URL}/api/health`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
        signal: controller.signal,
      }
    );

    //--------------------------------------------------------------
    // Calculate total response time
    //--------------------------------------------------------------
    const responseTime = Math.round(
      performance.now() - startedAt
    );

    //--------------------------------------------------------------
    // Treat non-success HTTP codes as failures
    //--------------------------------------------------------------
    if (!response.ok) {
      throw new Error(
        `Health check returned ${response.status}`
      );
    }

    //--------------------------------------------------------------
    // Parse JSON payload
    //--------------------------------------------------------------
    const data = await response.json();

    //--------------------------------------------------------------
    // Normalize response for Observation Lounge
    //--------------------------------------------------------------
    return {

      // Application information
      name: "Prospector",

      // Healthy | Degraded
      status:
        data.ok === false
          ? "Degraded"
          : "Healthy",

      // Measured locally by the Observation Lounge
      responseTime,

      // Backend information
      service:
        data.service ||
        "The Prospector API",

      environment:
        data.environment ||
        "Unknown",

      version:
        data.version ||
        "Unknown",

      database:
        data.database ||
        data.mongo ||
        data.db ||
        "Connected",

      uptimeSeconds:
        data.uptimeSeconds ??
        null,

      // Time this health check completed
      checkedAt: new Date(),

      // Preserve the original payload for debugging
      raw: data,
    };

  } catch (error) {

    //--------------------------------------------------------------
    // API unavailable or timed out
    //--------------------------------------------------------------
    return {

      name: "Prospector",

      status: "Offline",

      responseTime: null,

      service: "The Prospector API",

      environment: "Unknown",

      version: "Unknown",

      database: "Unknown",

      uptimeSeconds: null,

      checkedAt: new Date(),

      error:
        error.name === "AbortError"
          ? "Health check timed out"
          : error.message,
    };

  } finally {

    //--------------------------------------------------------------
    // Always clear the timeout
    //--------------------------------------------------------------
    clearTimeout(timeout);
  }
}