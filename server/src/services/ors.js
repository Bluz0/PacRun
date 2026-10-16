// src/services/ors.js
// Appel à OpenRouteService pour calculer un itinéraire entre deux points.
// La clé reste ici, côté serveur : elle n'est plus visible dans l'application.

import { ORS_API_KEY } from '../config.js';

// start et end au format [lng, lat]
export async function fetchRoute(start, end, profile = 'cycling-regular') { // ici pour modif a pied : foot-walking puis fais npm run seed
  if (!ORS_API_KEY) throw new Error('ORS_API_KEY manquant dans server/.env');

  const res = await fetch(`https://api.openrouteservice.org/v2/directions/${profile}/geojson`, {
    method: 'POST',
    headers: { Authorization: ORS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ coordinates: [start, end], language: 'fr' }),
  });
  if (!res.ok) throw new Error(`Erreur ORS ${res.status} : ${await res.text()}`);

  const feature = (await res.json()).features[0];
  const segment = feature.properties.segments[0];
  return {
    route: feature.geometry,     // LineString GeoJSON
    steps: segment.steps,        // étapes de navigation
    distanceM: segment.distance, // longueur en mètres
  };
}
