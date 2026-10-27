// src/game/web/fruits.ts
// Fruits bonus, comme dans le Pac-Man original : un fruit apparaît dans une rue voisine
// (80 à 200 m par les rues), rapporte des points et du temps, et disparaît au bout de 30 s.
// Il vaut un détour... si les fantômes te laissent passer.
// En mode quartier, la flèche de direction (en bas à droite) t'y guide.

export const fruitsScript = /* js */ `
  const FRUITS = ['🍒', '🍓', '🍊', '🍎', '🍈', '🔔', '🗝️']; // dans l'ordre des niveaux de l'original
  let fruit = null;     // { x, y, emoji, marker, expiresAt }
  let fruitCount = 0;
  let nextFruitAt = Date.now() + randomBetween(FRUIT_EVERY_SEC) * 1000;

  function scheduleNextFruit(now) {
    nextFruitAt = now + randomBetween(FRUIT_EVERY_SEC) * 1000;
  }

  function spawnFruit(now) {
    const p = playerLocal(), playerNode = nearestNodeFast(p[0], p[1]);
    if (playerNode < 0) return;
    const dMin = FRUIT_DISTANCE_M[0], dMax = FRUIT_DISTANCE_M[1];
    const byStreet = dijkstra(playerNode, dMax);
    const candidates = [];
    for (let i = 0; i < graph.x.length; i++) {
      if (byStreet[i] >= dMin && byStreet[i] <= dMax && graph.adj[i].length >= 2) candidates.push(i);
    }
    if (!candidates.length) { nextFruitAt = now + 5000; return; }
    const node = candidates[Math.floor(Math.random() * candidates.length)];

    const emoji = FRUITS[Math.min(fruitCount, FRUITS.length - 1)];
    fruitCount++;
    const el = document.createElement('div');
    const inner = document.createElement('div');
    inner.className = 'fruit';
    inner.textContent = emoji;
    el.appendChild(inner);
    fruit = {
      x: graph.x[node], y: graph.y[node], emoji: emoji, expiresAt: now + FRUIT_LIFETIME_S * 1000,
      marker: new maplibregl.Marker({ element: el }).setLngLat(localToLngLat(graph.x[node], graph.y[node])).addTo(map)
    };
    showToast(emoji + ' Un fruit est apparu à ' + Math.round(byStreet[node]) + ' m !');
    notifyApp('fruit-spawn');
  }

  function removeFruit(now) {
    fruit.marker.remove();
    fruit = null;
    scheduleNextFruit(now);
  }

  // Appelée à chaque position du joueur et 5 fois par seconde par la boucle de jeu
  function updateFruit(now) {
    if (!graph.ready || isGameOver()) return;
    if (!fruit) {
      if (now >= nextFruitAt) spawnFruit(now);
    } else {
      const p = playerLocal();
      if (Math.hypot(fruit.x - p[0], fruit.y - p[1]) <= EAT_RADIUS_M) {
        score += FRUIT_SCORE;
        timeLeft += FRUIT_TIME_BONUS_S;
        showToast(fruit.emoji + ' +' + FRUIT_SCORE + '  +' + FRUIT_TIME_BONUS_S + 's');
        notifyApp('fruit-eaten');
        removeFruit(now);
        updateHUD();
      } else if (now > fruit.expiresAt) {
        showToast(fruit.emoji + ' Le fruit a disparu...');
        removeFruit(now);
      }
    }
    updateFruitIndicator();
  }

  // Mode quartier : la flèche de direction pointe vers le fruit
  function updateFruitIndicator() {
    if (!IS_QUARTER) return;
    const box = document.getElementById('nav-indicator');
    if (!fruit) { box.style.display = 'none'; return; }
    const p = playerLocal();
    const dx = fruit.x - p[0], dy = fruit.y - p[1];
    const bearing = Math.atan2(dx, dy) * 180 / Math.PI;
    // La carte tourne avec le joueur : on oriente la flèche par rapport à sa direction
    const icon = document.getElementById('arrow-icon');
    icon.innerHTML = ARROW_SVG;
    icon.style.transform = 'rotate(' + (bearing - currentBearing) + 'deg)';
    const secondsLeft = Math.max(0, Math.ceil((fruit.expiresAt - Date.now()) / 1000));
    document.getElementById('nav-dist').textContent = fruit.emoji + ' ' + Math.round(Math.hypot(dx, dy)) + ' m · ' + secondsLeft + 's';
    box.style.display = 'flex';
  }
`;
