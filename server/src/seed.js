// src/seed.js
// Remplit la base avec les parcours de src/data/courses.js.
// Pour chacun : calcule le tracé avec OpenRouteService, puis l'enregistre dans MongoDB.
// Lancer avec : npm run seed (on peut le relancer : les parcours existants sont remplacés)

import { connectDB, disconnectDB } from './db.js';
import { Course } from './models/Course.js';
import { COURSES } from './data/courses.js';
import { buildCourseGeometry } from './services/courseBuilder.js';

await connectDB();

for (const c of COURSES) {
  const geometry = await buildCourseGeometry(c.start, c.end);

  await Course.replaceOne(
    { _id: c.id },
    {
      _id: c.id,
      name: c.name,
      difficulty: c.difficulty,
      description: c.description,
      timeLimitMin: c.timeLimitMin,
      ghostConfig: c.ghostConfig,
      ...geometry, // start, end, route, steps, distanceKm
    },
    { upsert: true }, // crée le document s'il n'existe pas encore
  );
  console.log(`✔ ${c.name} : ${geometry.distanceKm} km, ${geometry.route.coordinates.length} points`);
}

await Course.syncIndexes(); // crée l'index géographique s'il manque
await disconnectDB();
console.log('🌱 Seed terminé');
