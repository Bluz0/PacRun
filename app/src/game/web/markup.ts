// src/game/web/markup.ts
// Structure HTML de la page : la carte, les calques d'effets, le HUD et les écrans de fin.
// Les "id" servent au JS pour retrouver les éléments (document.getElementById).

export const gameMarkup = /* html */ `
  <!-- Carte + calques d'ambiance, du dessous vers le dessus -->
  <div id="map"></div>
  <div id="map-tint"></div>
  <canvas id="fog"></canvas>
  <div id="danger"></div>
  <div id="scanlines"></div>

  <!-- HUD du haut -->
  <div id="hud">
    <div id="score" class="pixel">🟡 0</div>
    <div id="timer" class="pixel">--:--</div>
    <div id="distance" class="pixel">-- m</div>
  </div>

  <!-- Distance au fantôme le plus proche -->
  <div id="ghost-hud" class="pixel">👻 -- m</div>

  <!-- Flèche de direction (son contenu est remplacé par hud.ts) -->
  <div id="nav-indicator">
    <div id="nav-arrow">
      <svg id="arrow-icon" viewBox="0 0 24 24" width="32" height="32" stroke="#FFD000" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"></svg>
    </div>
    <div id="nav-dist" class="pixel">-- m</div>
  </div>

  <!-- Message temporaire -->
  <div id="toast"><span id="toastText" class="pixel"></span></div>

  <!-- Écrans de fin -->
  <div id="victory" class="overlay">
    <div class="overlay-box pixel">🎉 ARRIVÉE ! 🎉<span id="finalScoreWin"></span></div>
  </div>
  <div id="defeat" class="overlay">
    <div class="overlay-box pixel">⏱️ TEMPS ÉCOULÉ<span id="finalScoreLose"></span></div>
  </div>
`;
