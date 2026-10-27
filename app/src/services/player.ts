// src/services/player.ts
// Identité du joueur. Il n'y a pas de comptes (mot de passe...) :
//   - un identifiant est généré au premier lancement et gardé sur le téléphone
//     (désinstaller l'app = nouvel identifiant = stats remises à zéro)
//   - le joueur choisit un pseudo (écran UsernameScreen), envoyé au serveur
// Toutes les parties envoyées au serveur portent l'identifiant, pas le pseudo :
// le joueur peut donc changer de pseudo sans perdre ses stats.

import { apiPut } from '../api/client';
import { readFromCache, saveToCache } from './storage';

const PLAYER_ID_KEY = 'playerId';
const USERNAME_KEY = 'username';
const USERNAME_SYNCED_KEY = 'usernameSynced'; // false = pas encore envoyé au serveur

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

// Identifiant aléatoire court, ex : "lq3k9x2a7b4c" (date + hasard, en base 36)
export function randomId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

let cachedPlayerId: string | null = null; // évite de relire le stockage à chaque appel

export async function getPlayerId(): Promise<string> {
  if (cachedPlayerId) return cachedPlayerId;
  let id = await readFromCache<string>(PLAYER_ID_KEY);
  if (!id) {
    id = 'p-' + randomId();
    await saveToCache(PLAYER_ID_KEY, id);
  }
  cachedPlayerId = id;
  return id;
}

// ---------- Pseudo ----------

// Renvoie un message d'erreur, ou null si le pseudo est valide (mêmes règles que le serveur)
export function validateUsername(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < USERNAME_MIN) return `Au moins ${USERNAME_MIN} caractères`;
  if (trimmed.length > USERNAME_MAX) return `${USERNAME_MAX} caractères maximum`;
  return null;
}

// Pseudo enregistré sur le téléphone, ou null au tout premier lancement
export function getUsername(): Promise<string | null> {
  return readFromCache<string>(USERNAME_KEY);
}

// Enregistre le pseudo sur le téléphone, puis l'envoie au serveur en arrière-plan.
// On n'attend pas la réponse (le serveur Render peut mettre 1 min à se réveiller).
// Hors ligne, il sera envoyé plus tard par syncUsername().
export async function setUsername(name: string): Promise<void> {
  await saveToCache(USERNAME_KEY, name.trim());
  await saveToCache(USERNAME_SYNCED_KEY, false);
  syncUsername(); // pas de await : on n'attend pas le serveur
}

// Envoie le pseudo au serveur s'il ne l'a pas encore reçu (PUT /players/:id).
export async function syncUsername(): Promise<void> {
  const synced = await readFromCache<boolean>(USERNAME_SYNCED_KEY);
  const username = await getUsername();
  if (synced !== false || !username) return; // rien à envoyer
  try {
    await apiPut(`/players/${await getPlayerId()}`, { username });
    await saveToCache(USERNAME_SYNCED_KEY, true);
  } catch {
    // Serveur injoignable : on réessaiera à la prochaine synchronisation
  }
}
