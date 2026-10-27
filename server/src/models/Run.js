// src/models/Run.js
// Une partie jouée (un "run") : enregistrée par l'app à la fin de chaque partie.
// Sert à calculer les statistiques du joueur (écran Profil).

import mongoose from 'mongoose';

const { Schema } = mongoose;

const runSchema = new Schema(
  {
    // L'identifiant est généré par l'app : si elle renvoie deux fois la même partie
    // (ex : envoi réessayé après une coupure réseau), elle n'est enregistrée qu'une fois.
    _id: String,
    playerId: { type: String, required: true, index: true }, // identifiant du téléphone
    courseId: { type: String, ref: 'Course', required: true },
    won: { type: Boolean, required: true },
    score: { type: Number, min: 0, default: 0 },
    durationS: { type: Number, min: 0, default: 0 },     // durée de la partie
    distanceM: { type: Number, min: 0, default: 0 },     // distance parcourue
    pelletsEaten: { type: Number, min: 0, default: 0 },  // pastilles mangées
    ghostsSpawned: { type: Number, min: 0, default: 0 }, // fantômes apparus
    ghostHits: { type: Number, min: 0, default: 0 },     // fois où on s'est fait attraper
    ghostsEaten: { type: Number, min: 0, default: 0 },   // fantômes mangés en mode pouvoir
    finishedAt: { type: Date, default: Date.now },       // date de fin (côté téléphone)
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

export const Run = mongoose.model('Run', runSchema);
