// src/data/courses.ts
// Données des parcours proposés dans le menu de sélection.
// Coordonnées approximatives autour du Bourget-du-Lac (73370) : à affiner
// avec de vrais tests terrain / GPS une fois les zones choisies sur le terrain.

export type GhostZone = {
  id: string;
  lat: number;
  lng: number;
  radius: number; // mètres
};

export type Difficulty = 'Facile' | 'Moyen' | 'Difficile';

export type Course = {
  id: string;
  name: string;
  difficulty: Difficulty;
  distanceKm: number;   // distance indicative affichée dans le menu
  timeLimitMin: number; // contrainte de temps (chrono du run)
  endZone: { latitude: number; longitude: number };
  ghostZones: GhostZone[];
  description: string;
};

// Règle utilisée : ~5 min par km (2 km -> 10 min, 3.5 km -> ~18 min, 5 km -> 25 min)
export const COURSES: Course[] = [
  {
    id: 'tour-du-port',
    name: 'Tour du Port',
    difficulty: 'Facile',
    distanceKm: 2,
    timeLimitMin: 10,
    endZone: { latitude: 45.655681, longitude: 5.861741 },
    ghostZones: [{ id: 'g1', lat: 45.6525, lng: 5.8605, radius: 40 }],
    description: 'Un tour tranquille le long du lac. Un seul fantôme à esquiver.',
  },
  {
    id: 'sentier-buttet',
    name: 'Sentier de Buttet',
    difficulty: 'Moyen',
    distanceKm: 3.5,
    timeLimitMin: 18,
    endZone: { latitude: 45.6605, longitude: 5.8735 },
    ghostZones: [
      { id: 'g1', lat: 45.654, lng: 5.862, radius: 45 },
      { id: 'g2', lat: 45.658, lng: 5.869, radius: 50 },
    ],
    description: 'Direction la réserve naturelle de Buttet. Deux zones à risque.',
  },
  {
    id: 'techno-chase',
    name: 'Techno Chase',
    difficulty: 'Difficile',
    distanceKm: 5,
    timeLimitMin: 25,
    endZone: { latitude: 45.6395, longitude: 5.8695 },
    ghostZones: [
      { id: 'g1', lat: 45.65, lng: 5.861, radius: 45 },
      { id: 'g2', lat: 45.646, lng: 5.864, radius: 55 },
      { id: 'g3', lat: 45.642, lng: 5.867, radius: 45 },
    ],
    description: "Traversée jusqu'à Technolac. Trois fantômes, chrono serré.",
  },
];