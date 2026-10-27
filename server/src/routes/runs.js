// src/routes/runs.js
// Routes HTTP des parties jouées :
//   POST /runs                         → enregistre une partie terminée
//   GET  /runs?playerId=xxx&limit=10   → dernières parties d'un joueur
//   GET  /runs/stats/:playerId         → statistiques cumulées (écran Profil)

import { Router } from 'express';
import { Run } from '../models/Run.js';
import { Course } from '../models/Course.js';

export const runsRouter = Router();

// Identifiant des parties jouées en mode "Quartier libre" (voir app/src/data/courses.ts)
const QUARTER_MODE_ID = 'quartier';

// Champs envoyés par l'app (voir app/src/services/runService.ts)
const RUN_FIELDS = [
  'playerId', 'courseId', 'won', 'score', 'durationS', 'distanceM',
  'pelletsEaten', 'ghostsSpawned', 'ghostHits', 'ghostsEaten', 'finishedAt',
];

// ---------- Enregistrer une partie ----------
// Exemple de corps :
// { "id": "lq3k9x2a7b", "playerId": "p-8f3k2", "courseId": "ponton-t", "won": true,
//   "score": 420, "durationS": 913, "distanceM": 4410, "pelletsEaten": 30,
//   "ghostsSpawned": 4, "ghostHits": 1, "ghostsEaten": 1, "finishedAt": "2026-10-27T15:30:00Z" }

runsRouter.post('/', async (req, res) => {
  const body = req.body ?? {};
  if (!body.id || !body.playerId || !body.courseId || typeof body.won !== 'boolean') {
    return res.status(400).json({ error: 'id, playerId, courseId et won sont requis' });
  }

  // Déjà reçue (l'app a réessayé l'envoi) : on renvoie simplement l'existante
  const existing = await Run.findById(body.id);
  if (existing) return res.json(existing);

  // "quartier" = mode Quartier libre de l'app : pas un parcours de la base, mais accepté
  if (body.courseId !== QUARTER_MODE_ID && !(await Course.exists({ _id: body.courseId }))) {
    return res.status(404).json({ error: 'Parcours introuvable' });
  }

  const run = { _id: body.id };
  for (const field of RUN_FIELDS) {
    if (body[field] !== undefined) run[field] = body[field];
  }
  res.status(201).json(await Run.create(run));
});

// ---------- Dernières parties d'un joueur ----------

runsRouter.get('/', async (req, res) => {
  if (!req.query.playerId) return res.status(400).json({ error: 'playerId requis' });
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  const runs = await Run.find({ playerId: String(req.query.playerId) })
    .sort({ finishedAt: -1 }) // les plus récentes d'abord
    .limit(limit);
  res.json(runs);
});

// ---------- Statistiques d'un joueur ----------
// Une "agrégation" MongoDB calcule des totaux directement dans la base :
//   $match → garde les parties du joueur
//   $group → les regroupe en une seule ligne en additionnant ($sum) ou en prenant le max ($max)

runsRouter.get('/stats/:playerId', async (req, res) => {
  const [stats] = await Run.aggregate([
    { $match: { playerId: req.params.playerId } },
    {
      $group: {
        _id: null,
        runs: { $sum: 1 },
        wins: { $sum: { $cond: ['$won', 1, 0] } },
        distanceM: { $sum: '$distanceM' },
        durationS: { $sum: '$durationS' },
        pelletsEaten: { $sum: '$pelletsEaten' },
        ghostsEaten: { $sum: '$ghostsEaten' },
        // fantôme esquivé = apparu sans t'attraper
        ghostsDodged: { $sum: { $max: [0, { $subtract: ['$ghostsSpawned', '$ghostHits'] }] } },
        bestScore: { $max: '$score' },
      },
    },
  ]);

  // Aucune partie : tout à zéro
  const empty = { runs: 0, wins: 0, distanceM: 0, durationS: 0, pelletsEaten: 0, ghostsEaten: 0, ghostsDodged: 0, bestScore: 0 };
  const { _id, ...totals } = stats ?? empty;
  res.json(totals);
});
