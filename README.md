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


Phase 3 :

Creation d'une api en mongodb et express
Bdd dans mongodb atlas via ce qu'on appelle un cluster


server/
  .env.example          modèle de configuration (sans secret, commité)
  .env                  ton fichier (ignoré par git) : j'y ai ajouté ORS_API_KEY
  package.json          scripts start / dev / seed + mongoose, cors, dotenv
  src/
    server.js           point d'entrée : connexion à Mongo, puis démarrage de l'API
    config.js           lit le .env
    db.js               connexion Mongoose
    models/Course.js    forme d'un parcours (GeoJSON + index géographique)
    routes/courses.js   les routes /courses
    services/ors.js     appel à OpenRouteService (la clé est maintenant côté serveur)
    data/courses.js     définition des 3 parcours, départ au campus USMB
    seed.js             calcule les tracés et les enregistre dans Mongo


GET /health	{"ok":true}
GET /courses	3 parcours, sans le tracé : Tour du Port 2,3 km, Ponton en T 4,4 km, Port Memard 10,1 km
GET /courses?near=45.6414,5.8691&km=5	les 3 parcours. La même requête centrée sur Paris renvoie une liste vide
GET /courses/ponton-t	le tracé complet (144 points) et 28 étapes de navigation en français
GET /courses/inconnu	erreur 404
?near=abc	erreur 400

cd server
npm run dev     # lance l'API et la redémarre à chaque modification
npm run seed    # recalcule et réenregistre les parcours (à relancer si tu modifies data/courses.js)

Serveur sur Render. (https://pacrun.onrender.com/)
