// src/hooks/useGameRoute.ts
// Prépare le tracé de la partie dès que la position de départ est connue.
// Voir src/game/route.ts pour le principe (rejoindre le parcours au point le plus proche).

import { useEffect, useState } from 'react';
import type { Course } from '../data/courses';
import {
  GameRoute,
  JOIN_THRESHOLD_M,
  LngLat,
  distanceMeters,
  nearestPointIndex,
  prependApproach,
  sliceRoute,
  straightLine,
} from '../game/route';
import { getCourseRoute, getDirections } from '../services/courseService';
import type { PlayerLocation } from './usePlayerLocation';

async function prepareGameRoute(course: Course, start: PlayerLocation): Promise<GameRoute> {
  const player: LngLat = [start.longitude, start.latitude];

  // 1. Le parcours enregistré (serveur ou copie locale).
  //    S'il n'a jamais été téléchargé, la "piste" se résume au point d'arrivée.
  const stored = await getCourseRoute(course.id); // le tracé
  const courseRoute: GameRoute = //  le pt d'arrivée
    stored && stored.coordinates.length > 0
      ? stored
      : { coordinates: [[course.endZone.longitude, course.endZone.latitude]], steps: [] };

  // 2. On garde le parcours à partir du point le plus proche du joueur
  const remaining = sliceRoute(courseRoute, nearestPointIndex(courseRoute.coordinates, player));
  const joinPoint = remaining.coordinates[0];
  if (distanceMeters(player, joinPoint) < JOIN_THRESHOLD_M) return remaining; // déjà dessus

  // 3. Trajet d'approche : itinéraire du serveur, sinon ligne droite
  const approach = (await getDirections(start, joinPoint)) ?? straightLine(player, joinPoint);
  return prependApproach(approach, remaining);
}

export function useGameRoute(course: Course, start: PlayerLocation | null) {
  const [route, setRoute] = useState<GameRoute | null>(null); // null = en préparation

  useEffect(() => {
    if (!start) return; // on attend le GPS
    let mounted = true;
    prepareGameRoute(course, start).then((r) => {
      if (mounted) setRoute(r);
    });
    return () => {
      mounted = false;
    };
  }, [course, start]);

  return route;
}
