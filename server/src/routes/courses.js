// src/routes/courses.js
// Routes HTTP des parcours :
//   GET /courses                     → liste (sans le tracé, pour le menu)
//   GET /courses?near=lat,lng&km=20  → liste des parcours qui partent à moins de 20 km
//   GET /courses/:id                 → un parcours complet (avec tracé et étapes)

import { Router } from 'express';
import { Course } from '../models/Course.js';

export const coursesRouter = Router();

coursesRouter.get('/', async (req, res) => {
  const filter = {};

  if (req.query.near) {
    const [lat, lng] = String(req.query.near).split(',').map(Number);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ error: 'Format attendu : near=latitude,longitude' });
    }
    const km = Number(req.query.km) || 20;
    filter.start = {
      $near: {
        $geometry: { type: 'Point', coordinates: [lng, lat] },
        $maxDistance: km * 1000, // en mètres
      },
    };
  }

  // .select('-route -steps') : on n'envoie pas le tracé (lourd) dans la liste
  const query = Course.find(filter).select('-route -steps');
  // $near trie déjà par distance ; sinon on trie du plus court au plus long
  if (!req.query.near) query.sort({ distanceKm: 1 });

  res.json(await query);
});

coursesRouter.get('/:id', async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) return res.status(404).json({ error: 'Parcours introuvable' });
  res.json(course);
});
