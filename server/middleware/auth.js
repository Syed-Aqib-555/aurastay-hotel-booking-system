import { User } from '../models/index.js';
import { ensure } from '../services/validation.js';
export async function currentUser(req,_res,next) { req.user = req.session.userId ? await User.findOne({ _id: req.session.userId,isActive: true }) : null; next(); }
export function authenticated(req,_res,next) { ensure(req.user,'Login required.',401); next(); }
export function administrator(req,_res,next) { ensure(req.user?.role === 'Admin','Admin access required.',403); next(); }
export function ownsBooking(user,booking) { ensure(user && (user.role === 'Admin' || user.id === booking.userId),'You are not allowed to access this booking.',403); }
export const publicUser = user => user ? { id: user.id,fullName: user.fullName,email: user.email,phone: user.phone,role: user.role } : null;
export function sameOrigin(req,_res,next) {
  if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
    const origin = req.get('origin');
    if (origin) { const url = new URL(origin); const devOrigin = process.env.NODE_ENV !== 'production' && url.origin === 'http://127.0.0.1:5173'; ensure(url.host === req.get('host') || devOrigin,'Request origin is not allowed.',403); }
    ensure(req.is('application/json'),'JSON request required.',415);
  }
  next();
}

