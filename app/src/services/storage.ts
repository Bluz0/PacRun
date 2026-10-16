// src/services/storage.ts
// Stockage sur le téléphone (persiste même après fermeture de l'app).
// AsyncStorage ne stocke que du texte : on convertit les objets en JSON.

import { createAsyncStorage } from '@react-native-async-storage/async-storage';

const storage = createAsyncStorage('pacrun');

export async function saveToCache(key: string, value: unknown): Promise<void> {
  try {
    await storage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('Cache : écriture impossible', key, err);
  }
}

// Renvoie la valeur enregistrée, ou null s'il n'y en a pas.
export async function readFromCache<T>(key: string): Promise<T | null> {
  try {
    const text = await storage.getItem(key);
    return text ? (JSON.parse(text) as T) : null;
  } catch (err) {
    console.warn('Cache : lecture impossible', key, err);
    return null;
  }
}
