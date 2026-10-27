// src/game/web/quarter.ts
// Mode "Quartier libre" : pas de parcours, des pastilles sur TOUTES les rues autour du départ.
// On gagne en mangeant QUARTER_GOAL_RATIO des pastilles (35 %) : à toi de choisir tes rues.
//
// Contient aussi le "pilote automatique" utilisé par la simulation dans ce mode
// (il n'y a pas de tracé à suivre) : il va de pastille en pastille par les rues.

export const quarterScript = /* js */ `
  let quarterGoal = 0; // nombre de pastilles à manger pour gagner

  // ---------- Pastilles du quartier ----------
  // Renvoie la liste des pastilles { id, lat, lng, eaten, power, a, b } (a-b = l'arête où elle est posée).
  // Dans un quartier peu dense (zone d'activités, campus...), la zone s'agrandit par paliers
  // de 100 m jusqu'à avoir QUARTER_MIN_PELLETS pastilles (ou atteindre QUARTER_MAX_RADIUS_M).
  function createQuarterPellets() {
    let radius = QUARTER_RADIUS_M, result = placeQuarterPellets(radius);
    while (result.length < QUARTER_MIN_PELLETS && radius < QUARTER_MAX_RADIUS_M) {
      radius += 100;
      result = placeQuarterPellets(radius);
    }
    quarterGoal = Math.max(1, Math.ceil(result.length * QUARTER_GOAL_RATIO));
    console.log('Quartier : ' + result.length + ' pastilles sur ' + radius + ' m, objectif ' + quarterGoal);
    return result;
  }

  function placeQuarterPellets(radius) {
    const p0 = toLocal(START_LNG, START_LAT);
    const start = nearestNodeFast(p0[0], p0[1]);
    if (start < 0) return [];
    const reach = dijkstra(start, radius); // distance par les rues depuis le départ

    // 1. Points candidats tous les 5 m le long des rues de la zone ; on n'en garde un que
    //    s'il est à plus de QUARTER_PELLET_SPACING_M de ceux déjà gardés (index par cases)
    const CELL = QUARTER_PELLET_SPACING_M, grid = new Map(), kept = [];
    function farFromKept(x, y) {
      const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const list = grid.get((cx + dx) + ',' + (cy + dy));
        if (list && list.some(function (k) { return Math.hypot(k.x - x, k.y - y) < CELL; })) return false;
      }
      return true;
    }
    function keep(item) {
      const key = Math.floor(item.x / CELL) + ',' + Math.floor(item.y / CELL);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(item);
      kept.push(item);
    }
    for (let a = 0; a < graph.adj.length; a++) {
      if (!isFinite(reach[a])) continue;
      graph.adj[a].forEach(function (b) {
        if (b < a || !isFinite(reach[b])) return; // chaque arête une seule fois
        const steps = Math.max(1, Math.floor(nodeDist(a, b) / 5));
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          const x = graph.x[a] + (graph.x[b] - graph.x[a]) * t, y = graph.y[a] + (graph.y[b] - graph.y[a]) * t;
          if (farFromKept(x, y)) keep({ x: x, y: y, a: a, b: b, power: false });
        }
      });
    }

    // 2. Pastilles de pouvoir sur des carrefours bien répartis : on prend à chaque fois le
    //    carrefour le plus éloigné de ceux déjà choisis
    const junctions = [];
    for (let i = 0; i < graph.adj.length; i++) {
      if (graph.adj[i].length >= 3 && reach[i] >= 60 && reach[i] <= radius) junctions.push(i);
    }
    const powers = [];
    while (powers.length < QUARTER_POWER_PELLETS && junctions.length) {
      let best = junctions[Math.floor(Math.random() * junctions.length)], bestD = -1;
      if (powers.length) {
        junctions.forEach(function (j) {
          const d = Math.min.apply(null, powers.map(function (q) { return nodeDist(j, q); }));
          if (d > bestD) { bestD = d; best = j; }
        });
      }
      powers.push(best);
    }
    const normal = kept.filter(function (k) {
      return powers.every(function (q) { return Math.hypot(k.x - graph.x[q], k.y - graph.y[q]) > 15; });
    });
    powers.forEach(function (q) {
      normal.push({ x: graph.x[q], y: graph.y[q], a: q, b: graph.adj[q][0], power: true });
    });

    const result = normal.map(function (k, i) {
      const lngLat = localToLngLat(k.x, k.y);
      return { id: 'q' + i, lat: lngLat[1], lng: lngLat[0], eaten: false, power: k.power, a: k.a, b: k.b };
    });
    return result;
  }

  // ---------- Pilote automatique (simulation en mode quartier) ----------
  // Il descend un "champ de distances" vers les pastilles non mangées (même principe que
  // les fantômes, voir ghosts.ts). Sur le nœud d'une pastille, il traverse son arête pour la manger.
  let bot = null;       // { from, to, s, len } : position dans le graphe
  let botField = null;  // distance par les rues jusqu'à la pastille la plus proche
  let botFieldAt = 0;

  function refreshBotField() {
    const sources = [];
    pellets.forEach(function (p) { if (!p.eaten) sources.push(p.a, p.b); });
    botField = sources.length ? dijkstra(sources, 5000) : null;
    botFieldAt = Date.now();
  }

  function botNextNode(u) {
    if (!botField || Date.now() - botFieldAt > 2000) refreshBotField();
    if (!botField) return graph.adj[u][0]; // plus rien à manger
    // Sur une pastille : on traverse son arête pour passer dessus
    const here = pellets.find(function (p) { return !p.eaten && (p.a === u || p.b === u); });
    if (here && botField[u] === 0) {
      botFieldAt = 0; // le champ sera recalculé après avoir mangé
      return here.a === u ? here.b : here.a;
    }
    let best = graph.adj[u][0];
    graph.adj[u].forEach(function (v) { if (botField[v] < botField[best]) best = v; });
    return best;
  }

  // Avance le pilote de "distance" mètres ; renvoie sa position [lng, lat]
  function botStep(distance) {
    if (!bot) {
      const p = playerLocal(), n = nearestNodeFast(p[0], p[1]);
      bot = { from: n, to: n, s: 0, len: 0 };
    }
    for (let guard = 0; distance > 0 && guard < 200; guard++) {
      const left = bot.len - bot.s;
      if (distance < left) { bot.s += distance; break; }
      distance -= left;
      const next = botNextNode(bot.to);
      bot.from = bot.to; bot.to = next; bot.s = 0;
      bot.len = Math.max(nodeDist(bot.from, bot.to), 0.01);
    }
    const k = bot.s / bot.len;
    return localToLngLat(
      graph.x[bot.from] + (graph.x[bot.to] - graph.x[bot.from]) * k,
      graph.y[bot.from] + (graph.y[bot.to] - graph.y[bot.from]) * k
    );
  }
`;
