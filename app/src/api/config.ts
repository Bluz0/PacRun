// src/api/config.ts
// Adresse de l'API PacRun (le dossier server/ du projet).
//
// __DEV__ est fourni par React Native :
//   - true  quand l'app tourne avec Metro (npx react-native run-android)
//   - false dans un APK release (./gradlew assembleRelease)

// API hébergée sur Render (accessible depuis n'importe où, PC éteint)
const PROD_URL = 'https://pacrun.onrender.com';

// API lancée sur le PC (npm run dev dans server/), atteinte via le câble USB grâce à :
//     npm run api:usb   (= adb reverse tcp:3001 tcp:3001, à relancer à chaque branchement)
// Pour utiliser l'API Render même en développement, remplace par PROD_URL.
const DEV_URL = 'http://localhost:3001';

export const API_URL = PROD_URL;

// Au-delà de ce délai, on considère que le serveur est injoignable.
// Render (offre gratuite) met le serveur en veille après ~15 min sans visite :
// le premier appel peut alors prendre 30 à 60 s, le temps qu'il redémarre.
// L'API du PC, elle, répond tout de suite : 5 s suffisent.
export const API_TIMEOUT_MS = API_URL === PROD_URL ? 60000 : 5000;
