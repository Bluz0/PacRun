// src/game/web/graph.ts
// Graphe des rues : le "labyrinthe" dans lequel circulent les fantômes.
//
//   nœud  = un point d'une rue (les intersections sont des nœuds partagés par plusieurs rues)
//   arête = le tronçon droit entre deux points consécutifs d'une rue
//
// Construction :
//   1. lecture des rues des tuiles autour du parcours (voir mvt.ts)
//   2. les points à moins de 1,5 m l'un de l'autre sont fusionnés : cela recolle les rues
//      coupées au bord des tuiles, et crée les intersections
//   3. les impasses à moins de 4 m d'une autre rue y sont raccrochées (intersections en "T"
//      dont le point commun a été perdu en simplifiant la carte)
//   4. on ajoute le tracé du parcours lui-même, raccroché aux rues voisines : il y a donc
//      toujours un graphe, même hors de la zone de la carte
//
// Tous les calculs se font dans un repère local en MÈTRES (x vers l'est, y vers le nord),
// centré sur le départ : plus simple et plus rapide qu'en degrés.

export const graphScript = /* js */ `
  const M_PER_DEG_LAT = 110574;
  const M_PER_DEG_LNG = 111320 * Math.cos(START_LAT * Math.PI / 180);
  function toLocal(lng, lat) { return [(lng - START_LNG) * M_PER_DEG_LNG, (lat - START_LAT) * M_PER_DEG_LAT]; }
  function localToLngLat(x, y) { return [START_LNG + x / M_PER_DEG_LNG, START_LAT + y / M_PER_DEG_LAT]; }

  // Le graphe : graph.x[i], graph.y[i] = position du nœud i ; graph.adj[i] = ses voisins
  const graph = { x: [], y: [], adj: [], comp: null, main: 0, ready: false };

  const SNAP_M = 1.5;          // points fusionnés en dessous de cette distance
  const DEAD_END_JOIN_M = 4;   // impasse raccrochée à une rue à moins de 4 m
  const ROUTE_JOIN_M = 25;     // tracé du parcours raccroché aux rues à moins de 25 m
  const GRAPH_ZOOM = 15;       // niveau des tuiles lues (le plus détaillé du fichier)

  // Types de voies où peuvent passer les fantômes (calque "roads" de Protomaps)
  function isWalkable(road) {
    if (road.kind === 'major_road' || road.kind === 'minor_road' || road.kind === 'path') return true;
    return road.kind === 'other' && (road.detail === 'living_street' || road.detail === 'pedestrian');
  }

  function nodeDist(a, b) { return Math.hypot(graph.x[a] - graph.x[b], graph.y[a] - graph.y[b]); }

  // ---------- Index spatial : retrouver vite les nœuds proches d'un point ----------
  const nodeGrid = new Map(); // "cx,cy" → [nœuds]
  function gridKey(cx, cy) { return cx + ',' + cy; }

  // Nœuds à moins de "radius" mètres de (x, y)
  function nodesNear(x, y, radius) {
    const result = [];
    const r = Math.ceil(radius / SNAP_M);
    const cx = Math.floor(x / SNAP_M), cy = Math.floor(y / SNAP_M);
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        const list = nodeGrid.get(gridKey(cx + dx, cy + dy));
        if (!list) continue;
        list.forEach(function (id) {
          if (Math.hypot(graph.x[id] - x, graph.y[id] - y) <= radius) result.push(id);
        });
      }
    }
    return result;
  }

  // Nœud existant à moins de SNAP_M, sinon nouveau nœud
  function nodeAt(x, y) {
    const near = nodesNear(x, y, SNAP_M);
    if (near.length) return near[0];
    const id = graph.x.length;
    graph.x.push(x); graph.y.push(y); graph.adj.push([]);
    const key = gridKey(Math.floor(x / SNAP_M), Math.floor(y / SNAP_M));
    if (!nodeGrid.has(key)) nodeGrid.set(key, []);
    nodeGrid.get(key).push(id);
    return id;
  }

  function link(a, b) {
    if (a === b || graph.adj[a].indexOf(b) !== -1) return;
    graph.adj[a].push(b); graph.adj[b].push(a);
  }
  function unlink(a, b) {
    graph.adj[a] = graph.adj[a].filter(function (n) { return n !== b; });
    graph.adj[b] = graph.adj[b].filter(function (n) { return n !== a; });
  }

  // Ajoute une ligne [[lng, lat], ...] ; renvoie la liste de ses nœuds
  function addPolyline(coords) {
    const ids = [];
    coords.forEach(function (c) {
      const p = toLocal(c[0], c[1]);
      const id = nodeAt(p[0], p[1]);
      if (ids.length) link(ids[ids.length - 1], id);
      if (ids[ids.length - 1] !== id) ids.push(id);
    });
    return ids;
  }

  // Projection du point p sur l'arête a-b : { t (0..1), dist, x, y }
  function projectOnEdge(px, py, a, b) {
    const ax = graph.x[a], ay = graph.y[a], dx = graph.x[b] - ax, dy = graph.y[b] - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    const x = ax + t * dx, y = ay + t * dy;
    return { t: t, dist: Math.hypot(px - x, py - y), x: x, y: y };
  }

  // ---------- Impasses raccrochées à la rue voisine (intersections en "T") ----------
  function joinDeadEnds() {
    // Index des arêtes par case de 25 m
    const CELL = 25, edgeGrid = new Map();
    for (let a = 0; a < graph.adj.length; a++) {
      graph.adj[a].forEach(function (b) {
        if (b < a) return;
        const x0 = Math.floor(Math.min(graph.x[a], graph.x[b]) / CELL), x1 = Math.floor(Math.max(graph.x[a], graph.x[b]) / CELL);
        const y0 = Math.floor(Math.min(graph.y[a], graph.y[b]) / CELL), y1 = Math.floor(Math.max(graph.y[a], graph.y[b]) / CELL);
        for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
          const key = gridKey(cx, cy);
          if (!edgeGrid.has(key)) edgeGrid.set(key, []);
          edgeGrid.get(key).push([a, b]);
        }
      });
    }
    const deadEnds = [];
    for (let i = 0; i < graph.adj.length; i++) if (graph.adj[i].length === 1) deadEnds.push(i);

    deadEnds.forEach(function (d) {
      const px = graph.x[d], py = graph.y[d];
      const edges = edgeGrid.get(gridKey(Math.floor(px / CELL), Math.floor(py / CELL))) || [];
      let best = null;
      edges.forEach(function (e) {
        const a = e[0], b = e[1];
        if (a === d || b === d || graph.adj[d].indexOf(a) !== -1 || graph.adj[d].indexOf(b) !== -1) return;
        if (graph.adj[a].indexOf(b) === -1) return; // arête déjà coupée entre-temps
        const p = projectOnEdge(px, py, a, b);
        if (p.dist <= DEAD_END_JOIN_M && (!best || p.dist < best.p.dist)) best = { a: a, b: b, p: p };
      });
      if (!best) return;
      // Raccord à une extrémité si la projection tombe dessus, sinon on coupe l'arête en deux
      let target;
      if (best.p.t < 0.05) target = best.a;
      else if (best.p.t > 0.95) target = best.b;
      else {
        target = graph.x.length;
        graph.x.push(best.p.x); graph.y.push(best.p.y); graph.adj.push([]);
        unlink(best.a, best.b); link(best.a, target); link(target, best.b);
      }
      link(d, target);
    });
  }

  // Nœud le plus proche d'un point (x, y) en mètres ; -1 si le graphe est vide
  function nearestNode(x, y) {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < graph.x.length; i++) {
      const d = Math.hypot(graph.x[i] - x, graph.y[i] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // ---------- Réseau principal ----------
  // Le graphe contient de petits "îlots" non reliés au reste (parking, bout de chemin privé...).
  // Si le joueur est rattaché à un îlot, les fantômes ne peuvent pas l'atteindre et tournent
  // en rond. On repère donc le plus grand bloc de rues reliées entre elles : le réseau principal.
  function findMainNetwork() {
    graph.comp = new Int32Array(graph.x.length).fill(-1);
    const sizes = [];
    for (let start = 0; start < graph.x.length; start++) {
      if (graph.comp[start] !== -1) continue;
      const label = sizes.length, stack = [start];
      let size = 0;
      graph.comp[start] = label;
      while (stack.length) {
        const n = stack.pop();
        size++;
        graph.adj[n].forEach(function (m) { if (graph.comp[m] === -1) { graph.comp[m] = label; stack.push(m); } });
      }
      sizes.push(size);
    }
    graph.main = sizes.indexOf(Math.max.apply(null, sizes));
  }

  // Nœud du réseau principal le plus proche (à moins de 40 m), sinon le plus proche tout court
  function nearestMainNode(x, y) {
    let best = -1, bestD = Infinity;
    nodesNear(x, y, 40).forEach(function (n) {
      const d = Math.hypot(graph.x[n] - x, graph.y[n] - y);
      if (graph.comp[n] === graph.main && d < bestD) { bestD = d; best = n; }
    });
    return best >= 0 ? best : nearestNode(x, y);
  }

  // ---------- Tuiles à lire : celles que traverse le parcours, et leurs voisines ----------
  function routeTiles() {
    const n = Math.pow(2, GRAPH_ZOOM), tiles = new Map();
    for (let d = 0; d <= routeLength; d += 100) {
      const p = pointAtProgress(d);
      const tx = Math.floor((p[0] + 180) / 360 * n);
      const rad = p[1] * Math.PI / 180;
      const ty = Math.floor((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) tiles.set((tx + dx) + '/' + (ty + dy), [tx + dx, ty + dy]);
    }
    return Array.from(tiles.values());
  }

  // ---------- Construction (asynchrone : la lecture des tuiles prend un peu de temps) ----------
  async function buildRoadGraph() {
    const t0 = Date.now();
    let roads = 0;
    if (offlineArchive) {
      const tiles = routeTiles();
      for (let i = 0; i < tiles.length; i++) {
        const tile = await offlineArchive.getZxy(GRAPH_ZOOM, tiles[i][0], tiles[i][1]);
        if (!tile || !tile.data) continue; // hors de la zone de la carte
        decodeTileRoads(new Uint8Array(tile.data), GRAPH_ZOOM, tiles[i][0], tiles[i][1]).forEach(function (road) {
          if (isWalkable(road)) { addPolyline(road.coords); roads++; }
        });
      }
    }
    joinDeadEnds();

    // Le tracé du parcours, raccroché aux rues voisines
    const roadNodes = graph.x.length;
    addPolyline(routeCoords).forEach(function (id) {
      if (id < roadNodes) return; // déjà fusionné avec une rue
      const near = nodesNear(graph.x[id], graph.y[id], ROUTE_JOIN_M).filter(function (n) { return n < roadNodes; });
      if (near.length) link(id, near.reduce(function (a, b) { return nodeDist(id, a) < nodeDist(id, b) ? a : b; }));
    });

    findMainNetwork();
    graph.ready = true;
    console.log('Graphe des rues : ' + roads + ' rues, ' + graph.x.length + ' nœuds, en ' + (Date.now() - t0) + ' ms');
  }
`;
