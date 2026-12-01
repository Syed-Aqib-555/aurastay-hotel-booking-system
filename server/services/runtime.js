import { createConnection } from 'node:net';
import { mkdir,open,readFile,unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export function portInUse(port) {
  return new Promise(resolve=>{
    const socket=createConnection({ host:'127.0.0.1',port });
    let settled=false;
    function finish(value){if(settled)return;settled=true;socket.destroy();resolve(value);}
    socket.once('connect',()=>finish(true));socket.once('error',()=>finish(false));socket.setTimeout(1000,()=>finish(false));
  });
}

export async function auraStayRunning(frontendUrl,apiUrl) {
  try {
    const [page,health]=await Promise.all([
      fetch(frontendUrl,{signal:AbortSignal.timeout(1500)}),
      fetch(`${apiUrl}/api/health`,{signal:AbortSignal.timeout(1500)}),
    ]);
    if(!page.ok || !health.ok)return false;
    const [html,data]=await Promise.all([page.text(),health.json()]);
    return /<title>AuraStay Hotel Booking<\/title>/.test(html) && data.status==='ok' && data.database==='MongoDB';
  }catch{return false;}
}

function processAlive(pid){
  if(!Number.isSafeInteger(pid) || pid<=0)return true;
  try{process.kill(pid,0);return true;}catch(error){return error.code!=='ESRCH';}
}

// Exclusive creation also protects two terminals that start at the same time.
// A lock is reclaimed only when its recorded process no longer exists.
export async function acquireProcessLock(filename) {
  await mkdir(path.dirname(filename),{recursive:true});
  const token=randomUUID();
  for(let attempt=0;attempt<3;attempt++){
    let handle;
    try{
      handle=await open(filename,'wx');
    }catch(error){
      if(error.code!=='EEXIST')throw error;
      // Serialize stale-lock recovery, then re-read the owner under that guard.
      // Otherwise two restarts could both unlink a newly acquired live lock.
      const recoveryFile=`${filename}.reclaim`;
      let recovery;
      try{recovery=await open(recoveryFile,'wx');}catch(error){if(error.code==='EEXIST')return null;throw error;}
      try{
        let previous;
        try{previous=JSON.parse(await readFile(filename,'utf8'));}catch(error){if(error.code==='ENOENT')continue;return null;}
        if(processAlive(previous.pid))return null;
        try{await unlink(filename);}catch(error){if(error.code!=='ENOENT')throw error;}
      }finally{await recovery.close();await unlink(recoveryFile).catch(error=>{if(error.code!=='ENOENT')throw error;});}
      continue;
    }
    try{await handle.writeFile(JSON.stringify({pid:process.pid,token}));}finally{await handle.close();}
    return async()=>{
      try{const owner=JSON.parse(await readFile(filename,'utf8'));if(owner.token===token)await unlink(filename);}catch(error){if(error.code!=='ENOENT')throw error;}
    };
  }
  return null;
}
