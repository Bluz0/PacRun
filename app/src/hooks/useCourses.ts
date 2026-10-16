// src/hooks/useCourses.ts
// Charge la liste des parcours à l'ouverture de l'écran.

import { useEffect, useState } from 'react';
import type { Course } from '../data/courses';
import { CoursesSource, getCourses } from '../services/courseService';

export function useCourses() {
  const [courses, setCourses] = useState<Course[] | null>(null); // null = chargement en cours
  const [source, setSource] = useState<CoursesSource>('online');

  useEffect(() => {
    let mounted = true;
    getCourses().then((result) => {
      if (!mounted) return; // l'écran a été quitté entre-temps
      setCourses(result.courses);
      setSource(result.source);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return { courses, source };
}
