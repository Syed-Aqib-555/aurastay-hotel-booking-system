import { Router } from 'express';
import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { Room,Hotel,Booking,Payment,nextId } from '../models/index.js';
import { authenticated,ownsBooking } from '../middleware/auth.js';
import { ensure,text,email,phone,dates,integer,finalPrice,nights,paymentInput } from '../services/validation.js';
import { availableUnits,serializeBooking } from '../services/catalogue.js';
const router = Router();router.use(authenticated);
router.get('/',async(req,res)=>{ const rows = await Booking.find(req.user.role === 'Admin' ? {} : { userId: req.user.id }).sort({ createdAt: -1 });res.json(await Promise.all(rows.map(serializeBooking))); });
router.post('/',async(req,res)=>{
  const input = req.body;const period = dates(input.checkIn,input.checkOut);
  ensure(Number(input.roomUnits) === 1,'Please select exactly one room unit before confirming.');
  const fields = { ...period,guestName: text(input.guestName,'Guest Name',80),guestEmail: email(input.guestEmail),guestPhone: phone(input.guestPhone),guests: integer(input.guests,'Guests',1,12),specialRequest: text(input.specialRequest || '','Special Request',500,false) };
  const roomId = integer(input.roomId,'Room',1,Number.MAX_SAFE_INTEGER);const id = await nextId('bookings');let booking;
  await mongoose.connection.transaction(async session=>{
    // Write the inventory record first so concurrent reservations retry on conflict.
    const room = await Room.findOneAndUpdate({ _id: roomId,isActive: true },{ $inc: { inventoryVersion: 1 } },{ returnDocument: 'after',session });
    ensure(room && await Hotel.exists({ _id: room?.hotelId,isActive: true }).session(session),'Selected room was not found.',404);
    ensure(fields.guests <= room.capacity,'Guest count is higher than this room capacity.');
    ensure(await availableUnits(room,fields.checkIn,fields.checkOut,session) > 0,'This room package is sold out for selected dates.',409);
    [booking] = await Booking.create([{ _id: id,userId: req.user.id,roomId,...fields,roomUnits: 1,bookingCode: `AS-${randomBytes(6).toString('hex').toUpperCase()}`,totalAmount: finalPrice(room)*nights(fields.checkIn,fields.checkOut) }],{ session });
  });
  res.status(201).json({ message: `Booking ${booking.bookingCode} created successfully.`,booking: await serializeBooking(booking) });
});
router.patch('/:id/cancel',async(req,res)=>{
  const booking = await Booking.findById(req.params.id);ensure(booking,'Booking not found.',404);ownsBooking(req.user,booking);
  const updated = await Booking.findOneAndUpdate({ _id: booking.id,status: { $nin: ['Completed','CheckedIn'] } },{ $set: { status: 'Cancelled' } },{ returnDocument: 'after' });
  ensure(updated,'Checked-in or completed bookings cannot be cancelled.');
  res.json({ message: 'Booking cancelled successfully.' });
});
router.post('/:id/payment',async(req,res)=>{
  const input = paymentInput(req.body);const id = await nextId('payments');let payment;
  await mongoose.connection.transaction(async session=>{
    const booking = await Booking.findById(req.params.id).session(session);ensure(booking,'Booking not found.',404);ownsBooking(req.user,booking);
    ensure(booking.status !== 'Cancelled','Cancelled bookings cannot be paid.');ensure(booking.paymentStatus !== 'Paid','This booking is already paid.',409);
    const reference = `${input.method === 'Card' ? `CARD-${input.lastFour}` : 'TXN'}-${randomBytes(6).toString('hex').toUpperCase()}`;
    [payment] = await Payment.create([{ _id: id,bookingId: booking.id,payerName: input.payerName,method: input.method,amount: booking.totalAmount,transactionReference: reference }],{ session });
    booking.paymentStatus = 'Paid';booking.status = 'Confirmed';await booking.save({ session });
  });
  res.status(201).json({ message: `Payment captured: ${payment.transactionReference}.`,payment });
});
export default router;
