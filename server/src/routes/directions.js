// src/routes/directions.js
// Calcul d'itinéraire à la demande, pour l'application :
//   GET /directions?from=lat,lng&to=lat,lng → { coordinates: [[lng, lat], ...], steps: [...] }
// L'app s'en sert pour le trajet d'approche (de ta position jusqu'au parcours).
// La clé OpenRouteService reste ainsi sur le serveur.

import { Router } from 'express';
import { fetchRoute } from '../services/ors.js';

export const directionsRouter = Router();

// "45.64,5.86" → [5.86, 45.64] (ordre GeoJSON), ou null si invalide
function parseLatLng(text) {
  const [lat, lng] = String(text ?? '').split(',').map(Number);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  return [lng, lat];
}

directionsRouter.get('/', async (req, res) => {
  const from = parseLatLng(req.query.from);
  const to = parseLatLng(req.query.to);
  if (!from || !to) {
    return res.status(400).json({ error: 'Format attendu : from=lat,lng&to=lat,lng' });
  }

  try {
    const { route, steps } = await fetchRoute(from, to);
    res.json({ coordinates: route.coordinates, steps });
  } catch (err) {
    // ORS indisponible ou points impossibles à relier : l'app fera une ligne droite
    console.warn(err.message);
    res.status(502).json({ error: 'Itinéraire indisponible' });
  }
});
