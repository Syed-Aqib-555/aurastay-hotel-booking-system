import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { existsSync } from 'node:fs';
import authRoutes from './routes/auth.js';
import catalogueRoutes from './routes/catalogue.js';
import bookingRoutes from './routes/bookings.js';
import adminRoutes from './routes/admin.js';
import { currentUser,sameOrigin } from './middleware/auth.js';
export function createApp(mongoUrl) {
  const app = express();app.disable('x-powered-by');
  const production = process.env.NODE_ENV === 'production';
  if (production && !process.env.SESSION_SECRET) throw new Error('SESSION_SECRET is required in production.');
  if (production) app.set('trust proxy',1);
  app.use(express.json({ limit: '32kb' }));
  app.use('/api',sameOrigin);
  const sessionStore = MongoStore.create({ mongoUrl,collectionName: 'sessions' });app.locals.sessionStore = sessionStore;
  app.use(session({ name: 'aurastay.sid',secret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),resave: false,saveUninitialized: false,store: sessionStore,cookie: { httpOnly: true,sameSite: 'lax',secure: production,maxAge: 86400000 } }));
  app.use('/api',currentUser);
  app.get('/api/health',(_req,res)=>res.json({ status: 'ok',database: 'MongoDB',payments: 'demo' }));
  app.use('/api/auth',authRoutes);app.use('/api',catalogueRoutes);app.use('/api/bookings',bookingRoutes);app.use('/api/admin',adminRoutes);
  app.use('/api',(_req,res)=>res.status(404).json({ message: 'API endpoint not found.' }));
  const dist = path.resolve('dist');
  if (existsSync(path.join(dist,'index.html'))) { app.use(express.static(dist));app.get('/{*path}',(_req,res)=>res.sendFile(path.join(dist,'index.html'))); }
  app.use((error,_req,res,_next)=>{
    const status = error.status || (error.code === 11000 ? 409 : ['ValidationError','CastError'].includes(error.name) ? 400 : 500);
    if (status === 500) console.error(error);
    res.status(status).json({ message: error.code === 11000 ? 'This record already exists.' : status === 500 ? 'Something went wrong. Please try again.' : error.message });
  });
  return app;
}
