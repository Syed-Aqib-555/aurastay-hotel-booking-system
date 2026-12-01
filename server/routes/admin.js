import { Router } from 'express';
import { Hotel,Room,Review,Booking,bookingStatuses,roomTypes,nextId } from '../models/index.js';
import { administrator } from '../middleware/auth.js';
import { ensure,text,integer } from '../services/validation.js';
import { metrics,serializeRoom,serializeHotel,serializeBooking } from '../services/catalogue.js';
const router = Router();router.use(administrator);
router.get('/metrics',async(_req,res)=>res.json(await metrics()));
router.get('/bookings',async(_req,res)=>res.json(await Promise.all((await Booking.find().sort({ createdAt: -1 })).map(serializeBooking))));
router.patch('/bookings/:id/status',async(req,res)=>{
  ensure(bookingStatuses.includes(req.body.status),'Choose a valid booking status.');
  const booking = await Booking.findById(req.params.id);ensure(booking,'Booking not found.',404);
  // A cancelled reservation has released its inventory and must be rebooked.
  ensure(booking.status !== 'Cancelled' || req.body.status === 'Cancelled','Cancelled bookings cannot be reopened. Create a new reservation.');
  booking.status = req.body.status;await booking.save();res.json({ message: 'Booking status updated.' });
});
router.get('/hotels',async(_req,res)=>res.json((await Hotel.find().sort({ _id: 1 })).map(serializeHotel)));
router.get('/rooms',async(_req,res)=>res.json(await Promise.all((await Room.find().sort({ hotelId: 1,pricePerNight: 1 })).map(serializeRoom))));
function active(input) { ensure(typeof input === 'boolean','Active must be true or false.');return input; }
function hotelFields(input) { return { name: text(input.name,'Hotel name',90),city: text(input.city,'City',50),address: text(input.address,'Address',160),description: text(input.description,'Description',700),imageUrl: image(input.imageUrl),starRating: integer(input.starRating,'Stars',1,5),guestRating: number(input.guestRating,'Guest rating',0,5),amenities: text(input.amenities || '','Amenities',400,false),isActive: active(input.isActive) }; }
function number(value,label,min,max) { const n = Number(value);ensure(Number.isFinite(n) && n >= min && n <= max,`${label} must be between ${min} and ${max}.`);return n; }
function image(value) { const url = text(value || '','Image URL',700,false);ensure(!url || /^https?:\/\//i.test(url) || /^\/(?!\/)/.test(url),'Use an http(s) image URL or local asset path.');return url; }
async function roomFields(input) { const hotelId = integer(input.hotelId,'Hotel',1,Number.MAX_SAFE_INTEGER);ensure(await Hotel.exists({ _id: hotelId }),'Hotel not found.',404);ensure(roomTypes.includes(input.type),'Choose a valid room type.');return { hotelId,name: text(input.name,'Room name',80),roomNumberPrefix: text(input.roomNumberPrefix,'Room code',30),type: input.type,capacity: integer(input.capacity,'Capacity',1,12),bedType: text(input.bedType,'Bed type',60),pricePerNight: number(input.pricePerNight,'Nightly price',1000,500000),discountPercent: number(input.discountPercent,'Discount',0,60),totalUnits: integer(input.totalUnits,'Total units',1,50),amenities: text(input.amenities,'Amenities',500),imageUrl: image(input.imageUrl),highlight: text(input.highlight || '','Highlight',180,false),isActive: active(input.isActive) }; }
for (const [name,Model,fields] of [['hotels',Hotel,hotelFields],['rooms',Room,roomFields]]) {
  router.post(`/${name}`,async(req,res)=>{ const values = await fields(req.body);const item = await Model.create({ _id: await nextId(name),...values });res.status(201).json({ message: `${name === 'hotels' ? 'Hotel' : 'Room package'} added successfully.`,item }); });
  router.put(`/${name}/:id`,async(req,res)=>{ const values = await fields(req.body);const item = await Model.findByIdAndUpdate(req.params.id,{ $set: values },{ returnDocument: 'after',runValidators: true });ensure(item,'Record not found.',404);res.json({ message: 'Changes saved successfully.',item }); });
  router.patch(`/${name}/:id/active`,async(req,res)=>{ const item = await Model.findByIdAndUpdate(req.params.id,{ $set: { isActive: active(req.body.isActive) } },{ returnDocument: 'after' });ensure(item,'Record not found.',404);res.json({ message: item.isActive ? 'Record activated.' : 'Record deactivated.' }); });
}
router.get('/reviews',async(_req,res)=>res.json(await Promise.all((await Review.find().sort({ createdAt: -1 })).map(async r=>({ ...r.toJSON(),hotel: serializeHotel(await Hotel.findById(r.hotelId)) })))));
router.patch('/reviews/:id',async(req,res)=>{ ensure(typeof req.body.isApproved === 'boolean','Approval must be true or false.');const review = await Review.findByIdAndUpdate(req.params.id,{ $set: { isApproved: req.body.isApproved } });ensure(review,'Review not found.',404);res.json({ message: req.body.isApproved ? 'Review approved.' : 'Review hidden.' }); });
router.delete('/reviews/:id',async(req,res)=>{ ensure(await Review.findByIdAndDelete(req.params.id),'Review not found.',404);res.json({ message: 'Review deleted.' }); });
export default router;
