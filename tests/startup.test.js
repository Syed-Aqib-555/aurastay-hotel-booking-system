import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp,writeFile,readFile,unlink,rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { portInUse,auraStayRunning,acquireProcessLock } from '../server/services/runtime.js';
import { MongoInstance } from 'mongodb-memory-server';
import '../server/mongo-runtime.js';

async function listener(handler){const server=createServer(handler);server.listen(0,'127.0.0.1');await once(server,'listening');return server;}
const url=server=>`http://127.0.0.1:${server.address().port}`;
const close=server=>new Promise(resolve=>server.close(resolve));

test('recognize a running AuraStay instance without confusing an unrelated service',async()=>{
  const frontend=await listener((_req,res)=>res.end('<title>AuraStay Hotel Booking</title>'));
  const api=await listener((_req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify({status:'ok',database:'MongoDB'}));});
  const unrelated=await listener((_req,res)=>res.end('A different application'));
  try{
    assert.equal(await portInUse(frontend.address().port),true);
    assert.equal(await auraStayRunning(url(frontend),url(api)),true);
    assert.equal(await auraStayRunning(url(unrelated),url(api)),false);
  }finally{await Promise.all([close(frontend),close(api),close(unrelated)]);}
});

test('only one concurrent startup owns a lock and a clean stop permits restart',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'aurastay-startup-'));const file=path.join(dir,'dev.lock');
  try{
    const owners=await Promise.all([acquireProcessLock(file),acquireProcessLock(file)]);
    assert.equal(owners.filter(Boolean).length,1);assert.equal(await acquireProcessLock(file),null);
    await owners.find(Boolean)();const restarted=await acquireProcessLock(file);assert.ok(restarted);await restarted();
  }finally{await unlink(file).catch(()=>{});await rmdir(dir);}
});

test('a previous terminated process does not leave startup permanently locked',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'aurastay-stale-'));const file=path.join(dir,'dev.lock');
  const child=spawn(process.execPath,['-e','process.exit(0)']);await once(child,'exit');
  try{
    await writeFile(file,JSON.stringify({pid:child.pid,token:'previous-process'}));
    const owners=await Promise.all(Array.from({length:8},()=>acquireProcessLock(file)));
    assert.equal(owners.filter(Boolean).length,1);assert.equal(JSON.parse(await readFile(file,'utf8')).pid,process.pid);await owners.find(Boolean)();
  }finally{await unlink(file).catch(()=>{});await rmdir(dir);}
});

test('MongoDB startup failure plus shutdown records in one chunk report the database error',async()=>{
  const instance=new MongoInstance({instance:{port:27028}});const errors=[];
  instance.on('instanceError',error=>errors.push(error));
  const failure=JSON.stringify({msg:'DBException in initAndListen, terminating',attr:{error:'DBPathInUse: another process owns this data directory'}});
  const shutdown=JSON.stringify({msg:'Stepping down the ReplicationCoordinator for shutdown',attr:{waitTimeMillis:15000}});
  assert.doesNotThrow(()=>instance.stdoutHandler(Buffer.from(`${failure}\n${shutdown}\n`)));
  assert.equal(errors.length,1);assert.match(errors[0].message,/DBPathInUse/);
});

test('split MongoDB JSON and multibyte text are buffered until a complete line arrives',()=>{
  const instance=new MongoInstance({instance:{port:27028}});const lines=[];
  instance.on('instanceSTDOUT',line=>lines.push(line));
  const line=JSON.stringify({msg:'Waiting for connections',detail:'cafÃ©'});const bytes=Buffer.from(`${line}\n`);const split=bytes.indexOf(Buffer.from('Ã©'))+1;
  instance.stdoutHandler(bytes.subarray(0,split));assert.equal(lines.length,0);
  instance.stdoutHandler(bytes.subarray(split));assert.equal(lines[0],line);assert.equal(instance.isInstanceReady,true);
});

test('MongoDB stderr errors and the last unterminated line are still processed',()=>{
  const instance=new MongoInstance({instance:{port:27028}});const errors=[],lines=[];
  instance.on('instanceError',error=>errors.push(error));instance.on('instanceSTDOUT',line=>lines.push(line));
  instance.stderrHandler(Buffer.from('Address already in use\n'));assert.match(errors[0].message,/already in use/);
  instance.stdoutHandler(Buffer.from('Final shutdown message'));instance.closeHandler(0,null);assert.equal(lines.at(-1),'Final shutdown message');
});
