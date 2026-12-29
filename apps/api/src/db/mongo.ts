import { MongoClient, Db } from 'mongodb';
import { config } from '../config/index.js';
import { logger } from '../lib/logger.js';

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

export function setTestDb(testDb: Db | null): void {
  cachedDb = testDb;
}

let pendingConnection: Promise<{ client: MongoClient; db: Db }> | null = null;

async function openConnection(): Promise<{ client: MongoClient; db: Db }> {
  const client = new MongoClient(config.mongodbUri, {
    maxPoolSize: 10,
    minPoolSize: config.isServerless ? 0 : 1,
    maxIdleTimeMS: 60_000,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 5000,
  });
  try {
    await client.connect();
  } catch (error: any) {
    logger.error('database_connect_failed', { error: error?.message });
    await client.close().catch(() => undefined);
    throw error;
  }
  cachedClient = client;
  cachedDb = client.db(config.databaseName);
  logger.info('database_connected');
  return { client, db: cachedDb };
}

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  if (cachedDb) {
    return { client: cachedClient as MongoClient, db: cachedDb };
  }
  // Requests that arrive during a cold start share one connection attempt
  pendingConnection ??= openConnection().finally(() => {
    pendingConnection = null;
  });
  return pendingConnection;
}

export async function getDb(): Promise<Db> {
  const { db } = await connectToDatabase();
  return db;
}

export async function isDatabaseHealthy(): Promise<boolean> {
  try {
    const { db } = await connectToDatabase();
    await db.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

export async function closeDatabase(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
    cachedDb = null;
  }
}
