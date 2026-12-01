import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { User,Hotel,Room,Review,reserveIds } from './models/index.js';
import { connectDatabase,closeDatabase } from './database.js';
export async function seedDatabase() {
  const data = JSON.parse(await readFile(new URL('./data/catalogue.json',import.meta.url),'utf8'));
  for (const [name,Model] of [['hotels',Hotel],['rooms',Room],['reviews',Review]]) {
    for (const item of data[name]) {
      const { id,updatedAt,createdAt,...fields } = item;
      await Model.updateOne({ _id: id },{ $setOnInsert: { ...fields,createdAt: new Date(createdAt.replace(' ','T')+'Z') } },{ upsert: true,timestamps: false });
    }
    await reserveIds(name,Math.max(...data[name].map(x=>x.id)));
  }
  if (!await User.exists({ role: 'Admin' })) {
    await User.create({ _id: 1,fullName: 'Project Admin',email: process.env.ADMIN_EMAIL || 'admin@aurastay.com',phone: '03001234567',passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123',12),role: 'Admin' });
  }
  const highest = await User.findOne().sort({ _id: -1 });
  await reserveIds('users',highest?._id || 1);
  await Promise.all([User.init(),Hotel.init(),Room.init(),BookingIndexes(),Review.init()]);
}
async function BookingIndexes() { const { Booking,Payment } = await import('./models/index.js'); await Promise.all([Booking.init(),Payment.init()]); }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await connectDatabase(); await seedDatabase(); console.log('AuraStay catalogue seeded without overwriting existing records.'); } finally { await closeDatabase(); }
}
