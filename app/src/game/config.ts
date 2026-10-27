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

  // --- Mode "Quartier libre" (pastilles sur toutes les rues autour du départ) ---
  QUARTER_RADIUS_M: 300,          // rayon (par les rues) de la zone couverte de pastilles
  QUARTER_MIN_PELLETS: 50,        // en dessous (quartier peu dense), la zone s'agrandit de 100 m...
  QUARTER_MAX_RADIUS_M: 600,      // ... jusqu'à ce rayon maximum
  QUARTER_PELLET_SPACING_M: 35,   // espace entre deux pastilles dans les rues
  QUARTER_GOAL_RATIO: 0.35,       // part des pastilles à manger pour gagner (35 %)
  QUARTER_POWER_PELLETS: 4,       // nombre de pastilles de pouvoir, placées sur des carrefours

  // --- Fruits bonus (les deux modes) ---
  FRUIT_EVERY_SEC: [45, 75],      // intervalle aléatoire entre deux fruits
  FRUIT_LIFETIME_S: 30,           // durée avant que le fruit disparaisse
  FRUIT_DISTANCE_M: [80, 200],    // distance d'apparition (par les rues)
  FRUIT_SCORE: 300,
  FRUIT_TIME_BONUS_S: 15,

  // --- Fantômes ---
  GHOST_CATCH_RADIUS_M: 10,       // écart (le long du tracé) à partir duquel il t'attrape
  GHOST_SCORE_PENALTY: 50,        // pièces perdues quand tu te fais attraper
  GHOST_TIME_PENALTY_S: 10,       // secondes perdues
  GHOST_GRACE_MS: 4000,           // immunité après une capture (évite l'enchaînement)
  GHOST_EAT_SCORE: 200,           // bonus si tu manges un fantôme en mode pouvoir
  GHOST_SPEED_FACTOR: 1.25,       // multiplie la vitesse de poursuite de TOUS les parcours (1 = réglages du serveur)
  GHOST_MIN_SPEED_MPS: 2.0,       // vitesse minimale des fantômes (marche rapide), même si tu t'arrêtes
  GHOST_FRIGHTENED_SPEED: 0.6,    // vitesse des fantômes apeurés (mode pouvoir), en part de la normale
  GHOST_SCATTER_OFFSET_M: 150,    // en dispersion, chaque fantôme vise un coin à 150 m de toi
  // Alternance des modes, en secondes (comme le Pac-Man original) : la dernière ligne dure
  // jusqu'à la fin de la partie. "scatter" = dispersion (répit), "chase" = chasse.
  GHOST_MODE_SCHEDULE: [
    ['scatter', 7], ['chase', 20],
    ['scatter', 7], ['chase', 20],
    ['scatter', 5], ['chase', 20],
    ['scatter', 5], ['chase', 0],
  ],
};
