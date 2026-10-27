// src/game/web/ghosts.ts
// Fantômes poursuivants. Ils circulent dans les RUES (graphe de graph.ts), comme dans le
// labyrinthe du Pac-Man original, et peuvent donc arriver par une rue transversale.
//
// Règle de déplacement : à chaque intersection, le fantôme prend la rue qui le rapproche le
// plus de sa CIBLE, sans jamais faire demi-tour (sauf dans une impasse).
// Le Pac-Man de 1980 mesurait "se rapprocher" à vol d'oiseau, ce qui suffit dans un labyrinthe
// en grille ; en ville (rues courbes, rivières, ronds-points), les fantômes s'y perdent. On
// mesure donc la distance réelle par les rues (algorithme de Dijkstra, voir targetField).
// La cible dépend de la personnalité :
//
//   Blinky (rouge) : toi                      → il te suit à la trace
//   Pinky  (rose)  : 60 m devant toi          → il t'attend au prochain carrefour
//   Inky   (cyan)  : symétrique de Blinky par rapport au point 30 m devant toi
//                                             → il t'encercle avec Blinky
//   Clyde  (orange): toi s'il est à plus de 80 m, sinon son coin
//                                             → imprévisible
//
// Modes (comme l'original) :
//   chasse     : chacun vise sa cible ci-dessus
//   dispersion : chacun repart vers "son coin" (150 m autour de toi), ce qui te laisse souffler
//   apeuré     : pendant le mode pouvoir, ils fuient au hasard, plus lentement
// À chaque changement chasse ↔ dispersion, et quand ils deviennent apeurés, ils font demi-tour.
//
// Vitesse = (vitesse plancher + une part de TA vitesse) × tempérament (réglages GHOST_CFG,
// dans src/data/courses.ts) × GHOST_SPEED_FACTOR, jamais moins de GHOST_MIN_SPEED_MPS
// (réglages de src/game/config.ts) : si tu ralentis, ils te rattrapent.

export const ghostsScript = /* js */ `
  const PERSONALITIES = [
    { name: 'Blinky', color: '#ff2a2a', corner: [1, 1] },   // coin nord-est
    { name: 'Pinky', color: '#ff5fd2', corner: [-1, 1] },   // nord-ouest
    { name: 'Inky', color: '#2affff', corner: [1, -1] },    // sud-est
    { name: 'Clyde', color: '#ffb02a', corner: [-1, -1] }   // sud-ouest
  ];

  // ---------- Modes chasse / dispersion ----------
  let ghostMode = 'scatter';
  let modeIndex = 0;
  let modeEndsAt = 0;

  function updateGhostMode(now) {
    if (!modeEndsAt) modeEndsAt = now + GHOST_MODE_SCHEDULE[0][1] * 1000;
    if (modeIndex >= GHOST_MODE_SCHEDULE.length - 1 || now < modeEndsAt) return;
    modeIndex++;
    const next = GHOST_MODE_SCHEDULE[modeIndex];
    modeEndsAt = now + next[1] * 1000;
    if (next[0] !== ghostMode) {
      ghostMode = next[0];
      ghosts.forEach(reverseGhost);
    }
  }

  // ---------- Position et cible ----------
  function playerLocal() { return toLocal(lastLng, lastLat); }

  // Point situé "dist" mètres devant le joueur, dans sa direction de déplacement
  function aheadOfPlayer(dist) {
    const p = playerLocal(), rad = currentBearing * Math.PI / 180;
    return [p[0] + dist * Math.sin(rad), p[1] + dist * Math.cos(rad)];
  }

  function ghostPosition(g) {
    const k = g.len === 0 ? 0 : g.s / g.len;
    return [graph.x[g.from] + (graph.x[g.to] - graph.x[g.from]) * k, graph.y[g.from] + (graph.y[g.to] - graph.y[g.from]) * k];
  }

  function ghostTarget(g) {
    const p = playerLocal();
    const corner = [p[0] + g.p.corner[0] * GHOST_SCATTER_OFFSET_M, p[1] + g.p.corner[1] * GHOST_SCATTER_OFFSET_M];
    if (ghostMode === 'scatter') return corner;
    if (g.p.name === 'Pinky') return aheadOfPlayer(60);
    if (g.p.name === 'Inky') {
      const blinky = ghosts.find(function (o) { return o.p.name === 'Blinky'; });
      const b = blinky ? ghostPosition(blinky) : p, a = aheadOfPlayer(30);
      return [b[0] + 2 * (a[0] - b[0]), b[1] + 2 * (a[1] - b[1])];
    }
    if (g.p.name === 'Clyde') {
      const pos = ghostPosition(g);
      return Math.hypot(pos[0] - p[0], pos[1] - p[1]) > 80 ? p : corner;
    }
    return p; // Blinky
  }

  // ---------- Déplacement dans le graphe ----------
  // Un fantôme est sur l'arête g.from → g.to, à g.s mètres de g.from (longueur g.len).

  function reverseGhost(g) {
    const from = g.from;
    g.from = g.to; g.to = from;
    g.s = g.len - g.s;
  }

  // ---------- Distance par les rues (algorithme de Dijkstra) ----------
  // "Champ de distances" : pour chaque nœud, la longueur du plus court chemin par les rues
  // jusqu'à la cible. Un fantôme n'a plus qu'à aller vers le voisin qui a la plus petite
  // valeur, comme une bille qui descend une pente.

  // File de priorité (tas binaire) : donne toujours le nœud le plus proche à traiter
  function MinHeap() { this.items = []; }
  MinHeap.prototype.push = function (d, node) {
    const a = this.items; a.push([d, node]);
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent][0] <= a[i][0]) break;
      const tmp = a[parent]; a[parent] = a[i]; a[i] = tmp; i = parent;
    }
  };
  MinHeap.prototype.pop = function () {
    const a = this.items, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        const tmp = a[m]; a[m] = a[i]; a[i] = tmp; i = m;
      }
    }
    return top;
  };

  // Distances depuis "source" (un nœud, ou une liste de nœuds : on prend alors le plus
  // proche d'entre eux), limitées à maxDist mètres (au-delà : Infinity)
  function dijkstra(source, maxDist) {
    const dist = new Float64Array(graph.x.length).fill(Infinity);
    const heap = new MinHeap();
    (Array.isArray(source) ? source : [source]).forEach(function (s) {
      dist[s] = 0;
      heap.push(0, s);
    });
    while (heap.items.length) {
      const top = heap.pop(), d = top[0], u = top[1];
      if (d > dist[u]) continue; // déjà traité avec une distance plus courte
      if (d > maxDist) break;
      graph.adj[u].forEach(function (v) {
        const nd = d + nodeDist(u, v);
        if (nd < dist[v]) { dist[v] = nd; heap.push(nd, v); }
      });
    }
    return dist;
  }

  // Nœud le plus proche d'un point : d'abord dans les environs (rapide), sinon partout
  function nearestNodeFast(x, y) {
    const near = nodesNear(x, y, 25);
    if (!near.length) return nearestNode(x, y);
    return near.reduce(function (a, b) {
      return Math.hypot(graph.x[a] - x, graph.y[a] - y) < Math.hypot(graph.x[b] - x, graph.y[b] - y) ? a : b;
    });
  }

  // Champ de distances vers la cible de chaque fantôme, recalculé au plus une fois par seconde
  const fieldCache = {};
  function targetField(key, target) {
    const now = Date.now();
    const cached = fieldCache[key];
    if (cached && now - cached.at < 1000) return cached.dist;
    const node = nearestNodeFast(target[0], target[1]);
    if (cached && cached.node === node) { cached.at = now; return cached.dist; }
    fieldCache[key] = { node: node, at: now, dist: dijkstra(node, 3000) };
    return fieldCache[key].dist;
  }

  // Arrivé sur un nœud : choisit le suivant
  function chooseNextNode(g) {
    const options = graph.adj[g.to].filter(function (n) { return n !== g.from; });
    if (!options.length) return g.from; // impasse : seul cas de demi-tour
    if (options.length === 1) return options[0]; // simple point de la rue : on continue
    if (powerMode) return options[Math.floor(Math.random() * options.length)]; // apeuré : au hasard
    const target = ghostTarget(g);
    const field = targetField(g.p.name, target);
    let best = options[0], bestD = Infinity;
    options.forEach(function (n) {
      // Distance par les rues ; à vol d'oiseau si la cible est hors de portée
      const d = isFinite(field[n]) ? field[n] : 1e6 + Math.hypot(graph.x[n] - target[0], graph.y[n] - target[1]);
      if (d < bestD) { bestD = d; best = n; }
    });
    return best;
  }

  function advanceGhost(g, distance) {
    for (let guard = 0; distance > 0 && guard < 200; guard++) {
      const left = g.len - g.s;
      if (distance < left) { g.s += distance; return; }
      distance -= left;
      const next = chooseNextNode(g);
      g.from = g.to; g.to = next; g.s = 0;
      g.len = Math.max(nodeDist(g.from, g.to), 0.01);
    }
  }

  // ---------- Apparition ----------
  // Sur un nœud situé à la bonne distance du joueur PAR LES RUES (à vol d'oiseau, un fantôme
  // pourrait apparaître "tout près" mais de l'autre côté d'une rivière), et de préférence
  // PAS devant lui (sinon le fantôme lui tomberait dessus sans prévenir).
  function pickSpawnNode() {
    const p = playerLocal();
    const playerNode = nearestNodeFast(p[0], p[1]);
    if (playerNode < 0) return -1;
    const dMin = GHOST_CFG.spawnDistanceM[0], dMax = GHOST_CFG.spawnDistanceM[1];
    const byStreet = dijkstra(playerNode, dMax); // Infinity = trop loin ou injoignable
    const all = [], notAhead = [];
    for (let i = 0; i < graph.x.length; i++) {
      if (byStreet[i] < dMin || byStreet[i] > dMax || graph.adj[i].length < 2) continue;
      const dx = graph.x[i] - p[0], dy = graph.y[i] - p[1];
      all.push(i);
      const angle = Math.abs(((Math.atan2(dx, dy) * 180 / Math.PI - currentBearing) % 360 + 540) % 360 - 180);
      if (angle > 60) notAhead.push(i);
    }
    const pool = notAhead.length ? notAhead : all;
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : -1;
  }

  // Dessin d'un fantôme Pac-Man (SVG), de la couleur de sa personnalité
  function ghostSvg(color) {
    return '<svg viewBox="0 0 14 14" width="34" height="34">' +
      '<path class="ghost-shape" fill="' + color + '" d="M1 13V6a6 6 0 0 1 12 0v7l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5z"/>' +
      '<circle cx="4.6" cy="6" r="1.8" fill="#fff"/><circle cx="9.4" cy="6" r="1.8" fill="#fff"/>' +
      '<circle cx="5" cy="6.3" r="0.9" fill="#1a1aff"/><circle cx="9.8" cy="6.3" r="0.9" fill="#1a1aff"/></svg>';
  }

  function spawnGhost(node) {
    const used = ghosts.map(function (g) { return g.p.name; });
    const personality = PERSONALITIES.find(function (p) { return used.indexOf(p.name) === -1; }) || PERSONALITIES[0];

    // Deux div : MapLibre positionne l'extérieure, l'animation CSS bouge l'intérieure
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    inner.className = 'ghost-body';
    inner.innerHTML = ghostSvg(personality.color);
    outer.appendChild(inner);
    if (powerMode) outer.classList.add('ghost-scared');

    const next = graph.adj[node][Math.floor(Math.random() * graph.adj[node].length)];
    const g = {
      p: personality,
      from: node, to: next, s: 0, len: Math.max(nodeDist(node, next), 0.01),
      factor: 0.92 + Math.random() * 0.16, // tempérament : entre 92 % et 108 % de la vitesse
      marker: null,
      el: outer
    };
    g.marker = new maplibregl.Marker({ element: outer }).setLngLat(localToLngLat(graph.x[node], graph.y[node])).addTo(map);
    ghosts.push(g);
    showToast('👻 ' + personality.name + ' approche...');
    runStats.ghostsSpawned++;
    notifyApp('ghost-spawn');
  }

  function removeGhost(index) {
    ghosts[index].marker.remove();
    ghosts.splice(index, 1);
  }

  // Nombre aléatoire entre range[0] et range[1]
  function randomBetween(range) {
    return range[0] + Math.random() * (range[1] - range[0]);
  }

  // Fait apparaître un fantôme si c'est l'heure, qu'il reste de la place et que le graphe est prêt.
  function maybeSpawnGhost(now) {
    if (!graph.ready || ghosts.length >= GHOST_CFG.maxActive || now < nextSpawnAt) return;
    const node = pickSpawnNode();
    if (node < 0) { nextSpawnAt = now + 3000; return; } // aucun endroit possible : on réessaie dans 3 s
    spawnGhost(node);
    nextSpawnAt = now + randomBetween(GHOST_CFG.spawnEverySec) * 1000;
  }

  // Un fantôme a rejoint le joueur.
  function handleGhostContact(index, now) {
    if (powerMode) {
      score += GHOST_EAT_SCORE;
      showToast('👻 ' + ghosts[index].p.name + ' mangé ! +' + GHOST_EAT_SCORE);
      removeGhost(index);
      runStats.ghostsEaten++;
      notifyApp('ghost-eaten');
      return;
    }
    if (now < graceUntil) { // immunité juste après une capture : le fantôme disparaît
      removeGhost(index);
      return;
    }
    const lost = Math.min(score, GHOST_SCORE_PENALTY);
    score -= lost;
    timeLeft -= GHOST_TIME_PENALTY_S;
    graceUntil = now + GHOST_GRACE_MS;
    showToast('👻 ' + ghosts[index].p.name + ' t\\'a attrapé ! -' + lost + ' 🟡  -' + GHOST_TIME_PENALTY_S + 's');
    removeGhost(index);
    runStats.ghostHits++;
    notifyApp('ghost-hit');
    if (timeLeft <= 0) triggerLose();
  }

  // Distance (m) entre un fantôme et le joueur
  function ghostDistance(g) {
    const pos = ghostPosition(g), p = playerLocal();
    return Math.hypot(pos[0] - p[0], pos[1] - p[1]);
  }

  // Fait avancer chaque fantôme. dt = secondes écoulées depuis le dernier appel.
  function moveGhosts(dt, now) {
    updateGhostMode(now);
    // On parcourt à l'envers car removeGhost() retire des éléments du tableau
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];
      // Vitesse minimale : sinon, si tu t'arrêtes, ils se traînent depuis l'autre bout du quartier
      const pursuit = (GHOST_CFG.baseSpeedMps + GHOST_CFG.pursuitFactor * playerSpeed) * GHOST_SPEED_FACTOR;
      let speed = Math.max(GHOST_MIN_SPEED_MPS, pursuit) * g.factor;
      if (powerMode) speed *= GHOST_FRIGHTENED_SPEED;
      advanceGhost(g, speed * dt);
      const pos = ghostPosition(g);
      g.marker.setLngLat(localToLngLat(pos[0], pos[1]));
      if (ghostDistance(g) <= GHOST_CATCH_RADIUS_M) handleGhostContact(i, now);
    }
  }
`;
