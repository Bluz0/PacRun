// src/game/web/pellets.ts
// Pastilles posées le long du tracé, et mode pouvoir (pastilles bleues).

export const pelletsScript = /* js */ `
  // Pose une pastille tous les PELLET_SPACING_M mètres le long du tracé.
  function createPellets(coords) {
    const result = [];
    let carry = 0; // distance restante du segment précédent
    for (let i = 0; i < coords.length - 1; i++) {
      const [lng1, lat1] = coords[i];
      const [lng2, lat2] = coords[i + 1];
      const segLen = distanceMeters(lat1, lng1, lat2, lng2);
      if (segLen === 0) continue;
      let dist = carry;
      while (dist < segLen) {
        const t = dist / segLen;
        const index = result.length;
        result.push({
          id: 'p' + index,
          lat: lat1 + (lat2 - lat1) * t,
          lng: lng1 + (lng2 - lng1) * t,
          eaten: false,
          power: index > 0 && index % POWER_PELLET_EVERY === 0
        });
        dist += PELLET_SPACING_M;
      }
      carry = dist - segLen;
    }
    return result;
  }

  // Pastilles non mangées au format GeoJSON (power = true → seulement les bleues).
  function pelletsToGeoJSON(power) {
    return {
      type: 'FeatureCollection',
      features: pellets
        .filter(function (p) { return !p.eaten && p.power === power; })
        .map(function (p) {
          return { type: 'Feature', properties: { id: p.id }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } };
        })
    };
  }

  function addPelletLayers() {
    map.addSource('pellets', { type: 'geojson', data: pelletsToGeoJSON(false) });
    map.addLayer({
      id: 'pellets-layer', type: 'circle', source: 'pellets',
      paint: { 'circle-radius': 5, 'circle-color': '#FFD000', 'circle-stroke-width': 1, 'circle-stroke-color': '#B38F00' }
    });

    map.addSource('power-pellets', { type: 'geojson', data: pelletsToGeoJSON(true) });
    map.addLayer({
      id: 'power-pellets-glow', type: 'circle', source: 'power-pellets',
      paint: { 'circle-radius': 14, 'circle-color': '#7DE3FF', 'circle-opacity': 0.35, 'circle-blur': 0.8 }
    });
    map.addLayer({
      id: 'power-pellets-layer', type: 'circle', source: 'power-pellets',
      paint: { 'circle-radius': 7, 'circle-color': '#FFFFFF', 'circle-stroke-width': 2, 'circle-stroke-color': '#7DE3FF' }
    });
  }

  // Redessine les pastilles (après en avoir mangé).
  function refreshPelletLayers() {
    map.getSource('pellets').setData(pelletsToGeoJSON(false));
    map.getSource('power-pellets').setData(pelletsToGeoJSON(true));
  }

  // Mange toutes les pastilles proches du joueur.
  function eatNearbyPellets(lat, lng) {
    let changed = false;
    for (const p of pellets) {
      if (p.eaten || distanceMeters(lat, lng, p.lat, p.lng) >= EAT_RADIUS_M) continue;
      p.eaten = true;
      runStats.pelletsEaten++;
      changed = true;
      if (p.power) {
        score += POWER_PELLET_SCORE;
        activatePowerMode();
      } else {
        score += NORMAL_PELLET_SCORE;
        timeLeft += NORMAL_PELLET_TIME_BONUS_S;
      }
    }
    if (changed) refreshPelletLayers();
  }

  // Pendant POWER_MODE_DURATION_MS, Pac-Man devient bleu et peut manger les fantômes.
  function setPowerMode(active) {
    // Comme dans l'original : les fantômes font demi-tour quand ils deviennent apeurés
    if (active && !powerMode) ghosts.forEach(reverseGhost);
    powerMode = active;
    pacmanMarker.getElement().classList.toggle('powered', active);
    ghosts.forEach(function (g) { g.el.classList.toggle('ghost-scared', active); });
  }

  function activatePowerMode() {
    setPowerMode(true);
    showToast('POUVOIR ! Mange les fantômes !');
    // Si on mange une 2e pastille bleue, le compte à rebours repart de zéro
    if (powerTimeout) clearTimeout(powerTimeout);
    powerTimeout = setTimeout(function () { setPowerMode(false); }, POWER_MODE_DURATION_MS);
  }
`;
