import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
let local;
export async function connectDatabase() {
  let uri = process.env.MONGODB_URI;
  if (!uri) {
    if (process.env.NODE_ENV === 'production') throw new Error('MONGODB_URI is required in production (use a replica set or Atlas).');
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    const dbPath = path.resolve('data/mongodb');
    await mkdir(dbPath,{ recursive: true });
    local = await MongoMemoryReplSet.create({ binary: { downloadDir: path.resolve('node_modules/.cache/mongodb-binaries') }, instanceOpts: [{ dbPath,port: 27028 }], replSet: { count: 1,name: 'aurastay',storageEngine: 'wiredTiger' } });
    uri = local.getUri('aurastay');
    console.log('Local MongoDB: mongodb://127.0.0.1:27028/aurastay?replicaSet=aurastay (persistent data/mongodb)');
  }
  await mongoose.connect(uri,{ serverSelectionTimeoutMS: 15000 });
  return uri;
}
export async function closeDatabase() { await mongoose.disconnect(); if (local) await local.stop({ doCleanup: false }); }
