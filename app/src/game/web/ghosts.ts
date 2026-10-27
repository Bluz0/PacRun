// src/game/web/ghosts.ts
// Fantômes poursuivants. Ils apparaissent DERRIÈRE le joueur et avancent sur le tracé.
// Leur position est une distance le long du tracé (g.progress), comme playerProgress.
//
// Vitesse d'un fantôme = (vitesse plancher + une part de TA vitesse) × son tempérament.
// → si tu ralentis, il te rattrape ; si tu accélères, il accélère aussi mais moins que toi.
// Réglages par parcours dans GHOST_CFG (voir src/data/courses.ts).

export const ghostsScript = /* js */ `
  function spawnGhost(progress) {
    // Deux div : MapLibre positionne l'extérieure, l'animation CSS bouge l'intérieure
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    inner.className = 'ghost-body';
    inner.textContent = '👻';
    outer.appendChild(inner);
    if (powerMode) outer.classList.add('ghost-scared');

    const marker = new maplibregl.Marker({ element: outer })
      .setLngLat(pointAtProgress(progress))
      .addTo(map);

    ghosts.push({
      progress: progress,
      factor: 0.92 + Math.random() * 0.16, // tempérament : entre 92 % et 108 % de la vitesse
      marker: marker,
      el: outer
    });
    showToast('👻 Un fantôme approche...');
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

  // Fait apparaître un fantôme si c'est l'heure et qu'il reste de la place.
  function maybeSpawnGhost(now) {
    if (ghosts.length >= GHOST_CFG.maxActive || now < nextSpawnAt) return;
    const dist = randomBetween(GHOST_CFG.spawnDistanceM);
    if (playerProgress < dist) return; // pas encore assez avancé sur le tracé : on réessaiera
    spawnGhost(playerProgress - dist);
    nextSpawnAt = now + randomBetween(GHOST_CFG.spawnEverySec) * 1000;
  }

  // Un fantôme a rejoint le joueur.
  function handleGhostContact(index, now) {
    if (powerMode) {
      score += GHOST_EAT_SCORE;
      showToast('👻 Fantôme mangé ! +' + GHOST_EAT_SCORE);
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
    showToast('👻 Attrapé ! -' + lost + ' 🟡  -' + GHOST_TIME_PENALTY_S + 's');
    removeGhost(index);
    runStats.ghostHits++;
    notifyApp('ghost-hit');
    if (timeLeft <= 0) triggerLose();
  }

  // Fait avancer chaque fantôme. dt = secondes écoulées depuis le dernier appel.
  function moveGhosts(dt, now) {
    // On parcourt à l'envers car removeGhost() retire des éléments du tableau
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];
      const speed = (GHOST_CFG.baseSpeedMps + GHOST_CFG.pursuitFactor * playerSpeed) * g.factor;
      g.progress = Math.min(g.progress + speed * dt, routeLength);
      g.marker.setLngLat(pointAtProgress(g.progress));
      if (playerProgress - g.progress <= GHOST_CATCH_RADIUS_M) {
        handleGhostContact(i, now);
      }
    }
  }
`;
