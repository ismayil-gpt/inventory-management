import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Persistent data dir for the in-memory fallback, so a `seed` run survives
// into the `dev`/`start` run (they are separate processes).
const DATA_DIR = path.join(__dirname, '..', '.mongo-data');

let memoryServer = null;

/**
 * Connect to MongoDB.
 * - If MONGO_URI is set, connect to that instance.
 * - Otherwise start a local MongoDB via mongodb-memory-server, persisted to
 *   ./.mongo-data so seeded data is available across processes. This keeps the
 *   stack on Mongoose/MongoDB (per the SOW) with zero external setup.
 */
export async function connectDB() {
  let uri = process.env.MONGO_URI;

  if (!uri) {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: { dbPath: DATA_DIR, storageEngine: 'wiredTiger' },
    });
    uri = memoryServer.getUri();
    console.log(`[db] No MONGO_URI set — started local MongoDB (persisted at ${DATA_DIR}).`);
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { dbName: 'inventory' });
  console.log(`[db] Connected to MongoDB (${memoryServer ? 'local/in-memory' : uri}).`);
  return uri;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  // Do NOT clean up the data dir — we want it to persist between processes.
  if (memoryServer) await memoryServer.stop({ doCleanup: false, force: false });
}

export function isMemoryDB() {
  return Boolean(memoryServer) || !process.env.MONGO_URI;
}
