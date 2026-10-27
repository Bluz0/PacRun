// src/server.js
// Point d'entrée de l'API. Lancer avec : npm run dev (redémarre à chaque modification)
//
// Chaque groupe de routes est dans son propre fichier (src/routes/) et branché ici :
//   /health      → l'API répond-elle ?
//   /courses     → parcours : liste, détail, création, modification   (routes/courses.js)
//   /directions  → itinéraire entre deux points                       (routes/directions.js)
//   /runs        → parties jouées et statistiques du joueur            (routes/runs.js)
//   /players     → joueurs et pseudos                                  (routes/players.js)

import express from 'express';
import cors from 'cors';
import { PORT } from './config.js';
import { connectDB } from './db.js';
import { coursesRouter } from './routes/courses.js';
import { directionsRouter } from './routes/directions.js';
import { runsRouter } from './routes/runs.js';
import { playersRouter } from './routes/players.js';

const app = express();
app.use(cors());          // autorise les appels venant d'autres origines
app.use(express.json());  // lit le JSON envoyé dans le corps des requêtes

// Petite route pour vérifier que l'API répond
app.get('/health', (req, res) => res.json({ ok: true }));

app.use('/courses', coursesRouter);
app.use('/directions', directionsRouter);
app.use('/runs', runsRouter);
app.use('/players', playersRouter);

// Gestion des erreurs : Express 5 transmet ici les erreurs des routes async
app.use((err, req, res, next) => {
  // Données refusées par le schéma Mongoose (ex : difficulté inconnue, score négatif)
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ error: err.message });
  }
  // JSON mal formé dans le corps de la requête
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON invalide' });
  }
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
});

// On se connecte à la base AVANT d'accepter des requêtes
try {
  await connectDB();
  // '0.0.0.0' : accessible depuis le téléphone sur le même Wi-Fi, pas seulement depuis le PC
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 API PacRun sur http://localhost:${PORT}`);
  });
} catch (err) {
  console.error('❌ Connexion MongoDB impossible :', err.message);
  process.exit(1);
}
