// scripts/snapshot-courses.mjs
// Copie les tracés des parcours depuis l'API vers l'app (src/data/courseRoutes.ts).
// Ils servent de dernier recours hors ligne : même un téléphone qui n'a jamais
// joint le serveur a les vrais tracés (sinon : ligne droite jusqu'à l'arrivée).
//
// Lancer avec : npm run courses:snapshot
// À relancer après avoir créé ou modifié un parcours sur le serveur.
// Par défaut, l'API Render ; pour l'API du PC : npm run courses:snapshot -- http://localhost:3001

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API_URL = process.argv[2] ?? 'https://pacrun.onrender.com';
const OUT_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/courseRoutes.ts');

async function getJson(urlPath) {
  // Long délai : Render peut mettre jusqu'à 1 min à se réveiller
  const res = await fetch(API_URL + urlPath, { signal: AbortSignal.timeout(90000) });
  if (!res.ok) throw new Error(`${res.status} sur ${urlPath}`);
  return res.json();
}

console.log(`📡 API : ${API_URL}`);
const courses = await getJson('/courses');
const routes = {};
for (const c of courses) {
  const full = await getJson(`/courses/${c.id}`);
  routes[c.id] = { coordinates: full.route.coordinates, steps: full.steps };
  console.log(`✔ ${c.name} : ${full.route.coordinates.length} points, ${full.steps.length} étapes`);
}

fs.writeFileSync(
  OUT_FILE,
  '// src/data/courseRoutes.ts\n' +
    '// ⚠️ Fichier GÉNÉRÉ par scripts/snapshot-courses.mjs (npm run courses:snapshot) : ne pas modifier.\n' +
    '// Tracés des parcours intégrés à l\'app, utilisés hors ligne si le téléphone ne les a pas en mémoire.\n\n' +
    "import type { GameRoute } from '../game/route';\n\n" +
    `export const COURSE_ROUTES: Record<string, GameRoute> = ${JSON.stringify(routes)};\n`,
);
console.log(`✅ ${Object.keys(routes).length} tracés écrits dans src/data/courseRoutes.ts`);
