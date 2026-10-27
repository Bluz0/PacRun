// scripts/build-map.mjs
// Prépare tout ce qu'il faut pour afficher la carte SANS connexion :
//
//   1. chambery.pmtiles   : les tuiles vectorielles de la zone (extraites de la carte
//                           mondiale Protomaps, construite à partir d'OpenStreetMap)
//   2. maplibre-gl.js/css : la librairie de carte (au lieu de la télécharger depuis unpkg)
//   3. pmtiles.js         : le lecteur de fichiers PMTiles
//   4. PressStart2P.ttf   : la police pixel du HUD (au lieu de Google Fonts)
//   5. src/game/mapLayers.ts : le style "sombre" de la carte, sans textes ni icônes
//
// Les fichiers 1 à 4 vont dans android/app/src/main/assets/web/ (intégrés à l'APK).
//
// Lancer avec : npm run map:build   (connexion Internet nécessaire, ~1 min)
// À relancer pour changer de zone ou actualiser la carte (les rues changent peu).
//
// Format PMTiles : https://github.com/protomaps/PMTiles/blob/main/spec/v3/spec.md

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PMTiles, zxyToTileId } from 'pmtiles';
import { layers, namedFlavor } from '@protomaps/basemaps';

// ---------- Réglages ----------

// Zone couverte : Chambéry, Le Bourget-du-Lac, Aix-les-Bains et le lac du Bourget
export const BBOX = { minLon: 5.75, minLat: 45.5, maxLon: 6.05, maxLat: 45.8 };
const MAX_ZOOM = 15; // au-delà, MapLibre agrandit les tuiles vectorielles sans perte
const PARALLEL_DOWNLOADS = 8;

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS_DIR = path.join(APP_DIR, 'android/app/src/main/assets/web');
const LAYERS_FILE = path.join(APP_DIR, 'src/game/mapLayers.ts');
const FONT_URL =
  'https://raw.githubusercontent.com/google/fonts/main/ofl/pressstart2p/PressStart2P-Regular.ttf';

// ---------- Outils ----------

// Numéro de tuile (x, y) contenant un point, au zoom z (projection "Web Mercator")
function lonToTileX(lon, z) {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}
function latToTileY(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z);
}

// Trouve la carte mondiale Protomaps la plus récente (une par jour, on remonte jusqu'à 10 jours)
async function findLatestBuild() {
  for (let daysAgo = 1; daysAgo <= 10; daysAgo++) {
    const d = new Date(Date.now() - daysAgo * 86400000);
    const name = d.toISOString().slice(0, 10).replaceAll('-', '');
    const url = `https://build.protomaps.com/${name}.pmtiles`;
    const res = await fetch(url, { method: 'HEAD' });
    if (res.ok) return url;
  }
  throw new Error('Aucune carte Protomaps trouvée sur les 10 derniers jours');
}

// Exécute "worker" sur chaque élément, avec au plus "limit" tâches en même temps
async function runInParallel(items, limit, worker) {
  let next = 0;
  async function lane() {
    while (next < items.length) await worker(items[next++]);
  }
  await Promise.all(Array.from({ length: limit }, lane));
}

// Réessaie une opération réseau jusqu'à 5 fois (les coupures ponctuelles sont fréquentes)
async function withRetry(operation) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (err) {
      if (attempt >= 5) throw err;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
}

// Entier → "varint" (entier de taille variable, 7 bits par octet), utilisé par PMTiles
function writeVarint(bytes, value) {
  while (value >= 0x80) {
    bytes.push((value % 0x80) + 0x80); // bit de poids fort = "il y a une suite"
    value = Math.floor(value / 0x80);
  }
  bytes.push(value);
}

// Répertoire PMTiles : liste des tuiles (numéro, emplacement dans le fichier, taille)
function serializeDirectory(entries) {
  const bytes = [];
  writeVarint(bytes, entries.length);
  let lastId = 0;
  for (const e of entries) {
    writeVarint(bytes, e.tileId - lastId);
    lastId = e.tileId;
  }
  for (const e of entries) writeVarint(bytes, e.runLength);
  for (const e of entries) writeVarint(bytes, e.length);
  entries.forEach((e, i) => {
    const prev = entries[i - 1];
    // 0 = "juste après la tuile précédente", sinon position + 1
    const contiguous = i > 0 && e.offset === prev.offset + prev.length;
    writeVarint(bytes, contiguous ? 0 : e.offset + 1);
  });
  return zlib.gzipSync(Buffer.from(bytes));
}

// En-tête PMTiles v3 : 127 octets décrivant le fichier
function serializeHeader(h) {
  const buf = Buffer.alloc(127);
  buf.write('PMTiles', 0, 'ascii');
  buf.writeUInt8(3, 7);
  const u64 = [
    h.rootOffset, h.rootLength, h.metadataOffset, h.metadataLength,
    h.leafOffset, h.leafLength, h.dataOffset, h.dataLength,
    h.addressedTiles, h.tileEntries, h.tileContents,
  ];
  u64.forEach((v, i) => buf.writeBigUInt64LE(BigInt(v), 8 + i * 8));
  buf.writeUInt8(1, 96);  // clustered : tuiles rangées dans l'ordre de leur numéro
  buf.writeUInt8(2, 97);  // compression des répertoires : gzip
  buf.writeUInt8(2, 98);  // compression des tuiles : gzip
  buf.writeUInt8(1, 99);  // type de tuiles : vectorielles (MVT)
  buf.writeUInt8(0, 100); // zoom min
  buf.writeUInt8(MAX_ZOOM, 101);
  const e7 = (deg) => Math.round(deg * 1e7);
  buf.writeInt32LE(e7(BBOX.minLon), 102);
  buf.writeInt32LE(e7(BBOX.minLat), 106);
  buf.writeInt32LE(e7(BBOX.maxLon), 110);
  buf.writeInt32LE(e7(BBOX.maxLat), 114);
  buf.writeUInt8(12, 118); // zoom au centre
  buf.writeInt32LE(e7((BBOX.minLon + BBOX.maxLon) / 2), 119);
  buf.writeInt32LE(e7((BBOX.minLat + BBOX.maxLat) / 2), 123);
  return buf;
}

// ---------- 1. Tuiles de la zone ----------

async function buildPmtiles() {
  const url = await findLatestBuild();
  console.log(`🌍 Carte source : ${url}`);
  const world = new PMTiles(url);
  const metadata = await withRetry(() => world.getMetadata());

  // Liste de toutes les tuiles de la zone, du zoom 0 au zoom MAX_ZOOM
  const wanted = [];
  for (let z = 0; z <= MAX_ZOOM; z++) {
    for (let x = lonToTileX(BBOX.minLon, z); x <= lonToTileX(BBOX.maxLon, z); x++) {
      for (let y = latToTileY(BBOX.maxLat, z); y <= latToTileY(BBOX.minLat, z); y++) {
        wanted.push({ z, x, y, tileId: zxyToTileId(z, x, y) });
      }
    }
  }
  console.log(`⬇️  ${wanted.length} tuiles à télécharger...`);

  // Téléchargement (getZxy renvoie la tuile décompressée)
  const tiles = new Map(); // tileId → données
  let done = 0;
  await runInParallel(wanted, PARALLEL_DOWNLOADS, async (t) => {
    const res = await withRetry(() => world.getZxy(t.z, t.x, t.y));
    if (res?.data) tiles.set(t.tileId, Buffer.from(res.data));
    if (++done % 200 === 0) console.log(`   ${done}/${wanted.length}`);
  });

  // Rangement : par numéro de tuile ; les tuiles identiques (ex : lac) ne sont stockées qu'une fois
  const entries = [];
  const chunks = [];
  const offsetByHash = new Map();
  let dataLength = 0;
  for (const tileId of [...tiles.keys()].sort((a, b) => a - b)) {
    const data = zlib.gzipSync(tiles.get(tileId));
    const hash = createHash('sha256').update(data).digest('hex');
    let offset = offsetByHash.get(hash);
    if (offset === undefined) {
      offset = dataLength;
      offsetByHash.set(hash, offset);
      chunks.push(data);
      dataLength += data.length;
    }
    const last = entries[entries.length - 1];
    if (last && last.offset === offset && last.tileId + last.runLength === tileId) {
      last.runLength++; // même contenu que la tuile précédente : on allonge la série
    } else {
      entries.push({ tileId, offset, length: data.length, runLength: 1 });
    }
  }

  // Assemblage : en-tête | répertoire | métadonnées | tuiles
  const rootDir = serializeDirectory(entries);
  const meta = zlib.gzipSync(
    Buffer.from(JSON.stringify({ ...metadata, description: 'PacRun : Chambéry et lac du Bourget' })),
  );
  if (127 + rootDir.length > 16384) {
    throw new Error('Répertoire trop grand : il faudrait des répertoires "feuilles" (zone trop vaste)');
  }
  const rootOffset = 127;
  const metadataOffset = rootOffset + rootDir.length;
  const dataOffset = metadataOffset + meta.length;
  const header = serializeHeader({
    rootOffset, rootLength: rootDir.length,
    metadataOffset, metadataLength: meta.length,
    leafOffset: dataOffset, leafLength: 0,
    dataOffset, dataLength,
    addressedTiles: tiles.size, tileEntries: entries.length, tileContents: chunks.length,
  });

  const file = path.join(ASSETS_DIR, 'chambery.pmtiles');
  fs.writeFileSync(file, Buffer.concat([header, rootDir, meta, ...chunks]));
  const mb = (fs.statSync(file).size / 1024 / 1024).toFixed(1);
  console.log(`✅ chambery.pmtiles : ${tiles.size} tuiles (${chunks.length} uniques), ${mb} Mo`);
}

// ---------- 2 à 4. Librairies et police ----------

function copyLibraries() {
  const copies = [
    ['maplibre-gl/dist/maplibre-gl.js', 'maplibre-gl.js'],
    ['maplibre-gl/dist/maplibre-gl.css', 'maplibre-gl.css'],
    ['pmtiles/dist/pmtiles.js', 'pmtiles.js'],
  ];
  for (const [from, to] of copies) {
    fs.copyFileSync(path.join(APP_DIR, 'node_modules', from), path.join(ASSETS_DIR, to));
  }
  console.log('✅ maplibre-gl.js, maplibre-gl.css, pmtiles.js copiés');
}

async function downloadFont() {
  const res = await fetch(FONT_URL);
  if (!res.ok) throw new Error(`Police introuvable (${res.status})`);
  fs.writeFileSync(path.join(ASSETS_DIR, 'PressStart2P.ttf'), Buffer.from(await res.arrayBuffer()));
  console.log('✅ PressStart2P.ttf téléchargée (licence SIL Open Font)');
}

// ---------- 5. Style de la carte : thème "labyrinthe Pac-Man" ----------
//
// Protomaps dessine chaque route en deux couches : une "bordure" (casing) large en dessous,
// et l'intérieur plus fin par-dessus. Avec une bordure bleu néon et un intérieur noir,
// chaque rue devient un couloir du labyrinthe, comme les murs bleus du Pac-Man original.
// On part du thème sombre de Protomaps et on remplace ses couleurs.

const MAZE_BLUE = '#3333ff';   // le bleu des murs du jeu d'arcade
const DIM_BLUE = '#0d0d6b';    // tunnels, voies ferrées, frontières : discrets
const BLOCK_BLUE = '#0a0a33';  // bâtiments : blocs bleu nuit entre les couloirs
const BLACK = '#000000';

function pacmanFlavor() {
  const flavor = { ...namedFlavor('dark') };
  for (const key of Object.keys(flavor)) {
    if (typeof flavor[key] !== 'string') continue;
    if (key.endsWith('_casing') || key.includes('_casing_')) {
      // Bordures des routes = murs du labyrinthe (tunnels plus discrets)
      flavor[key] = key.startsWith('tunnel') ? DIM_BLUE : MAZE_BLUE;
    }
  }
  return {
    ...flavor,
    // Fond et sols : noir
    background: BLACK, earth: BLACK,
    park_a: '#000a05', park_b: '#000a05', wood_a: '#000a05', wood_b: '#000a05',
    scrub_a: BLACK, scrub_b: BLACK, glacier: BLACK, sand: '#0a0800', beach: '#0a0800',
    hospital: '#020210', industrial: '#020210', school: '#020210', zoo: '#020210',
    military: '#020210', aerodrome: '#020210', pedestrian: '#020210',
    water: '#00081f', // lac : bleu très sombre
    buildings: BLOCK_BLUE,
    runway: '#05051a', pier: '#05051a',
    // Intérieur des routes = couloirs noirs
    minor_service: BLACK, minor_a: BLACK, minor_b: BLACK, link: BLACK, major: BLACK, highway: BLACK,
    bridges_minor: BLACK, bridges_link: BLACK, bridges_major: BLACK, bridges_highway: BLACK,
    tunnel_other: BLACK, tunnel_minor: BLACK, tunnel_link: BLACK, tunnel_major: BLACK, tunnel_highway: BLACK,
    // Chemins piétons (pas de bordure chez Protomaps) : une simple ligne bleue
    other: '#3a3ad6', bridges_other: '#3a3ad6',
    railway: DIM_BLUE, boundaries: DIM_BLUE,
  };
}

function writeLayers() {
  // Sans les calques "symbol" (textes et icônes), qui demanderaient
  // d'intégrer des polices et des images en plus.
  const flavor = pacmanFlavor();
  const mapLayers = layers('protomaps', flavor, { lang: 'fr' }).filter(
    (layer) => layer.type !== 'symbol',
  );
  const content =
    '// src/game/mapLayers.ts\n' +
    '// ⚠️ Fichier GÉNÉRÉ par scripts/build-map.mjs (npm run map:build) : ne pas modifier à la main.\n' +
    '// Calques du style de carte : thème "labyrinthe Pac-Man", sans textes ni icônes.\n' +
    '// Pour changer les couleurs : pacmanFlavor() dans le script, puis npm run map:style\n\n' +
    `export const MAP_BACKGROUND = ${JSON.stringify(flavor.background)};\n\n` +
    `export const MAP_LAYERS = ${JSON.stringify(mapLayers, null, 2)};\n`;
  fs.writeFileSync(LAYERS_FILE, content);
  console.log(`✅ src/game/mapLayers.ts : ${mapLayers.length} calques`);
}

// ---------- Lancement ----------
// --style-only : régénère seulement le style (rapide, sans Internet)

fs.mkdirSync(ASSETS_DIR, { recursive: true });
writeLayers();
if (!process.argv.includes('--style-only')) {
  copyLibraries();
  await downloadFont();
  await buildPmtiles();
  console.log('🗺️  Carte hors ligne prête. Recompile l\'app : npx react-native run-android');
}
