import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const server = spawn(process.execPath,['server/index.js'],{ stdio: ['inherit','inherit','inherit','ipc'] });
let client,ending = false;
async function stop(code = 0) {
  if(ending)return;ending=true;client?.kill();
  if(server.connected)server.send({ type: 'shutdown' });
  const timer=setTimeout(()=>{server.kill();process.exit(code);},6000);timer.unref();
  server.once('exit',()=>{clearTimeout(timer);process.exit(code);});
}
server.on('exit',code=>{if(!ending){client?.kill();process.exit(code || 0);}});
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
// Start Vite only after MongoDB and the API are ready for form submissions.
let ready=false;
for(let i=0;i<180 && !ending;i++){
  try {const response=await fetch('http://127.0.0.1:5000/api/health');if(response.ok){ready=true;break;}}catch{}
  await new Promise(resolve=>setTimeout(resolve,500));
}
if(!ending && ready){client=spawn(process.execPath,[path.join(path.dirname(require.resolve('vite/package.json')),'bin/vite.js'),'--config','vite.config.js'],{stdio:'inherit'});client.on('exit',code=>stop(code || 0));}
else if(!ending){console.error('API startup timed out. Check MongoDB connection settings.');await stop(1);}
