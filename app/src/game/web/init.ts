// src/game/web/init.ts
// Démarrage de la partie, une fois la carte chargée :
// calcul de l'itinéraire, puis mise en place du tracé, des pastilles et de Pac-Man.

export const initScript = /* js */ `
  // Demande à OpenRouteService un itinéraire vélo entre le départ et l'arrivée.
  async function fetchCyclingRoute() {
    const url = 'https://api.openrouteservice.org/v2/directions/cycling-regular/geojson';
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Authorization': ORS_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ coordinates: [[START_LNG, START_LAT], [END_LNG, END_LAT]] })
    });
    if (!res.ok) throw new Error('Erreur ORS: ' + res.status);
    const data = await res.json();
    const feature = data.features[0];
    return {
      geometry: feature.geometry,                  // ligne GeoJSON du tracé
      steps: feature.properties.segments[0].steps  // étapes pour la flèche de direction
    };
  }

  // 'load' est déclenché par MapLibre quand la carte est prête.
  map.on('load', async function () {
    disableMapInteractions();
    addPacman();
    addEndZone();

    // 1. Itinéraire : OpenRouteService, ou une ligne droite si ça échoue (pas de réseau...)
    let geometry;
    try {
      const route = await fetchCyclingRoute();
      geometry = route.geometry;
      routeSteps = route.steps;
      document.getElementById('nav-indicator').style.display = 'flex';
    } catch (e) {
      console.warn('Route ORS indisponible, fallback ligne droite', e);
      geometry = { type: 'LineString', coordinates: [[START_LNG, START_LAT], [END_LNG, END_LAT]] };
    }

    // 2. Le tracé sert de "piste" au joueur et aux fantômes
    routeCoords = geometry.coordinates;
    buildCumulative();
    updatePlayerProgress(START_LAT, START_LNG);
    addRoute(geometry);

    // 3. Pastilles
    pellets = createPellets(routeCoords);
    addPelletLayers();

    // 4. C'est prêt : React Native peut commencer à envoyer les positions GPS
    updateHUD();
    notifyApp('map-ready');
  });
`;
