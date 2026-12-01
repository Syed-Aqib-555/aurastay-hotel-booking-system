import 'dotenv/config';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { acquireProcessLock,auraStayRunning,portInUse } from '../server/services/runtime.js';

const require=createRequire(import.meta.url);
const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const apiPort=Number(process.env.PORT || 5000);
const frontendUrl='http://127.0.0.1:5173/';
const apiUrl=`http://127.0.0.1:${apiPort}`;
let server,client,releaseLock,ending=false,stopping;

function waitForExit(child,shutdown){
  if(!child || child.exitCode!==null || child.signalCode!==null)return Promise.resolve();
  return new Promise(resolve=>{
    const timeout=setTimeout(()=>{child.kill();resolve();},20000);timeout.unref();
    child.once('exit',()=>{clearTimeout(timeout);resolve();});
    if(shutdown && child.connected)child.send({type:'shutdown'},()=>{});
    else child.kill();
  });
}
function stop(code=0){
  if(stopping)return stopping;
  ending=true;
  stopping=(async()=>{
    await Promise.all([waitForExit(client,false),waitForExit(server,true)]);
    await releaseLock?.();process.exit(code);
  })();
  return stopping;
}
process.on('SIGINT',()=>{void stop();});process.on('SIGTERM',()=>{void stop();});
process.on('message',message=>{if(message?.type==='shutdown')void stop();});

try{
  // No child process or database is started until these checks have passed.
  if(await auraStayRunning(frontendUrl,apiUrl)){
    console.log(`AuraStay is already running at ${frontendUrl}\nOpen that address; a second server is not needed.`);
  }else{
    releaseLock=await acquireProcessLock(path.join(root,'data/dev.lock'));
    if(!releaseLock){
      console.log(`AuraStay is already starting or running in another terminal.\nOpen ${frontendUrl} when startup finishes.`);
    }else{
      for(const port of [5173,apiPort])if(await portInUse(port))throw new Error(`Port ${port} is already in use. Stop the existing server before starting AuraStay again.`);
      server=spawn(process.execPath,['server/index.js'],{cwd:root,stdio:['inherit','inherit','inherit','ipc']});
      server.once('error',error=>{console.error(`Unable to start API: ${error.message}`);void stop(1);});
      server.once('exit',code=>{if(!ending)void stop(code || 1);});
      console.log('Starting AuraStay. The first run may need to download MongoDB.');
      // The database owns its startup timeout. Do not abort a valid first-run download.
      while(!ending){
        try{
          const response=await fetch(`${apiUrl}/api/health`,{signal:AbortSignal.timeout(1000)});
          if(response.ok)break;
        }catch{}
        await new Promise(resolve=>setTimeout(resolve,500));
      }
      if(!ending){
        client=spawn(process.execPath,[path.join(path.dirname(require.resolve('vite/package.json')),'bin/vite.js'),'--config','vite.config.js'],{cwd:root,stdio:'inherit'});
        client.once('error',error=>{console.error(`Unable to start React: ${error.message}`);void stop(1);});
        client.once('exit',code=>{void stop(code || 0);});
      }
    }
  }
}catch(error){console.error(error.message);await stop(1);}
