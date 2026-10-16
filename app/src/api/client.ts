// src/api/client.ts
// Fonction utilitaire pour appeler l'API.

import { API_URL, API_TIMEOUT_MS } from './config';

// Fait un GET sur l'API et renvoie le JSON reçu.
// Lève une erreur si le serveur ne répond pas à temps ou renvoie une erreur (404, 500...).
// <T> = le type de la réponse attendue, choisi par l'appelant : apiGet<Course[]>('/courses')
export async function apiGet<T>(path: string): Promise<T> {
  // fetch n'a pas de délai maximal : sans ça, il pourrait attendre très longtemps.
  // AbortController permet d'annuler la requête au bout de API_TIMEOUT_MS.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const res = await fetch(API_URL + path, { signal: controller.signal });
    if (!res.ok) throw new Error(`API ${res.status} sur ${path}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer); // exécuté dans tous les cas, succès ou erreur
  }
}
