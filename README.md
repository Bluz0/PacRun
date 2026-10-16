Pour lancer dans emulateur Android Studio : 

cd app
npx react-native run-android

App.tsx page accueil

Systeme de carte, quand on ouvre une nouvelle fenetre, on pose une nouvelle carte.
On clique sur retour on enleve cette carte
(npm install @react-navigation/native @react-navigation/native-stack react-native-screens react-native-safe-area-context)

Roadmap : 
    Phase 1 : Squelette et Navigation
    Création des écrans de base (Accueil, Profil, Sélection du parcours) et mise en place du routage pour naviguer de l'un à l'autre.

    Phase 2 : Cartographie et Géolocalisation
    Intégration d'OpenStreetMap et récupération des coordonnées GPS de l'utilisateur en temps réel sur l'appareil.

    Phase 3 : Back-end et Données
    Développement de l'API Node.js/Express pour stocker et distribuer les parcours au format GeoJSON depuis la base de données.

    Phase 4 : Gamification et AR
    Implémentation de la logique de jeu (chronomètre, validation des pièces, pénalités des fantômes) et ajout de la surcouche ViroReact pour visualiser les obstacles à travers la caméra.


Phase 2 :
npm install react-native-webview

(npm install react-native-webview leaflet) On utilise plus Leaflet

On utilise MapLibre GL JS dans la WebView
Tracé : api.openrouteservice.org

GameScreen.tsx : une WebView avec MapLibre. Au lancement, l'app prend ta position GPS et demande le tracé en direct à OpenRouteService


src/
  screens/GameScreen.tsx       l'écran React : GPS → WebView → messages
  hooks/usePlayerLocation.ts   tout le GPS (permission, position de départ, suivi)
  game/
    config.ts                  tous les réglages du jeu au même endroit
    buildGameHtml.ts           assemble la page web de la carte
    web/                       le code qui tourne DANS la carte
      state.ts    variables de la partie      geo.ts      calculs distance / angle
      track.ts    position sur le tracé       map.ts      carte, brouillard, Pac-Man, tracé
      hud.ts      score, chrono, flèche       pellets.ts  pastilles + mode pouvoir
      ghosts.ts   fantômes                    game.ts     boucles, victoire, réception GPS
      init.ts     démarrage + appel à ORS     styles.ts / markup.ts   CSS et HTML