/* ==========================================================================
   COLOR VAULT — Initial Canvas & Title Screen Bootstrap
   No gameplay mechanics are implemented yet.
   ========================================================================== */

(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const titleScreen = document.getElementById("title-screen");
  const playButton = document.getElementById("play-button");
  const gameHud = document.getElementById("game-hud");
  const backToTitleButton = document.getElementById("back-to-title");

  if (!canvas || !ctx || !titleScreen || !playButton || !gameHud || !backToTitleButton) {
    console.error("COLOR VAULT: Required DOM elements are missing.");
    return;
  }

  let currentScreen = "title"; // "title" | "ready"

  /**
   * Resize the canvas to match the viewport while preserving sharp rendering
   * on high-DPI displays.
   */
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    render(width, height);
  }

  /**
   * Render the dark puzzle-adventure backdrop on the canvas.
   */
  function render(width, height) {
    // Deep ambient gradient
    const bgGradient = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.05,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.7
    );
    bgGradient.addColorStop(0, "#191e30");
    bgGradient.addColorStop(1, "#0b0d14");

    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, width, height);

    // Subtle stone-vault grid lines
    const gridSize = 64;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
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

    // Minimal placeholder message once Play is clicked
    if (currentScreen === "ready") {
      ctx.save();
      ctx.fillStyle = "rgba(242, 244, 248, 0.7)";
      ctx.font = '600 18px "Inter", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Canvas ready — gameplay mechanics coming soon.", width / 2, height / 2);
      ctx.restore();
    }
  }

  function showGameScreen() {
    currentScreen = "ready";
    titleScreen.classList.add("hidden");
    gameHud.classList.remove("hidden");
    gameHud.setAttribute("aria-hidden", "false");
    render(window.innerWidth, window.innerHeight);
  }

  function showTitleScreen() {
    currentScreen = "title";
    titleScreen.classList.remove("hidden");
    gameHud.classList.add("hidden");
    gameHud.setAttribute("aria-hidden", "true");
    render(window.innerWidth, window.innerHeight);
  }

  playButton.addEventListener("click", showGameScreen);
  backToTitleButton.addEventListener("click", showTitleScreen);
  window.addEventListener("resize", resizeCanvas);

  // Initial draw
  resizeCanvas();
})();
