// src/routes/players.js
// Routes HTTP des joueurs :
//   PUT /players/:id   → crée le joueur, ou change son pseudo s'il existe déjà
//   GET /players/:id   → infos d'un joueur
//
// PUT plutôt que POST : l'identifiant est choisi par l'app, et renvoyer la même
// requête plusieurs fois (ex : après une coupure réseau) donne toujours le même résultat.

import { Router } from 'express';
import { Player } from '../models/Player.js';

export const playersRouter = Router();

// Corps attendu : { "username": "Amine" }
playersRouter.put('/:id', async (req, res) => {
  const username = req.body?.username;
  if (typeof username !== 'string') {
    return res.status(400).json({ error: 'username requis' });
  }

  const player = await Player.findOneAndUpdate(
    { _id: req.params.id },
    { username },
    {
      upsert: true,        // crée le joueur s'il n'existe pas
      returnDocument: 'after', // renvoie la version mise à jour
      runValidators: true, // applique les règles du schéma (longueur du pseudo)
    },
  );
  res.json(player);
});

playersRouter.get('/:id', async (req, res) => {
  const player = await Player.findById(req.params.id);
  if (!player) return res.status(404).json({ error: 'Joueur introuvable' });
  res.json(player);
});
