// src/config.js
// Lit les variables d'environnement depuis server/.env (jamais commité).
// En production (Render...), elles sont définies dans l'interface de l'hébergeur à la place.

import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

export const MONGO_URI = process.env.MONGO_URI;
export const PORT = process.env.PORT || 3001;
export const ORS_API_KEY = process.env.ORS_API_KEY;
// Clé à envoyer (en-tête "x-admin-key") pour créer ou modifier un parcours
export const ADMIN_KEY = process.env.ADMIN_KEY;

if (!MONGO_URI) {
  console.error('❌ MONGO_URI manquant : copie server/.env.example en server/.env et remplis-le.');
  process.exit(1);
}
