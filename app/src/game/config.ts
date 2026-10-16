// src/game/config.ts
// Tous les réglages "gameplay" au même endroit.
// Ces valeurs sont recopiées dans la page web de la carte (voir buildGameHtml.ts),
// on peut donc les utiliser directement par leur nom dans les fichiers de game/web/.

// Clé OpenRouteService (calcul d'itinéraire).
// ⚠️ Elle est lisible par n'importe qui dans l'APK : elle passera côté serveur plus tard.
export const ORS_API_KEY =
  'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjJkNGU4MTNjYjY2NzQ1YTc4NDFhYzA2NTNjYWJiZmVjIiwiaCI6Im11cm11cjY0In0=';

// Position utilisée si le GPS est refusé ou ne répond pas.
export const FALLBACK_LOCATION = { latitude: 45.6482, longitude: 5.8596 };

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

  // --- Fantômes ---
  GHOST_CATCH_RADIUS_M: 10,       // écart (le long du tracé) à partir duquel il t'attrape
  GHOST_SCORE_PENALTY: 50,        // pièces perdues quand tu te fais attraper
  GHOST_TIME_PENALTY_S: 10,       // secondes perdues
  GHOST_GRACE_MS: 4000,           // immunité après une capture (évite l'enchaînement)
  GHOST_EAT_SCORE: 200,           // bonus si tu manges un fantôme en mode pouvoir
};
