// src/data/courses.js
// Définition des parcours à enregistrer en base (utilisé par seed.js).
// Le tracé n'est pas écrit ici : il est calculé par OpenRouteService au moment du seed.
// Positions au format { latitude, longitude } pour rester lisibles.

// Départ commun : campus USMB du Bourget-du-Lac
export const USMB_CAMPUS = { latitude: 45.6413771, longitude: 5.8691124 };

export const COURSES = [
  {
    id: 'tour-du-port',
    name: 'Tour du Port',
    difficulty: 'Facile',
    timeLimitMin: 10,
    start: USMB_CAMPUS,
    end: { latitude: 45.655681, longitude: 5.861741 },
    ghostConfig: {
      maxActive: 1,
      firstSpawnDelaySec: 45,
      spawnEverySec: [40, 70],
      spawnDistanceM: [120, 180],
      baseSpeedMps: 0.5,
      pursuitFactor: 0.6,
    },
    description: 'Un tour tranquille le long du lac. Un seul fantôme te court après.',
  },
  {
    id: 'ponton-t',
    name: 'Ponton en T',
    difficulty: 'Moyen',
    timeLimitMin: 18,
    start: USMB_CAMPUS,
    end: { latitude: 45.662759, longitude: 5.895662 },
    ghostConfig: {
      maxActive: 2,
      firstSpawnDelaySec: 30,
      spawnEverySec: [30, 55],
      spawnDistanceM: [100, 160],
      baseSpeedMps: 0.6,
      pursuitFactor: 0.7,
    },
    description: 'Ponton en T : deux fantômes peuvent te poursuivre en même temps.',
  },
  {
    id: 'port-memard',
    name: 'Port Memard',
    difficulty: 'Difficile',
    timeLimitMin: 55,
    start: USMB_CAMPUS,
    end: { latitude: 45.709975, longitude: 5.889754 },
    ghostConfig: {
      maxActive: 3,
      firstSpawnDelaySec: 20,
      spawnEverySec: [25, 45],
      spawnDistanceM: [80, 140],
      baseSpeedMps: 0.6,
      pursuitFactor: 0.75,
    },
    description: "Long parcours le long du lac. Jusqu'à trois fantômes aux trousses : garde le rythme !",
  },
];

// Réglages des fantômes utilisés quand un parcours est créé sans ghostConfig (POST /courses)
export const DEFAULT_GHOST_CONFIG = {
  Facile: COURSES[0].ghostConfig,
  Moyen: COURSES[1].ghostConfig,
  Difficile: COURSES[2].ghostConfig,
};
