// src/docs/openapi.js
// Description de l'API au format OpenAPI 3 (anciennement "Swagger").
// Elle sert à générer la page de test interactive : http://localhost:3001/docs
// (et https://pacrun.onrender.com/docs une fois déployée).
//
// ⚠️ Ce fichier décrit l'API mais ne la fait pas fonctionner : si tu ajoutes ou modifies
// une route dans src/routes/, pense à mettre à jour sa description ici.

// ---------- Morceaux réutilisables (schémas) ----------

const LatLng = {
  type: 'object',
  required: ['latitude', 'longitude'],
  properties: {
    latitude: { type: 'number', example: 45.6414 },
    longitude: { type: 'number', example: 5.8691 },
  },
};

const GeoPoint = {
  type: 'object',
  description: 'Point GeoJSON : coordinates = [longitude, latitude]',
  properties: {
    type: { type: 'string', example: 'Point' },
    coordinates: { type: 'array', items: { type: 'number' }, example: [5.8691, 45.6414] },
  },
};

const GhostConfig = {
  type: 'object',
  description: 'Réglages des fantômes (voir app/src/data/courses.ts)',
  properties: {
    maxActive: { type: 'integer', example: 2 },
    firstSpawnDelaySec: { type: 'number', example: 30 },
    spawnEverySec: { type: 'array', items: { type: 'number' }, example: [30, 55] },
    spawnDistanceM: { type: 'array', items: { type: 'number' }, example: [100, 160] },
    baseSpeedMps: { type: 'number', example: 0.6 },
    pursuitFactor: { type: 'number', example: 0.7 },
  },
};

const Difficulty = { type: 'string', enum: ['Facile', 'Moyen', 'Difficile'] };

const CourseSummary = {
  type: 'object',
  properties: {
    id: { type: 'string', example: 'ponton-t' },
    name: { type: 'string', example: 'Ponton en T' },
    difficulty: Difficulty,
    description: { type: 'string' },
    timeLimitMin: { type: 'number', example: 18 },
    distanceKm: { type: 'number', example: 4.4 },
    start: GeoPoint,
    end: GeoPoint,
    ghostConfig: GhostConfig,
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};

const Course = {
  allOf: [
    { $ref: '#/components/schemas/CourseSummary' },
    {
      type: 'object',
      properties: {
        route: {
          type: 'object',
          description: 'Tracé GeoJSON (LineString), points au format [longitude, latitude]',
          properties: {
            type: { type: 'string', example: 'LineString' },
            coordinates: { type: 'array', items: { type: 'array', items: { type: 'number' } } },
          },
        },
        steps: { type: 'array', items: { $ref: '#/components/schemas/Step' } },
      },
    },
  ],
};

const Step = {
  type: 'object',
  description: 'Étape de navigation OpenRouteService',
  properties: {
    type: { type: 'integer', description: '0 gauche, 1 droite, 10 arrivée, 11 départ...', example: 1 },
    instruction: { type: 'string', example: 'Tournez à droite sur Avenue du Lac' },
    name: { type: 'string' },
    distance: { type: 'number', example: 81.1 },
    way_points: { type: 'array', items: { type: 'integer' }, example: [0, 2] },
  },
};

const RunResult = {
  type: 'object',
  properties: {
    won: { type: 'boolean', example: true },
    score: { type: 'number', minimum: 0, example: 420 },
    durationS: { type: 'number', example: 913 },
    distanceM: { type: 'number', example: 4410 },
    pelletsEaten: { type: 'integer', example: 30 },
    ghostsSpawned: { type: 'integer', example: 4 },
    ghostHits: { type: 'integer', example: 1 },
    ghostsEaten: { type: 'integer', example: 1 },
    finishedAt: { type: 'string', format: 'date-time' },
  },
};

const ErrorSchema = {
  type: 'object',
  properties: { error: { type: 'string', example: 'Parcours introuvable' } },
};

// ---------- Réponses et paramètres fréquents ----------

const json = (schema) => ({ 'application/json': { schema } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const errorResponse = (description) => ({ description, content: json(ref('Error')) });

const idParam = (name, example, description) => ({
  name, in: 'path', required: true, description, schema: { type: 'string', example },
});

// ---------- Description complète ----------

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'API PacRun',
    version: '1.0.0',
    description:
      'Parcours, itinéraires, parties et joueurs de PacRun.\n\n' +
      '**Routes admin** (création / modification de parcours) : clique sur **Authorize** ' +
      'et colle la valeur de `ADMIN_KEY` (fichier server/.env).\n\n' +
      'Positions : en entrée `{ latitude, longitude }` ; dans les réponses GeoJSON `[longitude, latitude]`.',
  },
  // Adresse relative : la page fonctionne aussi bien en local que sur Render
  servers: [{ url: '/' }],
  tags: [
    { name: 'Parcours' },
    { name: 'Itinéraires' },
    { name: 'Parties' },
    { name: 'Joueurs' },
    { name: 'Divers' },
  ],
  components: {
    securitySchemes: {
      adminKey: { type: 'apiKey', in: 'header', name: 'x-admin-key', description: 'Valeur de ADMIN_KEY' },
    },
    schemas: { LatLng, GeoPoint, GhostConfig, CourseSummary, Course, Step, RunResult, Error: ErrorSchema },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Divers'],
        summary: "L'API répond-elle ? La base est-elle connectée ?",
        responses: {
          200: {
            description: 'OK',
            content: json({ type: 'object', properties: { ok: { type: 'boolean' }, db: { type: 'boolean' } } }),
          },
        },
      },
    },

    '/courses': {
      get: {
        tags: ['Parcours'],
        summary: 'Liste des parcours (sans le tracé)',
        parameters: [
          {
            name: 'near', in: 'query', description: 'Seulement les parcours qui partent près de ce point : "latitude,longitude"',
            schema: { type: 'string', example: '45.6414,5.8691' },
          },
          { name: 'km', in: 'query', description: 'Rayon de recherche pour near (défaut : 20)', schema: { type: 'number', example: 5 } },
        ],
        responses: {
          200: { description: 'Liste', content: json({ type: 'array', items: ref('CourseSummary') }) },
          400: errorResponse('near mal formé'),
        },
      },
      post: {
        tags: ['Parcours'],
        summary: 'Créer un parcours (admin) : le tracé est calculé par OpenRouteService',
        security: [{ adminKey: [] }],
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['id', 'start', 'end'],
            properties: {
              id: { type: 'string', pattern: '^[a-z0-9-]+$', example: 'centre-chambery' },
              name: { type: 'string', example: 'Centre de Chambéry' },
              difficulty: Difficulty,
              description: { type: 'string', example: 'Les Éléphants et le château' },
              timeLimitMin: { type: 'number', example: 15 },
              start: { ...LatLng, example: { latitude: 45.5665, longitude: 5.922 } },
              end: { ...LatLng, example: { latitude: 45.5715, longitude: 5.9175 } },
              ghostConfig: { ...GhostConfig, description: 'Facultatif : sinon réglages par défaut de la difficulté' },
            },
          }),
        },
        responses: {
          201: { description: 'Créé', content: json(ref('Course')) },
          400: errorResponse('Données invalides'),
          401: errorResponse('Clé admin manquante ou invalide'),
          409: errorResponse('Un parcours avec cet id existe déjà'),
        },
      },
    },

    '/courses/{id}': {
      get: {
        tags: ['Parcours'],
        summary: 'Un parcours complet (avec tracé et étapes)',
        parameters: [idParam('id', 'ponton-t', 'Identifiant du parcours')],
        responses: {
          200: { description: 'Parcours', content: json(ref('Course')) },
          404: errorResponse('Parcours introuvable'),
        },
      },
      patch: {
        tags: ['Parcours'],
        summary: "Modifier un parcours (admin) : n'envoyer que ce qui change",
        description: 'Si `start` ou `end` est envoyé, le tracé est recalculé (l\'autre point reste tel quel).',
        security: [{ adminKey: [] }],
        parameters: [idParam('id', 'ponton-t', 'Identifiant du parcours')],
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            properties: {
              name: { type: 'string' },
              difficulty: Difficulty,
              description: { type: 'string' },
              timeLimitMin: { type: 'number', example: 15 },
              start: LatLng,
              end: LatLng,
              ghostConfig: GhostConfig,
            },
            example: { timeLimitMin: 15 },
          }),
        },
        responses: {
          200: { description: 'Parcours modifié', content: json(ref('Course')) },
          400: errorResponse('Données invalides'),
          401: errorResponse('Clé admin manquante ou invalide'),
          404: errorResponse('Parcours introuvable'),
        },
      },
    },

    '/courses/{id}/gpx': {
      get: {
        tags: ['Parcours'],
        summary: 'Tracé du parcours en fichier GPX (pour un faux GPS comme Lockito)',
        parameters: [idParam('id', 'ponton-t', 'Identifiant du parcours')],
        responses: {
          200: { description: 'Fichier GPX', content: { 'application/gpx+xml': { schema: { type: 'string' } } } },
          404: errorResponse('Parcours introuvable'),
        },
      },
    },

    '/directions': {
      get: {
        tags: ['Itinéraires'],
        summary: 'Itinéraire entre deux points (trajet d\'approche de l\'app)',
        parameters: [
          { name: 'from', in: 'query', required: true, schema: { type: 'string', example: '45.6482,5.8596' }, description: '"latitude,longitude"' },
          { name: 'to', in: 'query', required: true, schema: { type: 'string', example: '45.6414,5.8691' }, description: '"latitude,longitude"' },
        ],
        responses: {
          200: {
            description: 'Itinéraire',
            content: json({
              type: 'object',
              properties: {
                coordinates: { type: 'array', items: { type: 'array', items: { type: 'number' } } },
                steps: { type: 'array', items: ref('Step') },
              },
            }),
          },
          400: errorResponse('Paramètres mal formés'),
          502: errorResponse('OpenRouteService indisponible'),
        },
      },
    },

    '/runs': {
      post: {
        tags: ['Parties'],
        summary: 'Enregistrer une partie terminée',
        description: "Renvoyer une partie avec le même `id` ne crée pas de doublon (l'existante est renvoyée).",
        requestBody: {
          required: true,
          content: json({
            allOf: [
              {
                type: 'object',
                required: ['id', 'playerId', 'courseId', 'won'],
                properties: {
                  id: { type: 'string', example: 'swagger-test-1' },
                  playerId: { type: 'string', example: 'p-swagger' },
                  courseId: { type: 'string', example: 'ponton-t', description: 'Identifiant du parcours, ou "quartier" pour le mode Quartier libre' },
                },
              },
              ref('RunResult'),
            ],
          }),
        },
        responses: {
          201: { description: 'Enregistrée' },
          200: { description: 'Déjà enregistrée (renvoi)' },
          400: errorResponse('Données invalides'),
          404: errorResponse('Parcours introuvable'),
        },
      },
      get: {
        tags: ['Parties'],
        summary: "Dernières parties d'un joueur",
        parameters: [
          { name: 'playerId', in: 'query', required: true, schema: { type: 'string', example: 'p-swagger' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', example: 10, maximum: 50 } },
        ],
        responses: { 200: { description: 'Parties, les plus récentes d\'abord' }, 400: errorResponse('playerId requis') },
      },
    },

    '/runs/stats/{playerId}': {
      get: {
        tags: ['Parties'],
        summary: "Statistiques cumulées d'un joueur (écran Profil)",
        parameters: [idParam('playerId', 'p-swagger', 'Identifiant du joueur')],
        responses: {
          200: {
            description: 'Totaux (tout à zéro si aucune partie)',
            content: json({
              type: 'object',
              properties: {
                runs: { type: 'integer' }, wins: { type: 'integer' }, distanceM: { type: 'number' },
                durationS: { type: 'number' }, pelletsEaten: { type: 'integer' }, ghostsEaten: { type: 'integer' },
                ghostsDodged: { type: 'integer' }, bestScore: { type: 'number' },
              },
            }),
          },
        },
      },
    },

    '/players/{id}': {
      put: {
        tags: ['Joueurs'],
        summary: 'Créer le joueur, ou changer son pseudo',
        parameters: [idParam('id', 'p-swagger', 'Identifiant généré par l\'app')],
        requestBody: {
          required: true,
          content: json({
            type: 'object',
            required: ['username'],
            properties: { username: { type: 'string', minLength: 3, maxLength: 20, example: 'Amine' } },
          }),
        },
        responses: { 200: { description: 'Joueur' }, 400: errorResponse('Pseudo invalide') },
      },
      get: {
        tags: ['Joueurs'],
        summary: "Infos d'un joueur",
        parameters: [idParam('id', 'p-swagger', 'Identifiant du joueur')],
        responses: { 200: { description: 'Joueur' }, 404: errorResponse('Joueur introuvable') },
      },
    },
  },
};
