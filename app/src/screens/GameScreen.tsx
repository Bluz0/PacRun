// src/screens/GameScreen.tsx
import React, { useMemo, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import Geolocation from 'react-native-geolocation-service';
import { PermissionsAndroid, Platform } from 'react-native';
import { Course, COURSES, GhostZone } from '../data/courses';

type PlayerLocation = { latitude: number; longitude: number };

const ORS_API_KEY =
  'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjJkNGU4MTNjYjY2NzQ1YTc4NDFhYzA2NTNjYWJiZmVjIiwiaCI6Im11cm11cjY0In0=';

const HARD_FALLBACK_LOCATION: PlayerLocation = { latitude: 45.6482, longitude: 5.8596 };

// --- Réglages "jeu" ---
const EAT_RADIUS_M = 12;
const WIN_RADIUS_M = 20;
const PELLET_SPACING_M = 20;
const POWER_PELLET_EVERY = 8;      // 1 pastille sur N devient une pastille de pouvoir
const NORMAL_PELLET_SCORE = 10;
const NORMAL_PELLET_TIME_BONUS_S = 3;
const POWER_PELLET_SCORE = 50;
const POWER_MODE_DURATION_MS = 8000;
const GHOST_PENALTY_TIME_S = 15;
const GHOST_PENALTY_COOLDOWN_MS = 3000;

export const GameScreen = ({ route }: any) => {
  const course: Course = route?.params?.course ?? COURSES[0];

  const [location, setLocation] = React.useState<PlayerLocation | null>(null);
  const [initialLocation, setInitialLocation] = React.useState<PlayerLocation | null>(null);

  const webViewRef = useRef<WebView>(null);
  const mapReady = useRef(false);
  const watchIdRef = useRef<number | null>(null);

  React.useEffect(() => {
    let mounted = true;

    const startLocationTracking = async () => {
      let hasPermission = false;

      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Permission GPS',
            message: "L'application a besoin de votre position pour le jeu.",
            buttonNeutral: 'Plus tard',
            buttonNegative: 'Annuler',
            buttonPositive: 'OK',
          }
        );
        hasPermission = granted === PermissionsAndroid.RESULTS.GRANTED;
      } else if (Platform.OS === 'ios') {
        const auth = await Geolocation.requestAuthorization('whenInUse');
        hasPermission = auth === 'granted';
      }

      if (!hasPermission) {
        console.warn("Permission GPS refusée par l'utilisateur.");
        if (mounted) {
          setLocation(HARD_FALLBACK_LOCATION);
          setInitialLocation(HARD_FALLBACK_LOCATION);
        }
        return;
      }

      Geolocation.getCurrentPosition(
        (pos) => {
          if (!mounted) return;
          const real = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          setLocation(real);
          setInitialLocation(real);
        },
        (err) => {
          console.warn('Erreur GPS (position initiale) : ', err);
          if (mounted) {
            setLocation(HARD_FALLBACK_LOCATION);
            setInitialLocation(HARD_FALLBACK_LOCATION);
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );

      watchIdRef.current = Geolocation.watchPosition(
        (pos) => {
          if (!mounted) return;
          setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        },
        (err) => console.warn('Erreur GPS : ', err),
        { enableHighAccuracy: true, distanceFilter: 2, interval: 2000 }
      );
    };

    startLocationTracking();

    return () => {
      mounted = false;
      if (watchIdRef.current !== null) Geolocation.clearWatch(watchIdRef.current);
    };
  }, []);

  React.useEffect(() => {
    if (!location || !mapReady.current || !webViewRef.current) return;
    const js = `window.updatePlayerLocation(${location.latitude}, ${location.longitude}); true;`;
    webViewRef.current.injectJavaScript(js);
  }, [location]);

  const htmlContent = useMemo(() => {
    if (!initialLocation) return null;

    const startLat = initialLocation.latitude;
    const startLng = initialLocation.longitude;
    const endLat = course.endZone.latitude;
    const endLng = course.endZone.longitude;
    const timeLimitS = course.timeLimitMin * 60;
    const ghostZonesJSON = JSON.stringify(course.ghostZones);

    return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap" rel="stylesheet">
        <script src="https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.js"></script>
        <link href="https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.css" rel="stylesheet" />
        <style>
          html, body { margin: 0; padding: 0; height: 100%; background: #000; overflow: hidden; }
          #map {
            position: absolute; top: 0; bottom: 0; width: 100%;
            filter: saturate(1.3) brightness(0.72) contrast(1.15);
          }
          #map-tint {
            position: absolute; inset: 0; z-index: 2; pointer-events: none;
            background: radial-gradient(circle at center, rgba(10,10,30,0.12), rgba(4,4,14,0.7) 85%);
            mix-blend-mode: multiply;
          }
          #fog { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
          #scanlines {
            position: absolute; inset: 0; z-index: 4; pointer-events: none;
            background: repeating-linear-gradient(rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.10) 3px);
            mix-blend-mode: overlay;
          }
          .pixel { font-family: 'Press Start 2P', monospace; }

          .pacman-wrapper {
            width: 40px; height: 40px; position: relative;
            transform: rotate(-90deg);
            filter: drop-shadow(0 4px 6px rgba(0,0,0,0.5));
          }
          .pacman-wrapper::before, .pacman-wrapper::after {
            content: ''; position: absolute; top: 0; left: 0; width: 0; height: 0;
            border: 20px solid #FFD000; border-radius: 50%; border-right-color: transparent;
          }
          .pacman-wrapper::before { animation: chomp-top 0.25s infinite linear alternate; }
          .pacman-wrapper::after { animation: chomp-bottom 0.25s infinite linear alternate; }
          @keyframes chomp-top { 0% { transform: rotate(0deg); } 100% { transform: rotate(-45deg); } }
          @keyframes chomp-bottom { 0% { transform: rotate(0deg); } 100% { transform: rotate(45deg); } }
          .pacman-wrapper.powered::before, .pacman-wrapper.powered::after { border-color: #7DE3FF; border-right-color: transparent; }
          .pacman-wrapper.powered { animation: flash 0.3s infinite; }
          @keyframes flash { 50% { filter: drop-shadow(0 0 12px #7DE3FF) brightness(1.4); } }

          .ghost-wrapper {
            font-size: 30px;
            filter: drop-shadow(0 0 8px #8A2BE2);
            animation: ghost-float 1.2s ease-in-out infinite;
          }
          @keyframes ghost-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }

          #hud {
            position: absolute; top: env(safe-area-inset-top, 12px); left: 12px; right: 12px;
            display: flex; justify-content: space-between; gap: 8px;
            color: #fff; pointer-events: none; z-index: 6;
          }
          #hud > div {
            background: rgba(0,0,0,0.6); border: 1px solid rgba(255,255,255,0.15);
            border-radius: 10px; padding: 8px 10px; font-size: 12px;
          }
          #score { color: #FFD000; }
          #timer { color: #7DE3FF; }
          #distance { color: #00FF88; }
          #timer.low { color: #FF4D6D; }

          #toast {
            position: absolute; top: 70px; left: 0; right: 0; text-align: center;
            z-index: 7; pointer-events: none;
          }
          #toast span {
            display: inline-block; background: rgba(0,0,0,0.7); color: #FF4D6D;
            padding: 6px 14px; border-radius: 20px; font-size: 11px; opacity: 0;
          }
          #toast span.show { animation: toast-pop 1.6s ease-out; }
          @keyframes toast-pop { 0% { opacity: 0; transform: translateY(-6px); } 15% { opacity: 1; transform: translateY(0); } 80% { opacity: 1; } 100% { opacity: 0; } }

          .overlay {
            position: absolute; inset: 0; background: rgba(0,0,0,0.8);
            display: none; align-items: center; justify-content: center; z-index: 10;
          }
          .overlay.show { display: flex; }
          .overlay-box {
            background: #111; border-radius: 18px; padding: 28px 24px; text-align: center;
            color: #fff; font-size: 20px; font-weight: 800; animation: pop 0.35s ease-out;
          }
          .overlay-box span { display: block; margin-top: 10px; font-size: 13px; }
          #victory .overlay-box { border: 3px solid #FFD000; }
          #victory .overlay-box span { color: #FFD000; }
          #defeat .overlay-box { border: 3px solid #FF4D6D; }
          #defeat .overlay-box span { color: #FF4D6D; }
          @keyframes pop { from { transform: scale(0.7); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <div id="map-tint"></div>
        <canvas id="fog"></canvas>
        <div id="scanlines"></div>

        <div id="hud">
          <div id="score" class="pixel">🟡 0</div>
          <div id="timer" class="pixel">--:--</div>
          <div id="distance" class="pixel">-- m</div>
        </div>
        <div id="toast"><span id="toastText"></span></div>

        <div id="victory" class="overlay">
          <div class="overlay-box pixel">🎉 ARRIVÉE ! 🎉<span id="finalScoreWin"></span></div>
        </div>
        <div id="defeat" class="overlay">
          <div class="overlay-box pixel">⏱️ TEMPS ÉCOULÉ<span id="finalScoreLose"></span></div>
        </div>

        <script>
          const startLat = ${startLat};
          const startLng = ${startLng};
          const endLat = ${endLat};
          const endLng = ${endLng};
          const ORS_API_KEY = "${ORS_API_KEY}";
          const EAT_RADIUS_M = ${EAT_RADIUS_M};
          const WIN_RADIUS_M = ${WIN_RADIUS_M};
          const PELLET_SPACING_M = ${PELLET_SPACING_M};
          const POWER_PELLET_EVERY = ${POWER_PELLET_EVERY};
          const NORMAL_PELLET_SCORE = ${NORMAL_PELLET_SCORE};
          const NORMAL_PELLET_TIME_BONUS_S = ${NORMAL_PELLET_TIME_BONUS_S};
          const POWER_PELLET_SCORE = ${POWER_PELLET_SCORE};
          const POWER_MODE_DURATION_MS = ${POWER_MODE_DURATION_MS};
          const GHOST_PENALTY_TIME_S = ${GHOST_PENALTY_TIME_S};
          const GHOST_PENALTY_COOLDOWN_MS = ${GHOST_PENALTY_COOLDOWN_MS};
          const GHOST_ZONES = ${ghostZonesJSON};

          let lastLat = startLat;
          let lastLng = startLng;
          let currentBearing = 0;
          let score = 0;
          let timeLeft = ${timeLimitS};
          let hasWon = false;
          let hasLost = false;
          let powerMode = false;
          let powerTimeout = null;
          let pellets = [];       // pastilles normales { id, lat, lng, eaten }
          let powerPellets = [];  // pastilles de pouvoir
          let ghostCooldowns = {}; // id -> timestamp du dernier contact

          function toRad(d) { return d * Math.PI / 180; }
          function toDeg(r) { return r * 180 / Math.PI; }

          function distanceMeters(lat1, lng1, lat2, lng2) {
            const R = 6371000;
            const dLat = toRad(lat2 - lat1);
            const dLng = toRad(lng2 - lng1);
            const a = Math.sin(dLat / 2) ** 2 +
                      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
            return 2 * R * Math.asin(Math.sqrt(a));
          }

          function bearingBetween(lat1, lng1, lat2, lng2) {
            const dLng = toRad(lng2 - lng1);
            const y = Math.sin(dLng) * Math.cos(toRad(lat2));
            const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
                      Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
            return (toDeg(Math.atan2(y, x)) + 360) % 360;
          }

          // Approxime un cercle (zone fantôme) en polygone pour le faire éviter par l'itinéraire
          function circleToPolygon(lat, lng, radiusM, steps) {
            steps = steps || 20;
            const coords = [];
            const dLat = radiusM / 111320;
            const dLng = radiusM / (111320 * Math.cos(toRad(lat)));
            for (let i = 0; i <= steps; i++) {
              const theta = (i / steps) * 2 * Math.PI;
              coords.push([lng + dLng * Math.cos(theta), lat + dLat * Math.sin(theta)]);
            }
            return coords;
          }

          function buildAvoidPolygons(zones) {
            if (!zones || zones.length === 0) return null;
            return {
              type: 'MultiPolygon',
              coordinates: zones.map(z => [circleToPolygon(z.lat, z.lng, z.radius + 15)])
            };
          }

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
            center: [startLng, startLat],
            zoom: 18,
            pitch: 65,
            bearing: 0,
            antialias: true
          });

          map.on('load', () => {
            map.dragPan.disable();
            map.scrollZoom.disable();
            map.doubleClickZoom.disable();
            map.touchZoomRotate.disable();
            map.dragRotate.disable();
            map.keyboard.disable();
            if (map.touchPitch) map.touchPitch.disable();
          });

          // --- Fog of war : le joueur est toujours recentré, donc le "trou" est fixe à l'écran ---
          const fogCanvas = document.getElementById('fog');
          const fogCtx = fogCanvas.getContext('2d');
          function drawFog() {
            fogCanvas.width = window.innerWidth;
            fogCanvas.height = window.innerHeight;
            fogCtx.clearRect(0, 0, fogCanvas.width, fogCanvas.height);
            fogCtx.fillStyle = 'rgba(0,0,0,0.82)';
            fogCtx.fillRect(0, 0, fogCanvas.width, fogCanvas.height);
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

          function createPacmanElement() {
            const el = document.createElement('div');
            el.className = 'pacman-wrapper';
            return el;
          }
          let pacmanMarker;

          function samplePellets(coords) {
            const result = [];
            let carry = 0;
            let id = 0;
            for (let i = 0; i < coords.length - 1; i++) {
              const [lng1, lat1] = coords[i];
              const [lng2, lat2] = coords[i + 1];
              const segLen = distanceMeters(lat1, lng1, lat2, lng2);
              if (segLen === 0) continue;
              let dist = carry;
              while (dist < segLen) {
                const t = dist / segLen;
                result.push({
                  id: 'p' + (id++),
                  lat: lat1 + (lat2 - lat1) * t,
                  lng: lng1 + (lng2 - lng1) * t,
                  eaten: false,
                  power: false
                });
                dist += PELLET_SPACING_M;
              }
              carry = dist - segLen;
            }
            // une pastille sur POWER_PELLET_EVERY devient une pastille de pouvoir
            result.forEach((p, idx) => { if (idx > 0 && idx % POWER_PELLET_EVERY === 0) p.power = true; });
            return result;
          }

          function toGeoJSON(list) {
            return {
              type: 'FeatureCollection',
              features: list.filter(p => !p.eaten).map(p => ({
                type: 'Feature',
                properties: { id: p.id },
                geometry: { type: 'Point', coordinates: [p.lng, p.lat] }
              }))
            };
          }

          function formatTime(s) {
            const m = Math.max(0, Math.floor(s / 60));
            const sec = Math.max(0, Math.floor(s % 60));
            return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
          }

          function showToast(text) {
            const el = document.getElementById('toastText');
            el.textContent = text;
            el.classList.remove('show');
            void el.offsetWidth; // relance l'animation
            el.classList.add('show');
          }

          function updateHUD() {
            document.getElementById('score').textContent = '🟡 ' + score;
            const d = Math.round(distanceMeters(lastLat, lastLng, endLat, endLng));
            document.getElementById('distance').textContent = '🏁 ' + d + ' m';
            const timerEl = document.getElementById('timer');
            timerEl.textContent = '⏱️ ' + formatTime(timeLeft);
            timerEl.classList.toggle('low', timeLeft <= 30);
          }

          function activatePowerMode() {
            powerMode = true;
            const el = pacmanMarker.getElement();
            el.classList.add('powered');
            showToast('POUVOIR ACTIVÉ — fantômes inoffensifs !');
            if (powerTimeout) clearTimeout(powerTimeout);
            powerTimeout = setTimeout(() => {
              powerMode = false;
              el.classList.remove('powered');
            }, POWER_MODE_DURATION_MS);
          }

          function triggerWin() {
            hasWon = true;
            document.getElementById('finalScoreWin').textContent = 'Score final : ' + score;
            document.getElementById('victory').classList.add('show');
            window.ReactNativeWebView && window.ReactNativeWebView.postMessage('game-won');
          }

          function triggerLose() {
            hasLost = true;
            document.getElementById('finalScoreLose').textContent = 'Score final : ' + score;
            document.getElementById('defeat').classList.add('show');
            window.ReactNativeWebView && window.ReactNativeWebView.postMessage('game-lost');
          }

          function checkGameEvents(lat, lng) {
            let pelletsChanged = false;
            let powerChanged = false;

            for (const p of pellets) {
              if (!p.eaten && distanceMeters(lat, lng, p.lat, p.lng) < EAT_RADIUS_M) {
                p.eaten = true;
                score += NORMAL_PELLET_SCORE;
                timeLeft += NORMAL_PELLET_TIME_BONUS_S; // chaque pastille prolonge un peu le chrono
                pelletsChanged = true;
              }
            }
            for (const p of powerPellets) {
              if (!p.eaten && distanceMeters(lat, lng, p.lat, p.lng) < EAT_RADIUS_M) {
                p.eaten = true;
                score += POWER_PELLET_SCORE;
                powerChanged = true;
                activatePowerMode();
              }
            }
            if (pelletsChanged && map.getSource('pellets')) map.getSource('pellets').setData(toGeoJSON(pellets));
            if (powerChanged && map.getSource('power-pellets')) map.getSource('power-pellets').setData(toGeoJSON(powerPellets));

            if (!powerMode) {
              const now = Date.now();
              for (const zone of GHOST_ZONES) {
                if (distanceMeters(lat, lng, zone.lat, zone.lng) < zone.radius) {
                  const last = ghostCooldowns[zone.id] || 0;
                  if (now - last > GHOST_PENALTY_COOLDOWN_MS) {
                    ghostCooldowns[zone.id] = now;
                    timeLeft -= GHOST_PENALTY_TIME_S;
                    showToast('👻 Attrapé ! -' + GHOST_PENALTY_TIME_S + 's');
                    window.ReactNativeWebView && window.ReactNativeWebView.postMessage('ghost-hit');
                  }
                }
              }
            }

            if (!hasWon && distanceMeters(lat, lng, endLat, endLng) < WIN_RADIUS_M) {
              triggerWin();
            }
          }

          window.updatePlayerLocation = function (lat, lng) {
            if (!pacmanMarker || hasWon || hasLost) return;

            const bearing = bearingBetween(lastLat, lastLng, lat, lng);
            if (lat !== lastLat || lng !== lastLng) currentBearing = bearing;
            lastLat = lat;
            lastLng = lng;

            pacmanMarker.setLngLat([lng, lat]);
            pacmanMarker.setRotation(currentBearing);
            map.easeTo({ center: [lng, lat], bearing: currentBearing, duration: 800, easing: t => t });

            checkGameEvents(lat, lng);
            updateHUD();
          };

          // Chrono côté jeu (indépendant des mises à jour GPS)
          setInterval(() => {
            if (hasWon || hasLost) return;
            timeLeft -= 1;
            if (timeLeft <= 0) { timeLeft = 0; triggerLose(); }
            updateHUD();
          }, 1000);

          async function fetchCyclingRoute(startLng, startLat, endLng, endLat, avoidPolygons) {
            const url = 'https://api.openrouteservice.org/v2/directions/cycling-regular/geojson';
            const body = { coordinates: [[startLng, startLat], [endLng, endLat]] };
            if (avoidPolygons) body.options = { avoid_polygons: avoidPolygons };
            const res = await fetch(url, {
              method: 'POST',
              headers: { 'Authorization': ORS_API_KEY, 'Content-Type': 'application/json' },
              body: JSON.stringify(body)
            });
            if (!res.ok) throw new Error('Erreur ORS: ' + res.status);
            const data = await res.json();
            return data.features[0].geometry;
          }

          map.on('load', async () => {
            pacmanMarker = new maplibregl.Marker({
              element: createPacmanElement(),
              rotationAlignment: 'map',
              pitchAlignment: 'map'
            }).setLngLat([startLng, startLat]).addTo(map);

            // Zones fantômes : cercle de danger + icône flottante
            GHOST_ZONES.forEach((zone, i) => {
              map.addSource('ghost-zone-' + i, {
                type: 'geojson',
                data: { type: 'Feature', geometry: { type: 'Point', coordinates: [zone.lng, zone.lat] } }
              });
              map.addLayer({
                id: 'ghost-zone-glow-' + i, type: 'circle', source: 'ghost-zone-' + i,
                paint: { 'circle-radius': zone.radius / 1.1, 'circle-color': '#8A2BE2', 'circle-opacity': 0.18, 'circle-blur': 0.6 }
              });
              map.addLayer({
                id: 'ghost-zone-ring-' + i, type: 'circle', source: 'ghost-zone-' + i,
                paint: { 'circle-radius': zone.radius / 1.1, 'circle-color': 'transparent', 'circle-stroke-color': '#B266FF', 'circle-stroke-width': 2, 'circle-opacity': 0 }
              });
              const el = document.createElement('div');
              el.className = 'ghost-wrapper';
              el.textContent = '👻';
              new maplibregl.Marker({ element: el }).setLngLat([zone.lng, zone.lat]).addTo(map);
            });

            map.addSource('end-zone', {
              type: 'geojson',
              data: { type: 'Feature', geometry: { type: 'Point', coordinates: [endLng, endLat] } }
            });
            map.addLayer({
              id: 'end-zone-layer', type: 'circle', source: 'end-zone',
              paint: { 'circle-radius': 40, 'circle-color': '#00FF88', 'circle-opacity': 0.3, 'circle-stroke-width': 3, 'circle-stroke-color': '#00CC66' }
            });

            let routeGeometry;
            try {
              const avoidPolygons = buildAvoidPolygons(GHOST_ZONES);
              routeGeometry = await fetchCyclingRoute(startLng, startLat, endLng, endLat, avoidPolygons);
            } catch (e) {
              console.warn('Route ORS indisponible, fallback ligne droite', e);
              routeGeometry = { type: 'LineString', coordinates: [[startLng, startLat], [endLng, endLat]] };
            }

            map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: routeGeometry } });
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

            const allPellets = samplePellets(routeGeometry.coordinates);
            pellets = allPellets.filter(p => !p.power);
            powerPellets = allPellets.filter(p => p.power);

            map.addSource('pellets', { type: 'geojson', data: toGeoJSON(pellets) });
            map.addLayer({
              id: 'pellets-layer', type: 'circle', source: 'pellets',
              paint: { 'circle-radius': 5, 'circle-color': '#FFD000', 'circle-stroke-width': 1, 'circle-stroke-color': '#B38F00' }
            });

            map.addSource('power-pellets', { type: 'geojson', data: toGeoJSON(powerPellets) });
            map.addLayer({
              id: 'power-pellets-glow', type: 'circle', source: 'power-pellets',
              paint: { 'circle-radius': 14, 'circle-color': '#7DE3FF', 'circle-opacity': 0.35, 'circle-blur': 0.8 }
            });
            map.addLayer({
              id: 'power-pellets-layer', type: 'circle', source: 'power-pellets',
              paint: { 'circle-radius': 7, 'circle-color': '#FFFFFF', 'circle-stroke-width': 2, 'circle-stroke-color': '#7DE3FF' }
            });

            updateHUD();
            window.ReactNativeWebView && window.ReactNativeWebView.postMessage('map-ready');
          });
        </script>
      </body>
    </html>
    `;
  }, [initialLocation, course]);

  return (
    <View style={styles.container}>
      {htmlContent ? (
        <WebView
          ref={webViewRef}
          source={{ html: htmlContent }}
          style={styles.map}
          onMessage={(event) => {
            if (event.nativeEvent.data === 'map-ready') mapReady.current = true;
            // Branche ici les effets natifs si besoin :
            if (event.nativeEvent.data === 'game-won') { /* ex: navigation vers un écran de résultats */ }
            if (event.nativeEvent.data === 'game-lost') { /* ex: proposer de relancer le parcours */ }
            if (event.nativeEvent.data === 'ghost-hit') { /* ex: Vibration.vibrate(200) */ }
          }}
        />
      ) : (
        <Text style={styles.text}>Localisation en cours...</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  map: { flex: 1 },
  text: { color: '#FFF', fontSize: 16, textAlign: 'center', marginTop: 50 },
});