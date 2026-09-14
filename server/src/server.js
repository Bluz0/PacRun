import express from 'express';
import path from "path";
import { fileURLToPath } from "url";

import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Config express 
const app = express();
app.use(express.json());
app.use(cors());

app.listen(3001, () => {
  console.log('Server is running on port 3001');
});

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB connected'))
.catch(err => console.error('MongoDB connection error:', err));


app.get('/parcours', (req, res) => {
  res.json({
    type: 'Feature', // test GeoJSON Feature, feature sert a representer un objet geographique
    properties: {
      name: 'Parcours test',
      distance: '1.2 km',
    },
    geometry: { // test GeoJSON LineString
      type: 'LineString',
      coordinates: [
        [2.3522, 48.8566],
        [2.3545, 48.8578],
        [2.3571, 48.8592],
        [2.3594, 48.8605],
      ],
    },
  });
});