// src/game/route.ts
// Construction du tracé de la partie à partir du parcours enregistré.
//
// Le parcours stocké part du campus, mais le joueur démarre où il veut.
// On rejoint donc le parcours au point le plus proche du joueur :
//
//   joueur ●┄┄┄┄┄┐ approche (itinéraire calculé par le serveur, ou ligne droite)
//               ▼
//   campus ●━━━━━●━━━━━━━━━━━━━━● arrivée
//         (ignoré)  reste du parcours
//
// Rappel : les coordonnées sont au format GeoJSON [longitude, latitude].

export type LngLat = [number, number];

// Étape de navigation OpenRouteService (sert à la flèche de direction)
export type RouteStep = {
  type: number;                 // 0 = gauche, 1 = droite, 10 = arrivée, 11 = départ...
  instruction?: string;         // ex : "Tourner à gauche sur Avenue du Lac"
  name?: string;                // nom de la rue
  distance?: number;            // mètres
  way_points: [number, number]; // [index de début, index de fin] dans coordinates
};

export type GameRoute = { coordinates: LngLat[]; steps: RouteStep[] };

const STEP_ARRIVAL = 10;
const STEP_DEPART = 11;

// En dessous de cette distance, le joueur est considéré comme déjà sur le parcours
export const JOIN_THRESHOLD_M = 25;

// Distance en mètres entre deux points (formule de haversine)
export function distanceMeters(a: LngLat, b: LngLat): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

// Index du point du tracé le plus proche de p
export function nearestPointIndex(coords: LngLat[], p: LngLat): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  coords.forEach((c, i) => {
    const d = distanceMeters(c, p);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  });
  return bestIdx;
}

// Décale les index d'une étape (way_points) de "offset"
function shiftStep(step: RouteStep, offset: number): RouteStep {
  return { ...step, way_points: [step.way_points[0] + offset, step.way_points[1] + offset] };
}

// Garde le parcours à partir du point "index", et recale les étapes en conséquence.
export function sliceRoute(route: GameRoute, index: number): GameRoute {
  return {
    coordinates: route.coordinates.slice(index),
    steps: route.steps
      .filter((s) => s.way_points[1] > index) // étapes déjà terminées avant le point : supprimées
      .map((s) => ({ ...s, way_points: [Math.max(s.way_points[0], index) - index, s.way_points[1] - index] })),
  };
}

// Ligne droite de "from" à "to" (quand on n'a pas d'itinéraire, par ex. hors ligne)
export function straightLine(from: LngLat, to: LngLat): GameRoute {
  return {
    coordinates: [from, to],
    steps: [{ type: STEP_DEPART, instruction: 'Rejoins le parcours', way_points: [0, 1] }],
  };
}

// Met le trajet d'approche devant le parcours : [approche..., parcours...]
export function prependApproach(approach: GameRoute, course: GameRoute): GameRoute {
  const offset = approach.coordinates.length; // index du 1er point du parcours dans le résultat

  // L'étape "arrivée" de l'approche n'a pas de sens au milieu du tracé,
  // sauf si le parcours n'a aucune étape (dans ce cas l'approche mène directement à l'arrivée).
  const keepArrival = course.steps.length === 0;
  const approachSteps = approach.steps.filter((s) => keepArrival || s.type !== STEP_ARRIVAL);

  // La dernière étape de l'approche couvre aussi la jonction avec le parcours
  const last = approachSteps[approachSteps.length - 1];
  if (last && !keepArrival) {
    approachSteps[approachSteps.length - 1] = { ...last, way_points: [last.way_points[0], offset] };
  }

  return {
    coordinates: [...approach.coordinates, ...course.coordinates],
    steps: [...approachSteps, ...course.steps.map((s) => shiftStep(s, offset))],
  };
}
