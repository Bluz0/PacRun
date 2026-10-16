// src/game/web/track.ts
// Suivi le long du tracé.
// Idée : au lieu de manipuler des coordonnées GPS, on repère tout (joueur, fantômes)
// par une seule valeur : la distance depuis le départ en suivant le tracé.
// Exemple : joueur à 350 m, fantôme à 250 m → le fantôme est 100 m derrière.
//
// Rappel : routeCoords contient des points [longitude, latitude] (format GeoJSON).

export const trackScript = /* js */ `
  // Remplit cum[] : cum[i] = distance entre le départ et le point i du tracé.
  function buildCumulative() {
    cum = [0];
    for (let i = 1; i < routeCoords.length; i++) {
      const a = routeCoords[i - 1];
      const b = routeCoords[i];
      cum.push(cum[i - 1] + distanceMeters(a[1], a[0], b[1], b[0]));
    }
    routeLength = cum[cum.length - 1] || 0;
  }

  // Renvoie le point [lng, lat] situé à "d" mètres du départ, en suivant le tracé.
  function pointAtProgress(d) {
    if (!routeCoords.length) return [START_LNG, START_LAT];
    d = Math.max(0, Math.min(routeLength, d));

    // Recherche dichotomique du segment [lo, hi] qui contient la distance d
    let lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid; else hi = mid;
    }

    // Position à l'intérieur du segment (t = 0 au début, 1 à la fin)
    const segLen = cum[hi] - cum[lo];
    const t = segLen === 0 ? 0 : (d - cum[lo]) / segLen;
    const a = routeCoords[lo];
    const b = routeCoords[hi];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }

  // Projette un point sur le segment i → i+1 du tracé.
  // Renvoie t (0 à 1, où tombe la projection sur le segment) et dist (écart en mètres).
  function projectOnSegment(lat, lng, i) {
    const a = routeCoords[i];
    const b = routeCoords[i + 1];
    // Sur une petite zone on peut calculer "à plat" en corrigeant la longitude
    const k = Math.cos(toRad(lat));
    const ax = a[0] * k, ay = a[1], bx = b[0] * k, by = b[1];
    const px = lng * k, py = lat;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const projLng = a[0] + (b[0] - a[0]) * t;
    const projLat = a[1] + (b[1] - a[1]) * t;
    return { t: t, dist: distanceMeters(lat, lng, projLat, projLng) };
  }

  // Index du point du tracé le plus proche, cherché entre les index "from" et "to".
  function closestPointIndex(lat, lng, from, to) {
    let best = Infinity, bestIdx = from;
    for (let i = from; i <= to; i++) {
      const d = distanceMeters(lat, lng, routeCoords[i][1], routeCoords[i][0]);
      if (d < best) { best = d; bestIdx = i; }
    }
    return { index: bestIdx, dist: best };
  }

  // Met à jour lastPlayerIdx et playerProgress à partir de la position GPS.
  function updatePlayerProgress(lat, lng) {
    if (routeCoords.length < 2) return;

    // 1. On cherche d'abord autour de la dernière position connue (plus rapide)
    const from = Math.max(0, lastPlayerIdx - 20);
    const to = Math.min(routeCoords.length - 1, lastPlayerIdx + 150);
    let closest = closestPointIndex(lat, lng, from, to);
    // Trop loin : on a probablement décroché, on cherche sur tout le tracé
    if (closest.dist > 60) closest = closestPointIndex(lat, lng, 0, routeCoords.length - 1);
    lastPlayerIdx = closest.index;

    // 2. On affine en projetant sur les deux segments autour de ce point
    let bestSeg = -1, bestDist = Infinity, bestT = 0;
    [lastPlayerIdx - 1, lastPlayerIdx].forEach(function (i) {
      if (i < 0 || i >= routeCoords.length - 1) return;
      const r = projectOnSegment(lat, lng, i);
      if (r.dist < bestDist) { bestDist = r.dist; bestSeg = i; bestT = r.t; }
    });
    if (bestSeg >= 0) {
      playerProgress = cum[bestSeg] + bestT * (cum[bestSeg + 1] - cum[bestSeg]);
    }
  }
`;
