import test,{ before,after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from '../server/mongo-runtime.js';
import { createApp } from '../server/app.js';
import { seedDatabase } from '../server/seed.js';
import { Hotel,Room,Booking,Payment,User } from '../server/models/index.js';
import { today } from '../server/services/validation.js';
let mongo,app,guest,other,admin;
const day = n=>new Date(Date.parse(today())+n*86400000).toISOString().slice(0,10);
const account = email=>({ fullName: 'QA Guest',email,phone: '03001234567',password: 'qa-pass-123',confirmPassword: 'qa-pass-123' });
const reservation = roomId=>({ roomId,roomUnits: 1,checkIn: day(10),checkOut: day(12),guests: 2,guestName: 'QA Guest',guestEmail: 'qa@example.test',guestPhone: '03001234567',specialRequest: '' });
const card={ method: 'Card',payerName: 'QA Guest',cardHolderName: 'QA Guest',cardNumber: '4111 1111 1111 1111',expiry: '12/99',cvv: '123',billingAddress: 'QA street' };
before(async()=>{
  process.env.NODE_ENV='test';
  mongo = await MongoMemoryReplSet.create({ binary: { downloadDir: path.resolve('node_modules/.cache/mongodb-binaries') },replSet: { count: 1,storageEngine: 'wiredTiger' } });
  const uri=mongo.getUri('aurastay-test');await mongoose.connect(uri);await seedDatabase();app=createApp(uri);
  guest=request.agent(app);other=request.agent(app);admin=request.agent(app);
  await guest.post('/api/auth/register').send(account('qa@example.test')).expect(201);
  await other.post('/api/auth/register').send(account('other@example.test')).expect(201);
  await admin.post('/api/auth/login').send({ email:'admin@aurastay.com',password:'admin123',role:'Admin' }).expect(200);
});
after(async()=>{ await app?.locals.sessionStore?.close();await mongoose.disconnect();await mongo?.stop(); });
test('original hotel catalogue, price ordering, exact city and advanced filters',async()=>{
  const hotels=await request(app).get('/api/hotels').expect(200);assert.equal(hotels.body.length,4);assert.equal(hotels.body[0].name,'Hunza Vista Resort');assert.deepEqual((await request(app).get('/api/reviews')).body.map(r=>r.id),[1,3,2]);
  const rooms=await request(app).get('/api/rooms').expect(200);assert.equal(rooms.body.length,12);assert.equal(rooms.body[0].finalPrice,14200);assert.equal(rooms.body[0].hotel.name,'Hunza Vista Resort');
  const exact=await request(app).get('/api/rooms?city=%20LAHORE%20').expect(200);assert.equal(exact.body.length,3);assert.ok(exact.body.every(r=>r.hotel.city === 'Lahore'));
  assert.equal((await request(app).get('/api/rooms?city=Lah').expect(200)).body.length,0);
  assert.equal((await request(app).get('/api/rooms?type=Suite&guests=3&maxPrice=30000').expect(200)).body.length,1);
  assert.equal((await request(app).get('/api/rooms?keyword=Jacuzzi').expect(200)).body.length,2);
  await request(app).get(`/api/rooms?checkIn=${day(2)}&checkOut=${day(1)}`).expect(400);
});
test('server enforces sessions, roles, duplicate email and password confidentiality',async()=>{
  await request(app).get('/api/bookings').expect(401);await guest.get('/api/admin/metrics').expect(403);
  await request(app).post('/api/auth/login').send({ email:'admin@aurastay.com',password:'admin123',role:'Guest' }).expect(403);
  await request(app).post('/api/auth/register').send(account('QA@EXAMPLE.TEST')).expect(409);
  await request(app).post('/api/auth/login').send({ email:'qa@example.test',password:'wrong-pass',role:'Guest' }).expect(401);
  const me=await guest.get('/api/auth/me').expect(200);assert.equal(typeof me.body.user.id,'number');assert.equal(me.body.user.passwordHash,undefined);
  const stored=await User.findOne({ email:'qa@example.test' }).select('+passwordHash');assert.ok(stored.passwordHash.startsWith('$2'));assert.notEqual(stored.passwordHash,'qa-pass-123');
  await guest.post('/api/reviews').set('Origin','https://untrusted.example').send({}).expect(403);
  await request(app).post('/api/auth/logout').set('Origin','http://127.0.0.1:5173').send({}).expect(200);
});
test('imported legacy credentials still work and are upgraded to bcrypt',async()=>{
  await User.create({ _id:7755,fullName:'Legacy QA',email:'legacy@example.test',phone:'03001234567',passwordHash:createHash('sha256').update('legacy-pass-123').digest('hex').toUpperCase(),role:'Guest' });
  const legacy=request.agent(app);await legacy.post('/api/auth/login').send({ email:'legacy@example.test',password:'legacy-pass-123',role:'Guest' }).expect(200);
  assert.ok((await User.findById(7755).select('+passwordHash')).passwordHash.startsWith('$2'));
});
test('single room booking computes totals on server and enforces ownership',async()=>{
  const result=await guest.post('/api/bookings').send({ ...reservation(1),totalAmount:1 }).expect(201);const b=result.body.booking;
  assert.equal(b.totalAmount,44100);assert.equal(b.nights,2);assert.equal(b.status,'Pending');assert.equal(b.paymentStatus,'Unpaid');assert.equal(b.roomUnits,1);
  const own=await guest.get('/api/bookings').expect(200);assert.ok(own.body.some(x=>x.id === b.id));
  assert.equal((await other.get('/api/bookings').expect(200)).body.length,0);
  await other.patch(`/api/bookings/${b.id}/cancel`).send({}).expect(403);await other.post(`/api/bookings/${b.id}/payment`).send(card).expect(403);
  await guest.post('/api/bookings').send({ ...reservation(1),roomUnits:2 }).expect(400);
  await guest.post('/api/bookings').send({ ...reservation(1),guests:3 }).expect(400);
  await guest.post(`/api/bookings/${b.id}/payment`).send({ ...card,expiry:'01/20' }).expect(400);
  const paid=await guest.post(`/api/bookings/${b.id}/payment`).send(card).expect(201);assert.match(paid.body.payment.transactionReference,/^CARD-1111-/);
  const captured=await Payment.findOne({ bookingId:b.id }).lean();assert.equal(captured.amount,44100);assert.equal(captured.cardNumber,undefined);assert.equal(captured.cvv,undefined);
  await guest.post(`/api/bookings/${b.id}/payment`).send(card).expect(409);
  const m=await admin.get('/api/admin/metrics').expect(200);assert.equal(m.body.revenue,44100);
  await guest.patch(`/api/bookings/${b.id}/cancel`).send({}).expect(200);
  assert.equal((await admin.get('/api/admin/metrics')).body.revenue,0);await guest.post(`/api/bookings/${b.id}/payment`).send(card).expect(400);
});
test('cash and bank transfer preserve original demo paid and confirmed behavior',async()=>{
  for(const method of ['Cash','BankTransfer']){const b=(await guest.post('/api/bookings').send(reservation(5)).expect(201)).body.booking;await guest.post(`/api/bookings/${b.id}/payment`).send({ method,payerName:'QA Guest' }).expect(201);assert.equal((await Booking.findById(b.id)).status,'Confirmed');}
});
test('concurrent reservations cannot oversell; back to back dates do not overlap',async()=>{
  const source=await Room.findById(1);const custom=source.toObject();delete custom.__v;await Room.create({ ...custom,_id:999,name:'Concurrency room',roomNumberPrefix:'QA-ONE',totalUnits:1 });
  const results=await Promise.all([guest.post('/api/bookings').send(reservation(999)),other.post('/api/bookings').send(reservation(999))]);assert.deepEqual(results.map(x=>x.status).sort(),[201,409]);
  const full=await request(app).get(`/api/rooms?checkIn=${day(10)}&checkOut=${day(12)}`);assert.ok(!full.body.some(r=>r.id === 999));
  await guest.post('/api/bookings').send({ ...reservation(999),checkIn:day(12),checkOut:day(13) }).expect(201);
  const booking=results.find(x=>x.status===201).body.booking;const owner=results[0].status===201 ? guest : other;
  await owner.patch(`/api/bookings/${booking.id}/cancel`).send({}).expect(200);
  assert.ok((await request(app).get(`/api/rooms?checkIn=${day(10)}&checkOut=${day(12)}`)).body.some(r=>r.id === 999));
});
test('check-in and completed reservations cannot be cancelled',async()=>{
  const b=(await guest.post('/api/bookings').send(reservation(7)).expect(201)).body.booking;
  await admin.patch(`/api/admin/bookings/${b.id}/status`).send({ status:'CheckedIn' }).expect(200);
  await guest.patch(`/api/bookings/${b.id}/cancel`).send({}).expect(400);
  await admin.patch(`/api/admin/bookings/${b.id}/status`).send({ status:'Completed' }).expect(200);
  await guest.patch(`/api/bookings/${b.id}/cancel`).send({}).expect(400);
});
test('reviews can be submitted and moderated by administrators',async()=>{
  await guest.post('/api/reviews').send({ hotelId:1,rating:6,comment:'QA review' }).expect(400);
  const r=(await guest.post('/api/reviews').send({ hotelId:1,rating:5,comment:'QA review' }).expect(201)).body.review;
  assert.ok((await request(app).get('/api/reviews')).body.some(x=>x.id===r.id));
  await guest.patch(`/api/admin/reviews/${r.id}`).send({ isApproved:false }).expect(403);
  await admin.patch(`/api/admin/reviews/${r.id}`).send({ isApproved:false }).expect(200);
  assert.ok(!(await request(app).get('/api/reviews')).body.some(x=>x.id===r.id));
  await admin.patch(`/api/admin/reviews/${r.id}`).send({ isApproved:true }).expect(200);await admin.delete(`/api/admin/reviews/${r.id}`).send({}).expect(200);
});
test('hotel and room CRUD, deactivation and profile updates persist',async()=>{
  const hotel={ name:'QA Hotel',city:'QA City',address:'QA address',description:'QA description',imageUrl:'',starRating:4,guestRating:4.5,amenities:'Wi-Fi',isActive:true };
  const h=(await admin.post('/api/admin/hotels').send(hotel).expect(201)).body.item;
  await admin.put(`/api/admin/hotels/${h.id}`).send({ ...hotel,name:'QA Updated Hotel' }).expect(200);
  const room={ hotelId:h.id,name:'QA Room',roomNumberPrefix:'QA-NEW',type:'Standard',capacity:2,bedType:'Queen',pricePerNight:15000,discountPercent:10,totalUnits:2,amenities:'Wi-Fi',highlight:'QA stay',imageUrl:'',isActive:true };
  const r=(await admin.post('/api/admin/rooms').send(room).expect(201)).body.item;
  assert.equal((await request(app).get('/api/rooms?city=QA%20City')).body.length,1);
  await admin.patch(`/api/admin/rooms/${r.id}/active`).send({ isActive:false }).expect(200);assert.equal((await request(app).get('/api/rooms?city=QA%20City')).body.length,0);
  await admin.patch(`/api/admin/rooms/${r.id}/active`).send({ isActive:true }).expect(200);await admin.patch(`/api/admin/hotels/${h.id}/active`).send({ isActive:false }).expect(200);
  assert.equal((await request(app).get('/api/rooms?city=QA%20City')).body.length,0);await guest.post('/api/bookings').send(reservation(r.id)).expect(404);
  const update=await guest.patch('/api/auth/profile').send({ fullName:'Updated QA Guest',email:'qa@example.test',phone:'03007654321' }).expect(200);assert.equal(update.body.user.fullName,'Updated QA Guest');
  await guest.post('/api/auth/logout').send({}).expect(200);assert.equal((await guest.get('/api/auth/me')).body.user,null);await guest.get('/api/bookings').expect(401);
});
