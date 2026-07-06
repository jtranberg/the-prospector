import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import { setAuthConnection } from "../db/authDb.js";

let mongoServer;

export async function connectTestDb() {
  mongoServer = await MongoMemoryServer.create();

  const uri = mongoServer.getUri();

  await mongoose.connect(uri);

  // Auth routes now read models from the auth DB helper.
  // In tests, we point that helper at the same in-memory Mongo connection.
  setAuthConnection(mongoose.connection);
}

export async function clearTestDb() {
  const collections = mongoose.connection.collections;

  await Promise.all(
    Object.values(collections).map((collection) =>
      collection.deleteMany({}),
    ),
  );
}

export async function disconnectTestDb() {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
}