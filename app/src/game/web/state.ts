// src/game/web/state.ts
// Toutes les variables qui évoluent pendant la partie.
// Les constantes (START_LAT, GHOST_CFG, EAT_RADIUS_M...) sont déclarées juste avant
// par buildGameHtml.ts, à partir de game/config.ts et du parcours choisi.

export const stateScript = /* js */ `
  // --- Joueur ---
  let lastLat = START_LAT;      // dernière position GPS reçue
  let lastLng = START_LNG;
  let currentBearing = 0;       // direction de déplacement (0 = nord, 90 = est)
  let playerSpeed = 0;          // vitesse lissée (m/s), utilisée par les fantômes
  let lastGpsTs = 0;            // heure de la dernière position GPS (ms)

  // --- Partie ---
  let score = 0;
  let timeLeft = TIME_LIMIT_S;  // secondes restantes
  let hasWon = false;
  let hasLost = false;
  let powerMode = false;        // true = on peut manger les fantômes
  let powerTimeout = null;
  let startedAt = Date.now();   // début de la partie (remis à jour quand la carte est prête)

  // --- Statistiques de la partie, envoyées au serveur à la fin (voir sendGameOver) ---
  const runStats = {
    distanceM: 0,      // distance parcourue (somme des déplacements GPS)
    pelletsEaten: 0,
    ghostsSpawned: 0,
    ghostHits: 0,      // fois où un fantôme t'a attrapé
    ghostsEaten: 0
  };

  // --- Pastilles : { id, lat, lng, eaten, power } ---
  let pellets = [];

  // --- Tracé ---
  let routeCoords = [];         // points du tracé, au format [longitude, latitude]
  let routeSteps = [];          // étapes de navigation renvoyées par OpenRouteService
  let cum = [];                 // cum[i] = distance (m) entre le départ et le point i
  let routeLength = 0;          // longueur totale du tracé (m)
  let lastPlayerIdx = 0;        // index du point du tracé le plus proche du joueur
  let playerProgress = 0;       // distance parcourue le long du tracé (m)

  // --- Fantômes : { p (personnalité), from, to, s, len (position dans le graphe des rues), factor, marker, el } ---
  let ghosts = [];
  let nextSpawnAt = Date.now() + GHOST_CFG.firstSpawnDelaySec * 1000;
  let graceUntil = 0;           // immunité jusqu'à cette heure (ms)

  // --- Carte ---
  let pacmanMarker = null;

  function isGameOver() { return hasWon || hasLost; }

  // Mode de jeu : 'course' (parcours avec arrivée) ou 'quartier' (pastilles dans toutes les rues)
  const IS_QUARTER = GAME_MODE === 'quartier';
`;
