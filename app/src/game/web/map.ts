// src/game/web/map.ts
// Tout ce qui est dessiné sur la carte MapLibre : la carte elle-même, le brouillard,
// Pac-Man, la zone d'arrivée et le tracé.
//
// Vocabulaire MapLibre :
//   - une "source" contient des données géographiques (GeoJSON)
//   - un "layer" (calque) dit comment dessiner une source (cercles, lignes...)
//   - un "Marker" est un élément HTML posé à une coordonnée (Pac-Man, fantômes)

export const mapScript = /* js */ `
  const map = new maplibregl.Map({
    container: 'map',
    style: {
      version: 8,
      sources: {
        'osm-tiles': {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: '© OpenStreetMap'
        }
      },
      layers: [{ id: 'osm-layer', type: 'raster', source: 'osm-tiles' }]
    },
    center: [START_LNG, START_LAT],
    zoom: 18,
    pitch: 65,   // inclinaison de la caméra (vue 3D)
    bearing: 0,
    antialias: true
  });

  // La caméra suit le joueur : on désactive tous les gestes de l'utilisateur.
  function disableMapInteractions() {
    map.dragPan.disable();
    map.scrollZoom.disable();
    map.doubleClickZoom.disable();
    map.touchZoomRotate.disable();
    map.dragRotate.disable();
    map.keyboard.disable();
    if (map.touchPitch) map.touchPitch.disable();
  }

  // ---------- Brouillard : écran noir avec un trou transparent au centre ----------
  const fogCanvas = document.getElementById('fog');
  const fogCtx = fogCanvas.getContext('2d');

  function drawFog() {
    fogCanvas.width = window.innerWidth;
    fogCanvas.height = window.innerHeight;
    fogCtx.clearRect(0, 0, fogCanvas.width, fogCanvas.height);
    fogCtx.fillStyle = 'rgba(0,0,0,0.82)';
    fogCtx.fillRect(0, 0, fogCanvas.width, fogCanvas.height);

    // "destination-out" : ce qu'on dessine ensuite EFFACE le noir au lieu de peindre
    const cx = fogCanvas.width / 2;
    const cy = fogCanvas.height / 2;
    const radius = Math.min(fogCanvas.width, fogCanvas.height) * 0.30;
    const grad = fogCtx.createRadialGradient(cx, cy, radius * 0.35, cx, cy, radius);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    fogCtx.globalCompositeOperation = 'destination-out';
    fogCtx.fillStyle = grad;
    fogCtx.beginPath();
    fogCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    fogCtx.fill();
    fogCtx.globalCompositeOperation = 'source-over';
  }
  window.addEventListener('resize', drawFog);
  drawFog();

  // ---------- Éléments posés sur la carte ----------
  function addPacman() {
    const el = document.createElement('div');
    el.className = 'pacman-wrapper';
    pacmanMarker = new maplibregl.Marker({
      element: el,
      rotationAlignment: 'map', // tourne avec la carte
      pitchAlignment: 'map'     // se couche avec l'inclinaison de la carte
    }).setLngLat([START_LNG, START_LAT]).addTo(map);
  }

  function addEndZone() {
    map.addSource('end-zone', {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'Point', coordinates: [END_LNG, END_LAT] } }
    });
    map.addLayer({
      id: 'end-zone-layer', type: 'circle', source: 'end-zone',
      paint: { 'circle-radius': 40, 'circle-color': '#00FF88', 'circle-opacity': 0.3, 'circle-stroke-width': 3, 'circle-stroke-color': '#00CC66' }
    });
  }

  // Tracé : une ligne large et floue (le halo) sous une ligne fine.
  function addRoute(geometry) {
    map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: geometry } });
    map.addLayer({
      id: 'route-glow', type: 'line', source: 'route',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#FF3366', 'line-width': 14, 'line-opacity': 0.35, 'line-blur': 6 }
    });
    map.addLayer({
      id: 'route-layer', type: 'line', source: 'route',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#FFD9E0', 'line-width': 4, 'line-opacity': 0.95 }
    });
  }
`;
