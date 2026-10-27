// src/server.js
// Point d'entrée de l'API. Lancer avec : npm run dev (redémarre à chaque modification)
//
// Chaque groupe de routes est dans son propre fichier (src/routes/) et branché ici :
//   /health      → l'API répond-elle ?
//   /courses     → parcours : liste, détail, création, modification   (routes/courses.js)
//   /directions  → itinéraire entre deux points                       (routes/directions.js)
//   /runs        → parties jouées et statistiques du joueur            (routes/runs.js)
//   /players     → joueurs et pseudos                                  (routes/players.js)
//   /docs        → page de test interactive Swagger                    (docs/openapi.js)

import express from 'express';
import cors from 'cors';
import { PORT } from './config.js';
import { connectDB, isDBConnected } from './db.js';
import { coursesRouter } from './routes/courses.js';
import { directionsRouter } from './routes/directions.js';
import { runsRouter } from './routes/runs.js';
import { playersRouter } from './routes/players.js';
import swaggerUi from 'swagger-ui-express';
import { openapi } from './docs/openapi.js';

const app = express();
app.use(cors());          // autorise les appels venant d'autres origines
app.use(express.json());  // lit le JSON envoyé dans le corps des requêtes

// Petite route pour vérifier que l'API répond, et si la base est connectée
app.get('/health', (req, res) => res.json({ ok: true, db: isDBConnected() }));

app.use('/courses', coursesRouter);
app.use('/directions', directionsRouter);
app.use('/runs', runsRouter);
app.use('/players', playersRouter);

// Page de test interactive (Swagger UI) : http://localhost:3001/docs
// + la description brute, utilisable par d'autres outils (Postman, Insomnia...) : /docs/openapi.json
app.get('/docs/openapi.json', (req, res) => res.json(openapi));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi, {
  customSiteTitle: 'API PacRun',
  swaggerOptions: { persistAuthorization: true }, // garde la clé admin après un rechargement
}));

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

// 1. On ouvre le port tout de suite : Render vérifie qu'il s'ouvre dans les premières secondes.
//    '0.0.0.0' : accessible depuis l'extérieur (téléphone, Render), pas seulement depuis le PC.
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 API PacRun sur http://localhost:${PORT}`);
});

// 2. Puis on se connecte à la base. Les requêtes arrivées entre-temps attendent
//    la connexion (Mongoose les met en file). Si elle échoue, on arrête le serveur
//    avec un message clair : Render affichera l'erreur dans les logs.
try {
  await connectDB();
} catch (err) {
  console.error('❌ Connexion MongoDB impossible :', err.message);
  console.error('   → Vérifie MONGO_URI et la liste "Network Access" dans Atlas (0.0.0.0/0).');
  process.exit(1);
}
