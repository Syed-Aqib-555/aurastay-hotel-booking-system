import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { createHash,timingSafeEqual } from 'node:crypto';
import { User,nextId } from '../models/index.js';
import { authenticated,publicUser } from '../middleware/auth.js';
import { ensure,text,email,phone } from '../services/validation.js';
const router = Router();
const regenerate = req => new Promise((resolve,reject)=>req.session.regenerate(error=>error ? reject(error) : resolve()));
router.get('/me',(req,res)=>res.json({ user: publicUser(req.user) }));
router.post('/register',async(req,res)=>{
  const input = req.body;
  const fields = { fullName: text(input.fullName,'Full Name',80),email: email(input.email),phone: phone(input.phone) };
  ensure(typeof input.password === 'string' && input.password.length >= 6 && input.password.length <= 128,'Password must be at least 6 characters (maximum 128).');
  ensure(input.password === input.confirmPassword,'Passwords do not match.');
  ensure(!await User.exists({ email: fields.email }),'This email is already registered.',409);
  const user = await User.create({ _id: await nextId('users'),...fields,passwordHash: await bcrypt.hash(input.password,12),role: 'Guest' });
  await regenerate(req); req.session.userId = user.id;
  res.status(201).json({ user: publicUser(user),message: 'Account created successfully.' });
});
// Per-process throttle complements persistent server sessions without exposing account existence.
const attempts = new Map();
router.post('/login',async(req,res)=>{
  const key = req.ip; const now = Date.now();
  let attempt = attempts.get(key); if (!attempt || attempt.until < now) attempt = { count: 0,until: now + 900000 };
  ensure(attempt.count < 50,'Too many login attempts. Please try again later.',429);
  const normalized = email(req.body.email); const password = req.body.password;
  ensure(typeof password === 'string' && password.length <= 128,'Invalid email or password.',401);
  const user = await User.findOne({ email: normalized,isActive: true }).select('+passwordHash');
  const legacy = user && /^[A-Fa-f0-9]{64}$/.test(user.passwordHash);
  const valid = user && (legacy ? timingSafeEqual(Buffer.from(user.passwordHash.toUpperCase()),Buffer.from(createHash('sha256').update(password).digest('hex').toUpperCase())) : await bcrypt.compare(password,user.passwordHash));
  if (!valid) { attempt.count++;attempts.set(key,attempt);ensure(false,'Invalid email or password.',401); }
  const requiredRole = req.body.role;
  ensure(['Guest','Admin'].includes(requiredRole),'Choose a valid login portal.');
  ensure(user.role === requiredRole,requiredRole === 'Admin' ? 'This portal is only for administration accounts.' : 'This portal is only for guest accounts. Use the admin portal for staff access.',403);
  if (legacy) { user.passwordHash = await bcrypt.hash(password,12);await user.save(); }
  attempts.delete(key); await regenerate(req);req.session.userId = user.id;
  res.json({ user: publicUser(user),message: `Welcome back, ${user.fullName}.` });
});
router.post('/logout',(req,res,next)=>req.session.destroy(error=>{ if(error)return next(error);res.clearCookie('aurastay.sid');res.json({ message: 'Logged out successfully.' }); }));
router.patch('/profile',authenticated,async(req,res)=>{
  req.user.fullName = text(req.body.fullName,'Full Name',80); req.user.phone = phone(req.body.phone); req.user.email = email(req.body.email);
  ensure(!await User.exists({ email: req.user.email,_id: { $ne: req.user.id } }),'This email is already registered.',409);
  await req.user.save();res.json({ user: publicUser(req.user),message: 'Profile updated successfully.' });
});
export default router;
