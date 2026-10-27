// src/game/web/hud.ts
// Affichage par-dessus la carte : score, chrono, distance, flèche de direction,
// distance au fantôme et messages temporaires.

export const hudScript = /* js */ `
  // 125 → "02:05"
  function formatTime(s) {
    const m = Math.max(0, Math.floor(s / 60));
    const sec = Math.max(0, Math.floor(s % 60));
    return (m < 10 ? '0' : '') + m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  // Affiche un message pendant ~2 secondes.
  function showToast(text) {
    const el = document.getElementById('toastText');
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth; // force le navigateur à relancer l'animation CSS
    el.classList.add('show');
  }

  function updateHUD() {
    document.getElementById('score').textContent = '🟡 ' + score;
    // Course : distance à l'arrivée ; quartier : pastilles mangées / objectif
    document.getElementById('distance').textContent = IS_QUARTER
      ? '🎯 ' + runStats.pelletsEaten + '/' + quarterGoal
      : '🏁 ' + Math.round(distanceMeters(lastLat, lastLng, END_LAT, END_LNG)) + ' m';
    const timerEl = document.getElementById('timer');
    timerEl.textContent = '⏱️ ' + formatTime(timeLeft);
    timerEl.classList.toggle('low', timeLeft <= 30);
  }

  // ---------- Flèche de direction ----------
  // Types d'étapes OpenRouteService : 0 gauche, 1 droite, 2 gauche serré, 3 droite serré,
  // 4 légèrement à gauche, 5 légèrement à droite, 10 arrivée, 12 garder la gauche, 13 garder la droite
  const LEFT_TURNS = [0, 2, 4, 12];
  const RIGHT_TURNS = [1, 3, 5, 13];
  const STEP_ARRIVAL = 10;

  const ARROW_SVG = '<line x1="12" y1="20" x2="12" y2="4"></line><polyline points="5 11 12 4 19 11"></polyline>';
  const TARGET_SVG = '<circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle>';

  // Utilise lastPlayerIdx, calculé juste avant par updatePlayerProgress().
  function updateNavIndicator(lat, lng) {
    if (!routeCoords.length || !routeSteps.length) return;

    // Chaque étape couvre une plage de points du tracé : way_points = [début, fin]
    let stepIdx = routeSteps.findIndex(function (s) {
      return lastPlayerIdx >= s.way_points[0] && lastPlayerIdx <= s.way_points[1];
    });
    if (stepIdx < 0) stepIdx = 0;

    const currentStep = routeSteps[stepIdx];
    const nextStep = routeSteps[stepIdx + 1] || currentStep;

    // Le prochain virage est au dernier point de l'étape en cours
    const turnPoint = routeCoords[currentStep.way_points[1]];
    const distToTurn = Math.round(distanceMeters(lat, lng, turnPoint[1], turnPoint[0]));

    const isFinish = currentStep.type === STEP_ARRIVAL || (nextStep.type === STEP_ARRIVAL && distToTurn < 10);
    let rotation = 0;
    if (LEFT_TURNS.includes(nextStep.type)) rotation = -90;
    else if (RIGHT_TURNS.includes(nextStep.type)) rotation = 90;

    const icon = document.getElementById('arrow-icon');
    icon.innerHTML = isFinish ? TARGET_SVG : ARROW_SVG;
    icon.style.transform = 'rotate(' + (isFinish ? 0 : rotation) + 'deg)';
    document.getElementById('nav-dist').textContent = distToTurn + ' m';
  }

  // ---------- Fantôme le plus proche + vignette rouge ----------
  function updateGhostHud() {
    const chip = document.getElementById('ghost-hud');
    const danger = document.getElementById('danger');
    if (!ghosts.length) {
      chip.style.display = 'none';
      danger.style.opacity = 0;
      return;
    }
    // Distance (à vol d'oiseau) au fantôme le plus proche, et sa couleur
    let minGap = Infinity, nearest = null;
    ghosts.forEach(function (g) {
      const d = ghostDistance(g);
      if (d < minGap) { minGap = d; nearest = g; }
    });

    chip.style.display = 'block';
    chip.textContent = '👻 ' + Math.max(0, Math.round(minGap)) + ' m';
    chip.style.borderColor = powerMode ? '#3b3bff' : nearest.p.color;
    chip.classList.toggle('close', minGap < 40 && !powerMode);
    // Vignette : invisible à 60 m et plus, maximale au contact
    danger.style.opacity = powerMode ? 0 : Math.max(0, Math.min(1, (60 - minGap) / 60)) * 0.7;
  }
`;
