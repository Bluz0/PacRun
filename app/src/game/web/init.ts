// src/game/web/init.ts
// Démarrage de la partie :
//   1. lecture du fichier de carte hors ligne, puis création de la carte (voir map.ts)
//   2. une fois la carte prête : tracé, pastilles, Pac-Man
//
// Le tracé (ROUTE_COORDS, ROUTE_STEPS) est préparé côté React Native par useGameRoute
// (parcours du serveur + trajet d'approche). Le graphe des rues (fantômes) est construit
// ensuite, en arrière-plan.

export const initScript = /* js */ `
  loadOfflineTiles().then(function (hasTiles) {
    if (!hasTiles) console.warn('Carte hors ligne introuvable : fond uni');
    createMap(hasTiles);

    // 'load' est déclenché par MapLibre quand la carte est prête.
    map.on('load', function () {
      disableMapInteractions();
      addPacman();
      addEndZone();

      // Le tracé sert de "piste" au joueur
      routeCoords = ROUTE_COORDS;
      routeSteps = ROUTE_STEPS;
      buildCumulative();
      updatePlayerProgress(START_LAT, START_LNG);
      if (routeCoords.length >= 2) addRoute({ type: 'LineString', coordinates: routeCoords });
      if (routeSteps.length) document.getElementById('nav-indicator').style.display = 'flex';

      // Pastilles
      pellets = createPellets(routeCoords);
      addPelletLayers();

      // C'est prêt : React Native peut commencer à envoyer les positions GPS
      updateHUD();
      startedAt = Date.now(); // le chrono de la partie démarre maintenant

      // Graphe des rues pour les fantômes : construit en arrière-plan (les fantômes
      // n'apparaissent qu'une fois qu'il est prêt, voir maybeSpawnGhost)
      buildRoadGraph();
      notifyApp('map-ready');
    });
  });
`;
