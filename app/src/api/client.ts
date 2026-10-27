// src/api/client.ts
// Fonctions utilitaires pour appeler l'API.

import { API_URL, API_TIMEOUT_MS } from './config';

// Envoie une requête à l'API et renvoie le JSON reçu.
// Lève une erreur si le serveur ne répond pas à temps ou renvoie une erreur (404, 500...).
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  // fetch n'a pas de délai maximal : sans ça, il pourrait attendre très longtemps.
  // AbortController permet d'annuler la requête au bout de API_TIMEOUT_MS.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const res = await fetch(API_URL + path, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`API ${res.status} sur ${path}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer); // exécuté dans tous les cas, succès ou erreur
  }
}

// Lecture. <T> = le type de la réponse attendue : apiGet<Course[]>('/courses')
export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path);
}

// Envoi de données (converties en JSON).
//   POST : créer quelque chose      → apiPost('/runs', { ... })
//   PUT  : créer ou remplacer        → apiPut('/players/p-123', { username: 'Amine' })
function send<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return send<T>('POST', path, body);
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return send<T>('PUT', path, body);
}
