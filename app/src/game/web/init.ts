// src/game/web/init.ts
// Démarrage de la partie, une fois la carte chargée.
// Le tracé (ROUTE_COORDS, ROUTE_STEPS) est préparé côté React Native par useGameRoute :
// parcours enregistré sur le serveur + trajet d'approche depuis la position du joueur.

export const initScript = /* js */ `
  // 'load' est déclenché par MapLibre quand la carte est prête.
  map.on('load', function () {
    disableMapInteractions();
    addPacman();
    addEndZone();

    // 1. Le tracé sert de "piste" au joueur et aux fantômes
    routeCoords = ROUTE_COORDS;
    routeSteps = ROUTE_STEPS;
    buildCumulative();
    updatePlayerProgress(START_LAT, START_LNG);
    if (routeCoords.length >= 2) addRoute({ type: 'LineString', coordinates: routeCoords });
    if (routeSteps.length) document.getElementById('nav-indicator').style.display = 'flex';

    // 2. Pastilles
    pellets = createPellets(routeCoords);
    addPelletLayers();

    // 3. C'est prêt : React Native peut commencer à envoyer les positions GPS
    updateHUD();
    startedAt = Date.now(); // le chrono de la partie démarre maintenant
    notifyApp('map-ready');
  });
`;
