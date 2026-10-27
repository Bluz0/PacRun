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

  // Projette le joueur sur chaque segment entre "from" et "to".
  // Renvoie pour chacun : distance au joueur et progression correspondante sur le tracé.
  function projectOnSegments(lat, lng, from, to) {
    const result = [];
    for (let i = from; i <= to; i++) {
      const r = projectOnSegment(lat, lng, i);
      result.push({ seg: i, dist: r.dist, progress: cum[i] + r.t * (cum[i + 1] - cum[i]) });
    }
    return result;
  }

  // Le candidat le plus proche du joueur (ou null si la liste est vide)
  function closest(candidates) {
    let best = null;
    candidates.forEach(function (c) { if (!best || c.dist < best.dist) best = c; });
    return best;
  }

  // Met à jour lastPlayerIdx et playerProgress à partir de la position GPS.
  //
  // Tous les segments de la zone sont testés (pas seulement ceux qui touchent le point le
  // plus proche : au milieu d'un long segment, ce point peut appartenir à un autre segment).
  //
  // Quand le tracé repasse au même endroit (aller-retour, boucle qui se recroise), deux
  // portions sont proches du joueur : on garde celle qui est PLAUSIBLE, c.-à-d. qu'un coureur
  // peut atteindre depuis sa position précédente (au plus 80 m en avant, 40 m en arrière).
  function updatePlayerProgress(lat, lng) {
    if (routeCoords.length < 2) return;
    const lastSeg = routeCoords.length - 2;
    const nearby = projectOnSegments(lat, lng, Math.max(0, lastPlayerIdx - 20), Math.min(lastSeg, lastPlayerIdx + 150));

    // 1. Parmi les positions plausibles
    let best = closest(nearby.filter(function (c) {
      return c.progress >= playerProgress - 40 && c.progress <= playerProgress + 80;
    }));
    // 2. Rien de plausible à moins de 30 m : raccourci, ou GPS revenu après une coupure
    if (!best || best.dist > 30) best = closest(nearby);
    // 3. Toujours trop loin : on a décroché, on cherche sur tout le tracé
    if (best.dist > 60) best = closest(projectOnSegments(lat, lng, 0, lastSeg));

    lastPlayerIdx = best.seg;
    playerProgress = best.progress;
  }
`;
