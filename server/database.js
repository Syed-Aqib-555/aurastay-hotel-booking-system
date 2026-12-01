import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { acquireProcessLock,portInUse } from './services/runtime.js';
let local,releaseLock;
export async function connectDatabase(){
  let uri=process.env.MONGODB_URI;
  if(!uri){
    if(process.env.NODE_ENV==='production')throw new Error('MONGODB_URI is required in production (use a replica set or Atlas).');
    const dbPath=path.resolve('data/mongodb');
    releaseLock=await acquireProcessLock(path.resolve('data/mongodb.lock'));
    if(!releaseLock)throw new Error('The local AuraStay database is already starting or running. Use the existing application instead of starting another copy.');
    try{
      if(await portInUse(27028))throw new Error('Local MongoDB port 27028 is already in use. Stop the existing AuraStay server before restarting.');
      const {MongoMemoryReplSet}=await import('./mongo-runtime.js');
      await mkdir(dbPath,{recursive:true});
      // Keep the instance reference during startup so a failure can be cleaned up.
      local=new MongoMemoryReplSet({binary:{downloadDir:path.resolve('node_modules/.cache/mongodb-binaries')},instanceOpts:[{dbPath,port:27028}],replSet:{count:1,name:'aurastay',storageEngine:'wiredTiger'}});
      await local.start();uri=local.getUri('aurastay');
      console.log(`Local MongoDB: ${uri} (persistent data/mongodb)`);
    }catch(error){
      try{if(local)await local.stop({doCleanup:false});}finally{local=undefined;await releaseLock();releaseLock=undefined;}
      throw error;
    }
  }
  await mongoose.connect(uri,{serverSelectionTimeoutMS:15000});return uri;
}
export async function closeDatabase(){
  try{await mongoose.disconnect();if(local)await local.stop({doCleanup:false});}
  finally{local=undefined;await releaseLock?.();releaseLock=undefined;}
}
