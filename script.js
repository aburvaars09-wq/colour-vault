/* ==========================================================================
   COLOR VAULT — Main Interface & Canvas Bootstrap
   Gameplay mechanics will be implemented in later steps.
   ========================================================================== */

(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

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

  const state = {
    screen: "title", // "title" | "ready"
    level: 1,
    score: 0,
    elapsedSeconds: 0,
    timerId: null,
  };

  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateHud() {
    if (levelDisplay) levelDisplay.textContent = String(state.level);
    if (scoreDisplay) scoreDisplay.textContent = String(state.score);
    if (timerDisplay) timerDisplay.textContent = formatTime(state.elapsedSeconds);
  }

  function startTimer() {
    stopTimer();
    state.timerId = window.setInterval(() => {
      state.elapsedSeconds += 1;
      updateHud();
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId !== null) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    render(width, height);
  }

  function render(width, height) {
    const bgGradient = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.05,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    bgGradient.addColorStop(0, "#191e30");
    bgGradient.addColorStop(1, "#0b0d14");

    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, width, height);

    const gridSize = 48;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = (width % gridSize) / 2; x <= width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = (height % gridSize) / 2; y <= height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    if (state.screen === "ready") {
      ctx.save();
      ctx.fillStyle = "rgba(242, 244, 248, 0.75)";
      ctx.font = '600 18px "Inter", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Canvas ready — gameplay mechanics coming soon.", width / 2, height / 2);
      ctx.restore();
    }
  }

  function handlePlay() {
    state.screen = "ready";
    titleScreen.classList.add("hidden");
    startTimer();
    resizeCanvas();
  }

  function handleRestart() {
    state.level = 1;
    state.score = 0;
    state.elapsedSeconds = 0;
    state.screen = "ready";
    titleScreen.classList.add("hidden");
    updateHud();
    startTimer();
    resizeCanvas();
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

  updateHud();
  resizeCanvas();
})();
