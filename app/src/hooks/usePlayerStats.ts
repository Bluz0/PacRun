// src/hooks/usePlayerStats.ts
// Charge les statistiques du joueur à l'ouverture de l'écran Profil.

import { useEffect, useState } from 'react';
import { PlayerStats, getPlayerStats } from '../services/runService';

export function usePlayerStats() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let mounted = true;
    getPlayerStats().then((result) => {
      if (!mounted) return;
      setStats(result.stats);
      setOnline(result.online);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return { loading, stats, online };
}
