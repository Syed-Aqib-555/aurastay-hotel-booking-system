import mongoose from 'mongoose';
const { Schema } = mongoose;
const options = { id: false, timestamps: true, toJSON: { virtuals: true, transform(_doc, ret) { delete ret.__v; delete ret._id; return ret; } } };
const text = (max, required = true) => ({ type: String, trim: true, maxlength: max, required });
const base = { _id: { type: Number }, isActive: { type: Boolean, default: true } };
export const roomTypes = ['Standard', 'Deluxe', 'Suite', 'Family', 'Penthouse'];
export const bookingStatuses = ['Pending', 'Confirmed', 'CheckedIn', 'Completed', 'Cancelled'];
export const paymentMethods = ['Cash', 'Card', 'BankTransfer'];
const user = new Schema({ ...base, fullName: text(80), email: { ...text(120), lowercase: true, unique: true }, phone: text(25), passwordHash: { ...text(200), select: false }, role: { type: String, enum: ['Guest','Admin'], default: 'Guest' } }, options);
const hotel = new Schema({ ...base, name: text(90), city: text(50), address: text(160), description: text(700), imageUrl: text(700,false), starRating: { type: Number, min: 1,max: 5,default: 4 }, guestRating: { type: Number,min: 0,max: 5,default: 4.5 }, amenities: text(400,false) }, options);
const room = new Schema({ ...base, hotelId: { type: Number, ref: 'Hotel', required: true }, name: text(80), roomNumberPrefix: text(30), type: { type: String, enum: roomTypes, default: 'Standard' }, capacity: { type: Number,min: 1,max: 12,default: 2 }, bedType: text(60), pricePerNight: { type: Number,min: 1000,max: 500000,required: true }, discountPercent: { type: Number,min: 0,max: 60,default: 0 }, totalUnits: { type: Number,min: 1,max: 50,required: true }, amenities: text(500), imageUrl: text(700,false), highlight: text(180,false), inventoryVersion: { type: Number,default: 0 } }, options);
room.virtual('finalPrice').get(function() { return Math.round(this.pricePerNight * (100-this.discountPercent))/100; });
const booking = new Schema({ _id: Number, userId: { type: Number,ref: 'User',required: true }, roomId: { type: Number,ref: 'Room',required: true }, bookingCode: { ...text(20),unique: true }, guestName: text(80), guestEmail: { ...text(120),lowercase: true }, guestPhone: text(25), checkIn: { type: String,required: true }, checkOut: { type: String,required: true }, guests: { type: Number,min: 1,max: 12,required: true }, roomUnits: { type: Number,enum: [1],default: 1 }, specialRequest: text(500,false), totalAmount: { type: Number,min: 0,required: true }, status: { type: String,enum: bookingStatuses,default: 'Pending' }, paymentStatus: { type: String,enum: ['Unpaid','Paid','Refunded'],default: 'Unpaid' } },options);
booking.index({ roomId: 1,checkIn: 1,checkOut: 1,status: 1 }); booking.index({ userId: 1,createdAt: -1 });
const payment = new Schema({ _id: Number, bookingId: { type: Number,ref: 'Booking',required: true,unique: true }, payerName: text(80), amount: { type: Number,required: true,min: 0 }, method: { type: String,enum: paymentMethods,required: true }, status: { type: String,enum: ['Paid'],default: 'Paid' }, transactionReference: { ...text(60),unique: true }, paidAt: { type: Date,default: Date.now } }, options);
const review = new Schema({ _id: Number,hotelId: { type: Number,ref: 'Hotel',required: true },userId: { type: Number,ref: 'User',default: null },reviewerName: text(80),rating: { type: Number,min: 1,max: 5,required: true },comment: text(600),isApproved: { type: Boolean,default: true } },options);
for (const schema of [user,hotel,room,booking,payment,review]) schema.virtual('id').get(function() { return this._id; });
export const User = mongoose.model('User',user);
export const Hotel = mongoose.model('Hotel',hotel);
export const Room = mongoose.model('Room',room);
export const Booking = mongoose.model('Booking',booking);
export const Payment = mongoose.model('Payment',payment);
export const Review = mongoose.model('Review',review);
const Counter = mongoose.model('Counter',new Schema({ _id: String,value: { type: Number,default: 0 } }));
export async function nextId(name) { const doc = await Counter.findByIdAndUpdate(name, { $inc: { value: 1 } }, { upsert: true,returnDocument: 'after' }); return doc.value; }
export async function reserveIds(name,minimum) { await Counter.updateOne({ _id: name },{ $max: { value: minimum } },{ upsert: true }); }
