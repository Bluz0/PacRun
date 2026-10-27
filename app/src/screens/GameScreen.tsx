// src/screens/GameScreen.tsx
// Écran de jeu. Il fait trois choses :
//   1. récupère la position GPS (hook usePlayerLocation)
//   2. affiche la carte dans une WebView (une mini page web dans l'app)
//   3. fait passer les infos entre React Native et cette page web
//
// Toute la logique du jeu (carte, pastilles, fantômes...) tourne DANS la page web.
// Son code est dans src/game/web/, assemblé par src/game/buildGameHtml.ts.
//
// Communication entre les deux mondes :
//   React Native → page web : webViewRef.current.injectJavaScript("du code JS")
//   page web → React Native : window.ReactNativeWebView.postMessage("texte"), reçu dans onMessage

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Course, COURSES } from '../data/courses';
import { usePlayerLocation } from '../hooks/usePlayerLocation';
import { useGameRoute } from '../hooks/useGameRoute';
import { buildGameHtml, GameMode } from '../game/buildGameHtml';
import type { GameRoute } from '../game/route';

// Mode quartier : pas de tracé
const NO_ROUTE: GameRoute = { coordinates: [], steps: [] };
import { GAME_ASSETS_URL } from '../game/config';
import { RunResult, submitRun } from '../services/runService';

export const GameScreen = ({ route }: any) => {

  const course: Course = route?.params?.course ?? COURSES[0]; // recup parcours choisi dans CourseSelect, sinon parcours par défaut
  // 'course' : parcours avec arrivée ; 'quartier' : pastilles dans toutes les rues autour de toi
  const mode: GameMode = route?.params?.mode ?? 'course';
  const isQuarter = mode === 'quartier';

  const { location, initialLocation } = usePlayerLocation();
  // Tracé de la partie : parcours enregistré + approche depuis la position de départ
  // (pas de tracé en mode quartier)
  const gameRoute = useGameRoute(course, initialLocation, !isQuarter);

  // useRef garde une valeur entre deux affichages SANS provoquer de nouvel affichage.
  const webViewRef = useRef<WebView>(null);
  const mapReady = useRef(false); // true quand la page web a fini de charger la carte

  // Simulation : null = pas démarrée (vrai GPS), sinon vitesse en m/s (0 = pause)
  const [simSpeed, setSimSpeed] = useState<number | null>(null);
  const changeSimSpeed = (mps: number) => {
    setSimSpeed(mps);
    webViewRef.current?.injectJavaScript(`window.setSimSpeed(${mps}); true;`);
  };

  // À chaque nouvelle position GPS, on l'envoie à la page web.
  useEffect(() => {
    if (!location || !mapReady.current) return;
    webViewRef.current?.injectJavaScript(
      `window.updatePlayerLocation(${location.latitude}, ${location.longitude}); true;`,
    );
  }, [location]);

  // La page HTML est construite une seule fois, dès qu'on a la position de départ et le tracé.
  // useMemo évite de la reconstruire (et donc de recharger la carte) à chaque mouvement.
  const html = useMemo(
    () => {
      if (!initialLocation) return null;
      if (isQuarter) return buildGameHtml(course, initialLocation, NO_ROUTE, mode);
      return gameRoute ? buildGameHtml(course, initialLocation, gameRoute, mode) : null;
    },
    [course, initialLocation, gameRoute, isQuarter, mode],
  );

  // Messages envoyés par la page web (voir notifyApp() dans game/web/game.ts).
  // Ce sont des objets JSON : { type: 'ghost-hit' }, { type: 'game-over', won: true, score: 420, ... }
  const onMessage = (event: WebViewMessageEvent) => {
    let message;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return; // message inattendu : on l'ignore
    }
    switch (message.type) {
      case 'map-ready':
        mapReady.current = true;
        break;
      case 'game-over':
        // Enregistre la partie sur le serveur (ou en attente si hors ligne)
        submitRun(course.id, message as RunResult);
        break;
      case 'ghost-spawn': // ex : Vibration.vibrate(80)
      case 'ghost-hit':   // ex : Vibration.vibrate(300)
      case 'ghost-eaten': // ex : son de récompense
        break;
    }
  };

  // Tant que le GPS ou le tracé ne sont pas prêts, on affiche un message d'attente.
  if (!html) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>
          {initialLocation ? 'Préparation du parcours...' : 'Localisation en cours...'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* baseUrl : la page lit ses fichiers (carte, librairies, police) dans l'app.
          allowFileAccess... : autorise cette lecture de fichiers locaux. */}
      <WebView
        ref={webViewRef}
        source={{ html, baseUrl: GAME_ASSETS_URL }}
        originWhitelist={['*']}
        allowFileAccess
        allowFileAccessFromFileURLs
        style={styles.map}
        onMessage={onMessage}
      />

      {/* Boutons de test : Pac-Man avance seul le long du tracé, à la vitesse choisie.
          Le premier appui démarre la simulation (le vrai GPS est alors ignoré). */}
      <View style={styles.simBar}>
        {SIM_SPEEDS.map((s) => (
          <TouchableOpacity
            key={s.label}
            style={[styles.simButton, simSpeed === s.mps && styles.simButtonActive]}
            onPress={() => changeSimSpeed(s.mps)}
          >
            <Text style={styles.simButtonText}>{s.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

// Vitesses de simulation (m/s). Repères : marche ~1.5, footing ~3, course rapide ~5.
const SIM_SPEEDS = [
  { label: '⏸', mps: 0 },
  { label: '🚶', mps: 1.5 },
  { label: '🏃', mps: 3 },
  { label: '💨', mps: 5 },
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  map: { flex: 1 },
  text: { color: '#FFF', fontSize: 16, textAlign: 'center', marginTop: 50 },
  simBar: {
    position: 'absolute',
    top: 60,
    left: 12,
    gap: 6,
    zIndex: 100,
  },
  simButton: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderColor: '#555',
    borderWidth: 1,
    borderRadius: 8,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simButtonActive: { borderColor: '#FFD700', backgroundColor: 'rgba(255,215,0,0.25)' },
  simButtonText: { fontSize: 18 },
});
