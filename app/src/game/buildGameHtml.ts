// src/game/buildGameHtml.ts
// Assemble la page web affichée dans la WebView de GameScreen.
//
// Pourquoi du code JS dans des chaînes de caractères ?
// La carte (MapLibre) est une librairie web : elle tourne dans la WebView, pas dans
// React Native. On doit donc lui envoyer une page HTML complète, avec son JS dedans.
// Pour que ce soit lisible, ce JS est découpé en morceaux dans game/web/ :
//
//   state.ts   → les variables de la partie (score, chrono, tracé...)
//   geo.ts     → calculs de distance et d'angle entre deux points GPS
//   track.ts   → position du joueur le long du tracé
//   map.ts     → création de la carte, du brouillard, de Pac-Man, du tracé
//   hud.ts     → affichage : score, chrono, flèche de direction, messages
//   mvt.ts     → lecture des rues dans les tuiles de la carte
//   graph.ts   → graphe des rues (le "labyrinthe" des fantômes)
//   pellets.ts → pastilles et mode pouvoir
//   ghosts.ts  → fantômes : déplacement dans les rues, personnalités, modes
//   quarter.ts → mode "Quartier libre" : pastilles dans toutes les rues, pilote automatique
//   fruits.ts  → fruits bonus
//   game.ts    → boucles de jeu, victoire/défaite, réception du GPS
//   init.ts    → démarrage : mise en place du tracé, des pastilles et de Pac-Man
//
// Astuce VS Code : l'extension "es6-string-html" colore le code des chaînes
// précédées de /* js */, /* css */ ou /* html */.

import type { Course } from '../data/courses';
import type { PlayerLocation } from '../hooks/usePlayerLocation';
import type { GameRoute } from './route';
import { GAME_CONFIG, MAP_BOUNDS } from './config';
import { MAP_LAYERS } from './mapLayers';
import { gameStyles } from './web/styles';
import { gameMarkup } from './web/markup';
import { stateScript } from './web/state';
import { geoScript } from './web/geo';
import { trackScript } from './web/track';
import { mapScript } from './web/map';
import { hudScript } from './web/hud';
import { mvtScript } from './web/mvt';
import { graphScript } from './web/graph';
import { pelletsScript } from './web/pellets';
import { ghostsScript } from './web/ghosts';
import { quarterScript } from './web/quarter';
import { fruitsScript } from './web/fruits';
import { gameScript } from './web/game';
import { initScript } from './web/init';

// Transforme { NOM: valeur, ... } en lignes "const NOM = valeur;" pour la page web.
// JSON.stringify écrit correctement nombres, textes, tableaux et objets.
function toJsConstants(values: Record<string, unknown>): string {
  return Object.entries(values)
    .map(([name, value]) => `const ${name} = ${JSON.stringify(value)};`)
    .join('\n');
}

export type GameMode = 'course' | 'quartier';

// route : le tracé de la partie, préparé par useGameRoute (approche + parcours) ; vide en mode quartier
export function buildGameHtml(course: Course, start: PlayerLocation, route: GameRoute, mode: GameMode): string {
  const constants = toJsConstants({
    ...GAME_CONFIG,
    GAME_MODE: mode,
    START_LAT: start.latitude,
    START_LNG: start.longitude,
    END_LAT: course.endZone.latitude,
    END_LNG: course.endZone.longitude,
    TIME_LIMIT_S: course.timeLimitMin * 60,
    GHOST_CFG: course.ghostConfig,
    ROUTE_COORDS: route.coordinates,
    ROUTE_STEPS: route.steps,
    MAP_LAYERS,
    MAP_BOUNDS,
  });

  // L'ordre compte : les constantes et l'état doivent être déclarés avant le reste.
  const script = [
    constants,
    stateScript,
    geoScript,
    trackScript,
    mapScript,
    hudScript,
    mvtScript,
    graphScript,
    pelletsScript,
    ghostsScript,
    quarterScript,
    fruitsScript,
    gameScript,
    initScript,
  ].join('\n');

  // Les fichiers maplibre-gl.js, pmtiles.js, etc. sont lus dans l'app (android/app/src/main/assets/web/),
  // grâce à l'adresse de base GAME_ASSETS_URL donnée à la WebView : aucun accès Internet.
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link href="maplibre-gl.css" rel="stylesheet" />
    <script src="maplibre-gl.js"></script>
    <script src="pmtiles.js"></script>
    <style>${gameStyles}</style>
  </head>
  <body>
    ${gameMarkup}
    <script>${script}</script>
  </body>
</html>`;
}
