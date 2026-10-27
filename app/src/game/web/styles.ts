// src/game/web/styles.ts
// CSS de la page web du jeu : carte, effets visuels, Pac-Man, fantômes, HUD, écrans de fin.

export const gameStyles = /* css */ `
  /* Police pixel, intégrée à l'app (fichier PressStart2P.ttf dans assets/web) */
  @font-face { font-family: 'Press Start 2P'; src: url('PressStart2P.ttf'); }

  html, body { margin: 0; padding: 0; height: 100%; background: #000; overflow: hidden; }
  .pixel { font-family: 'Press Start 2P', monospace; }

  /* ---------- Carte et effets d'ambiance (empilés grâce à z-index) ---------- */
  /* Thème "labyrinthe" : couloirs noirs bordés de bleu néon (couleurs dans scripts/build-map.mjs).
     On ravive les couleurs, assombries ensuite par la teinte et le brouillard.
     (Pas de flou type drop-shadow : trop coûteux sur téléphone, recalculé à chaque image.) */
  #map {
    position: absolute; top: 0; bottom: 0; width: 100%;
    filter: brightness(1.6) saturate(1.4);
  }
  #map-tint {
    position: absolute; inset: 0; z-index: 2; pointer-events: none;
    background: radial-gradient(circle at center, rgba(10,10,30,0.12), rgba(4,4,14,0.7) 85%);
    mix-blend-mode: multiply;
  }
  #fog { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
  #scanlines {
    position: absolute; inset: 0; z-index: 4; pointer-events: none;
    background: repeating-linear-gradient(rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.10) 3px);
    mix-blend-mode: overlay;
  }
  /* Vignette rouge : plus le fantôme est proche, plus elle est forte */
  #danger {
    position: absolute; inset: 0; z-index: 5; pointer-events: none; opacity: 0;
    background: radial-gradient(circle at center, rgba(255,0,60,0) 45%, rgba(255,0,60,0.75) 100%);
    transition: opacity 0.3s;
  }

  /* ---------- Pac-Man : deux demi-disques qui s'ouvrent et se ferment ---------- */
  .pacman-wrapper {
    width: 40px; height: 40px; position: relative;
    transform: rotate(-90deg);
    filter: drop-shadow(0 4px 6px rgba(0,0,0,0.5));
  }
  .pacman-wrapper::before, .pacman-wrapper::after {
    content: ''; position: absolute; top: 0; left: 0; width: 0; height: 0;
    border: 20px solid #FFD000; border-radius: 50%; border-right-color: transparent;
  }
  .pacman-wrapper::before { animation: chomp-top 0.25s infinite linear alternate; }
  .pacman-wrapper::after { animation: chomp-bottom 0.25s infinite linear alternate; }
  @keyframes chomp-top { 0% { transform: rotate(0deg); } 100% { transform: rotate(-45deg); } }
  @keyframes chomp-bottom { 0% { transform: rotate(0deg); } 100% { transform: rotate(45deg); } }
  .pacman-wrapper.powered::before, .pacman-wrapper.powered::after { border-color: #7DE3FF; border-right-color: transparent; }
  .pacman-wrapper.powered { animation: flash 0.3s infinite; }
  @keyframes flash { 50% { filter: drop-shadow(0 0 12px #7DE3FF) brightness(1.4); } }

  /* ---------- Fantômes ----------
     L'animation est sur l'élément INTERNE (.ghost-body),
     sinon elle écraserait la position que MapLibre applique au marqueur. */
  .ghost-body {
    line-height: 0;
    filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.6));
    animation: ghost-float 0.9s ease-in-out infinite;
  }
  @keyframes ghost-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
  /* Apeuré (mode pouvoir) : bleu clignotant, comme dans l'original */
  .ghost-scared .ghost-shape { fill: #3b3bff; }
  .ghost-scared .ghost-body { animation: ghost-float 0.9s ease-in-out infinite, scared-blink 0.4s steps(2) infinite; }

  /* ---------- Fruits bonus ---------- */
  .fruit {
    font-size: 30px; line-height: 1;
    filter: drop-shadow(0 0 8px rgba(255, 215, 0, 0.9));
    animation: fruit-pulse 0.8s ease-in-out infinite;
  }
  @keyframes fruit-pulse { 50% { transform: scale(1.2); } }
  @keyframes scared-blink { 50% { opacity: 0.55; } }

  /* ---------- HUD : score, chrono, distance ---------- */
  #hud {
    position: absolute; top: env(safe-area-inset-top, 12px); left: 12px; right: 12px;
    display: flex; justify-content: space-between; gap: 8px;
    color: #fff; pointer-events: none; z-index: 6;
  }
  #hud > div {
    background: rgba(0,0,0,0.6); border: 1px solid rgba(255,255,255,0.15);
    border-radius: 10px; padding: 8px 10px; font-size: 12px;
  }
  #score { color: #FFD000; }
  #timer { color: #7DE3FF; }
  #distance { color: #00FF88; }
  #timer.low { color: #FF4D6D; }

  /* ---------- Flèche de direction (en bas à droite) ---------- */
  #nav-indicator {
    position: absolute; bottom: 100px; right: 20px;
    background: rgba(0,0,0,0.75); border: 2px solid #7DE3FF;
    border-radius: 14px; padding: 12px 16px;
    display: none; flex-direction: column; align-items: center; justify-content: center;
    color: #fff; z-index: 6; pointer-events: none;
    box-shadow: 0 4px 10px rgba(0,0,0,0.5);
  }
  #nav-arrow { margin-bottom: 6px; display: flex; align-items: center; justify-content: center; }
  #arrow-icon { transition: transform 0.3s ease; }
  #nav-dist { font-size: 11px; color: #7DE3FF; }

  /* ---------- Distance au fantôme le plus proche (en bas à gauche) ---------- */
  #ghost-hud {
    position: absolute; bottom: 100px; left: 20px;
    display: none; background: rgba(0,0,0,0.75); border: 2px solid #B266FF;
    border-radius: 14px; padding: 14px 14px; font-size: 11px; color: #fff;
    z-index: 6; pointer-events: none; box-shadow: 0 4px 10px rgba(0,0,0,0.5);
  }
  #ghost-hud.close { border-color: #FF4D6D; color: #FF4D6D; animation: blink 0.5s infinite alternate; }
  @keyframes blink { to { opacity: 0.55; } }

  /* ---------- Message temporaire (toast) ---------- */
  #toast {
    position: absolute; top: 70px; left: 0; right: 0; text-align: center;
    z-index: 7; pointer-events: none;
  }
  #toast span {
    display: inline-block; background: rgba(0,0,0,0.7); color: #FF4D6D;
    padding: 6px 14px; border-radius: 20px; font-size: 11px; opacity: 0;
  }
  #toast span.show { animation: toast-pop 1.8s ease-out; }
  @keyframes toast-pop { 0% { opacity: 0; transform: translateY(-6px); } 15% { opacity: 1; transform: translateY(0); } 80% { opacity: 1; } 100% { opacity: 0; } }

  /* ---------- Écrans de victoire / défaite ---------- */
  .overlay {
    position: absolute; inset: 0; background: rgba(0,0,0,0.8);
    display: none; align-items: center; justify-content: center; z-index: 10;
  }
  .overlay.show { display: flex; }
  .overlay-box {
    background: #111; border-radius: 18px; padding: 28px 24px; text-align: center;
    color: #fff; font-size: 20px; font-weight: 800; animation: pop 0.35s ease-out;
  }
  .overlay-box span { display: block; margin-top: 10px; font-size: 13px; }
  #victory .overlay-box { border: 3px solid #FFD000; }
  #victory .overlay-box span { color: #FFD000; }
  #defeat .overlay-box { border: 3px solid #FF4D6D; }
  #defeat .overlay-box span { color: #FF4D6D; }
  @keyframes pop { from { transform: scale(0.7); opacity: 0; } to { transform: scale(1); opacity: 1; } }
`;
