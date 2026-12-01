import 'dotenv/config';
import { connectDatabase,closeDatabase } from './database.js';
import { seedDatabase } from './seed.js';
import { createApp } from './app.js';
import { portInUse } from './services/runtime.js';
let app,server,shutdownRequested=false,starting=true,stopping;
async function shutdown(code=0){
  shutdownRequested=true;
  if(starting)return;
  if(stopping)return stopping;
  stopping=(async()=>{
    if(server)await new Promise(resolve=>{server.close(resolve);server.closeIdleConnections();});
    await app?.locals.sessionStore?.close();await closeDatabase();process.exit(code);
  })();
  return stopping;
}
process.on('SIGINT',()=>{void shutdown();});process.on('SIGTERM',()=>{void shutdown();});
process.on('message',message=>{if(message?.type==='shutdown')void shutdown();});
try{
  const port=Number(process.env.PORT || 5000);
  if(await portInUse(port))throw new Error(`API port ${port} is already in use. AuraStay may already be running.`);
  const uri=await connectDatabase();await seedDatabase();
  starting=false;
  if(shutdownRequested)await shutdown();
  else{
    app=createApp(uri);
    await new Promise((resolve,reject)=>{
      server=app.listen(port,'127.0.0.1',resolve);server.once('error',reject);
    });
    console.log(`AuraStay API: http://127.0.0.1:${port}`);
  }
}catch(error){console.error('Unable to start AuraStay:',error.message);starting=false;await shutdown(1);}
