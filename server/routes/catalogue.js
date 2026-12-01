import { Router } from 'express';
import { Hotel,Room,Review,roomTypes,nextId } from '../models/index.js';
import { serializeHotel,serializeRoom,availableUnits,metrics } from '../services/catalogue.js';
import { authenticated } from '../middleware/auth.js';
import { ensure,dates,integer,text,today } from '../services/validation.js';
const router = Router();
router.get('/hotels',async(_req,res)=>res.json(await Hotel.find({ isActive: true }).sort({ guestRating: -1 }).then(rows=>rows.map(serializeHotel))));
router.get('/rooms',async(req,res)=>{
  const filter = req.query;
  const tomorrow = new Date(Date.parse(today())+86400000).toISOString().slice(0,10);
  const after = new Date(Date.parse(today())+172800000).toISOString().slice(0,10);
  const { checkIn,checkOut } = dates(filter.checkIn || tomorrow,filter.checkOut || after);
  const guests = integer(filter.guests || 2,'Guests',1,12);
  ensure(!filter.type || roomTypes.includes(filter.type),'Choose a valid room type.');
  const max = filter.maxPrice ? Number(filter.maxPrice) : Infinity;
  ensure(max >= 0 && !Number.isNaN(max),'Max price must be a positive number.');
  const hotels = await Hotel.find({ isActive: true });
  const city = String(filter.city || '').trim().toLowerCase();
  const ids = hotels.filter(h=>!city || h.city.toLowerCase() === city).map(h=>h.id);
  const rows = await Room.find({ isActive: true,hotelId: { $in: ids },capacity: { $gte: guests },...(filter.type ? { type: filter.type } : {}) });
  const keyword = String(filter.keyword || '');
  const result = [];
  for (const room of rows) {
    const item = await serializeRoom(room);
    if (keyword && ![item.name,item.amenities,item.hotel.name].some(x=>x.includes(keyword))) continue;
    if (item.finalPrice > max) continue;
    item.availableUnits = await availableUnits(room,checkIn,checkOut);
    if (item.availableUnits > 0) result.push(item);
  }
  res.json(result.sort((a,b)=>a.finalPrice-b.finalPrice));
});
router.get('/reviews',async(req,res)=>{
  const rows = await Review.find({ isApproved: true }).sort({ createdAt: -1,_id: -1 }).limit(Math.min(50,Number(req.query.count) || 6));
  res.json(await Promise.all(rows.map(async r=>({ ...r.toJSON(),hotel: serializeHotel(await Hotel.findById(r.hotelId)) }))));
});
router.post('/reviews',authenticated,async(req,res)=>{
  const hotelId = integer(req.body.hotelId,'Hotel',1,Number.MAX_SAFE_INTEGER);
  ensure(await Hotel.exists({ _id: hotelId,isActive: true }),'Hotel not found.',404);
  const review = await Review.create({ _id: await nextId('reviews'),hotelId,userId: req.user.id,reviewerName: req.user.fullName,rating: integer(req.body.rating,'Rating',1,5),comment: text(req.body.comment,'Comment',600) });
  res.status(201).json({ message: 'Review submitted successfully.',review });
});
router.get('/overview',async(_req,res)=>{ const m = await metrics();res.json({ totalHotels: m.totalHotels,totalRooms: m.totalRooms,activeBookings: m.activeBookings,averageRating: m.averageRating }); });
export default router;
