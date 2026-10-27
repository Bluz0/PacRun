// src/data/courses.ts
// Parcours embarqués dans l'app : utilisés seulement si le serveur n'a jamais pu être joint
// (pas de réseau au premier lancement). Sinon, les parcours viennent de l'API
// (voir src/services/courseService.ts). Garder ces données alignées avec server/src/data/courses.js.

// Réglages des fantômes poursuivants (générés le long du tracé, derrière le joueur)
export type GhostConfig = {
  maxActive: number;                  // nombre max de fantômes en même temps
  firstSpawnDelaySec: number;         // délai avant la 1re apparition
  spawnEverySec: [number, number];    // intervalle aléatoire [min, max] entre 2 apparitions
  spawnDistanceM: [number, number];   // distance aléatoire [min, max] derrière toi (le long du tracé)
  baseSpeedMps: number;               // vitesse "plancher" du fantôme (m/s), même si tu t'arrêtes
  pursuitFactor: number;              // part de TON allure que le fantôme copie (0.7 = 70 %)
};
// Vitesse fantôme = (baseSpeedMps + pursuitFactor × ta vitesse) × petit facteur aléatoire.
// Tu lui échappes si ta vitesse > baseSpeedMps / (1 - pursuitFactor).
// ex : base 0.6 et facteur 0.75 -> il faut tenir plus de 2.4 m/s (~8.6 km/h).

export type Difficulty = 'Facile' | 'Moyen' | 'Difficile';

export type Course = {
  id: string;
  name: string;
  difficulty: Difficulty;
  distanceKm: number;   // distance indicative affichée dans le menu
  timeLimitMin: number; // contrainte de temps (chrono du run)
  endZone: { latitude: number; longitude: number };
  ghostConfig: GhostConfig;
  description: string;
};

export const COURSES: Course[] = [
  {
    id: 'tour-du-port',
    name: 'Tour du Port',
    difficulty: 'Facile',
    distanceKm: 2.3,
    timeLimitMin: 10,
    endZone: { latitude: 45.655681, longitude: 5.861741 },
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
    distanceKm: 4.4,
    timeLimitMin: 18,
    endZone: { latitude: 45.662759, longitude: 5.895662 },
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
    distanceKm: 10.1,
    timeLimitMin: 55,
    endZone: { latitude: 45.709975, longitude: 5.889754 },
    ghostConfig: {
      maxActive: 3,
      firstSpawnDelaySec: 20,
      spawnEverySec: [25, 45],
      spawnDistanceM: [80, 140],
      baseSpeedMps: 0.6,
      pursuitFactor: 0.75,
    },
    description: 'Long parcours le long du lac. Jusqu\'à trois fantômes aux trousses : garde le rythme !',
  },
];
// ---------- Mode "Quartier libre" ----------
// Pas de parcours : des pastilles sur toutes les rues autour du joueur (voir game/web/quarter.ts).
// Ce n'est pas un vrai parcours du serveur : l'identifiant "quartier" est reconnu spécialement
// par POST /runs (server/src/routes/runs.js) pour enregistrer les parties.
export const QUARTER_MODE_ID = 'quartier';

export const QUARTER_COURSE: Course = {
  id: QUARTER_MODE_ID,
  name: 'Quartier libre',
  difficulty: 'Moyen',
  distanceKm: 0,
  timeLimitMin: 15,
  endZone: { latitude: 0, longitude: 0 }, // pas d'arrivée : on gagne en mangeant assez de pastilles
  ghostConfig: {
    maxActive: 2,
    firstSpawnDelaySec: 30,
    spawnEverySec: [30, 55],
    spawnDistanceM: [100, 160],
    baseSpeedMps: 0.6,
    pursuitFactor: 0.7,
  },
  description: 'Pas de parcours : mange les pastilles des rues autour de toi, où tu veux.',
};
