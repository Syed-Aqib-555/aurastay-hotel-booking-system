import 'dotenv/config';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp,copyFile,readdir,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { User,Booking,Payment,reserveIds } from '../server/models/index.js';
const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/import-blazor.mjs "path/to/hotelbooking.db" (start AuraStay first)');
const temp = await mkdtemp(path.join(tmpdir(),'aurastay-import-'));let sqlite;
try {
  const folder=path.dirname(path.resolve(source)),name=path.basename(source);
  for(const file of await readdir(folder)) if([name,`${name}-wal`,`${name}-shm`].includes(file)) await copyFile(path.join(folder,file),path.join(temp,file));
  sqlite=new DatabaseSync(path.join(temp,name));
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27028/aurastay?replicaSet=aurastay');
  if(await User.exists({ role:'Guest' }) || await Booking.exists() || await Payment.exists()) throw new Error('Import requires a fresh destination without guest accounts, bookings, or payments. No data was changed.');
  const entities=[['Users',User,'users'],['Bookings',Booking,'bookings'],['Payments',Payment,'payments']];
  const counts={};
  await mongoose.connection.transaction(async session=>{
    for(const [table,Model,key] of entities){
      const records=sqlite.prepare(`SELECT * FROM ${table}`).all();counts[key]=0;
      for(const record of records){
        const row=Object.fromEntries(Object.entries(record).map(([k,v])=>[k[0].toLowerCase()+k.slice(1),v]));row._id=row.id;delete row.id;
        for(const k of ['createdAt','updatedAt','paidAt'])if(row[k])row[k]=new Date(row[k].replace(' ','T')+'Z');
        if(table==='Users'){row.role=['','Guest','Admin'][row.role];row.isActive=!!row.isActive;if(row.role==='Admin' && await User.exists({ _id:row._id,email:row.email }).session(session))continue;}
        if(table==='Bookings'){row.status=['','Pending','Confirmed','CheckedIn','Completed','Cancelled'][row.status];row.paymentStatus=['','Unpaid','Paid','Refunded'][row.paymentStatus];row.checkIn=row.checkIn.slice(0,10);row.checkOut=row.checkOut.slice(0,10);row.totalAmount=Number(row.totalAmount);row.roomUnits=1;}
        if(table==='Payments'){row.method=['','Cash','Card','BankTransfer'][row.method];row.status='Paid';row.amount=Number(row.amount);}
        await Model.create([row],{ session });counts[key]++;
      }
    }
  });
  for(const [,Model,key] of entities){const max=await Model.findOne().sort({ _id:-1 });await reserveIds(key,max?._id || 0);}
  console.log('Imported private legacy data locally (not tracked by Git):',counts);
} finally {sqlite?.close();await mongoose.disconnect();await rm(temp,{ recursive:true,force:true });}
