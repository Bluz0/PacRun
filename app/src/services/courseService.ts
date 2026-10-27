// src/services/courseService.ts
// Récupération des parcours, avec repli hors ligne :
//   1. on demande au serveur (et on garde une copie sur le téléphone)
//   2. si le serveur ne répond pas → la dernière copie enregistrée
//   3. si on n'a jamais eu de copie → les parcours embarqués (src/data/courses.ts)

import { apiGet } from '../api/client';
import { COURSES as LOCAL_COURSES, Course, Difficulty, GhostConfig } from '../data/courses';
import { COURSE_ROUTES } from '../data/courseRoutes';
import type { GameRoute, LngLat, RouteStep } from '../game/route';
import type { PlayerLocation } from '../hooks/usePlayerLocation';
import { readFromCache, saveToCache } from './storage';

// Forme d'un parcours tel que renvoyé par l'API (voir server/src/models/Course.js)
type ApiCourse = {
  id: string;
  name: string;
  difficulty: Difficulty;
  description: string;
  timeLimitMin: number;
  distanceKm: number;
  end: { type: 'Point'; coordinates: LngLat };
  ghostConfig: GhostConfig;
  route?: { type: 'LineString'; coordinates: LngLat[] }; // seulement dans GET /courses/:id
  steps?: RouteStep[];
};

// D'où viennent les parcours affichés
export type CoursesSource = 'online' | 'cache' | 'local';

const COURSES_KEY = 'courses';
const routeKey = (id: string) => `route:${id}`;

// Format API → format utilisé par l'app
function toCourse(api: ApiCourse): Course {
  return {
    id: api.id,
    name: api.name,
    difficulty: api.difficulty,
    description: api.description,
    timeLimitMin: api.timeLimitMin,
    distanceKm: api.distanceKm,
    endZone: { latitude: api.end.coordinates[1], longitude: api.end.coordinates[0] },
    ghostConfig: api.ghostConfig,
  };
}

// Liste des parcours (pour le menu de sélection)
export async function getCourses(): Promise<{ courses: Course[]; source: CoursesSource }> {
  try {
    const courses = (await apiGet<ApiCourse[]>('/courses')).map(toCourse);
    await saveToCache(COURSES_KEY, courses);
    // On télécharge aussi les tracés en arrière-plan (sans attendre) pour pouvoir jouer hors ligne
    courses.forEach((c) => getCourseRoute(c.id));
    return { courses, source: 'online' };
  } catch (err) {
    console.warn('API injoignable, utilisation des parcours hors ligne :', err);
    const cached = await readFromCache<Course[]>(COURSES_KEY);
    if (cached && cached.length) return { courses: cached, source: 'cache' };
    return { courses: LOCAL_COURSES, source: 'local' };
  }
}

// Tracé complet d'un parcours :
//   1. serveur (et copie sur le téléphone)
//   2. sinon la dernière copie enregistrée sur le téléphone
//   3. sinon le tracé intégré à l'app (src/data/courseRoutes.ts)
// null seulement pour un parcours inconnu de l'app et jamais téléchargé.
export async function getCourseRoute(id: string): Promise<GameRoute | null> {
  try {
    const api = await apiGet<ApiCourse>(`/courses/${id}`);
    const route: GameRoute = { coordinates: api.route?.coordinates ?? [], steps: api.steps ?? [] };
    await saveToCache(routeKey(id), route);
    return route;
  } catch {
    return (await readFromCache<GameRoute>(routeKey(id))) ?? COURSE_ROUTES[id] ?? null;
  }
}

// Itinéraire calculé par le serveur entre deux points. null si indisponible.
export async function getDirections(from: PlayerLocation, to: LngLat): Promise<GameRoute | null> {
  try {
    return await apiGet<GameRoute>(
      `/directions?from=${from.latitude},${from.longitude}&to=${to[1]},${to[0]}`,
    );
  } catch {
    return null;
  }
}
