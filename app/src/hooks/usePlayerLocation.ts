// src/hooks/usePlayerLocation.ts
// Hook qui gère le GPS du joueur :
//   1. demande la permission
//   2. récupère la position de départ
//   3. suit ensuite chaque déplacement
//
// Un "hook" est une fonction dont le nom commence par "use". Elle peut utiliser
// useState / useEffect comme un composant, ce qui permet de sortir de la logique
// d'un écran pour la réutiliser ou simplement l'isoler.

import { useEffect, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from 'react-native-geolocation-service';
import { FALLBACK_LOCATION } from '../game/config';

export type PlayerLocation = { latitude: number; longitude: number };

// Demande l'accès au GPS. Renvoie true si l'utilisateur accepte.
async function requestLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      {
        title: 'Permission GPS',
        message: "L'application a besoin de votre position pour le jeu.",
        buttonNeutral: 'Plus tard',
        buttonNegative: 'Annuler',
        buttonPositive: 'OK',
      },
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }
  if (Platform.OS === 'ios') {
    return (await Geolocation.requestAuthorization('whenInUse')) === 'granted';
  }
  return false;
}

export function usePlayerLocation() {
  // Position au lancement : sert de point de départ du tracé, ne change plus ensuite.
  const [initialLocation, setInitialLocation] = useState<PlayerLocation | null>(null);
  // Position en direct : mise à jour à chaque déplacement.
  const [location, setLocation] = useState<PlayerLocation | null>(null);

  // useEffect avec [] : le code s'exécute une seule fois, à l'ouverture de l'écran.
  // La fonction renvoyée à la fin s'exécute quand on quitte l'écran (nettoyage).
  useEffect(() => {
    let mounted = true; // passe à false quand l'écran est fermé
    let watchId: number | null = null;

    const applyFallback = () => {
      if (!mounted) return;
      setInitialLocation(FALLBACK_LOCATION);
      setLocation(FALLBACK_LOCATION);
    };

    const start = async () => {
      const hasPermission = await requestLocationPermission();
      if (!mounted) return; // l'écran a été quitté pendant la demande de permission

      if (!hasPermission) {
        console.warn("Permission GPS refusée par l'utilisateur.");
        applyFallback();
        return;
      }

      // Position de départ (une seule fois)
      Geolocation.getCurrentPosition(
        (pos) => {
          if (!mounted) return;
          const here = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          setInitialLocation(here);
          setLocation(here);
        },
        (err) => {
          console.warn('Erreur GPS (position initiale) : ', err);
          applyFallback();
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
      );

      // Suivi continu : appelé à chaque déplacement de plus de 2 m
      watchId = Geolocation.watchPosition(
        (pos) => {
          if (!mounted) return;
          setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        },
        (err) => console.warn('Erreur GPS : ', err),
        { enableHighAccuracy: true, distanceFilter: 2, interval: 2000 },
      );
    };

    start();

    return () => {
      mounted = false;
      if (watchId !== null) Geolocation.clearWatch(watchId);
    };
  }, []);

  return { location, initialLocation };
}
