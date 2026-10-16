// src/seed.js
// Remplit la base avec les parcours de src/data/courses.js.
// Pour chacun : calcule le tracé avec OpenRouteService, puis l'enregistre dans MongoDB.
// Lancer avec : npm run seed (on peut le relancer : les parcours existants sont remplacés)

import { connectDB, disconnectDB } from './db.js';
import { Course } from './models/Course.js';
import { COURSES } from './data/courses.js';
import { fetchRoute } from './services/ors.js';

// { latitude, longitude } → [lng, lat] (ordre GeoJSON)
const toLngLat = (p) => [p.longitude, p.latitude];

await connectDB();

for (const c of COURSES) {
  const start = toLngLat(c.start);
  const end = toLngLat(c.end);
  const { route, steps, distanceM } = await fetchRoute(start, end);

  await Course.replaceOne(
    { _id: c.id },
    {
      _id: c.id,
      name: c.name,
      difficulty: c.difficulty,
      description: c.description,
      timeLimitMin: c.timeLimitMin,
      distanceKm: Math.round(distanceM / 100) / 10, // ex : 2345 m → 2.3 km
      start: { type: 'Point', coordinates: start },
      end: { type: 'Point', coordinates: end },
      route,
      steps,
      ghostConfig: c.ghostConfig,
    },
    { upsert: true }, // crée le document s'il n'existe pas encore
  );
  console.log(`✔ ${c.name} : ${(distanceM / 1000).toFixed(2)} km, ${route.coordinates.length} points`);
}

await Course.syncIndexes(); // crée l'index géographique s'il manque
await disconnectDB();
console.log('🌱 Seed terminé');
