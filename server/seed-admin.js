import mongoose from 'mongoose';
import { User } from './models/User.js';
import { checkNewCredentials, hashPassword } from './credentials.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env first');
  process.exit(1);
}

const problem = checkNewCredentials({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
if (problem) {
  console.error(`ADMIN_PASSWORD is not valid: ${problem}`);
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await User.init();

  const email = ADMIN_EMAIL.trim().toLowerCase();
  const admin = (await User.findOne({ email })) ?? new User({ email });
  admin.set({ role: 'admin', passwordHash: await hashPassword(ADMIN_PASSWORD) });
  await admin.save();

  console.log(`Administrator ${admin.email} is ready`);
} catch (err) {
  console.error(`Creating the administrator failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}