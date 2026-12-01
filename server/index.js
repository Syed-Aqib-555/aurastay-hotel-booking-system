import 'dotenv/config';
import { connectDatabase,closeDatabase } from './database.js';
import { seedDatabase } from './seed.js';
import { createApp } from './app.js';
try {
  const uri = await connectDatabase();await seedDatabase();
  const port = Number(process.env.PORT || 5000);
  const server = createApp(uri).listen(port,'127.0.0.1',()=>console.log(`AuraStay API: http://127.0.0.1:${port}`));
  async function shutdown() { server.close();await closeDatabase();process.exit(0); }
  process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
  process.on('message',message=>{if(message?.type === 'shutdown')shutdown();});
} catch(error) { console.error('Unable to start AuraStay:',error.message);await closeDatabase();process.exit(1); }
