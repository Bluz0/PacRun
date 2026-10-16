// src/game/web/geo.ts
// Calculs géographiques de base entre deux points GPS.

export const geoScript = /* js */ `
  function toRad(deg) { return deg * Math.PI / 180; }
  function toDeg(rad) { return rad * 180 / Math.PI; }

  // Distance en mètres entre deux points GPS (formule de haversine :
  // tient compte de la courbure de la Terre).
  function distanceMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000; // rayon de la Terre en mètres
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  // Direction (en degrés, 0 = nord, 90 = est) pour aller du point 1 au point 2.
  function bearingBetween(lat1, lng1, lat2, lng2) {
    const dLng = toRad(lng2 - lng1);
    const y = Math.sin(dLng) * Math.cos(toRad(lat2));
    const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
              Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }
`;
