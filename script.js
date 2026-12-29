/* ==========================================================================
   COLOR VAULT — HTML5 Canvas Game Engine
   Provides rendering, update loop, delta-time, resizing, and background.
   ========================================================================== */

(() => {
  "use strict";

  // ------------------------------------------------------------------------
  // DOM References
  // ------------------------------------------------------------------------
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;

  const titleScreen = document.getElementById("title-screen");
  const playButton = document.getElementById("play-button");
  const overlayPlayButton = document.getElementById("overlay-play-button");
  const instructionsButton = document.getElementById("instructions-button");
  const overlayInstructionsButton = document.getElementById("overlay-instructions-button");
  const restartButton = document.getElementById("restart-button");

  const levelDisplay = document.getElementById("level-display");
  const scoreDisplay = document.getElementById("score-display");
  const timerDisplay = document.getElementById("timer-display");

  const instructionsModal = document.getElementById("instructions-modal");
  const closeInstructions = document.getElementById("close-instructions");
  const modalOkButton = document.getElementById("modal-ok-button");

  if (!canvas || !ctx || !titleScreen) {
    console.error("COLOR VAULT: Required DOM elements are missing.");
    return;
  }

  // ------------------------------------------------------------------------
  // Engine Configuration & State
  // ------------------------------------------------------------------------
  const MAX_DELTA_TIME = 0.05; // Clamp delta to 50ms for stability
  const GRID_SIZE = 48;

  const state = {
    screen: "title", // "title" | "playing"
    level: 1,
    score: 0,
    elapsedSeconds: 0,
    lastDisplayedSecond: -1,
    width: 0,
    height: 0,
    dpr: 1,
    time: 0,
    rafId: null,
    lastTimestamp: 0,
    isRunning: false,
  };

  // Subtle ambient vault orbs for background depth
  const ambientOrbs = [
    { xRatio: 0.2, yRatio: 0.3, radiusRatio: 0.28, color: "rgba(59, 130, 246, 0.14)", speed: 0.45, phase: 0 },
    { xRatio: 0.8, yRatio: 0.28, radiusRatio: 0.3, color: "rgba(168, 85, 247, 0.13)", speed: 0.38, phase: 2.1 },
    { xRatio: 0.5, yRatio: 0.78, radiusRatio: 0.32, color: "rgba(34, 211, 238, 0.11)", speed: 0.32, phase: 4.2 },
    { xRatio: 0.72, yRatio: 0.7, radiusRatio: 0.2, color: "rgba(245, 196, 81, 0.08)", speed: 0.5, phase: 1.4 },
  ];

  // ------------------------------------------------------------------------
  // Utility & HUD Functions
  // ------------------------------------------------------------------------
  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateHud(force = false) {
    const wholeSeconds = Math.floor(state.elapsedSeconds);
    if (levelDisplay) levelDisplay.textContent = String(state.level);
    if (scoreDisplay) scoreDisplay.textContent = String(state.score);
    if (timerDisplay && (force || wholeSeconds !== state.lastDisplayedSecond)) {
      state.lastDisplayedSecond = wholeSeconds;
      timerDisplay.textContent = formatTime(wholeSeconds);
    }
  }

  // ------------------------------------------------------------------------
  // Canvas Sizing
  // ------------------------------------------------------------------------
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));

    if (width === state.width && height === state.height && dpr === state.dpr) {
      return;
    }

    state.width = width;
    state.height = height;
    state.dpr = dpr;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Draw immediately after resize so the frame never flickers blank
    render();
  }

  // ------------------------------------------------------------------------
  // Rendering Functions
  // ------------------------------------------------------------------------
  function renderBackground() {
    const { width, height, time } = state;

    // Deep vault gradient base
    const baseGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.05,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    baseGrad.addColorStop(0, "#151b30");
    baseGrad.addColorStop(0.6, "#0c1020");
    baseGrad.addColorStop(1, "#070911");

    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // Soft animated vault glow orbs
    const minDim = Math.min(width, height);
    for (let i = 0; i < ambientOrbs.length; i += 1) {
      const orb = ambientOrbs[i];
      const cx = width * orb.xRatio + Math.sin(time * orb.speed + orb.phase) * 24;
      const cy = height * orb.yRatio + Math.cos(time * orb.speed * 0.8 + orb.phase) * 18;
      const r = minDim * orb.radiusRatio;

      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      glow.addColorStop(0, orb.color);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = glow;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    // Subtle stone-vault grid lines
    ctx.strokeStyle = "rgba(148, 179, 255, 0.045)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const offsetX = (width % GRID_SIZE) / 2;
    const offsetY = (height % GRID_SIZE) / 2;
    for (let x = offsetX; x <= width; x += GRID_SIZE) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = offsetY; y <= height; y += GRID_SIZE) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  function renderScene() {
    if (state.screen !== "playing") {
      return;
    }

    const { width, height } = state;
    ctx.save();
    ctx.fillStyle = "rgba(245, 247, 252, 0.72)";
    ctx.font = '600 18px "Inter", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Vault Engine Ready — Puzzle mechanics coming soon.", width / 2, height / 2);
    ctx.restore();
  }

  function render() {
    if (state.width === 0 || state.height === 0) return;
    renderBackground();
    renderScene();
  }

  // ------------------------------------------------------------------------
  // Update Loop & requestAnimationFrame
  // ------------------------------------------------------------------------
  function update(dt) {
    state.time += dt;

    if (state.screen === "playing") {
      state.elapsedSeconds += dt;
      updateHud();
    }
  }

  function gameLoop(timestamp) {
    if (!state.isRunning) return;

    if (state.lastTimestamp === 0) {
      state.lastTimestamp = timestamp;
    }

    const rawDt = (timestamp - state.lastTimestamp) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_TIME);
    state.lastTimestamp = timestamp;

    update(dt);
    render();

    state.rafId = window.requestAnimationFrame(gameLoop);
  }

  function startLoop() {
    if (state.isRunning) return;
    state.isRunning = true;
    state.lastTimestamp = 0;
    state.rafId = window.requestAnimationFrame(gameLoop);
  }

  function stopLoop() {
    state.isRunning = false;
    if (state.rafId !== null) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  // Pause animation loop when tab is hidden to save CPU/battery
  function handleVisibilityChange() {
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  }

  // ------------------------------------------------------------------------
  // UI Event Handlers
  // ------------------------------------------------------------------------
  function handlePlay() {
    state.screen = "playing";
    titleScreen.classList.add("hidden");
    updateHud(true);
    render();
  }

  function handleRestart() {
    state.level = 1;
    state.score = 0;
    state.elapsedSeconds = 0;
    state.screen = "playing";
    titleScreen.classList.add("hidden");
    updateHud(true);
    render();
  }

  function openInstructions() {
    if (!instructionsModal) return;
    instructionsModal.classList.remove("hidden");
    instructionsModal.setAttribute("aria-hidden", "false");
  }

  function closeInstructionsModal() {
    if (!instructionsModal) return;
    instructionsModal.classList.add("hidden");
    instructionsModal.setAttribute("aria-hidden", "true");
  }

  // ------------------------------------------------------------------------
  // Initialization
  // ------------------------------------------------------------------------
  function bindEvents() {
    playButton?.addEventListener("click", handlePlay);
    overlayPlayButton?.addEventListener("click", handlePlay);
    restartButton?.addEventListener("click", handleRestart);
    instructionsButton?.addEventListener("click", openInstructions);
    overlayInstructionsButton?.addEventListener("click", openInstructions);
    closeInstructions?.addEventListener("click", closeInstructionsModal);
    modalOkButton?.addEventListener("click", closeInstructionsModal);

    instructionsModal?.addEventListener("click", (event) => {
      if (event.target === instructionsModal) {
        closeInstructionsModal();
      }
    });

    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeInstructionsModal();
      }
    });

    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  function init() {
    bindEvents();
    updateHud(true);
    resizeCanvas();
    startLoop();
  }

  init();
})();
