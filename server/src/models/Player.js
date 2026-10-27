// src/models/Player.js
// Un joueur : l'identifiant généré par son téléphone + le pseudo qu'il a choisi.
// Le pseudo est un nom d'affichage : deux joueurs peuvent avoir le même.

import mongoose from 'mongoose';

const { Schema } = mongoose;

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

const playerSchema = new Schema(
  {
    _id: String, // identifiant généré par l'app, ex : "p-lq3k9x2a7b4c"
    username: {
      type: String,
      required: true,
      trim: true, // retire les espaces au début et à la fin
      minlength: USERNAME_MIN,
      maxlength: USERNAME_MAX,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

export const Player = mongoose.model('Player', playerSchema);
