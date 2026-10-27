// src/db.js
// Connexion à MongoDB via Mongoose.

import mongoose from 'mongoose';
import { MONGO_URI } from './config.js';

export async function connectDB() {
  // Abandonne au bout de 10 s au lieu de 30 s par défaut : en cas de problème
  // (IP non autorisée dans Atlas, mauvais mot de passe...), l'erreur apparaît vite dans les logs.
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log(`✅ MongoDB connecté (base "${mongoose.connection.name}")`);
}

// true si la connexion à la base est active
export function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
