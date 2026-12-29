// Do not print driver messages, stack traces, request data or database URLs.
export function leaderboardFailureDetails(metric, error, elapsedMs) {
  const code = Number.isSafeInteger(error?.code) ? error.code : null;
  const category = code === 50 ? "query_timeout"
    : error?.name === "MongoServerSelectionError" ? "server_selection"
    : ["MongoNetworkError", "MongoNetworkTimeoutError"].includes(error?.name) ? "network"
    : error?.name === "MongoServerError" ? "database"
    : "other";
  return { metric, category, code, elapsedMs: Math.max(0, Math.round(elapsedMs)) };
}
