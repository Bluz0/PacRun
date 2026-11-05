// src/game/config.ts
// Tous les réglages "gameplay" au même endroit.
// Ces valeurs sont recopiées dans la page web de la carte (voir buildGameHtml.ts),
// on peut donc les utiliser directement par leur nom dans les fichiers de game/web/.

// Position utilisée si le GPS est refusé ou ne répond pas.
export const FALLBACK_LOCATION = { latitude: 45.6482, longitude: 5.8596 };

// ---------- Carte hors ligne ----------
// Dossier des fichiers de la page du jeu intégrés à l'app (carte, librairies, police),
// générés par "npm run map:build" dans android/app/src/main/assets/web/.
export const GAME_ASSETS_URL = 'file:///android_asset/web/';

// Limites de la caméra : [[ouest, sud], [est, nord]].
// Zone de la carte (BBOX dans scripts/build-map.mjs) + une petite marge.
export const MAP_BOUNDS: [[number, number], [number, number]] = [
  [5.72, 45.47],
  [6.08, 45.83],
];

export const GAME_CONFIG = {
  // --- Pastilles ---
  EAT_RADIUS_M: 12,               // distance à laquelle on mange une pastille
  PELLET_SPACING_M: 20,           // espace entre deux pastilles sur le tracé
  POWER_PELLET_EVERY: 8,          // 1 pastille sur N est une pastille de pouvoir
  NORMAL_PELLET_SCORE: 10,
  NORMAL_PELLET_TIME_BONUS_S: 3,  // secondes gagnées par pastille normale
  POWER_PELLET_SCORE: 50,
  POWER_MODE_DURATION_MS: 8000,   // durée pendant laquelle on peut manger les fantômes

  // --- Arrivée ---
  WIN_RADIUS_M: 20,               // distance à l'arrivée pour gagner

  // --- Fruits bonus ---
  FRUIT_EVERY_SEC: [45, 75],      // intervalle aléatoire entre deux fruits
  FRUIT_LIFETIME_S: 30,           // durée avant que le fruit disparaisse
  FRUIT_DISTANCE_M: [80, 200],    // distance d'apparition (par les rues)
  FRUIT_SCORE: 300,
  FRUIT_TIME_BONUS_S: 15,

  // --- Fantômes ---
  GHOST_CATCH_RADIUS_M: 10,       // distance (à vol d'oiseau) à partir de laquelle un fantôme t'attrape
  GHOST_SCORE_PENALTY: 50,        // pièces perdues quand tu te fais attraper
  GHOST_TIME_PENALTY_S: 10,       // secondes perdues
  GHOST_GRACE_MS: 4000,           // immunité après une capture (évite l'enchaînement)
  GHOST_EAT_SCORE: 200,           // bonus si tu manges un fantôme en mode pouvoir
  GHOST_SPEED_FACTOR: 1.5,        // multiplie la vitesse de poursuite de TOUS les parcours (1 = réglages du serveur)
  GHOST_MAX_SPEED_MPS: 4.5,       // vitesse maximale des fantômes (16 km/h) : en sprintant au-delà, tu les sèmes
  GHOST_MIN_SPEED_MPS: 2.0,       // vitesse minimale des fantômes (marche rapide), même si tu t'arrêtes
  GHOST_FRIGHTENED_SPEED: 0.6,    // vitesse des fantômes apeurés (mode pouvoir), en part de la normale
  GHOST_SCATTER_OFFSET_M: 80,     // en dispersion, chaque fantôme vise un coin à 80 m de toi
  // Alternance des modes, en secondes : la dernière ligne dure jusqu'à la fin de la partie.
  // "scatter" = dispersion (court répit), "chase" = chasse.
  GHOST_MODE_SCHEDULE: [
    ['scatter', 5], ['chase', 30],
    ['scatter', 5], ['chase', 0],
  ],
  GHOST_AMBUSH_CLOSE_M: 70,       // Pinky et Inky foncent droit sur toi en dessous de cette distance
  GHOST_CLYDE_SHY_M: 40,          // Clyde repart vers son coin en dessous de cette distance

  // Nombre de fantômes : s'ajoute aux réglages de chaque parcours (serveur)
  GHOST_EXTRA_ACTIVE: 1,          // +1 fantôme en même temps sur chaque parcours (4 au maximum)
  GHOST_SPAWN_INTERVAL_FACTOR: 0.5, // délais d'apparition 2 fois plus courts
  GHOST_SPAWN_DISTANCE_FACTOR: 0.6, // apparition plus près de toi (60 % de la distance réglée pour le parcours)
};
