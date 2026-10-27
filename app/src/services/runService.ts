// src/services/runService.ts
// Enregistrement des parties et statistiques du joueur.
//
// Fin de partie hors ligne ? La partie est mise dans une file d'attente sur le téléphone,
// et envoyée plus tard (prochaine partie ou ouverture du Profil).
// Chaque partie a un identifiant unique : si elle est envoyée deux fois, le serveur
// ne l'enregistre qu'une fois.

import { apiGet, apiPost } from '../api/client';
import { getPlayerId, randomId, syncUsername } from './player';
import { readFromCache, saveToCache } from './storage';

// Résultat envoyé par la page du jeu (voir sendGameOver dans game/web/game.ts)
export type RunResult = {
  won: boolean;
  score: number;
  durationS: number;
  distanceM: number;
  pelletsEaten: number;
  ghostsSpawned: number;
  ghostHits: number;
  ghostsEaten: number;
};

// Partie complète, telle qu'envoyée à POST /runs
type Run = RunResult & { id: string; playerId: string; courseId: string; finishedAt: string };

// Statistiques renvoyées par GET /runs/stats/:playerId
export type PlayerStats = {
  runs: number;
  wins: number;
  distanceM: number;
  durationS: number;
  pelletsEaten: number;
  ghostsEaten: number;
  ghostsDodged: number;
  bestScore: number;
};

const PENDING_KEY = 'pendingRuns';
const STATS_KEY = 'stats';

// Enregistre une partie terminée : file d'attente locale, puis tentative d'envoi.
export async function submitRun(courseId: string, result: RunResult): Promise<void> {
  // On recopie champ par champ : seuls les champs attendus partent au serveur
  const run: Run = {
    won: result.won,
    score: result.score,
    durationS: result.durationS,
    distanceM: result.distanceM,
    pelletsEaten: result.pelletsEaten,
    ghostsSpawned: result.ghostsSpawned,
    ghostHits: result.ghostHits,
    ghostsEaten: result.ghostsEaten,
    id: randomId(),
    playerId: await getPlayerId(),
    courseId,
    finishedAt: new Date().toISOString(),
  };
  const pending = (await readFromCache<Run[]>(PENDING_KEY)) ?? [];
  await saveToCache(PENDING_KEY, [...pending, run]);
  await flushPendingRuns();
}

// Envoie au serveur ce qui est en attente (pseudo, parties). Ce qui échoue reste dans la file.
// "flushing" empêche deux envois simultanés (qui pourraient perdre une partie).
let flushing: Promise<void> | null = null;

export function flushPendingRuns(): Promise<void> {
  if (!flushing) {
    flushing = (async () => {
      await syncUsername(); // au passage, envoie le pseudo s'il n'a pas pu l'être avant
      const pending = (await readFromCache<Run[]>(PENDING_KEY)) ?? [];
      const failed: Run[] = [];
      for (const run of pending) {
        try {
          await apiPost('/runs', run);
        } catch {
          failed.push(run);
        }
      }
      await saveToCache(PENDING_KEY, failed);
    })().finally(() => {
      flushing = null;
    });
  }
  return flushing;
}

// Statistiques du joueur : serveur (et copie locale), sinon dernière copie connue.
export async function getPlayerStats(): Promise<{ stats: PlayerStats | null; online: boolean }> {
  await flushPendingRuns(); // pour que les dernières parties soient comptées
  try {
    const stats = await apiGet<PlayerStats>(`/runs/stats/${await getPlayerId()}`);
    await saveToCache(STATS_KEY, stats);
    return { stats, online: true };
  } catch {
    return { stats: await readFromCache<PlayerStats>(STATS_KEY), online: false };
  }
}
