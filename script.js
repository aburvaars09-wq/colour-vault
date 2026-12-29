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
  const victoryScreen = document.getElementById("victory-screen");
  const victoryTitle = document.getElementById("victory-title");
  const victoryMessage = document.getElementById("victory-message");
  const victoryScore = document.getElementById("victory-score");
  const victoryContinueButton = document.getElementById("victory-continue-button");
  const victoryRestartButton = document.getElementById("victory-restart-button");
  const gameoverScreen = document.getElementById("gameover-screen");
  const gameoverMessage = document.getElementById("gameover-message");
  const gameoverLevel = document.getElementById("gameover-level");
  const gameoverScore = document.getElementById("gameover-score");
  const gameoverRestartButton = document.getElementById("gameover-restart-button");
  const playButton = document.getElementById("play-button");
  const overlayPlayButton = document.getElementById("overlay-play-button");
  const instructionsButton = document.getElementById("instructions-button");
  const overlayInstructionsButton = document.getElementById("overlay-instructions-button");
  const restartButton = document.getElementById("restart-button");

  const levelDisplay = document.getElementById("level-display");
  const scoreDisplay = document.getElementById("score-display");
  const timerDisplay = document.getElementById("timer-display");
  const requiredColorDisplay = document.getElementById("required-color-display");
  const progressDisplay = document.getElementById("progress-display");
  const resourcesDisplay = document.getElementById("resources-display");
  const resourcesCard = document.getElementById("resources-card");
  const keySlotElements = document.querySelectorAll("#keys-display .key-slot");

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

  const LEVEL_TIME_LIMITS = {
    1: 60, // seconds for Level 1
    2: 65, // tighter countdown for Level 2
  };

  const MAX_WRONG_ATTEMPTS = 3;

  const state = {
    screen: "title", // "title" | "playing"
    level: 1,
    score: 0,
    remainingSeconds: LEVEL_TIME_LIMITS[1],
    attemptsLeft: MAX_WRONG_ATTEMPTS,
    lastDisplayedSecond: -1,
    hasKey: false,
    collectedKeys: new Set(),
    awardedObjectives: new Set(), // prevents duplicate score rewards
    level1Completed: false,
    levelPaused: false, // true while showing Level 1 Complete screen
    roomCleared: false,
    gameOver: false,
    width: 0,
    height: 0,
    dpr: 1,
    time: 0,
    rafId: null,
    lastTimestamp: 0,
    isRunning: false,
  };

  function resetTimerForLevel(level) {
    state.remainingSeconds = LEVEL_TIME_LIMITS[level] || LEVEL_TIME_LIMITS[1];
    state.lastDisplayedSecond = -1;
  }

  // ------------------------------------------------------------------------
  // Reusable 4-Color Key System (red, blue, green, yellow)
  // ------------------------------------------------------------------------
  const KEY_DEFINITIONS = {
    red: { id: "red", name: "Red Key", color: "#ef4444", glow: "rgba(239, 68, 68, 0.48)", label: "RED" },
    blue: { id: "blue", name: "Blue Key", color: "#3b82f6", glow: "rgba(59, 130, 246, 0.48)", label: "BLUE" },
    green: { id: "green", name: "Green Key", color: "#22c55e", glow: "rgba(34, 197, 94, 0.48)", label: "GREEN" },
    yellow: { id: "yellow", name: "Yellow Key", color: "#facc15", glow: "rgba(250, 204, 21, 0.48)", label: "YELLOW" },
  };

  const LEVEL_KEY_LAYOUTS = {
    // Level 1: Beginner-friendly guided puzzle (2 keys, clear open path)
    1: [
      { id: "red", col: 6, row: 4 },
      { id: "blue", col: 10, row: 4 },
    ],
    // Level 2: Full 4-color vault challenge
    2: [
      { id: "red", col: 5, row: 1 },
      { id: "blue", col: 12, row: 2 },
      { id: "green", col: 5, row: 7 },
      { id: "yellow", col: 12, row: 6 },
    ],
  };

  let activeKeys = [];
  const collectEffects = [];

  // Controlled changing color requirement (faster in Level 2)
  const LEVEL_CYCLE_INTERVALS = {
    1: 5.0,
    2: 3.5,
  };
  let colorCycleInterval = LEVEL_CYCLE_INTERVALS[1];
  let requiredColor = null; // "red" | "blue" | "green" | "yellow" | null (when unlocked)
  let colorCycleTimer = colorCycleInterval;

  // Color-matching feedback & anti-spam cooldown
  const feedback = {
    text: "",
    color: "#f5f7fc",
    timer: 0,
    duration: 1.4,
  };
  let lastRejectedKeyId = null;
  let rejectCooldown = 0;

  function showFeedback(text, color, duration = 1.4) {
    feedback.text = text;
    feedback.color = color;
    feedback.timer = duration;
    feedback.duration = duration;
  }

  function updateFeedback(dt) {
    if (feedback.timer > 0) {
      feedback.timer = Math.max(0, feedback.timer - dt);
    }
    if (rejectCooldown > 0) {
      rejectCooldown = Math.max(0, rejectCooldown - dt);
      if (rejectCooldown === 0) {
        lastRejectedKeyId = null;
      }
    }
  }

  function drawFeedback(m) {
    if (feedback.timer <= 0 || !feedback.text) return;
    const alpha = Math.min(1, feedback.timer / 0.35);
    const cx = m.originX + m.roomW / 2;
    const cy = m.originY + m.tile * 0.52;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.max(12, Math.floor(m.tile * 0.28))}px "Inter", sans-serif`;
    const metrics = ctx.measureText(feedback.text);
    const padX = 14;
    const boxW = metrics.width + padX * 2;
    const boxH = Math.max(24, m.tile * 0.52);

    ctx.fillStyle = "rgba(10, 14, 28, 0.9)";
    ctx.strokeStyle = feedback.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = feedback.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(feedback.text, cx, cy);
    ctx.restore();
  }

  function getRemainingKeys() {
    return activeKeys.filter((k) => !k.collected);
  }

  function allSwitchesActive() {
    return activeSwitches.every((sw) => sw.active);
  }

  function advanceRequiredColor() {
    const remaining = getRemainingKeys();
    if (remaining.length === 0) {
      requiredColor = null;
      colorCycleTimer = 0;
      if (allSwitchesActive()) {
        vaultDoor.unlock();
      }
      updateHud(true);
      return;
    }

    if (remaining.length === 1) {
      requiredColor = remaining[0].id;
    } else {
      const currentIdx = remaining.findIndex((k) => k.id === requiredColor);
      const nextIdx = (currentIdx + 1) % remaining.length;
      requiredColor = remaining[nextIdx].id;
    }

    colorCycleTimer = colorCycleInterval;
    updateHud(true);
  }

  function updateColorCycle(dt) {
    if (state.screen !== "playing" || state.hasKey || state.roomCleared) {
      return;
    }

    const remaining = getRemainingKeys();
    if (remaining.length === 0) {
      requiredColor = null;
      state.hasKey = true;
      updateHud(true);
      return;
    }

    // Safety guard: prevent invalid/already-collected required color
    if (!requiredColor || state.collectedKeys.has(requiredColor)) {
      advanceRequiredColor();
      return;
    }

    colorCycleTimer -= dt;
    if (colorCycleTimer <= 0) {
      advanceRequiredColor();
    }
  }

  // ------------------------------------------------------------------------
  // Reusable Vault Door System (supports both levels)
  // ------------------------------------------------------------------------
  const vaultDoor = {
    col: 14,
    row: 4,
    locked: true,
    unlockProgress: 0, // 0 = closed, 1 = fully open
    isUnlocking: false,
    reset(col = 14, row = 4) {
      this.col = col;
      this.row = row;
      this.locked = true;
      this.unlockProgress = 0;
      this.isUnlocking = false;
    },
    unlock() {
      if (!this.locked) return;
      this.locked = false;
      this.isUnlocking = true;
      state.hasKey = true;
    },
    update(dt) {
      if (this.isUnlocking && this.unlockProgress < 1) {
        this.unlockProgress = Math.min(1, this.unlockProgress + dt * 1.8);
        if (this.unlockProgress >= 1) {
          this.isUnlocking = false;
        }
      }
    },
  };

  function loadKeysForLevel(level) {
    ROOM_MAP = LEVEL_MAPS[level] || LEVEL_MAPS[1];
    colorCycleInterval = LEVEL_CYCLE_INTERVALS[level] || LEVEL_CYCLE_INTERVALS[1];

    const layout = LEVEL_KEY_LAYOUTS[level] || LEVEL_KEY_LAYOUTS[1];
    state.collectedKeys.clear();
    state.hasKey = false;
    state.attemptsLeft = MAX_WRONG_ATTEMPTS;
    collectEffects.length = 0;
    vaultDoor.reset(14, 4);

    activeSwitches = (LEVEL_SWITCHES[level] || []).map((sw) => ({
      ...sw,
      active: false,
    }));

    activeKeys = layout.map((item) => {
      const def = KEY_DEFINITIONS[item.id];
      return {
        ...def,
        col: item.col,
        row: item.row,
        collected: false,
      };
    });

    requiredColor = activeKeys.length > 0 ? activeKeys[0].id : null;
    colorCycleTimer = colorCycleInterval;
  }

  function spawnKeyCollectEffect(col, row, color) {
    collectEffects.push({
      col: col + 0.5,
      row: row + 0.5,
      color,
      age: 0,
      duration: 0.6,
    });
  }

  function updateCollectEffects(dt) {
    for (let i = collectEffects.length - 1; i >= 0; i -= 1) {
      collectEffects[i].age += dt;
      if (collectEffects[i].age >= collectEffects[i].duration) {
        collectEffects.splice(i, 1);
      }
    }
  }

  function drawCollectEffects(m) {
    for (let i = 0; i < collectEffects.length; i += 1) {
      const fx = collectEffects[i];
      const progress = fx.age / fx.duration;
      const alpha = 1 - progress;
      const cx = m.originX + fx.col * m.tile;
      const cy = m.originY + fx.row * m.tile;
      const radius = m.tile * (0.25 + progress * 0.95);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = Math.max(1.5, 4 * alpha);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Rising sparkle burst
      for (let s = 0; s < 6; s += 1) {
        const angle = (Math.PI * 2 * s) / 6 + progress * 1.4;
        const px = cx + Math.cos(angle) * radius * 0.85;
        const py = cy + Math.sin(angle) * radius * 0.85 - progress * m.tile * 0.25;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.5, m.tile * 0.06 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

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

  function awardPoints(objectiveId, points) {
    if (state.awardedObjectives.has(objectiveId)) return false;
    state.awardedObjectives.add(objectiveId);
    state.score += points;
    updateHud(true);
    return true;
  }

  function updateHud(force = false) {
    const wholeSeconds = Math.max(0, Math.ceil(state.remainingSeconds));
    if (levelDisplay) levelDisplay.textContent = String(state.level);
    if (scoreDisplay) scoreDisplay.textContent = String(state.score);
    if (timerDisplay && (force || wholeSeconds !== state.lastDisplayedSecond)) {
      state.lastDisplayedSecond = wholeSeconds;
      timerDisplay.textContent = formatTime(wholeSeconds);
    }
    if (progressDisplay) {
      progressDisplay.textContent = `${state.collectedKeys.size}/${activeKeys.length}`;
    }
    if (resourcesDisplay) {
      if (state.level === 2) {
        resourcesDisplay.textContent = `${state.attemptsLeft}/${MAX_WRONG_ATTEMPTS}`;
      } else {
        resourcesDisplay.textContent = "∞";
      }
    }
    if (resourcesCard) {
      resourcesCard.classList.toggle("low", state.level === 2 && state.attemptsLeft <= 1);
    }
    keySlotElements.forEach((slot) => {
      const id = slot.getAttribute("data-key");
      slot.classList.toggle("collected", state.collectedKeys.has(id));
    });
    if (requiredColorDisplay) {
      if (state.hasKey || !requiredColor) {
        requiredColorDisplay.textContent = "OPEN";
        requiredColorDisplay.setAttribute("data-color", "open");
      } else {
        const def = KEY_DEFINITIONS[requiredColor];
        requiredColorDisplay.textContent = def ? def.label : "NONE";
        requiredColorDisplay.setAttribute("data-color", requiredColor);
      }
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

  // ------------------------------------------------------------------------
  // Puzzle Room Layout (16 x 9 virtual tile grid, scaled cleanly to canvas)
  // ------------------------------------------------------------------------
  const ROOM_COLS = 16;
  const ROOM_ROWS = 9;

  // 0 = floor, 1 = wall, 2 = pillar/block, 3 = player start, 4 = key pedestal, 5 = locked door
  const LEVEL_MAPS = {
    // Level 1: Beginner-friendly open vault
    1: [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1],
      [1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 1],
      [1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
    // Level 2: Tighter vault maze with central dividers
    2: [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1],
      [1, 0, 2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 1],
      [1, 0, 0, 0, 2, 0, 0, 0, 2, 0, 2, 0, 0, 0, 0, 1],
      [1, 0, 3, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 5, 1],
      [1, 0, 0, 0, 2, 0, 0, 0, 2, 0, 2, 0, 0, 0, 0, 1],
      [1, 0, 2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 2, 0, 1],
      [1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
  };

  let ROOM_MAP = LEVEL_MAPS[1];

  // Environmental switches (pressure plates) per level
  const LEVEL_SWITCHES = {
    1: [],
    2: [
      { id: "sw1", col: 3, row: 1, label: "SW1" },
      { id: "sw2", col: 3, row: 7, label: "SW2" },
    ],
  };
  let activeSwitches = [];

  // Decorative wall sconce lights in tile coordinates
  const WALL_LIGHTS = [
    { col: 3.5, row: 0.65, color: "#3b82f6" },
    { col: 8.5, row: 0.65, color: "#22d3ee" },
    { col: 12.5, row: 0.65, color: "#a855f7" },
    { col: 3.5, row: 8.35, color: "#a855f7" },
    { col: 8.5, row: 8.35, color: "#f5c451" },
    { col: 12.5, row: 8.35, color: "#3b82f6" },
  ];

  function getRoomMetrics() {
    const padding = 20;
    const availW = Math.max(100, state.width - padding * 2);
    const availH = Math.max(100, state.height - padding * 2);
    const tile = Math.floor(Math.min(availW / ROOM_COLS, availH / ROOM_ROWS));
    const roomW = tile * ROOM_COLS;
    const roomH = tile * ROOM_ROWS;
    const originX = Math.floor((state.width - roomW) / 2);
    const originY = Math.floor((state.height - roomH) / 2);
    return { tile, roomW, roomH, originX, originY };
  }

  function drawFloorTile(x, y, size, alt) {
    ctx.fillStyle = alt ? "#12182b" : "#0f1424";
    ctx.fillRect(x, y, size, size);

    // Inner beveled tile border
    ctx.strokeStyle = "rgba(148, 179, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);

    // Subtle top highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.02)";
    ctx.fillRect(x + 2, y + 2, size - 4, 2);
  }

  function drawWallBlock(x, y, size, isPillar) {
    // Outer stone body
    const grad = ctx.createLinearGradient(x, y, x, y + size);
    if (isPillar) {
      grad.addColorStop(0, "#27314f");
      grad.addColorStop(1, "#161c30");
    } else {
      grad.addColorStop(0, "#1f2740");
      grad.addColorStop(1, "#111626");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, size);

    // Inner metallic frame
    ctx.strokeStyle = isPillar ? "rgba(168, 85, 247, 0.28)" : "rgba(59, 130, 246, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);

    // Corner rivets for vault aesthetic
    const r = Math.max(1.5, size * 0.045);
    ctx.fillStyle = "rgba(245, 196, 81, 0.25)";
    const inset = size * 0.16;
    ctx.fillRect(x + inset - r, y + inset - r, r * 2, r * 2);
    ctx.fillRect(x + size - inset - r, y + inset - r, r * 2, r * 2);
    ctx.fillRect(x + inset - r, y + size - inset - r, r * 2, r * 2);
    ctx.fillRect(x + size - inset - r, y + size - inset - r, r * 2, r * 2);
  }

  function drawConduitLine(m) {
    // Energy line connecting the Color Key (col 8, row 4) to the Locked Door (col 14, row 4)
    const startX = m.originX + 8.5 * m.tile;
    const startY = m.originY + 4.5 * m.tile;
    const endX = m.originX + 14.5 * m.tile;
    const endY = m.originY + 4.5 * m.tile;

    const pulse = 0.45 + 0.25 * Math.sin(state.time * 2.6);

    ctx.save();
    ctx.strokeStyle = `rgba(34, 211, 238, ${pulse * 0.45})`;
    ctx.lineWidth = Math.max(4, m.tile * 0.12);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = `rgba(180, 245, 255, ${pulse})`;
    ctx.lineWidth = Math.max(1.5, m.tile * 0.035);
    ctx.setLineDash([m.tile * 0.18, m.tile * 0.12]);
    ctx.lineDashOffset = -state.time * 18;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayerStart(cx, cy, size) {
    const pulse = 0.85 + 0.15 * Math.sin(state.time * 2.2);
    const radius = size * 0.36;

    // Glow pad
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.45);
    glow.addColorStop(0, "rgba(59, 130, 246, 0.35)");
    glow.addColorStop(1, "rgba(59, 130, 246, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Outer rune ring
    ctx.strokeStyle = `rgba(59, 130, 246, ${0.75 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner player marker
    ctx.fillStyle = "#3b82f6";
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Label
    ctx.fillStyle = "rgba(191, 219, 254, 0.85)";
    ctx.font = `600 ${Math.max(9, Math.floor(size * 0.18))}px "Inter", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("START", cx, cy + size * 0.62);
  }

  function drawColorKeyItem(keyObj, m) {
    const cx = m.originX + (keyObj.col + 0.5) * m.tile;
    const cy = m.originY + (keyObj.row + 0.5) * m.tile;
    const size = m.tile;

    // Pedestal base
    ctx.fillStyle = "#1d2540";
    ctx.strokeStyle = keyObj.collected ? "rgba(148, 179, 255, 0.25)" : keyObj.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (keyObj.collected) {
      return;
    }

    const bob = Math.sin(state.time * 3 + keyObj.col) * (size * 0.05);
    const glowR = size * 0.58;
    const isTarget = !state.hasKey && requiredColor === keyObj.id;

    // Highlight ring on the currently required key
    if (isTarget) {
      const pulseR = size * (0.42 + 0.08 * Math.sin(state.time * 6));
      ctx.save();
      ctx.strokeStyle = keyObj.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Key glow
    const glow = ctx.createRadialGradient(cx, cy + bob, 2, cx, cy + bob, glowR);
    glow.addColorStop(0, keyObj.glow);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy + bob, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Geometric key icon
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.rotate(-Math.PI / 6);
    ctx.strokeStyle = keyObj.color;
    ctx.lineWidth = Math.max(2, size * 0.06);
    ctx.beginPath();
    ctx.arc(-size * 0.1, 0, size * 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size * 0.22, 0);
    ctx.moveTo(size * 0.14, 0);
    ctx.lineTo(size * 0.14, size * 0.08);
    ctx.moveTo(size * 0.2, 0);
    ctx.lineTo(size * 0.2, size * 0.06);
    ctx.stroke();
    ctx.restore();

    // Label
    ctx.fillStyle = keyObj.color;
    ctx.font = `700 ${Math.max(8, Math.floor(size * 0.15))}px "Inter", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(keyObj.label, cx, cy + size * 0.58);
  }

  function drawLockedDoor(x, y, size) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const unlocked = !vaultDoor.locked;
    const openOffset = vaultDoor.unlockProgress * (size * 0.44);

    // Ambient lock glow
    const glow = ctx.createRadialGradient(cx, cy, size * 0.1, cx, cy, size * 1.05);
    glow.addColorStop(0, unlocked ? "rgba(52, 211, 153, 0.48)" : "rgba(245, 196, 81, 0.35)");
    glow.addColorStop(0.6, unlocked ? "rgba(34, 211, 238, 0.2)" : "rgba(34, 211, 238, 0.12)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - size * 0.5, y - size * 0.5, size * 2, size * 2);

    // Dark portal interior revealed as the door slides open
    ctx.fillStyle = unlocked ? "#052e23" : "#111626";
    ctx.fillRect(x + 2, y + 2, size - 4, size - 4);

    if (unlocked && vaultDoor.unlockProgress > 0.15) {
      const portalGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.45);
      portalGlow.addColorStop(0, "rgba(52, 211, 153, 0.85)");
      portalGlow.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = portalGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated sliding double vault panels
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2, y + 2, size - 4, size - 4);
    ctx.clip();

    const halfW = (size - 4) / 2;
    ctx.fillStyle = unlocked ? "#0f2922" : "#1b2036";
    ctx.fillRect(x + 2 - openOffset, y + 2, halfW, size - 4);
    ctx.fillRect(cx + openOffset, y + 2, halfW, size - 4);

    // Seam line when closed
    if (vaultDoor.unlockProgress < 0.05) {
      ctx.strokeStyle = "#f5c451";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, y + 3);
      ctx.lineTo(cx, y + size - 3);
      ctx.stroke();

      // Keyhole icon while locked
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy - size * 0.05, size * 0.12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#22d3ee";
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.05, cy + size * 0.05);
      ctx.lineTo(cx + size * 0.05, cy + size * 0.05);
      ctx.lineTo(cx + size * 0.03, cy + size * 0.22);
      ctx.lineTo(cx - size * 0.03, cy + size * 0.22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Outer door frame
    ctx.strokeStyle = unlocked ? "#34d399" : "#f5c451";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x + 3, y + 3, size - 6, size - 6);

    // Label
    ctx.fillStyle = unlocked ? "rgba(167, 243, 208, 0.95)" : "rgba(253, 230, 138, 0.95)";
    ctx.font = `700 ${Math.max(9, Math.floor(size * 0.18))}px "Inter", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(unlocked ? "OPEN" : "LOCKED", cx, y - size * 0.18);
  }

  function drawWallLights(m) {
    const flicker = 0.88 + 0.12 * Math.sin(state.time * 3.1);
    for (let i = 0; i < WALL_LIGHTS.length; i += 1) {
      const light = WALL_LIGHTS[i];
      const lx = m.originX + light.col * m.tile;
      const ly = m.originY + light.row * m.tile;
      const r = m.tile * 1.4;

      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, r);
      glow.addColorStop(0, `${light.color}66`);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.save();
      ctx.globalAlpha = flicker;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();

      // Lamp core
      ctx.fillStyle = light.color;
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(3, m.tile * 0.09), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------------
  // Player Character (tile-space coordinates for clean scaling & collision)
  // ------------------------------------------------------------------------
  const PLAYER_START = { col: 2.5, row: 4.5 };

  const player = {
    col: PLAYER_START.col,
    row: PLAYER_START.row,
    vx: 0,
    vy: 0,
    speed: 4.2, // tiles per second (ready for movement)
    radius: 0.34, // in tile units (ready for collision detection)
    facing: "right",
    color: "#34d399", // distinct bright emerald-mint color
    idlePhase: 0,
    getBounds() {
      return {
        left: this.col - this.radius,
        right: this.col + this.radius,
        top: this.row - this.radius,
        bottom: this.row + this.radius,
      };
    },
    reset() {
      this.col = PLAYER_START.col;
      this.row = PLAYER_START.row;
      this.vx = 0;
      this.vy = 0;
      this.facing = "right";
      clampPlayerToRoom();
    },
  };

  function clampPlayerToRoom() {
    const minCol = 1 + player.radius;
    const maxCol = ROOM_COLS - 1 - player.radius;
    const minRow = 1 + player.radius;
    const maxRow = ROOM_ROWS - 1 - player.radius;

    player.col = Math.min(Math.max(player.col, minCol), maxCol);
    player.row = Math.min(Math.max(player.row, minRow), maxRow);
  }

  // ------------------------------------------------------------------------
  // Keyboard Input State
  // ------------------------------------------------------------------------
  const pressedKeys = new Set();

  // ------------------------------------------------------------------------
  // Reusable Rectangle (AABB) Collision System
  // ------------------------------------------------------------------------
  function rectsOverlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function getPlayerRect(col, row, radius = player.radius) {
    return {
      left: col - radius,
      right: col + radius,
      top: row - radius,
      bottom: row + radius,
    };
  }

  function getTileRect(col, row) {
    return {
      left: col,
      right: col + 1,
      top: row,
      bottom: row + 1,
    };
  }

  function isSolidTile(col, row) {
    if (row < 0 || row >= ROOM_ROWS || col < 0 || col >= ROOM_COLS) {
      return true;
    }
    const cell = ROOM_MAP[row][col];
    // 1 = outer wall, 2 = environmental pillar/block, 5 = vault door (solid while locked)
    if (cell === 1 || cell === 2) return true;
    if (cell === 5 && vaultDoor.locked) return true;
    return false;
  }

  function collidesWithSolid(col, row, radius) {
    const playerBox = getPlayerRect(col, row, radius);
    const minCol = Math.floor(playerBox.left);
    const maxCol = Math.floor(playerBox.right);
    const minRow = Math.floor(playerBox.top);
    const maxRow = Math.floor(playerBox.bottom);

    for (let r = minRow; r <= maxRow; r += 1) {
      for (let c = minCol; c <= maxCol; c += 1) {
        if (isSolidTile(c, r) && rectsOverlap(playerBox, getTileRect(c, r))) {
          return true;
        }
      }
    }
    return false;
  }

  function checkInteractiveCollisions() {
    const playerBox = getPlayerRect(player.col, player.row);
    let touchingWrongKey = null;

    // 1. Compare touched key color with requiredColor
    for (let i = 0; i < activeKeys.length; i += 1) {
      const keyObj = activeKeys[i];
      if (keyObj.collected) continue;

      const keyBox = getTileRect(keyObj.col, keyObj.row);
      if (!rectsOverlap(playerBox, keyBox)) continue;

      const isMatch = !requiredColor || keyObj.id === requiredColor;
      if (isMatch) {
        // Accept correct match (guarded against duplicate score rewards)
        keyObj.collected = true;
        state.collectedKeys.add(keyObj.id);
        awardPoints(`lvl${state.level}-key-${keyObj.id}`, 100);
        lastRejectedKeyId = null;
        rejectCooldown = 0;
        spawnKeyCollectEffect(keyObj.col, keyObj.row, keyObj.color);

        const done = state.collectedKeys.size === activeKeys.length;
        showFeedback(
          done ? "ALL KEYS COLLECTED — DOOR UNLOCKED!" : `${keyObj.label} MATCH! +100`,
          done ? "#34d399" : keyObj.color
        );

        advanceRequiredColor();
      } else {
        touchingWrongKey = keyObj;
      }
    }

    // 1b. Check environmental switches (Level 2)
    for (let i = 0; i < activeSwitches.length; i += 1) {
      const sw = activeSwitches[i];
      if (sw.active) continue;
      if (rectsOverlap(playerBox, getTileRect(sw.col, sw.row))) {
        sw.active = true;
        awardPoints(`lvl${state.level}-sw-${sw.id}`, 75);
        spawnKeyCollectEffect(sw.col, sw.row, "#a855f7");
        const keysDone = state.collectedKeys.size === activeKeys.length;
        if (keysDone && allSwitchesActive()) {
          vaultDoor.unlock();
          playTone(523.25, 880, 0.28, "triangle");
          showFeedback("ALL SWITCHES & KEYS READY — DOOR OPEN!", "#34d399", 1.8);
        } else {
          playTone(392, 587.33, 0.16, "sine");
          showFeedback(`${sw.label} ACTIVATED! +75`, "#c084fc", 1.2);
        }
        updateHud(true);
      }
    }

    // 2. Reject incorrect match once per cooldown (resource limit on mistakes in Level 2)
    if (touchingWrongKey && (lastRejectedKeyId !== touchingWrongKey.id || rejectCooldown <= 0)) {
      lastRejectedKeyId = touchingWrongKey.id;
      rejectCooldown = 1.1;
      const needed = requiredColor ? KEY_DEFINITIONS[requiredColor].label : "NEXT";
      if (state.level === 2) {
        state.attemptsLeft = Math.max(0, state.attemptsLeft - 1);
        if (state.attemptsLeft <= 0) {
          triggerGameOver("Out of attempts! The vault locked down.");
        } else if (state.attemptsLeft === 1) {
          showFeedback(`LOW ATTEMPTS! NEED ${needed}! (1 left)`, "#f5c451", 1.5);
        } else {
          showFeedback(`WRONG COLOR — NEED ${needed}! (${state.attemptsLeft} left)`, "#fb7185", 1.2);
        }
        updateHud(true);
      } else {
        showFeedback(`WRONG COLOR — NEED ${needed}!`, "#fb7185", 1.2);
      }
    }

    // 3. Check unlocked vault door interaction (prevent progression before all objectives complete)
    const objectiveComplete =
      activeKeys.length > 0 && state.collectedKeys.size === activeKeys.length && allSwitchesActive();
    if (!vaultDoor.locked && objectiveComplete && !state.roomCleared && !state.levelPaused) {
      const doorBox = getTileRect(vaultDoor.col, vaultDoor.row);
      if (rectsOverlap(playerBox, doorBox)) {
        awardPoints(`lvl${state.level}-door`, 250);
        if (state.level === 1) {
          state.level1Completed = true;
          state.levelPaused = true;
          showVictoryScreen(false);
        } else {
          state.roomCleared = true;
          showVictoryScreen(true);
        }
        updateHud(true);
      }
    }
  }

  function getMoveInput() {
    let dx = 0;
    let dy = 0;

    if (pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA")) dx -= 1;
    if (pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD")) dx += 1;
    if (pressedKeys.has("ArrowUp") || pressedKeys.has("KeyW")) dy -= 1;
    if (pressedKeys.has("ArrowDown") || pressedKeys.has("KeyS")) dy += 1;

    // Normalize diagonal movement so speed is always consistent
    const length = Math.hypot(dx, dy);
    if (length > 0) {
      dx /= length;
      dy /= length;
    }

    return { dx, dy };
  }

  function updatePlayer(dt) {
    player.idlePhase += dt * 3.2;

    const modalOpen = instructionsModal && !instructionsModal.classList.contains("hidden");
    if (state.screen !== "playing" || state.levelPaused || state.gameOver || state.roomCleared || modalOpen) {
      player.vx = 0;
      player.vy = 0;
      clampPlayerToRoom();
      return;
    }

    const { dx, dy } = getMoveInput();
    player.vx = dx * player.speed;
    player.vy = dy * player.speed;

    if (dx < 0) player.facing = "left";
    else if (dx > 0) player.facing = "right";

    // Axis-separated collision resolution for smooth wall sliding
    const nextCol = player.col + player.vx * dt;
    if (!collidesWithSolid(nextCol, player.row, player.radius)) {
      player.col = nextCol;
    }

    const nextRow = player.row + player.vy * dt;
    if (!collidesWithSolid(player.col, nextRow, player.radius)) {
      player.row = nextRow;
    }

    clampPlayerToRoom();
    checkInteractiveCollisions();
  }

  function drawPlayer(m) {
    const x = m.originX + player.col * m.tile;
    const y = m.originY + player.row * m.tile;
    const r = player.radius * m.tile;

    // Gentle idle breathing / bob animation
    const bob = Math.sin(player.idlePhase) * (r * 0.14);
    const pulse = 0.85 + 0.15 * Math.sin(player.idlePhase);

    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, r * 0.78, r * (0.88 - bob * 0.01), r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft outer glow aura
    const aura = ctx.createRadialGradient(0, bob, r * 0.2, 0, bob, r * 1.9);
    aura.addColorStop(0, "rgba(52, 211, 153, 0.32)");
    aura.addColorStop(1, "rgba(52, 211, 153, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, bob, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Player body (distinct emerald explorer sprite)
    const bodyGrad = ctx.createRadialGradient(-r * 0.25, bob - r * 0.35, r * 0.1, 0, bob, r);
    bodyGrad.addColorStop(0, "#a7f3d0");
    bodyGrad.addColorStop(0.55, player.color);
    bodyGrad.addColorStop(1, "#059669");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, bob, r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp rim outline
    ctx.strokeStyle = `rgba(236, 253, 245, ${0.85 * pulse})`;
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    ctx.stroke();

    // Visor / eyes oriented to player.facing
    const dir = player.facing === "left" ? -1 : 1;
    const visorX = dir * r * 0.22;
    const visorY = bob - r * 0.08;
    ctx.fillStyle = "#062019";
    ctx.beginPath();
    ctx.roundRect(visorX - r * 0.42, visorY - r * 0.2, r * 0.84, r * 0.4, r * 0.2);
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = "#fef08a";
    const eyeOffsetX = r * 0.18;
    ctx.beginPath();
    ctx.arc(visorX - eyeOffsetX, visorY, r * 0.09, 0, Math.PI * 2);
    ctx.arc(visorX + eyeOffsetX, visorY, r * 0.09, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Browser-supported Web Audio chime feedback (no external audio files needed)
  let audioCtx = null;
  function playTone(freqStart, freqEnd, duration = 0.18, type = "sine") {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, audioCtx.currentTime + duration);

      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors when autoplay is restricted
    }
  }

  function drawSwitchConduits(m) {
    if (activeSwitches.length === 0) return;
    const doorX = m.originX + (vaultDoor.col + 0.5) * m.tile;
    const doorY = m.originY + (vaultDoor.row + 0.5) * m.tile;

    for (let i = 0; i < activeSwitches.length; i += 1) {
      const sw = activeSwitches[i];
      const sx = m.originX + (sw.col + 0.5) * m.tile;
      const sy = m.originY + (sw.row + 0.5) * m.tile;

      ctx.save();
      ctx.strokeStyle = sw.active ? "rgba(52, 211, 153, 0.72)" : "rgba(168, 85, 247, 0.25)";
      ctx.lineWidth = sw.active ? 3 : 1.5;
      ctx.setLineDash(sw.active ? [8, 6] : [4, 8]);
      ctx.lineDashOffset = sw.active ? -state.time * 28 : 0;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(doorX, sy);
      ctx.lineTo(doorX, doorY);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEnvironmentalSwitches(m) {
    for (let i = 0; i < activeSwitches.length; i += 1) {
      const sw = activeSwitches[i];
      const cx = m.originX + (sw.col + 0.5) * m.tile;
      const cy = m.originY + (sw.row + 0.5) * m.tile;
      const r = m.tile * 0.34;

      ctx.save();
      ctx.fillStyle = sw.active ? "rgba(52, 211, 153, 0.25)" : "rgba(168, 85, 247, 0.2)";
      ctx.strokeStyle = sw.active ? "#34d399" : "#a855f7";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = sw.active ? "#a7f3d0" : "#e9d5ff";
      ctx.font = `700 ${Math.max(8, Math.floor(m.tile * 0.16))}px "Inter", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sw.active ? "ON" : sw.label, cx, cy);
      ctx.restore();
    }
  }

  function drawLevel2Objectives(m) {
    if (state.level !== 2 || state.screen !== "playing" || state.roomCleared) return;
    const swDone = activeSwitches.filter((s) => s.active).length;
    const text = vaultDoor.locked
      ? `LEVEL 2: Keys ${state.collectedKeys.size}/${activeKeys.length} • Switches ${swDone}/${activeSwitches.length} • Attempts ${state.attemptsLeft}`
      : "DOOR UNLOCKED — Enter the portal to beat COLOR VAULT!";
    const cx = m.originX + m.roomW / 2;
    const cy = m.originY + m.roomH - m.tile * 0.5;
    ctx.save();
    ctx.font = `600 ${Math.max(10, Math.floor(m.tile * 0.21))}px "Inter", sans-serif`;
    ctx.fillStyle = vaultDoor.locked ? "rgba(226, 232, 240, 0.9)" : "#6ee7b7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cx, cy);
    ctx.restore();
  }

  function drawLevel1Guidance(m) {
    if (state.level !== 1 || state.screen !== "playing" || state.roomCleared) {
      return;
    }

    // 1. Subtle dashed guide line from player to current target (required key or open door)
    let targetCol = vaultDoor.col + 0.5;
    let targetRow = vaultDoor.row + 0.5;
    let guideColor = "rgba(52, 211, 153, 0.55)";
    let hintText = "Step into the OPEN door to complete Level 1 →";

    if (vaultDoor.locked && requiredColor) {
      const targetKey = activeKeys.find((k) => k.id === requiredColor && !k.collected);
      if (targetKey) {
        targetCol = targetKey.col + 0.5;
        targetRow = targetKey.row + 0.5;
        guideColor = targetKey.glow;
        hintText = `LEVEL 1: Move to the pulsing ${targetKey.label} key (WASD / Arrows)`;
      }
    }

    const px = m.originX + player.col * m.tile;
    const py = m.originY + player.row * m.tile;
    const tx = m.originX + targetCol * m.tile;
    const ty = m.originY + targetRow * m.tile;

    ctx.save();
    ctx.strokeStyle = guideColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = -state.time * 24;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();

    // 2. Clear beginner instruction strip at the bottom inside the vault
    const cx = m.originX + m.roomW / 2;
    const cy = m.originY + m.roomH - m.tile * 0.5;
    ctx.save();
    ctx.font = `600 ${Math.max(10, Math.floor(m.tile * 0.22))}px "Inter", sans-serif`;
    ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(hintText, cx, cy);
    ctx.restore();
  }

  function renderPuzzleRoom() {
    const m = getRoomMetrics();

    // Soft outer shadow around the vault room
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(m.originX - 8, m.originY - 8, m.roomW + 16, m.roomH + 16);
    ctx.restore();

    // 1. Floor tiles & walls
    for (let row = 0; row < ROOM_ROWS; row += 1) {
      for (let col = 0; col < ROOM_COLS; col += 1) {
        const cell = ROOM_MAP[row][col];
        const x = m.originX + col * m.tile;
        const y = m.originY + row * m.tile;

        if (cell === 1) {
          drawWallBlock(x, y, m.tile, false);
        } else {
          drawFloorTile(x, y, m.tile, (row + col) % 2 === 0);
          if (cell === 2) {
            drawWallBlock(x, y, m.tile, true);
          }
        }
      }
    }

    // 2. Puzzle conduit line (connects key pedestal to locked door)
    drawConduitLine(m);

    // 3. Key interactive/landmark objects
    for (let row = 0; row < ROOM_ROWS; row += 1) {
      for (let col = 0; col < ROOM_COLS; col += 1) {
        const cell = ROOM_MAP[row][col];
        const x = m.originX + col * m.tile;
        const y = m.originY + row * m.tile;
        const cx = x + m.tile / 2;
        const cy = y + m.tile / 2;

        if (cell === 3) drawPlayerStart(cx, cy, m.tile);
        if (cell === 5) drawLockedDoor(x, y, m.tile);
      }
    }

    // 3b. Environmental switches, conduits, reusable 4-color keys & collection animations
    drawSwitchConduits(m);
    drawEnvironmentalSwitches(m);
    for (let i = 0; i < activeKeys.length; i += 1) {
      drawColorKeyItem(activeKeys[i], m);
    }
    drawLevel1Guidance(m);
    drawLevel2Objectives(m);
    drawCollectEffects(m);

    // 4. Player character
    drawPlayer(m);

    // 5. Decorative vault wall lights
    drawWallLights(m);

    // 6. Color-matching feedback banner
    drawFeedback(m);
  }

  function renderScene() {
    renderPuzzleRoom();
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
    updateCollectEffects(dt);
    updateFeedback(dt);
    vaultDoor.update(dt);
    updateColorCycle(dt);
    updatePlayer(dt);

    // Countdown timer: runs only while playing and stops on victory, pause, or lose
    if (state.screen === "playing" && !state.levelPaused && !state.roomCleared && !state.gameOver) {
      state.remainingSeconds = Math.max(0, state.remainingSeconds - dt);
      if (state.remainingSeconds <= 0) {
        triggerGameOver("Time ran out before the vault opened!");
      }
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
  function showVictoryScreen(isFinal) {
    if (!victoryScreen) return;
    if (victoryTitle) {
      victoryTitle.textContent = isFinal ? "FINAL VICTORY!" : "LEVEL 1 COMPLETE";
    }
    if (victoryMessage) {
      victoryMessage.textContent = isFinal
        ? "You conquered both vaults and mastered the Color Vault!"
        : "Great job! Ready for the harder Level 2 vault with switches and an attempts limit?";
    }
    if (victoryScore) {
      victoryScore.textContent = String(state.score);
    }
    if (victoryContinueButton) {
      victoryContinueButton.style.display = isFinal ? "none" : "inline-block";
    }
    victoryScreen.classList.remove("hidden");
    victoryScreen.setAttribute("aria-hidden", "false");
    playTone(523.25, 1046.5, 0.35, "triangle");
  }

  function hideVictoryScreen() {
    if (!victoryScreen) return;
    victoryScreen.classList.add("hidden");
    victoryScreen.setAttribute("aria-hidden", "true");
  }

  function triggerGameOver(reason) {
    if (state.gameOver || state.roomCleared) return; // prevent multiple game over screens
    state.gameOver = true;
    state.levelPaused = true;
    player.vx = 0;
    player.vy = 0;
    pressedKeys.clear();

    if (gameoverMessage) gameoverMessage.textContent = reason;
    if (gameoverLevel) gameoverLevel.textContent = String(state.level);
    if (gameoverScore) gameoverScore.textContent = String(state.score);
    if (gameoverScreen) {
      gameoverScreen.classList.remove("hidden");
      gameoverScreen.setAttribute("aria-hidden", "false");
    }
    playTone(220, 110, 0.35, "sawtooth");
    updateHud(true);
  }

  function hideGameOverScreen() {
    if (!gameoverScreen) return;
    gameoverScreen.classList.add("hidden");
    gameoverScreen.setAttribute("aria-hidden", "true");
  }

  function continueToLevel2() {
    hideVictoryScreen();
    state.levelPaused = false;
    state.level = 2;
    loadKeysForLevel(2);
    resetTimerForLevel(2);
    player.reset();
    showFeedback("LEVEL 2 — NEW VAULT!", "#34d399", 2.0);
    updateHud(true);
    render();
  }
  function handlePlay() {
    hideVictoryScreen();
    hideGameOverScreen();
    pressedKeys.clear();
    state.screen = "playing";
    titleScreen.classList.add("hidden");
    updateHud(true);
    render();
  }

  function handleRestart() {
    hideVictoryScreen();
    hideGameOverScreen();
    pressedKeys.clear();
    lastRejectedKeyId = null;
    rejectCooldown = 0;
    state.level = 1;
    state.score = 0;
    state.awardedObjectives.clear();
    state.level1Completed = false;
    state.levelPaused = false;
    state.roomCleared = false;
    state.gameOver = false;
    state.screen = "playing";
    feedback.timer = 0;
    feedback.text = "";
    resetTimerForLevel(1);
    loadKeysForLevel(1);
    player.reset();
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
    victoryContinueButton?.addEventListener("click", continueToLevel2);
    victoryRestartButton?.addEventListener("click", handleRestart);
    gameoverRestartButton?.addEventListener("click", handleRestart);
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
        return;
      }

      if (
        event.code === "ArrowUp" ||
        event.code === "ArrowDown" ||
        event.code === "ArrowLeft" ||
        event.code === "ArrowRight" ||
        event.code === "KeyW" ||
        event.code === "KeyA" ||
        event.code === "KeyS" ||
        event.code === "KeyD"
      ) {
        event.preventDefault();
        pressedKeys.add(event.code);
      }
    });

    window.addEventListener("keyup", (event) => {
      pressedKeys.delete(event.code);
    });

    window.addEventListener("blur", () => {
      pressedKeys.clear();
    });

    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  function init() {
    loadKeysForLevel(state.level);
    bindEvents();
    updateHud(true);
    resizeCanvas();
    startLoop();
  }

  init();
})();
