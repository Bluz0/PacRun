// src/api/config.ts
// Adresse de l'API PacRun (le dossier server/ du projet).
//
// En développement, on utilise "localhost" + la commande adb reverse :
//     adb reverse tcp:3001 tcp:3001
// Elle fait correspondre le port 3001 du téléphone (ou de l'émulateur) à celui du PC,
// via le câble USB. À relancer à chaque fois que le téléphone est rebranché.
//
// Autres options :
// - Téléphone en Wi-Fi sans câble : l'IP du PC ("ipconfig" → "Adresse IPv4"),
//   ex : 'http://192.168.1.42:3001' (PC et téléphone sur le même réseau).
// - Plus tard, une fois l'API hébergée : son URL publique 'https://...'.
export const API_URL = 'http://localhost:3001';

// Au-delà de ce délai, on considère que le serveur est injoignable (PC éteint, pas de réseau...)
export const API_TIMEOUT_MS = 5000;
