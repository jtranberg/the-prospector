// src/api/db/authDb.js
let authConnection = null;

export function setAuthConnection(connection) {
  authConnection = connection;
}

export function getAuthConnection() {
  if (!authConnection) {
    throw new Error("Auth database connection not initialized");
  }

  return authConnection;
}