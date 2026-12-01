import { Hotel,Room,Booking,Review } from '../models/index.js';
import { finalPrice,nights } from './validation.js';
export const serializeHotel = hotel => hotel ? { ...hotel.toJSON(),amenityList: (hotel.amenities || '').split(',').map(s=>s.trim()).filter(Boolean) } : null;
export async function serializeRoom(room) {
  const hotel = await Hotel.findById(room.hotelId);
  return { ...room.toJSON(),finalPrice: finalPrice(room),amenityList: (room.amenities || '').split(',').map(s=>s.trim()).filter(Boolean),hotel: serializeHotel(hotel) };
}
export async function serializeBooking(booking) {
  const room = await Room.findById(booking.roomId);
  return { ...booking.toJSON(),nights: nights(booking.checkIn,booking.checkOut),room: room ? await serializeRoom(room) : null };
}
export const overlapQuery = (roomId,checkIn,checkOut) => ({ roomId,status: { $ne: 'Cancelled' },checkIn: { $lt: checkOut },checkOut: { $gt: checkIn } });
export async function availableUnits(room,checkIn,checkOut,session = null) { const count = await Booking.countDocuments(overlapQuery(room.id,checkIn,checkOut)).session(session); return Math.max(0,room.totalUnits-count); }
export async function metrics() {
  const [bookings,rooms,hotels,reviews] = await Promise.all([Booking.find({ status: { $ne: 'Cancelled' } }),Room.find(),Hotel.find(),Review.find()]);
  const paid = bookings.filter(b=>b.paymentStatus === 'Paid');
  const sum = (items,key) => items.reduce((s,b)=>s+Number(b[key]),0);
  const revenue = sum(paid,'totalAmount'); const totalRooms = sum(rooms,'totalUnits');
  return { totalHotels: hotels.length,totalRooms,activeBookings: bookings.length,totalGuests: sum(bookings,'guests'),revenue,estimatedProfit: Math.round(revenue*.35),pendingPayments: sum(bookings.filter(b=>b.paymentStatus === 'Unpaid'),'totalAmount'),occupancyRate: Math.round(bookings.reduce((s,b)=>s+nights(b.checkIn,b.checkOut),0)/Math.max(1,totalRooms*30)*1000)/10,averageRating: reviews.length ? Math.round(sum(reviews,'rating')/reviews.length*10)/10 : 0,paidBookings: paid.length };
}
