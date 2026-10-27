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
    if (IS_QUARTER) document.querySelector('#victory .overlay-box').firstChild.textContent = '🎉 QUARTIER NETTOYÉ ! 🎉';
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

  // ---------- Nouvelle position du joueur (vrai GPS ou simulation) ----------
  function movePlayerTo(lat, lng) {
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
    updateFruit(Date.now());
    // Victoire : arrivée atteinte (course) ou assez de pastilles mangées (quartier)
    if (IS_QUARTER ? runStats.pelletsEaten >= quarterGoal : distanceMeters(lat, lng, END_LAT, END_LNG) < WIN_RADIUS_M) {
      triggerWin();
    }
    updateHUD();
    updateNavIndicator(lat, lng);
  }

  // Appelée par React Native à chaque position du vrai GPS.
  // Ignorée pendant la simulation, sinon Pac-Man sauterait entre les deux positions.
  window.updatePlayerLocation = function (lat, lng) {
    if (simStarted) return;
    movePlayerTo(lat, lng);
  };

  // ---------- Boucle des fantômes (5 fois par seconde) ----------
  let lastTick = Date.now();
  setInterval(function () {
    const now = Date.now();
    const dt = (now - lastTick) / 1000;
    lastTick = now;
    if (isGameOver() || !graph.ready) return;

    // Pas de position GPS depuis 4 s : on considère que le joueur ralentit
    if (lastGpsTs && now - lastGpsTs > 4000) playerSpeed *= 0.92;

    maybeSpawnGhost(now);
    updateFruit(now);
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

  // ---------- Mode test : Pac-Man avance seul le long du tracé ----------
  // Il glisse à vitesse constante (et non plus de point en point : les points du tracé
  // sont espacés de 30 m en moyenne, ce qui faisait ~100 km/h).
  // Une position par seconde, comme un vrai GPS : la vitesse calculée est donc réaliste
  // et les fantômes réagissent comme en vraie course.
  let simStarted = false;
  let simSpeed = 0;     // m/s ; 0 = pause
  let simProgress = 0;  // distance parcourue sur le tracé (m)
  let simLastStep = 0;  // heure de la dernière étape (ms)

  // Appelée par React Native (boutons de GameScreen). mps = vitesse en m/s, 0 = pause.
  window.setSimSpeed = function (mps) {
    // Il faut un tracé à suivre (course), ou le graphe des rues pour le pilote automatique (quartier)
    if ((IS_QUARTER ? !graph.ready : !routeCoords.length) || isGameOver()) return;
    if (!simStarted) {
      simStarted = true;
      simProgress = playerProgress; // on part de là où est le joueur sur le tracé
      simLastStep = Date.now();
      setInterval(simulationStep, 1000);
      showToast('🛠️ Simulation activée');
    }
    simSpeed = mps;
  };

  function simulationStep() {
    // On avance selon le temps RÉELLEMENT écoulé (comme les fantômes) : si le téléphone
    // prend du retard, la simulation ne se fait pas rattraper injustement.
    const now = Date.now();
    const dt = (now - simLastStep) / 1000;
    simLastStep = now;
    if (isGameOver() || simSpeed === 0) return; // en pause : plus de position, comme un joueur arrêté
    // Quartier : le pilote automatique va de pastille en pastille par les rues (quarter.ts)
    if (IS_QUARTER) {
      const q = botStep(simSpeed * dt); // [longitude, latitude]
      movePlayerTo(q[1], q[0]);
      return;
    }
    simProgress = Math.min(simProgress + simSpeed * dt, routeLength);
    const pt = pointAtProgress(simProgress); // [longitude, latitude]
    movePlayerTo(pt[1], pt[0]);
  }
`;
