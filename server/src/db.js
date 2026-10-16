// src/db.js
// Connexion à MongoDB via Mongoose.

import mongoose from 'mongoose';
import { MONGO_URI } from './config.js';

export async function connectDB() {
  await mongoose.connect(MONGO_URI);
  console.log(`✅ MongoDB connecté (base "${mongoose.connection.name}")`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
