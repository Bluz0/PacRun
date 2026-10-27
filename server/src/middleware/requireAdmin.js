// src/middleware/requireAdmin.js
// Un "middleware" est une fonction qu'Express exécute AVANT la route.
// Celui-ci bloque la requête si elle n'a pas la bonne clé admin dans l'en-tête "x-admin-key".
// Utilisation : router.post('/', requireAdmin, async (req, res) => { ... })

import { ADMIN_KEY } from '../config.js';

export function requireAdmin(req, res, next) {
  if (!ADMIN_KEY) {
    return res.status(503).json({ error: 'ADMIN_KEY non configurée sur le serveur' });
  }
  if (req.get('x-admin-key') !== ADMIN_KEY) {
    return res.status(401).json({ error: 'Clé admin manquante ou invalide' });
  }
  next(); // tout est bon : on passe à la route
}
