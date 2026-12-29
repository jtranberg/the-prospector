import mongoose from "mongoose";
import getNetworkFollowModel from "../models/NetworkFollow.js";

let networkConnection = null;
let configured = false;

// Explicit connection only. Never fall back to the athlete or auth database.
export function setNetworkConnection(connection, enabled = Boolean(connection)) {
  networkConnection = connection;
  configured = enabled;
}

export function networkStatus() {
  return !configured ? "Disabled" : networkConnection?.readyState === 1 ? "Connected" : "Unavailable";
}

export function getNetworkConnection() {
  return networkConnection?.readyState === 1 ? networkConnection : null;
}

export async function connectNetworkDatabase(uri) {
  if (!uri?.trim()) {
    setNetworkConnection(null, false);
    return false;
  }
  setNetworkConnection(null, true);
  let connection;
  try {
    connection = mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000, bufferCommands: false });
    await connection.asPromise();
    // Explicitly require uniqueness before accepting follow writes.
    await getNetworkFollowModel(connection).createIndexes();
    setNetworkConnection(connection, true);
    return true;
  } catch {
    // Do not print credentials/connection strings or stop the core athlete API.
    if (connection) await connection.close().catch(() => {});
    return false;
  }
}

export async function removeNetworkFollowsForUser(actorId) {
  if (!configured) return;
  const connection = getNetworkConnection();
  if (!connection) throw new Error("Network data cleanup unavailable");
  await getNetworkFollowModel(connection).deleteMany({ actorId: String(actorId) });
}
