// src/game/web/game.ts
// Cœur de la partie : réception des positions GPS, boucles de jeu, victoire et défaite.

export const gameScript = /* js */ `
  // Envoie un message à React Native (reçu par onMessage dans GameScreen.tsx).
  // Le message est un objet JSON : { type: 'ghost-hit' } ou { type: 'game-over', won: true, ... }
  function notifyApp(type, data) {
    if (!window.ReactNativeWebView) return;
    window.ReactNativeWebView.postMessage(JSON.stringify(Object.assign({ type: type }, data)));
  }

  // ---------- Fin de partie ----------
  // Envoie le résultat à React Native, qui l'enregistre sur le serveur (POST /runs).
  function sendGameOver(won) {
    notifyApp('game-over', {
      won: won,
      score: score,
      durationS: Math.round((Date.now() - startedAt) / 1000),
      distanceM: Math.round(runStats.distanceM),
      pelletsEaten: runStats.pelletsEaten,
      ghostsSpawned: runStats.ghostsSpawned,
      ghostHits: runStats.ghostHits,
      ghostsEaten: runStats.ghostsEaten
    });
  }

  function triggerWin() {
    hasWon = true;
    document.getElementById('finalScoreWin').textContent = 'Score final : ' + score;
    document.getElementById('victory').classList.add('show');
    sendGameOver(true);
  }

  function triggerLose() {
    timeLeft = 0;
    hasLost = true;
    document.getElementById('finalScoreLose').textContent = 'Score final : ' + score;
    document.getElementById('defeat').classList.add('show');
    sendGameOver(false);
  }

  // Estime la vitesse du joueur (m/s) à partir de deux positions GPS successives.
  // Lissée (60 % ancienne valeur, 40 % nouvelle) pour éviter les à-coups du GPS.
  function updatePlayerSpeed(lat, lng, now) {
    if (lastGpsTs) {
      const dt = (now - lastGpsTs) / 1000;
      if (dt > 0.3) {
        const instant = Math.min(distanceMeters(lastLat, lastLng, lat, lng) / dt, 7); // max 7 m/s
        playerSpeed = playerSpeed * 0.6 + instant * 0.4;
      }
    }
    lastGpsTs = now;
  }

  // ---------- Appelée par React Native à chaque nouvelle position GPS ----------
  window.updatePlayerLocation = function (lat, lng) {
    if (!pacmanMarker || isGameOver()) return;

    updatePlayerSpeed(lat, lng, Date.now());
    runStats.distanceM += distanceMeters(lastLat, lastLng, lat, lng);

    // On ne change de direction que si le joueur a vraiment bougé
    if (lat !== lastLat || lng !== lastLng) {
      currentBearing = bearingBetween(lastLat, lastLng, lat, lng);
    }
    lastLat = lat;
    lastLng = lng;

    // Pac-Man se déplace, la caméra le suit et tourne dans sa direction
    pacmanMarker.setLngLat([lng, lat]);
    pacmanMarker.setRotation(currentBearing);
    map.easeTo({ center: [lng, lat], bearing: currentBearing, duration: 800, easing: function (t) { return t; } });

    updatePlayerProgress(lat, lng);
    eatNearbyPellets(lat, lng);
    if (distanceMeters(lat, lng, END_LAT, END_LNG) < WIN_RADIUS_M) triggerWin();
    updateHUD();
    updateNavIndicator(lat, lng);
  };

  // ---------- Boucle des fantômes (5 fois par seconde) ----------
  let lastTick = Date.now();
  setInterval(function () {
    const now = Date.now();
    const dt = (now - lastTick) / 1000;
    lastTick = now;
    if (isGameOver() || !routeCoords.length) return;

    // Pas de position GPS depuis 4 s : on considère que le joueur ralentit
    if (lastGpsTs && now - lastGpsTs > 4000) playerSpeed *= 0.92;

    maybeSpawnGhost(now);
    moveGhosts(dt, now);
    updateGhostHud();
  }, 200);

  // ---------- Chrono (1 fois par seconde) ----------
  setInterval(function () {
    if (isGameOver()) return;
    timeLeft -= 1;
    if (timeLeft <= 0) triggerLose();
    updateHUD();
  }, 1000);

  // ---------- Mode test : Pac-Man avance seul, un point du tracé par seconde ----------
  window.startDevSimulation = function () {
    if (!routeCoords.length) return;
    showToast('🛠️ Mode simulation activé');
    let simIndex = 0;
    const simInterval = setInterval(function () {
      if (isGameOver() || simIndex >= routeCoords.length) {
        clearInterval(simInterval);
        return;
      }
      const pt = routeCoords[simIndex]; // [longitude, latitude]
      window.updatePlayerLocation(pt[1], pt[0]);
      simIndex += 1; // augmenter pour aller plus vite
    }, 1000);
  };
`;
