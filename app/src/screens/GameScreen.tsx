import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, StyleSheet, PermissionsAndroid, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import Geolocation from 'react-native-geolocation-service';

type PlayerLocation = {
  latitude: number;
  longitude: number;
};

const ORS_API_KEY = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjJkNGU4MTNjYjY2NzQ1YTc4NDFhYzA2NTNjYWJiZmVjIiwiaCI6Im11cm11cjY0In0=';
const END_ZONE_TEST = { latitude: 45.655681, longitude: 5.861741 };

// Fallback si le GPS échoue totalement (ne devrait presque jamais servir)
const HARD_FALLBACK_LOCATION: PlayerLocation = { latitude: 45.6482, longitude: 5.8596 };

// Réglages "jeu"
const EAT_RADIUS_M = 12;      // distance pour "manger" une pastille
const WIN_RADIUS_M = 20;      // distance pour valider l'arrivée
const PELLET_SPACING_M = 20;  // espacement entre pastilles le long du tracé

export const GameScreen = () => {
  // Position temps réel du joueur (mise à jour en continu par le GPS)
  const [location, setLocation] = useState<PlayerLocation | null>(null);
  // Position de départ FIGÉE, utilisée une seule fois pour construire la carte et calculer l'itinéraire.
  // C'est LA correction du bug : avant, la carte démarrait sur des coordonnées codées en dur,
  // différentes de la vraie position du téléphone, donc le tracé partait d'un autre endroit.
  const [initialLocation, setInitialLocation] = useState<PlayerLocation | null>(null);

  const webViewRef = useRef<WebView>(null);
  const mapReady = useRef(false);
  const watchIdRef = useRef<number | null>(null);

  useEffect(() => {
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

      // 1. On récupère UNE vraie position avant de construire quoi que ce soit.
      Geolocation.getCurrentPosition(
        (pos) => {
          if (!mounted) return;
          const real = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          setLocation(real);
          setInitialLocation(real); // fige le point de départ réel du joueur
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

      // 2. Suivi continu : ne touche qu'à `location`, jamais à `initialLocation`,
      // pour ne pas reconstruire/recharger la carte à chaque tick GPS.
      watchIdRef.current = Geolocation.watchPosition(
        (pos) => {
          if (!mounted) return;
          setLocation({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        (err) => console.warn('Erreur GPS : ', err),
        { enableHighAccuracy: true, distanceFilter: 2, interval: 2000 }
      );
    };

    startLocationTracking();

    return () => {
      mounted = false;
      if (watchIdRef.current !== null) {
        Geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  // Envoie la position courante au WebView (déplacement du Pacman, caméra, pastilles, victoire)
  useEffect(() => {
    if (!location || !mapReady.current || !webViewRef.current) return;
    const js = `
      window.updatePlayerLocation(${location.latitude}, ${location.longitude});
      true;
    `;
    webViewRef.current.injectJavaScript(js);
  }, [location]);

  // Construit le HTML une seule fois, dès qu'on a la vraie position de départ.
  // useMemo évite de régénérer (et donc recharger) la WebView à chaque update GPS.
  const htmlContent = useMemo(() => {
    if (!initialLocation) return null;

    const startLat = initialLocation.latitude;
    const startLng = initialLocation.longitude;
    const endLat = END_ZONE_TEST.latitude;
    const endLng = END_ZONE_TEST.longitude;

    return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <script src="https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.js"></script>
        <link href="https://unpkg.com/maplibre-gl@3.6.2/dist/maplibre-gl.css" rel="stylesheet" />
        <style>
          html, body { margin: 0; padding: 0; height: 100%; background: #000; }
          #map { position: absolute; top: 0; bottom: 0; width: 100%; }

          /* --- VRAI PACMAN ARCADE --- */
          .pacman-wrapper {
            width: 40px;
            height: 40px;
            position: relative;
            transform: rotate(-90deg);
            filter: drop-shadow(0 4px 6px rgba(0,0,0,0.5));
          }
          .pacman-wrapper::before, .pacman-wrapper::after {
            content: '';
            position: absolute;
            top: 0; left: 0;
            width: 0; height: 0;
            border: 20px solid #FFD000;
            border-radius: 50%;
            border-right-color: transparent;
          }
          .pacman-wrapper::before { animation: chomp-top 0.25s infinite linear alternate; }
          .pacman-wrapper::after { animation: chomp-bottom 0.25s infinite linear alternate; }
          @keyframes chomp-top { 0% { transform: rotate(0deg); } 100% { transform: rotate(-45deg); } }
          @keyframes chomp-bottom { 0% { transform: rotate(0deg); } 100% { transform: rotate(45deg); } }

          /* --- HUD --- */
          #hud {
            position: absolute;
            top: env(safe-area-inset-top, 12px);
            left: 12px;
            right: 12px;
            display: flex;
            justify-content: space-between;
            font-family: -apple-system, Roboto, sans-serif;
            color: #fff;
            pointer-events: none;
            z-index: 5;
          }
          #hud > div {
            background: rgba(0,0,0,0.55);
            border-radius: 10px;
            padding: 6px 12px;
            font-weight: 700;
            font-size: 15px;
            letter-spacing: 0.3px;
          }
          #score { color: #FFD000; }
          #distance { color: #00FF88; }

          /* --- Overlay victoire --- */
          #victory {
            position: absolute;
            inset: 0;
            background: rgba(0,0,0,0.75);
            display: none;
            align-items: center;
            justify-content: center;
            z-index: 10;
          }
          #victory.show { display: flex; }
          .victory-box {
            background: #111;
            border: 3px solid #FFD000;
            border-radius: 18px;
            padding: 28px 24px;
            text-align: center;
            color: #fff;
            font-family: -apple-system, Roboto, sans-serif;
            font-size: 22px;
            font-weight: 800;
            animation: pop 0.35s ease-out;
          }
          .victory-box span { display: block; margin-top: 8px; font-size: 16px; color: #FFD000; }
          @keyframes pop { from { transform: scale(0.7); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <div id="hud">
          <div id="score">🟡 0</div>
          <div id="distance">-- m</div>
        </div>
        <div id="victory">
          <div class="victory-box">
            🎉 ARRIVÉE ! 🎉
            <span id="finalScore"></span>
          </div>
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

          let lastLat = startLat;
          let lastLng = startLng;
          let currentBearing = 0;
          let score = 0;
          let hasWon = false;
          let pellets = []; // { id, lat, lng, eaten }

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

          // --- Verrouillage de la caméra : c'est un jeu, pas une carte libre ---
          map.on('load', () => {
            map.dragPan.disable();
            map.scrollZoom.disable();
            map.doubleClickZoom.disable();
            map.touchZoomRotate.disable();
            map.dragRotate.disable();
            map.keyboard.disable();
            if (map.touchPitch) map.touchPitch.disable();
          });

          function createPacmanElement() {
            const el = document.createElement('div');
            el.className = 'pacman-wrapper';
            return el;
          }

          let pacmanMarker;

          function toRad(d) { return d * Math.PI / 180; }
          function toDeg(r) { return r * 180 / Math.PI; }

          function bearingBetween(lat1, lng1, lat2, lng2) {
            const dLng = toRad(lng2 - lng1);
            const y = Math.sin(dLng) * Math.cos(toRad(lat2));
            const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
                      Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
            return (toDeg(Math.atan2(y, x)) + 360) % 360;
          }

          // Distance en mètres (Haversine)
          function distanceMeters(lat1, lng1, lat2, lng2) {
            const R = 6371000;
            const dLat = toRad(lat2 - lat1);
            const dLng = toRad(lng2 - lng1);
            const a = Math.sin(dLat / 2) ** 2 +
                      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
            return 2 * R * Math.asin(Math.sqrt(a));
          }

          // Échantillonne des pastilles le long du tracé, espacées de PELLET_SPACING_M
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
                  eaten: false
                });
                dist += PELLET_SPACING_M;
              }
              carry = dist - segLen;
            }
            return result;
          }

          function pelletsToGeoJSON() {
            return {
              type: 'FeatureCollection',
              features: pellets.filter(p => !p.eaten).map(p => ({
                type: 'Feature',
                properties: { id: p.id },
                geometry: { type: 'Point', coordinates: [p.lng, p.lat] }
              }))
            };
          }

          function updateHUD() {
            document.getElementById('score').textContent = '🟡 ' + score;
            const d = Math.round(distanceMeters(lastLat, lastLng, endLat, endLng));
            document.getElementById('distance').textContent = d + ' m';
          }

          function checkPelletsAndWin(lat, lng) {
            let changed = false;
            for (const p of pellets) {
              if (!p.eaten && distanceMeters(lat, lng, p.lat, p.lng) < EAT_RADIUS_M) {
                p.eaten = true;
                score += 10;
                changed = true;
              }
            }
            if (changed && map.getSource('pellets')) {
              map.getSource('pellets').setData(pelletsToGeoJSON());
            }

            if (!hasWon && distanceMeters(lat, lng, endLat, endLng) < WIN_RADIUS_M) {
              hasWon = true;
              document.getElementById('finalScore').textContent = 'Score final : ' + score;
              document.getElementById('victory').classList.add('show');
              window.ReactNativeWebView && window.ReactNativeWebView.postMessage('game-won');
            }
          }

          window.updatePlayerLocation = function (lat, lng) {
            if (!pacmanMarker) return;

            const bearing = bearingBetween(lastLat, lastLng, lat, lng);
            if (lat !== lastLat || lng !== lastLng) {
              currentBearing = bearing;
            }
            lastLat = lat;
            lastLng = lng;

            pacmanMarker.setLngLat([lng, lat]);
            pacmanMarker.setRotation(currentBearing);

            map.easeTo({
              center: [lng, lat],
              bearing: currentBearing,
              duration: 800,
              easing: t => t
            });

            checkPelletsAndWin(lat, lng);
            updateHUD();
          };

          async function fetchCyclingRoute(startLng, startLat, endLng, endLat) {
            const url = 'https://api.openrouteservice.org/v2/directions/cycling-regular/geojson';
            const res = await fetch(url, {
              method: 'POST',
              headers: {
                'Authorization': ORS_API_KEY,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                coordinates: [[startLng, startLat], [endLng, endLat]]
              })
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
            })
              .setLngLat([startLng, startLat])
              .addTo(map);

            map.addSource('end-zone', {
              type: 'geojson',
              data: {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [endLng, endLat] }
              }
            });
            map.addLayer({
              id: 'end-zone-layer',
              type: 'circle',
              source: 'end-zone',
              paint: {
                'circle-radius': 40,
                'circle-color': '#00FF88',
                'circle-opacity': 0.3,
                'circle-stroke-width': 3,
                'circle-stroke-color': '#00CC66'
              }
            });

            let routeGeometry;
            try {
              // Le tracé part maintenant de la vraie position de départ du joueur
              routeGeometry = await fetchCyclingRoute(startLng, startLat, endLng, endLat);
            } catch (e) {
              console.warn('Route ORS indisponible, fallback ligne droite', e);
              routeGeometry = {
                type: 'LineString',
                coordinates: [[startLng, startLat], [endLng, endLat]]
              };
            }

            map.addSource('route', {
              type: 'geojson',
              data: { type: 'Feature', geometry: routeGeometry }
            });
            map.addLayer({
              id: 'route-layer',
              type: 'line',
              source: 'route',
              layout: { 'line-join': 'round', 'line-cap': 'round' },
              paint: {
                'line-color': '#FF3366',
                'line-width': 6,
                'line-opacity': 0.85
              }
            });

            // Pastilles façon Pacman le long du tracé
            pellets = samplePellets(routeGeometry.coordinates);
            map.addSource('pellets', {
              type: 'geojson',
              data: pelletsToGeoJSON()
            });
            map.addLayer({
              id: 'pellets-layer',
              type: 'circle',
              source: 'pellets',
              paint: {
                'circle-radius': 5,
                'circle-color': '#FFD000',
                'circle-stroke-width': 1,
                'circle-stroke-color': '#B38F00'
              }
            });

            updateHUD();
            window.ReactNativeWebView && window.ReactNativeWebView.postMessage('map-ready');
          });
        </script>
      </body>
    </html>
    `;
  }, [initialLocation]);

  return (
    <View style={styles.container}>
      {htmlContent ? (
        <WebView
          ref={webViewRef}
          source={{ html: htmlContent }}
          style={styles.map}
          onMessage={(event) => {
            if (event.nativeEvent.data === 'map-ready') {
              mapReady.current = true;
            }
            if (event.nativeEvent.data === 'game-won') {
              // branche ici une action côté React Native si besoin (son, navigation, etc.)
            }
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