// src/routes/courses.js
// Routes HTTP des parcours :
//   GET   /courses                     → liste (sans le tracé, pour le menu)
//   GET   /courses?near=lat,lng&km=20  → liste des parcours qui partent à moins de 20 km
//   GET   /courses/:id                 → un parcours complet (avec tracé et étapes)
//   GET   /courses/:id/gpx             → le tracé en fichier GPX (pour Lockito)
//   POST  /courses                     → crée un parcours          (clé admin requise)
//   PATCH /courses/:id                 → modifie un parcours       (clé admin requise)
//
// Pour POST et PATCH, le départ et l'arrivée sont envoyés au format { latitude, longitude } :
// le serveur calcule lui-même le tracé avec OpenRouteService.

import { Router } from 'express';
import { Course } from '../models/Course.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { buildCourseGeometry, isValidPoint } from '../services/courseBuilder.js';
import { DEFAULT_GHOST_CONFIG } from '../data/courses.js';

export const coursesRouter = Router();

// Champs "simples" qu'on peut fournir à la création ou à la modification
const EDITABLE_FIELDS = ['name', 'difficulty', 'description', 'timeLimitMin', 'ghostConfig'];

// Garde seulement les champs autorisés de body (on ignore le reste, ex : "route" ou "_id")
function pickEditable(body) {
  const result = {};
  for (const field of EDITABLE_FIELDS) {
    if (body[field] !== undefined) result[field] = body[field];
  }
  return result;
}

// GeoJSON [lng, lat] → { latitude, longitude }
const toLatLng = (point) => ({ latitude: point.coordinates[1], longitude: point.coordinates[0] });

// ---------- Lecture ----------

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

// ---------- Export GPX ----------
// GET /courses/:id/gpx → le tracé au format GPX (trace GPS standard), téléchargeable.
// Sert à tester avec une app de faux GPS comme Lockito : on importe le fichier,
// et le faux GPS suit exactement les rues du parcours, à la vitesse choisie.

// Remplace les caractères spéciaux du XML (ex : "&" dans un nom)
const escapeXml = (text) =>
  String(text).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);

coursesRouter.get('/:id/gpx', async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) return res.status(404).json({ error: 'Parcours introuvable' });

  const points = course.route.coordinates
    .map(([lng, lat]) => `      <trkpt lat="${lat}" lon="${lng}"/>`)
    .join('\n');
  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="PacRun" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${escapeXml(course.name)}</name>
    <trkseg>
${points}
    </trkseg>
  </trk>
</gpx>
`;
  res.type('application/gpx+xml');
  // "attachment" : le navigateur télécharge le fichier au lieu de l'afficher
  res.attachment(`pacrun-${course.id}.gpx`);
  res.send(gpx);
});

// ---------- Création ----------
// Exemple de corps :
// {
//   "id": "plage-du-bourget", "name": "Plage du Bourget", "difficulty": "Facile",
//   "timeLimitMin": 12, "description": "...",
//   "start": { "latitude": 45.6414, "longitude": 5.8691 },
//   "end":   { "latitude": 45.6530, "longitude": 5.8590 }
// }
// ghostConfig est facultatif : sinon, réglages par défaut de la difficulté.

coursesRouter.post('/', requireAdmin, async (req, res) => {
  const body = req.body ?? {};
  if (!body.id || !/^[a-z0-9-]+$/.test(body.id)) {
    return res.status(400).json({ error: 'id requis, en minuscules avec tirets (ex : "plage-du-bourget")' });
  }
  if (!isValidPoint(body.start) || !isValidPoint(body.end)) {
    return res.status(400).json({ error: 'start et end requis au format { latitude, longitude }' });
  }
  if (await Course.exists({ _id: body.id })) {
    return res.status(409).json({ error: 'Un parcours avec cet id existe déjà (utilise PATCH pour le modifier)' });
  }

  const fields = pickEditable(body);
  const course = await Course.create({
    _id: body.id,
    ghostConfig: DEFAULT_GHOST_CONFIG[fields.difficulty],
    ...fields,
    ...(await buildCourseGeometry(body.start, body.end)), // tracé calculé par ORS
  });
  res.status(201).json(course); // 201 = "créé"
});

// ---------- Modification ----------
// On n'envoie que ce qui change. Exemples :
//   { "timeLimitMin": 15 }                                → change juste le chrono
//   { "end": { "latitude": 45.66, "longitude": 5.89 } }   → nouvelle arrivée, tracé recalculé

coursesRouter.patch('/:id', requireAdmin, async (req, res) => {
  const body = req.body ?? {};
  const course = await Course.findById(req.params.id);
  if (!course) return res.status(404).json({ error: 'Parcours introuvable' });

  if ((body.start && !isValidPoint(body.start)) || (body.end && !isValidPoint(body.end))) {
    return res.status(400).json({ error: 'start et end doivent être au format { latitude, longitude }' });
  }

  course.set(pickEditable(body));

  // Départ ou arrivée modifié : on recalcule le tracé (en gardant l'autre point tel quel)
  if (body.start || body.end) {
    const start = body.start ?? toLatLng(course.start);
    const end = body.end ?? toLatLng(course.end);
    course.set(await buildCourseGeometry(start, end));
  }

  await course.save(); // vérifie le schéma (ex : difficulté inconnue → erreur 400)
  res.json(course);
});
