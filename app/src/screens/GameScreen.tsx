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

import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { Course, COURSES } from '../data/courses';
import { usePlayerLocation } from '../hooks/usePlayerLocation';
import { useGameRoute } from '../hooks/useGameRoute';
import { buildGameHtml } from '../game/buildGameHtml';
import { GAME_ASSETS_URL } from '../game/config';
import { RunResult, submitRun } from '../services/runService';

export const GameScreen = ({ route }: any) => {

  const course: Course = route?.params?.course ?? COURSES[0]; // recup parcours choisi dans CourseSelect, sinon parcours par défaut

  const { location, initialLocation } = usePlayerLocation();
  // Tracé de la partie : parcours enregistré + approche depuis la position de départ
  const gameRoute = useGameRoute(course, initialLocation);

  // useRef garde une valeur entre deux affichages SANS provoquer de nouvel affichage.
  const webViewRef = useRef<WebView>(null);
  const mapReady = useRef(false); // true quand la page web a fini de charger la carte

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
    () => (initialLocation && gameRoute ? buildGameHtml(course, initialLocation, gameRoute) : null),
    [course, initialLocation, gameRoute],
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

      {/* Bouton de test : fait avancer Pac-Man tout seul le long du tracé */}
      <TouchableOpacity
        style={styles.simButton}
        onPress={() => webViewRef.current?.injectJavaScript('window.startDevSimulation(); true;')}
      >
        <Text style={styles.simButtonText}>🏃 SIMULER</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  map: { flex: 1 },
  text: { color: '#FFF', fontSize: 16, textAlign: 'center', marginTop: 50 },
  simButton: {
    position: 'absolute',
    top: 50,
    left: 20,
    backgroundColor: 'red',
    padding: 10,
    borderRadius: 8,
    zIndex: 100,
  },
  simButtonText: { color: '#FFF', fontWeight: 'bold' },
});
