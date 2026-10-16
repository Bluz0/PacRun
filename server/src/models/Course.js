// src/models/Course.js
// Modèle Mongoose d'un parcours = la forme des documents de la collection "courses".
//
// Les positions sont stockées au format GeoJSON, que MongoDB comprend nativement.
// ⚠️ En GeoJSON l'ordre est [longitude, latitude] (l'inverse de l'habitude).

import mongoose from 'mongoose';

const { Schema } = mongoose;

// Un point : { type: 'Point', coordinates: [lng, lat] }
const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

// Une ligne : { type: 'LineString', coordinates: [[lng, lat], [lng, lat], ...] }
const lineSchema = new Schema(
  {
    type: { type: String, enum: ['LineString'], default: 'LineString' },
    coordinates: { type: [[Number]], required: true },
  },
  { _id: false },
);

// Une étape de navigation renvoyée par OpenRouteService (sert à la flèche de direction)
const stepSchema = new Schema(
  {
    type: { type: Number }, // 0 = gauche, 1 = droite, 10 = arrivée... (voir app/src/game/web/hud.ts)
    instruction: String,   // ex : "Tourner à gauche sur Avenue du Lac"
    distance: Number,      // mètres
    name: String,          // nom de la rue
    way_points: [Number],  // [index de début, index de fin] dans route.coordinates
  },
  { _id: false },
);

// Réglages des fantômes (même forme que GhostConfig dans app/src/data/courses.ts)
const ghostConfigSchema = new Schema(
  {
    maxActive: Number,
    firstSpawnDelaySec: Number,
    spawnEverySec: [Number],
    spawnDistanceM: [Number],
    baseSpeedMps: Number,
    pursuitFactor: Number,
  },
  { _id: false },
);

const courseSchema = new Schema(
  {
    _id: String, // identifiant lisible, ex : "tour-du-port"
    name: { type: String, required: true },
    difficulty: { type: String, enum: ['Facile', 'Moyen', 'Difficile'], required: true },
    description: String,
    timeLimitMin: { type: Number, required: true },
    distanceKm: Number,    // longueur réelle du tracé, calculée à l'enregistrement
    start: { type: pointSchema, required: true },
    end: { type: pointSchema, required: true },
    route: { type: lineSchema, required: true },
    steps: [stepSchema],
    ghostConfig: ghostConfigSchema,
  },
  {
    timestamps: true, // ajoute createdAt et updatedAt automatiquement
    // Dans les réponses JSON : "_id" devient "id", et on retire "__v" (interne à Mongoose)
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

// Index géographique : permet de chercher les parcours proches d'une position ($near)
courseSchema.index({ start: '2dsphere' });

export const Course = mongoose.model('Course', courseSchema);
