// src/services/courseBuilder.js
// Calcule la partie "géographique" d'un parcours à partir de son départ et de son arrivée :
// tracé, étapes de navigation et distance. Utilisé par le seed et par POST/PATCH /courses.

import { fetchRoute } from './ors.js';

// { latitude, longitude } → [lng, lat] (ordre GeoJSON)
export const toLngLat = (p) => [p.longitude, p.latitude];

// Vérifie qu'un point { latitude, longitude } est valide
export function isValidPoint(p) {
  return (
    p != null &&
    typeof p.latitude === 'number' &&
    typeof p.longitude === 'number' &&
    Math.abs(p.latitude) <= 90 &&
    Math.abs(p.longitude) <= 180
  );
}

// start et end au format { latitude, longitude }
export async function buildCourseGeometry(start, end) {
  const startLngLat = toLngLat(start);
  const endLngLat = toLngLat(end);
  const { route, steps, distanceM } = await fetchRoute(startLngLat, endLngLat);
  return {
    start: { type: 'Point', coordinates: startLngLat },
    end: { type: 'Point', coordinates: endLngLat },
    route,
    steps,
    distanceKm: Math.round(distanceM / 100) / 10, // ex : 2345 m → 2.3 km
  };
}
