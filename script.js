"use strict";

const canvas = document.querySelector("#game-canvas");
const worldCanvas = document.querySelector("#world-canvas");
const puzzleContext = canvas.getContext("2d");
const worldContext = worldCanvas.getContext("2d");
let context = puzzleContext;
const statusMessage = document.querySelector("#game-status");
const newBoardButton = document.querySelector("#new-board-button");
const targetSequenceElement = document.querySelector("#target-sequence");
const lockButton = document.querySelector("#lock-button");
const keyButton = document.querySelector("#key-button");
const keyButtonLabel = document.querySelector("#key-button-label");
const keyHud = document.querySelector("#key-hud");
const keyColorName = document.querySelector("#key-color-name");
const keyColorSwatch = document.querySelector("#key-color-swatch");
const changeKeyColorButton = document.querySelector("#change-key-color-button");
const controlModeButton = document.querySelector("#control-mode-button");
const controlModeLabel = document.querySelector("#control-mode-label");
const playerInteractionButton = document.querySelector("#player-interaction-button");
const levelIndicator = document.querySelector("#level-indicator");
const puzzleInstruction = document.querySelector("#puzzle-instruction");
const levelGuide = document.querySelector("#level-guide");
const runHud = document.querySelector(".run-hud");
const timerValue = document.querySelector("#timer-value");
const scoreValue = document.querySelector("#score-value");
const switchResourceHud = document.querySelector("#switch-resource-hud");
const switchChargeValue = document.querySelector("#switch-charge-value");
const gamePlayArea = document.querySelector(".game-play-area");
const boardFrame = document.querySelector(".board-frame");
const levelTransition = document.querySelector("#level-transition");
const levelTransitionTitle = levelTransition.querySelector(".level-transition-title");
const levelTransitionMessage = document.querySelector("#level-transition-message");
const playAgainButton = document.querySelector("#play-again-button");
const runExpiredOverlay = document.querySelector("#run-expired-overlay");
const runExpiredTitle = document.querySelector("#run-expired-title");
const retryLevelButton = document.querySelector("#retry-level-button");
const touchControls = document.querySelector("#touch-controls");
const touchControlHelp = document.querySelector("#touch-control-help");
const touchMovementButtons = Array.from(document.querySelectorAll(".touch-move-button"));
const magnetStrengthSlider = document.querySelector("#magnet-strength-slider");
const magnetStrengthValue = document.querySelector("#magnet-strength-value");

const BOARD_SIZE = 5;
const COLORS = ["#c9f36b", "#f2a65a", "#8c7cf0", "#55c7c1", "#ef7187"];
const COLOR_NAMES = ["lime", "orange", "violet", "teal", "pink"];
const LEVELS = [
  {
    number: 1,
    name: "Entry Vault",
    doorSide: "left",
    keySide: "right",
    objective: "Match these colors in order to earn the key.",
    palette: {
      wallTop: "#354050",
      wallMiddle: "#252d3b",
      wallBottom: "#171e29",
      glow: "rgba(111, 130, 165, 0.22)",
      floorTop: "#303949",
      floorBottom: "#1c2430"
    },
    magneticSurfaces: [{ x: 0.06, y: 0.87 }, { x: 0.94, y: 0.87 }],
    obstacles: []
  },
  {
    number: 2,
    name: "Magnetic Foundry",
    doorSide: "right",
    keySide: "left",
    objective: "Match the sequence, collect its key, then activate both switches (2 charges) to open the route.",
    palette: {
      wallTop: "#45415f",
      wallMiddle: "#302d49",
      wallBottom: "#1b2034",
      glow: "rgba(132, 112, 208, 0.27)",
      floorTop: "#3d3c59",
      floorBottom: "#20263b"
    },
    magneticSurfaces: [{ x: 0.13, y: 0.87 }, { x: 0.88, y: 0.87 }],
    switches: [
      { id: "west-relay", label: "WEST RELAY", x: 0.2, y: 0.56 },
      { id: "east-relay", label: "EAST RELAY", x: 0.46, y: 0.56 }
    ],
    obstacles: [
      { id: "west-gate", switchId: "west-relay", x: 0.32, y: 0, width: 0.065, height: 1 },
      { id: "east-gate", switchId: "east-relay", x: 0.61, y: 0, width: 0.065, height: 1 }
    ]
  }
];
const KEY_COLORS = [
  { name: "red", hex: "#ef5260" },
  { name: "blue", hex: "#5da9ff" },
  { name: "green", hex: "#63d58a" },
  { name: "yellow", hex: "#ffd166" }
];
const DOOR_COLOR_BY_SEQUENCE_COLOR = {
  lime: "green",
  orange: "yellow",
  red: "red",
  violet: "blue",
  teal: "yellow",
  pink: "red"
};
const CELL_GAP = 12;
const PLAYER_RADIUS = 11;
const KEY_PICKUP_RADIUS = 13;
const WORLD_KEY_SCALE = 0.68;
const SWITCH_HIT_RADIUS = 20;
const SWITCH_INTERACTION_RADIUS = 38;
const KEY_FEEDBACK_DURATION = 520;
const MAGNET_RANGE = 120;
const PLAYER_ACCELERATION = 760;
const MAGNET_ACCELERATION = 680;
const PLAYER_MAX_SPEED = 220;
const LEVEL_TIME_LIMIT_SECONDS = 120;
const TIME_BONUS_POINTS_PER_SECOND = 5;
const LEVEL_TWO_SWITCH_CHARGE_CAP = 2;
const LEVEL_SCORE = { sequence: 100, key: 100, switch: 50, unlock: 200 };

let board = [];
let targetSequence = [];
let selectedTileIndices = [];
let selectedColorSequence = [];
let activeTileIndex = 0;
let hoveredTileIndex = -1;
let errorTileIndex = -1;
let errorTimeoutId = 0;
let resetTimeoutId = 0;
let animationFrameId = 0;
let keyFeedbackFrameId = 0;
let keySpawned = false;
let keyAvailable = false;
let activeKeyColorIndex = 0;
let requiredDoorColor = KEY_COLORS[0];
let keyFeedback = null;
let doorOpenProgress = 0;
let doorIsOpening = false;
let levelComplete = false;
let controlMode = "puzzle";
let magnetStrength = Number(magnetStrengthSlider.value) / 100;
let player = { x: 0, y: 0, vx: 0, vy: 0 };
let playerInitialized = false;
let playerWorldWidth = 0;
let playerWorldHeight = 0;
let playerAnimationFrameId = 0;
let lastPlayerFrameTime = 0;
let playerNearDoorway = false;
const movementKeys = new Set();
const touchMovementPointers = new Map();
let lastTileClickIndex = -1;
let lastTileClickTime = 0;
let currentLevelIndex = 0;
let transitionStarted = false;
let transitionTimerId = 0;
let levelTimeRemainingMs = LEVEL_TIME_LIMIT_SECONDS * 1000;
let levelTimerDeadline = 0;
let levelTimerIntervalId = 0;
let levelTimerStarted = false;
let runExpired = false;
let score = 0;
let switchChargesRemaining = LEVEL_TWO_SWITCH_CHARGE_CAP;
const activatedSwitchIds = new Set();
const awardedObjectives = new Set();

function roundedRect(x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const otherIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[otherIndex]] = [shuffled[otherIndex], shuffled[index]];
  }
  return shuffled;
}

function setStatus(message, state = "") {
  statusMessage.textContent = message;
  statusMessage.dataset.state = state;
}

function formatTime(milliseconds) {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateRunHud() {
  const formattedTime = formatTime(levelTimeRemainingMs);
  if (timerValue.textContent !== formattedTime) {
    timerValue.textContent = formattedTime;
  }
  timerValue.classList.toggle("is-low", levelTimeRemainingMs > 0 && levelTimeRemainingMs <= 15000);
  const formattedScore = String(score);
  if (scoreValue.textContent !== formattedScore) {
    scoreValue.textContent = formattedScore;
  }
}

function awardPoints(points, objective) {
  const objectiveKey = `${currentLevelIndex}:${objective}`;
  if (runExpired || awardedObjectives.has(objectiveKey)) {
    return 0;
  }
  awardedObjectives.add(objectiveKey);
  score += points;
  updateRunHud();
  return points;
}

function pointsText(points) {
  return points > 0 ? ` +${points} points.` : "";
}

function calculateTimeBonus(remainingMilliseconds) {
  const boundedMilliseconds = Math.min(
    LEVEL_TIME_LIMIT_SECONDS * 1000,
    Math.max(0, remainingMilliseconds)
  );
  return Math.floor((boundedMilliseconds * TIME_BONUS_POINTS_PER_SECOND) / 1000);
}

function updateLevelTimer() {
  if (!levelTimerDeadline) {
    return;
  }
  levelTimeRemainingMs = Math.max(0, levelTimerDeadline - Date.now());
  updateRunHud();
  if (levelTimeRemainingMs === 0) {
    expireCurrentLevel();
  }
}

function startLevelCountdown() {
  if (document.hidden || runExpired || levelComplete || transitionStarted || levelTimerDeadline) {
    return;
  }
  levelTimerDeadline = Date.now() + levelTimeRemainingMs;
  levelTimerIntervalId = window.setInterval(updateLevelTimer, 250);
  updateLevelTimer();
}

function startLevelTimer() {
  if (runExpired || levelTimerStarted) {
    return;
  }
  levelTimerStarted = true;
  startLevelCountdown();
}

function stopLevelTimer() {
  if (levelTimerDeadline) {
    levelTimeRemainingMs = Math.max(0, levelTimerDeadline - Date.now());
  }
  levelTimerDeadline = 0;
  window.clearInterval(levelTimerIntervalId);
  levelTimerIntervalId = 0;
  updateRunHud();
}

function pauseLevelTimer() {
  if (!levelTimerDeadline) {
    return;
  }
  stopLevelTimer();
  if (levelTimeRemainingMs === 0) {
    expireCurrentLevel();
  }
}

function resumeLevelTimer() {
  if (levelTimerStarted && !runExpired && !levelComplete && !transitionStarted) {
    startLevelCountdown();
  }
}

function expireCurrentLevel() {
  if (runExpired || transitionStarted) {
    return;
  }
  levelTimeRemainingMs = 0;
  stopLevelTimer();
  runExpired = true;
  window.clearTimeout(resetTimeoutId);
  window.clearTimeout(errorTimeoutId);
  window.cancelAnimationFrame(animationFrameId);
  window.cancelAnimationFrame(keyFeedbackFrameId);
  window.cancelAnimationFrame(playerAnimationFrameId);
  animationFrameId = 0;
  keyFeedbackFrameId = 0;
  playerAnimationFrameId = 0;
  keyFeedback = null;
  doorIsOpening = false;
  doorOpenProgress = 0;
  player.vx = 0;
  player.vy = 0;
  clearMovementInputs();
  runExpiredTitle.textContent = "GAME OVER";
  runExpiredOverlay.hidden = false;
  document.querySelector("#run-expired-message").textContent =
    `You scored ${score} points. Retry Level ${getCurrentLevel().number} to try again.`;
  retryLevelButton.textContent = `Retry Level ${getCurrentLevel().number}`;
  levelGuide.textContent = `Time is up. Retry Level ${getCurrentLevel().number} to try again.`;
  setStatus(`Time's up! Retry Level ${getCurrentLevel().number} to play again.`, "error");
  updateTransitionControls();
  drawBoard();
  retryLevelButton.focus();
}

function getCurrentLevel() {
  const level = LEVELS[currentLevelIndex];
  if (!level) {
    throw new Error(`Unknown level index: ${currentLevelIndex}`);
  }
  return level;
}

function getKeyColor(name) {
  const keyColor = KEY_COLORS.find((color) => color.name === name);
  if (!keyColor) {
    throw new Error(`Unknown key color: ${name}`);
  }
  return keyColor;
}

function getRequiredDoorColor(sequenceColor) {
  const sequenceColorName = COLOR_NAMES[COLORS.indexOf(sequenceColor)];
  const keyColorName = DOOR_COLOR_BY_SEQUENCE_COLOR[sequenceColorName];
  if (!keyColorName) {
    throw new Error(`No door color mapping for sequence color: ${sequenceColorName}`);
  }
  return getKeyColor(keyColorName);
}

function getActiveKeyColor() {
  return KEY_COLORS[activeKeyColorIndex];
}

function isMovementKeyPressed(...keys) {
  for (const key of keys) {
    if (movementKeys.has(key)) {
      return true;
    }
    for (const pointerKey of touchMovementPointers.values()) {
      if (pointerKey === key) {
        return true;
      }
    }
  }
  return false;
}

function hasMovementInput() {
  return movementKeys.size > 0 || touchMovementPointers.size > 0;
}

function clearMovementInputs() {
  movementKeys.clear();
  touchMovementPointers.clear();
}

function updateTouchControlsEnabled() {
  const enabled = controlMode === "player" && !transitionStarted && !runExpired;
  touchControls.setAttribute("aria-disabled", String(!enabled));
  touchMovementButtons.forEach((button) => {
    button.disabled = !enabled;
  });
  touchControlHelp.textContent = enabled
    ? currentLevelIndex === 1
      ? "Hold an arrow to move. Use ACTIVATE SWITCH nearby, or press E."
      : "Hold an arrow button to move. Release it to stop."
    : "Switch to Player Mode to use touch movement.";
  updateWorldCanvasLabel();
}

function updateWorldCanvasLabel() {
  const playerMode = controlMode === "player";
  const switchInteractionHint = currentLevelIndex === 1
    ? playerMode
      ? " Use the ACTIVATE SWITCH button near a Foundry relay, or press E."
      : " Switch to player mode to activate nearby Foundry switches."
    : "";
  worldCanvas.setAttribute(
    "aria-label",
    playerMode
      ? `Vault room. Move with the arrow keys, WASD, or touch controls. Approach the key to collect it and the door to unlock it.${switchInteractionHint}`
      : `Vault room. Tap the door to check its lock. Switch to player mode to move and collect the key.${switchInteractionHint}`
  );
}

function getPlayerInteractionTarget() {
  if (controlMode !== "player" ||
    !playerInitialized ||
    transitionStarted ||
    runExpired ||
    doorIsOpening ||
    doorOpenProgress >= 1) {
    return null;
  }
  if (currentLevelIndex === 1) {
    const nearbySwitch = getNearestSwitchInteraction();
    if (nearbySwitch && !activatedSwitchIds.has(nearbySwitch.levelSwitch.id)) {
      return { type: "switch", switchId: nearbySwitch.levelSwitch.id };
    }
  }
  if (isPlayerNearDoorway(playerWorldWidth, playerWorldHeight)) {
    return { type: "door" };
  }
  return null;
}

function updatePlayerInteractionButton() {
  const target = getPlayerInteractionTarget();
  const shouldShow = Boolean(target);
  if (playerInteractionButton.hidden === shouldShow) {
    playerInteractionButton.hidden = !shouldShow;
  }
  const label = target && target.type === "switch" ? "ACTIVATE SWITCH" : "UNLOCK DOOR";
  if (shouldShow && playerInteractionButton.textContent.trim() !== label) {
    playerInteractionButton.textContent = label;
  }
}

function updateKeyHud() {
  const activeColor = getActiveKeyColor();
  keyHud.hidden = !keyAvailable;
  keyColorName.textContent = activeColor.name;
  keyColorSwatch.style.backgroundColor = activeColor.hex;
  keyColorSwatch.style.color = activeColor.hex;
  const buttonLabel = keyAvailable
    ? `Use ${activeColor.name} key`
    : keySpawned
      ? controlMode === "player"
        ? "Collect the key"
        : "Switch to Player Mode to collect the key"
      : "Use key";
  keyButtonLabel.textContent = keyAvailable
    ? `Use ${activeColor.name} key`
    : keySpawned
      ? "Collect key"
      : "Use key";
  keyButton.setAttribute("aria-label", buttonLabel);
  keyButton.disabled = transitionStarted || runExpired ||
    ((!keySpawned && !keyAvailable) || doorIsOpening || doorOpenProgress >= 1);
  changeKeyColorButton.disabled = transitionStarted || runExpired ||
    (!keyAvailable || doorIsOpening || doorOpenProgress >= 1);
  updatePlayerInteractionButton();
}

function renderTargetSequence() {
  targetSequenceElement.replaceChildren();
  targetSequence.forEach((color, index) => {
    const swatch = document.createElement("span");
    swatch.className = "target-swatch";
    swatch.style.backgroundColor = color;
    swatch.setAttribute("role", "img");
    swatch.setAttribute("aria-label", `${index + 1}: ${COLOR_NAMES[COLORS.indexOf(color)]}`);
    targetSequenceElement.append(swatch);
  });
  targetSequenceElement.setAttribute(
    "aria-label",
    `Target color sequence: ${targetSequence.map((color) => COLOR_NAMES[COLORS.indexOf(color)]).join(", ")}`
  );
}

function getMagneticSurfaces(width, height) {
  return getCurrentLevel().magneticSurfaces.map((surface) => ({
    x: width * surface.x,
    y: height * surface.y
  }));
}

function getLevelObstacles(width, height) {
  return (getCurrentLevel().obstacles || [])
    .filter((obstacle) => !obstacle.switchId || !activatedSwitchIds.has(obstacle.switchId))
    .map((obstacle) => ({
      x: width * obstacle.x,
      y: height * obstacle.y,
      width: width * obstacle.width,
      height: height * obstacle.height
    }));
}

function getLevelSwitches(width, height) {
  return (getCurrentLevel().switches || []).map((levelSwitch) => ({
    ...levelSwitch,
    x: width * levelSwitch.x,
    y: height * levelSwitch.y
  }));
}

function getSwitchAtPoint(point) {
  return getLevelSwitches(point.width, point.height).find((levelSwitch) =>
    Math.hypot(point.x - levelSwitch.x, point.y - levelSwitch.y) <= SWITCH_HIT_RADIUS
  );
}

function areAllLevelSwitchesActive() {
  const switches = getCurrentLevel().switches || [];
  return switches.length > 0 && switches.every((levelSwitch) => activatedSwitchIds.has(levelSwitch.id));
}

function updateSwitchHud() {
  const isLevelTwo = currentLevelIndex === 1;
  switchResourceHud.hidden = !isLevelTwo;
  runHud.classList.toggle("has-switch-resource", isLevelTwo);
  runHud.setAttribute(
    "aria-label",
    isLevelTwo
      ? "Level 2 timer, score, and switch charges"
      : "Level 1 timer and score"
  );
  switchChargeValue.textContent = `${switchChargesRemaining}/${LEVEL_TWO_SWITCH_CHARGE_CAP}`;
  switchResourceHud.classList.toggle("is-depleted", switchChargesRemaining === 0);
}

function resetLevelSwitches() {
  activatedSwitchIds.clear();
  switchChargesRemaining = LEVEL_TWO_SWITCH_CHARGE_CAP;
  updateSwitchHud();
}

function activateEnvironmentalSwitch(switchId) {
  if (currentLevelIndex !== 1) {
    return;
  }
  const levelSwitch = (getCurrentLevel().switches || [])
    .find((candidate) => candidate.id === switchId);
  if (!levelSwitch) {
    throw new Error(`Unknown Level 2 switch: ${switchId}`);
  }
  if (switchChargesRemaining <= 0) {
    setStatus(activatedSwitchIds.has(levelSwitch.id)
      ? `No switch charges remain. ${levelSwitch.label} is already active; no charge was used.`
      : "No switch charges remain. Start a new Level 2 board to restore them.",
    "error");
    return;
  }
  if (activatedSwitchIds.has(levelSwitch.id)) {
    setStatus(`${levelSwitch.label} is already active. No charge was used.`);
    return;
  }
  if (controlMode !== "player") {
    setStatus("Switch to Player Mode before activating Foundry switches.");
    return;
  }
  const bounds = worldCanvas.getBoundingClientRect();
  const switchX = bounds.width * levelSwitch.x;
  const switchY = bounds.height * levelSwitch.y;
  if (Math.hypot(player.x - switchX, player.y - switchY) > SWITCH_INTERACTION_RADIUS) {
    setStatus(`Move close to the ${levelSwitch.label.toLowerCase()} to activate it.`);
    return;
  }

  activatedSwitchIds.add(levelSwitch.id);
  switchChargesRemaining -= 1;
  const pointsEarned = awardPoints(LEVEL_SCORE.switch, `switch:${levelSwitch.id}`);
  updateSwitchHud();
  updateLevelGuide();
  setStatus(switchChargesRemaining === 0
    ? `${levelSwitch.label} activated.${pointsText(pointsEarned)} Its barrier is open. No charges remain; both routes are clear.`
    : `${levelSwitch.label} activated.${pointsText(pointsEarned)} Its barrier is open. ${switchChargesRemaining} switch charge remains.`,
  "success");
  drawBoard();
}

function getNearbySwitchCandidates() {
  return getLevelSwitches(playerWorldWidth, playerWorldHeight)
    .map((levelSwitch) => ({
      levelSwitch,
      distance: Math.hypot(player.x - levelSwitch.x, player.y - levelSwitch.y)
    }))
    .filter((candidate) => candidate.distance <= SWITCH_INTERACTION_RADIUS)
    .sort((first, second) => first.distance - second.distance);
}

function getNearestSwitchInteraction() {
  const nearbySwitches = getNearbySwitchCandidates();
  return nearbySwitches.find((candidate) =>
    !activatedSwitchIds.has(candidate.levelSwitch.id)
  ) || nearbySwitches[0] || null;
}

function activateNearestSwitch() {
  if (currentLevelIndex !== 1) {
    return;
  }
  if (controlMode !== "player") {
    setStatus("Switch to Player Mode before activating Foundry switches.");
    return;
  }
  const nearest = getNearestSwitchInteraction();
  if (!nearest) {
    setStatus("Move close to a Foundry switch, then press E or tap it.");
    return;
  }
  activateEnvironmentalSwitch(nearest.levelSwitch.id);
}

function drawLevelObstacles(width, height) {
  getLevelObstacles(width, height).forEach((obstacle) => {
    const { x, y, width: obstacleWidth, height: obstacleHeight } = obstacle;
    context.save();
    context.shadowColor = "rgba(4, 7, 14, 0.62)";
    context.shadowBlur = 12;
    context.shadowOffsetY = 5;
    const obstacleGradient = context.createLinearGradient(x, y, x + obstacleWidth, y + obstacleHeight);
    obstacleGradient.addColorStop(0, "#70748f");
    obstacleGradient.addColorStop(0.5, "#4c516e");
    obstacleGradient.addColorStop(1, "#30364e");
    context.fillStyle = obstacleGradient;
    roundedRect(x, y, obstacleWidth, obstacleHeight, 8);
    context.fill();
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;
    context.strokeStyle = "rgba(214, 218, 243, 0.65)";
    context.lineWidth = 1.5;
    roundedRect(x + 3, y + 3, obstacleWidth - 6, obstacleHeight - 6, 6);
    context.stroke();
    context.strokeStyle = "rgba(24, 28, 45, 0.72)";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + 9, y + 9);
    context.lineTo(x + obstacleWidth - 9, y + obstacleHeight - 9);
    context.moveTo(x + obstacleWidth - 9, y + 9);
    context.lineTo(x + 9, y + obstacleHeight - 9);
    context.stroke();
    context.restore();
  });
}

function drawMagneticSurfaces(width, height) {
  getMagneticSurfaces(width, height).forEach(({ x, y }) => {
    context.save();
    context.shadowColor = "#55c7c1";
    context.shadowBlur = 12;
    context.fillStyle = "rgba(18, 30, 39, 0.94)";
    roundedRect(x - 15, y - 11, 30, 22, 6);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "rgba(85, 199, 193, 0.72)";
    context.lineWidth = 1;
    roundedRect(x - 15, y - 11, 30, 22, 6);
    context.stroke();
    context.strokeStyle = "#55c7c1";
    context.lineWidth = 3;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(x - 6, y - 4);
    context.lineTo(x - 6, y + 3);
    context.quadraticCurveTo(x, y + 11, x + 6, y + 3);
    context.lineTo(x + 6, y - 4);
    context.stroke();
    context.fillStyle = "#ef7187";
    context.fillRect(x - 9, y - 7, 6, 3);
    context.fillStyle = "#55c7c1";
    context.fillRect(x + 3, y - 7, 6, 3);
    context.restore();
  });
}

function drawEnvironmentalSwitches(width, height) {
  const switches = getLevelSwitches(width, height);
  switches.forEach((levelSwitch, index) => {
    const isActive = activatedSwitchIds.has(levelSwitch.id);
    const color = isActive ? "#c9f36b" : "#ffd166";
    const radius = Math.max(12, Math.min(16, width * 0.055));
    context.save();
    context.shadowColor = color;
    context.shadowBlur = 12;
    context.fillStyle = "rgba(12, 18, 27, 0.96)";
    context.beginPath();
    context.arc(levelSwitch.x, levelSwitch.y, radius, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = color;
    context.font = `700 ${Math.max(9, radius * 0.9)}px "DM Sans", sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(isActive ? "ON" : `S${index + 1}`, levelSwitch.x, levelSwitch.y);
    context.fillStyle = "#e5e8ef";
    context.font = `600 ${Math.max(7, Math.min(9, width * 0.032))}px "DM Sans", sans-serif`;
    context.fillText(levelSwitch.label, levelSwitch.x, levelSwitch.y + radius + 9);
    context.restore();
  });
}

function getNearestMagneticSurface(width, height) {
  const surfaces = getMagneticSurfaces(width, height);
  let nearest = null;
  surfaces.forEach((surface, index) => {
    const distance = Math.hypot(surface.x - player.x, surface.y - player.y);
    if (distance <= MAGNET_RANGE && (!nearest || distance < nearest.distance)) {
      nearest = { ...surface, index, distance };
    }
  });
  return nearest;
}

function drawPlayer(width, height) {
  const nearest = controlMode === "player" ? getNearestMagneticSurface(width, height) : null;
  if (nearest && magnetStrength > 0) {
    context.save();
    context.setLineDash([3, 5]);
    context.strokeStyle = `rgba(85, 199, 193, ${(1 - nearest.distance / MAGNET_RANGE) * 0.65})`;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(player.x, player.y);
    context.lineTo(nearest.x, nearest.y);
    context.stroke();
    context.restore();
  }

  context.save();
  context.shadowColor = "rgba(85, 199, 193, 0.85)";
  context.shadowBlur = 12;
  context.fillStyle = "#eaf7f4";
  context.beginPath();
  context.arc(player.x, player.y - 4, 6, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#263444";
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = "#8c7cf0";
  roundedRect(player.x - 7, player.y + 1, 14, 10, 5);
  context.fill();
  context.shadowBlur = 0;
  context.fillStyle = "#f2a65a";
  roundedRect(player.x + 4, player.y + 2, 4, 5, 2);
  context.fill();
  context.restore();

  if (keyAvailable) {
    drawKey(player.x + 7, player.y - 15, 0.3, getActiveKeyColor().hex);
  }
}

function drawKey(x, y, scale, color) {
  context.save();
  context.translate(x - 20 * scale, y - 15 * scale);
  context.scale(scale, scale);
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.strokeStyle = color;
  context.lineWidth = 5;
  context.lineCap = "round";
  context.beginPath();
  context.arc(0, 0, 9, 0, Math.PI * 2);
  context.moveTo(9, 7);
  context.lineTo(31, 29);
  context.lineTo(39, 21);
  context.moveTo(25, 23);
  context.lineTo(32, 16);
  context.stroke();
  context.restore();
}

function drawVaultRoom(width, height) {
  const palette = getCurrentLevel().palette;
  const wallGradient = context.createLinearGradient(0, 0, 0, height);
  wallGradient.addColorStop(0, palette.wallTop);
  wallGradient.addColorStop(0.7, palette.wallMiddle);
  wallGradient.addColorStop(1, palette.wallBottom);
  context.fillStyle = wallGradient;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.5, height * 0.28, 8, width * 0.5, height * 0.35, width * 0.72);
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, "rgba(18, 23, 33, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  const brickHeight = 38;
  context.lineWidth = 1;
  for (let row = 0; row < Math.ceil(height * 0.78 / brickHeight); row += 1) {
    const y = row * brickHeight + 8;
    const offset = row % 2 ? -28 : 0;
    for (let x = offset; x < width; x += 56) {
      context.strokeStyle = "rgba(190, 207, 226, 0.055)";
      context.strokeRect(x + 4, y, 52, brickHeight - 4);
    }
  }

  const floorY = height * 0.77;
  const floorGradient = context.createLinearGradient(0, floorY, 0, height);
  floorGradient.addColorStop(0, palette.floorTop);
  floorGradient.addColorStop(1, palette.floorBottom);
  context.fillStyle = floorGradient;
  context.fillRect(0, floorY, width, height - floorY);
  context.strokeStyle = "rgba(194, 210, 230, 0.11)";
  context.lineWidth = 1;
  for (let y = floorY + 22; y < height; y += 30) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }
  for (let x = -30; x < width + 60; x += 76) {
    context.beginPath();
    context.moveTo(width * 0.5 + (x - width * 0.5) * 0.22, floorY);
    context.lineTo(x, height);
    context.stroke();
  }

  drawLevelObstacles(width, height);
  drawVaultDoor(width, height);
  context.fillStyle = "rgba(12, 17, 25, 0.44)";
  context.fillRect(0, height - 5, width, 5);
}

function drawVaultDoor(width, height) {
  const { x: doorX, y: doorY, width: doorWidth, height: doorHeight } = getDoorwayBounds(width, height);
  context.fillStyle = "rgba(9, 13, 20, 0.48)";
  roundedRect(doorX - 7, doorY - 8, doorWidth + 14, doorHeight + 16, 12);
  context.fill();
  const openingGlow = context.createRadialGradient(
    doorX + doorWidth * 0.5,
    doorY + doorHeight * 0.5,
    2,
    doorX + doorWidth * 0.5,
    doorY + doorHeight * 0.5,
    doorWidth
  );
  openingGlow.addColorStop(0, `rgba(201, 243, 107, ${doorOpenProgress * 0.65})`);
  openingGlow.addColorStop(1, `rgba(82, 199, 193, ${doorOpenProgress * 0.25})`);
  context.fillStyle = openingGlow;
  roundedRect(doorX + 4, doorY + 4, doorWidth - 8, doorHeight - 8, 7);
  context.fill();
  context.strokeStyle = "rgba(205, 218, 237, 0.38)";
  context.lineWidth = 2;
  roundedRect(doorX, doorY, doorWidth, doorHeight, 9);
  context.stroke();

  context.save();
  context.translate(-doorWidth * doorOpenProgress, 0);
  const doorGradient = context.createLinearGradient(doorX, doorY, doorX + doorWidth, doorY);
  doorGradient.addColorStop(0, "#526075");
  doorGradient.addColorStop(0.5, "#303b4d");
  doorGradient.addColorStop(1, "#465369");
  context.fillStyle = doorGradient;
  roundedRect(doorX, doorY, doorWidth, doorHeight, 9);
  context.fill();
  context.strokeStyle = "rgba(205, 218, 237, 0.56)";
  context.lineWidth = 1.5;
  roundedRect(doorX + 6, doorY + 6, doorWidth - 12, doorHeight - 12, 6);
  context.stroke();

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 2; column += 1) {
      const boltX = doorX + 12 + column * (doorWidth - 24);
      const boltY = doorY + 14 + row * ((doorHeight - 28) / 2);
      context.fillStyle = "#b9c3d0";
      context.beginPath();
      context.arc(boltX, boltY, 2.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  const lockX = doorX + doorWidth * 0.5;
  const lockY = doorY + doorHeight * 0.53;
  const lockIsUnlocked = doorIsOpening || doorOpenProgress > 0;
  context.strokeStyle = lockIsUnlocked ? "#c9f36b" : "#b9c3d0";
  context.lineWidth = 3;
  context.beginPath();
  context.arc(lockX, lockY - 2, 6, lockIsUnlocked ? Math.PI * 1.12 : Math.PI, lockIsUnlocked ? Math.PI * 1.88 : Math.PI * 2);
  context.stroke();
  context.fillStyle = lockIsUnlocked ? "#c9f36b" : "#b9c3d0";
  roundedRect(lockX - 8, lockY - 2, 16, 15, 3);
  context.fill();
  context.fillStyle = "#17202c";
  context.beginPath();
  context.arc(lockX, lockY + 4, 2, 0, Math.PI * 2);
  context.fill();

  const lockLabelY = doorY + 14;
  const lockLabelHeight = 36;
  context.fillStyle = "rgba(12, 17, 25, 0.86)";
  roundedRect(doorX + 6, lockLabelY, doorWidth - 12, lockLabelHeight, 5);
  context.fill();
  context.fillStyle = "rgba(229, 232, 239, 0.8)";
  context.font = `700 ${Math.max(6, Math.min(8, doorWidth * 0.085))}px "DM Sans", sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("LOCK", doorX + doorWidth * 0.5, lockLabelY + 8);
  context.fillStyle = requiredDoorColor.hex;
  context.beginPath();
  context.arc(doorX + doorWidth * 0.5, lockLabelY + 19, 3.2, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ffffff";
  context.font = `700 ${Math.max(6, Math.min(8, doorWidth * 0.085))}px "DM Sans", sans-serif`;
  context.fillText(requiredDoorColor.name.toUpperCase(), doorX + doorWidth * 0.5, lockLabelY + 29);
  context.restore();
}

function createBoard() {
  const tiles = shuffle(COLORS);
  while (tiles.length < BOARD_SIZE * BOARD_SIZE) {
    tiles.push(COLORS[Math.floor(Math.random() * COLORS.length)]);
  }
  return shuffle(tiles);
}

function createTargetSequence(excludedSequence = null) {
  let sequence = shuffle(COLORS);
  while (excludedSequence && sequence.every((color, index) => color === excludedSequence[index])) {
    sequence = shuffle(COLORS);
  }
  return sequence;
}

function getBoardLayout(width, height) {
  const shortestSide = Math.min(width, height);
  const cellGap = shortestSide < 360 ? 6 : width < 430 ? 8 : CELL_GAP;
  const cellSize = Math.min(
    (width - cellGap * (BOARD_SIZE - 1) - 24) / BOARD_SIZE,
    (height - cellGap * (BOARD_SIZE - 1) - 24) / BOARD_SIZE
  );
  const gridWidth = cellSize * BOARD_SIZE + cellGap * (BOARD_SIZE - 1);
  const startX = (width - gridWidth) / 2;
  const startY = (height - gridWidth) / 2;
  return { cellSize, cellGap, gridWidth, startX, startY };
}

function keepPlayerInBounds(width, height) {
  if (!playerInitialized) {
    player.x = getCurrentLevel().doorSide === "left"
      ? width - PLAYER_RADIUS - 12
      : PLAYER_RADIUS + 12;
    player.y = height * 0.76;
    playerInitialized = true;
  } else if (playerWorldWidth && playerWorldHeight &&
    (width !== playerWorldWidth || height !== playerWorldHeight)) {
    player.x *= width / playerWorldWidth;
    player.y *= height / playerWorldHeight;
  }

  player.x = Math.max(PLAYER_RADIUS, Math.min(width - PLAYER_RADIUS, player.x));
  player.y = Math.max(PLAYER_RADIUS, Math.min(height - PLAYER_RADIUS, player.y));
  playerWorldWidth = width;
  playerWorldHeight = height;
}

function getWorldKeyCenter(width, height) {
  const keySide = getCurrentLevel().keySide;
  return {
    x: keySide === "right" ? width - 48 + 12 * WORLD_KEY_SCALE : width * 0.16,
    y: height * 0.28 + 10 * WORLD_KEY_SCALE
  };
}

function getWorldKeyBounds(width, height) {
  const { x, y } = getWorldKeyCenter(width, height);
  return { x: x - 30, y: y - 22, width: 60, height: 44 };
}

function tryCollectWorldKey(width, height) {
  if (!keySpawned || keyAvailable || runExpired) {
    return;
  }
  const keyCenter = getWorldKeyCenter(width, height);
  if (Math.hypot(player.x - keyCenter.x, player.y - keyCenter.y) > PLAYER_RADIUS + KEY_PICKUP_RADIUS) {
    return;
  }

  keySpawned = false;
  keyAvailable = true;
  updateKeyHud();
  const pointsEarned = awardPoints(LEVEL_SCORE.key, "key");
  setStatus(`Key collected!${pointsText(pointsEarned)} Active color: ${getActiveKeyColor().name}. Press C or use Change Color.`, "success");
  updateLevelGuide();
  triggerKeyFeedback(player.x, player.y, getActiveKeyColor());
}

function updatePlayerPhysics(deltaTime, width, height) {
  if (controlMode !== "player" || transitionStarted || runExpired) {
    player.vx = 0;
    player.vy = 0;
    return false;
  }

  const horizontal = Number(isMovementKeyPressed("arrowright", "d")) -
    Number(isMovementKeyPressed("arrowleft", "a"));
  const vertical = Number(isMovementKeyPressed("arrowdown", "s")) -
    Number(isMovementKeyPressed("arrowup", "w"));
  const inputLength = Math.hypot(horizontal, vertical);
  const directionX = inputLength ? horizontal / inputLength : 0;
  const directionY = inputLength ? vertical / inputLength : 0;
  let accelerationX = directionX * PLAYER_ACCELERATION;
  let accelerationY = directionY * PLAYER_ACCELERATION;
  const nearest = magnetStrength > 0 ? getNearestMagneticSurface(width, height) : null;

  if (nearest && nearest.distance > 1) {
    const strength = magnetStrength * (1 - nearest.distance / MAGNET_RANGE);
    accelerationX += ((nearest.x - player.x) / nearest.distance) * MAGNET_ACCELERATION * strength;
    accelerationY += ((nearest.y - player.y) / nearest.distance) * MAGNET_ACCELERATION * strength;
  }

  const damping = Math.exp(-(inputLength ? 2 : 4.5) * deltaTime);
  player.vx = (player.vx + accelerationX * deltaTime) * damping;
  player.vy = (player.vy + accelerationY * deltaTime) * damping;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > PLAYER_MAX_SPEED) {
    player.vx = (player.vx / speed) * PLAYER_MAX_SPEED;
    player.vy = (player.vy / speed) * PLAYER_MAX_SPEED;
  }

  const doorPanel = getDoorPanelCollisionBounds(width, height);
  const solidGeometry = getLevelObstacles(width, height);
  if (doorPanel) {
    solidGeometry.push(doorPanel);
  }
  const nextX = player.x + player.vx * deltaTime;
  if (!solidGeometry.some((obstacle) => circleIntersectsRectangle(nextX, player.y, PLAYER_RADIUS, obstacle))) {
    player.x = nextX;
  } else {
    player.vx = 0;
  }
  const nextY = player.y + player.vy * deltaTime;
  if (!solidGeometry.some((obstacle) => circleIntersectsRectangle(player.x, nextY, PLAYER_RADIUS, obstacle))) {
    player.y = nextY;
  } else {
    player.vy = 0;
  }
  if (player.x < PLAYER_RADIUS || player.x > width - PLAYER_RADIUS) {
    player.x = Math.max(PLAYER_RADIUS, Math.min(width - PLAYER_RADIUS, player.x));
    player.vx = 0;
  }
  if (player.y < PLAYER_RADIUS || player.y > height - PLAYER_RADIUS) {
    player.y = Math.max(PLAYER_RADIUS, Math.min(height - PLAYER_RADIUS, player.y));
    player.vy = 0;
  }

  tryCollectWorldKey(width, height);

  const nearDoorway = isPlayerNearDoorway(width, height);
  if (nearDoorway && !playerNearDoorway) {
    setStatus(doorOpenProgress >= 1
      ? "The vault is open. Move through the doorway to continue."
      : currentLevelIndex === 1 && !areAllLevelSwitchesActive()
        ? "The route is blocked. Activate both Foundry switches before unlocking the door."
      : keyAvailable
        ? `At the door. It requires a ${requiredDoorColor.name} key; yours is ${getActiveKeyColor().name}.`
        : keySpawned
          ? "The door is locked. Collect the key from the room first."
          : "The door is locked. Solve the puzzle to earn its key.");
  }
  playerNearDoorway = nearDoorway;

  if (doorOpenProgress > 0 && !levelComplete && isPlayerInsideDoorway(width, height, false)) {
    completeCurrentLevel();
    return false;
  }

  const remainingSpeed = Math.hypot(player.vx, player.vy);
  const attractionActive = magnetStrength > 0 && nearest && nearest.distance > 2;
  if (!hasMovementInput() && remainingSpeed < 0.5 && !attractionActive) {
    player.vx = 0;
    player.vy = 0;
    return false;
  }
  return true;
}

function animatePlayer(timestamp) {
  const deltaTime = lastPlayerFrameTime
    ? Math.min((timestamp - lastPlayerFrameTime) / 1000, 1 / 30)
    : 1 / 60;
  lastPlayerFrameTime = timestamp;
  const shouldContinue = updatePlayerPhysics(deltaTime, playerWorldWidth, playerWorldHeight);
  drawWorld();

  if (shouldContinue) {
    playerAnimationFrameId = window.requestAnimationFrame(animatePlayer);
  } else {
    playerAnimationFrameId = 0;
    lastPlayerFrameTime = 0;
  }
}

function startPlayerAnimation() {
  if (controlMode !== "player" || !playerInitialized || playerAnimationFrameId || runExpired) {
    return;
  }
  lastPlayerFrameTime = 0;
  playerAnimationFrameId = window.requestAnimationFrame(animatePlayer);
}

function prepareCanvas(targetCanvas, targetContext) {
  const bounds = targetCanvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) {
    return null;
  }
  const pixelRatio = window.devicePixelRatio || 1;
  const width = Math.round(bounds.width * pixelRatio);
  const height = Math.round(bounds.height * pixelRatio);

  if (targetCanvas.width !== width || targetCanvas.height !== height) {
    targetCanvas.width = width;
    targetCanvas.height = height;
  }

  targetContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  targetContext.clearRect(0, 0, bounds.width, bounds.height);
  return bounds;
}

function drawBoard() {
  const bounds = prepareCanvas(canvas, puzzleContext);
  if (!bounds) {
    return;
  }
  context = puzzleContext;

  const { cellSize, cellGap, gridWidth, startX, startY } = getBoardLayout(bounds.width, bounds.height);

  context.save();
  context.shadowColor = "rgba(7, 11, 18, 0.62)";
  context.shadowBlur = 24;
  context.shadowOffsetY = 8;
  context.fillStyle = "rgba(19, 25, 35, 0.82)";
  roundedRect(startX - 10, startY - 10, gridWidth + 20, gridWidth + 20, 22);
  context.fill();
  context.restore();

  board.forEach((color, index) => {
    const column = index % BOARD_SIZE;
    const row = Math.floor(index / BOARD_SIZE);
    const x = startX + column * (cellSize + cellGap);
    const y = startY + row * (cellSize + cellGap);
    const isSelected = selectedTileIndices.includes(index);
    const isActive = index === activeTileIndex && document.activeElement === canvas;

    context.fillStyle = "rgba(8, 12, 18, 0.4)";
    roundedRect(x, y + 3, cellSize, cellSize, Math.max(8, cellSize * 0.18));
    context.fill();
    context.save();
    context.shadowColor = isSelected || index === hoveredTileIndex ? "#ffffff99" : `${color}66`;
    context.shadowBlur = isSelected || index === hoveredTileIndex ? 16 : 10;
    context.fillStyle = color;
    roundedRect(x, y, cellSize, cellSize, Math.max(8, cellSize * 0.18));
    context.fill();
    context.restore();
    context.strokeStyle = isSelected ? "#ffffff" : isActive ? "#c9f36b" : "rgba(255, 255, 255, 0.35)";
    context.lineWidth = isSelected || isActive ? 3 : 1.5;
    roundedRect(x + 1, y + 1, cellSize - 2, cellSize - 2, Math.max(7, cellSize * 0.16));
    context.stroke();

    if (isSelected) {
      const selectionNumber = selectedTileIndices.indexOf(index) + 1;
      context.fillStyle = "rgba(17, 22, 31, 0.84)";
      context.beginPath();
      context.arc(x + cellSize - 10, y + 10, Math.max(8, cellSize * 0.15), 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#ffffff";
      context.font = `700 ${Math.max(10, cellSize * 0.22)}px "DM Sans", sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(selectionNumber), x + cellSize - 10, y + 10);
    }

    if (errorTileIndex === index) {
      context.fillStyle = "rgba(239, 82, 112, 0.62)";
      roundedRect(x, y, cellSize, cellSize, Math.max(8, cellSize * 0.18));
      context.fill();
      context.strokeStyle = "#fff0f2";
      context.lineWidth = 3;
      roundedRect(x + 1, y + 1, cellSize - 2, cellSize - 2, Math.max(7, cellSize * 0.16));
      context.stroke();
    }
  });
  drawWorld();
}

function drawWorld() {
  const bounds = prepareCanvas(worldCanvas, worldContext);
  if (!bounds) {
    return;
  }
  context = worldContext;
  keepPlayerInBounds(bounds.width, bounds.height);
  drawVaultRoom(bounds.width, bounds.height);
  drawMagneticSurfaces(bounds.width, bounds.height);
  drawEnvironmentalSwitches(bounds.width, bounds.height);

  if (keySpawned) {
    const keyCenter = getWorldKeyCenter(bounds.width, bounds.height);
    drawKey(keyCenter.x, keyCenter.y, WORLD_KEY_SCALE, getActiveKeyColor().hex);
  }
  drawPlayer(bounds.width, bounds.height);
  drawKeyFeedback();
  updatePlayerInteractionButton();
}

function startNewBoard(excludedSequence = null) {
  if (transitionStarted || runExpired) {
    return;
  }
  resetLevelSwitches();
  const bounds = worldCanvas.getBoundingClientRect();
  const keepDoorOpen = doorOpenProgress >= 1 &&
    isPlayerInsideDoorway(bounds.width, bounds.height);
  if (currentLevelIndex === 1 && !keepDoorOpen) {
    player = { x: 0, y: 0, vx: 0, vy: 0 };
    playerInitialized = false;
    playerWorldWidth = 0;
    playerWorldHeight = 0;
    playerNearDoorway = false;
  }
  window.clearTimeout(resetTimeoutId);
  window.clearTimeout(errorTimeoutId);
  window.cancelAnimationFrame(animationFrameId);
  window.cancelAnimationFrame(keyFeedbackFrameId);
  keyFeedbackFrameId = 0;
  keyFeedback = null;
  clearMovementInputs();
  lastTileClickIndex = -1;
  lastTileClickTime = 0;
  board = createBoard();
  targetSequence = createTargetSequence(excludedSequence);
  requiredDoorColor = getRequiredDoorColor(targetSequence[targetSequence.length - 1]);
  selectedTileIndices = [];
  selectedColorSequence = [];
  activeTileIndex = 0;
  hoveredTileIndex = -1;
  errorTileIndex = -1;
  playerNearDoorway = false;
  keySpawned = false;
  keyAvailable = false;
  activeKeyColorIndex = 0;
  doorOpenProgress = keepDoorOpen ? 1 : 0;
  doorIsOpening = false;
  levelComplete = keepDoorOpen && levelComplete;
  updateKeyHud();
  updateLevelGuide();
  renderTargetSequence();
  drawBoard();
  setStatus("A fresh board is ready.");
  if (keepDoorOpen) {
    scheduleDoorClose(250);
  }
  startPlayerAnimation();
  startLevelTimer();
}

function updateLevelHud() {
  const level = getCurrentLevel();
  levelIndicator.textContent = `Level ${level.number} · ${level.name}`;
  puzzleInstruction.textContent = level.objective;
  updateSwitchHud();
  updateLevelGuide();
}

function updateLevelGuide() {
  levelGuide.hidden = false;
  if (runExpired) {
    levelGuide.textContent = `Time is up. Retry Level ${getCurrentLevel().number} to try again.`;
    return;
  }
  if (levelComplete || transitionStarted) {
    levelGuide.textContent = "Level complete! You solved the sequence, collected the key, and opened the matching door.";
    return;
  }
  if (doorIsOpening || doorOpenProgress > 0) {
    if (currentLevelIndex === 1) {
      levelGuide.textContent = "Both gates are open. Move through the doorway to complete Level 2.";
      return;
    }
    levelGuide.textContent = "Step 4: Move into the open doorway to complete Level 1.";
    return;
  }
  if (currentLevelIndex === 1) {
    const switches = getCurrentLevel().switches || [];
    const activeSwitchCount = switches.filter((levelSwitch) =>
      activatedSwitchIds.has(levelSwitch.id)
    ).length;
    const remainingChargesText = switchChargesRemaining === 1
      ? "1 charge remains"
      : `${switchChargesRemaining} charges remain`;
    if (keyAvailable && activeSwitchCount === switches.length) {
      levelGuide.textContent =
        `Step 4: Both gates are open. Match your key to the ${requiredDoorColor.name} door, unlock it, then enter.`;
    } else if (keyAvailable) {
      levelGuide.textContent =
        `Step 3: Activate both Foundry switches to open the gates (${activeSwitchCount}/${switches.length} active). Each costs one charge; ${remainingChargesText}. Tap a nearby switch or press E.`;
    } else if (keySpawned) {
      levelGuide.textContent =
        `Step 2: Collect the glowing key. Then activate both switches (${activeSwitchCount}/${switches.length} active; ${remainingChargesText}) to open the gates.`;
    } else {
      levelGuide.textContent =
        `Step 1: Match the sequence to reveal the key. Then collect it and activate both switches (${activeSwitchCount}/${switches.length} active; ${LEVEL_TWO_SWITCH_CHARGE_CAP} charges total).`;
    }
    return;
  }
  if (keyAvailable) {
    levelGuide.textContent =
      `Step 3: The door needs ${requiredDoorColor.name}. Your key is ${getActiveKeyColor().name}. Use Change Color or C until they match, then use the key.`;
  } else if (keySpawned) {
    levelGuide.textContent = "Step 2: Switch to Player Mode and move close to the glowing key in the room to collect it.";
  } else {
    levelGuide.textContent = "Step 1: Select the puzzle tiles in the order shown. A wrong pick resets the sequence.";
  }
}

function updateTransitionControls() {
  newBoardButton.disabled = transitionStarted || runExpired;
  lockButton.disabled = transitionStarted || runExpired;
  controlModeButton.disabled = transitionStarted || runExpired;
  magnetStrengthSlider.disabled = transitionStarted || runExpired;
  updateTouchControlsEnabled();
  updateKeyHud();
}

function completeCurrentLevel() {
  if (transitionStarted || runExpired) {
    return;
  }
  levelComplete = true;
  transitionStarted = true;
  stopLevelTimer();
  const timeBonus = awardPoints(calculateTimeBonus(levelTimeRemainingMs), "time-bonus");
  clearMovementInputs();
  player.vx = 0;
  player.vy = 0;
  window.clearTimeout(resetTimeoutId);
  const nextLevel = LEVELS[currentLevelIndex + 1];
  const isFinalVictory = !nextLevel;
  levelTransitionTitle.textContent = isFinalVictory
    ? "VICTORY!"
    : `LEVEL ${getCurrentLevel().number} COMPLETE!`;
  levelTransitionMessage.textContent = isFinalVictory
    ? `Congratulations! You completed all ${LEVELS.length} levels. Final score: ${score}. Level 2 time bonus: +${timeBonus} points.`
    : `Great work! You completed Level ${getCurrentLevel().number}. Time bonus: +${timeBonus} points. Entering Level ${nextLevel.number} · ${nextLevel.name}.`;
  levelTransition.classList.toggle("is-victory", isFinalVictory);
  playAgainButton.hidden = !isFinalVictory;
  playAgainButton.disabled = !isFinalVictory;
  levelTransition.hidden = false;
  levelTransition.scrollIntoView({ block: "center" });
  if (isFinalVictory) {
    playAgainButton.focus();
  }
  boardFrame.classList.add("is-transitioning");
  setStatus(isFinalVictory
    ? `VICTORY! You completed all ${LEVELS.length} levels. Final score: ${score}.`
    : `LEVEL ${getCurrentLevel().number} COMPLETE! Time bonus: +${timeBonus} points. Preparing the next vault...`,
  "success");
  updateLevelGuide();
  updateTransitionControls();
  if (isFinalVictory) {
    return;
  }
  transitionTimerId = window.setTimeout(() => {
    transitionTimerId = 0;
    loadLevel(currentLevelIndex + 1);
  }, 1250);
}

function loadLevel(levelIndex) {
  const previousSequence = [...targetSequence];
  stopLevelTimer();
  levelTimeRemainingMs = LEVEL_TIME_LIMIT_SECONDS * 1000;
  levelTimerStarted = false;
  currentLevelIndex = levelIndex;
  runExpired = false;
  transitionStarted = false;
  levelComplete = false;
  doorOpenProgress = 0;
  doorIsOpening = false;
  player = { x: 0, y: 0, vx: 0, vy: 0 };
  playerInitialized = false;
  playerWorldWidth = 0;
  playerWorldHeight = 0;
  playerNearDoorway = false;
  window.cancelAnimationFrame(animationFrameId);
  animationFrameId = 0;
  window.clearTimeout(resetTimeoutId);
  window.clearTimeout(transitionTimerId);
  window.clearTimeout(errorTimeoutId);
  errorTimeoutId = 0;
  window.cancelAnimationFrame(keyFeedbackFrameId);
  keyFeedbackFrameId = 0;
  keyFeedback = null;
  window.cancelAnimationFrame(playerAnimationFrameId);
  playerAnimationFrameId = 0;
  lastPlayerFrameTime = 0;
  levelTransition.hidden = true;
  levelTransition.classList.remove("is-victory");
  playAgainButton.hidden = true;
  playAgainButton.disabled = true;
  runExpiredOverlay.hidden = true;
  boardFrame.classList.remove("is-transitioning");
  updateLevelHud();
  updateTransitionControls();
  updateRunHud();
  startNewBoard(previousSequence);
  setStatus(`Level ${getCurrentLevel().number}: ${getCurrentLevel().objective}`, "success");
  boardFrame.classList.add("is-level-entering");
  window.setTimeout(() => boardFrame.classList.remove("is-level-entering"), 700);
}

function restartCurrentLevel() {
  const levelIndex = currentLevelIndex;
  if (levelIndex === 0) {
    stopLevelTimer();
    levelTimeRemainingMs = LEVEL_TIME_LIMIT_SECONDS * 1000;
    levelTimerStarted = false;
    score = 0;
    awardedObjectives.clear();
  }
  runExpired = false;
  runExpiredOverlay.hidden = true;
  updateRunHud();
  if (levelIndex === 0 && controlMode === "player") {
    toggleControlMode();
  }
  loadLevel(levelIndex);
}

function restartEntireGame() {
  stopLevelTimer();
  clearMovementInputs();
  score = 0;
  awardedObjectives.clear();
  runExpired = false;
  levelComplete = false;
  transitionStarted = false;
  controlMode = "puzzle";
  controlModeLabel.textContent = "Puzzle controls";
  controlModeButton.textContent = "Switch to player mode";
  controlModeButton.setAttribute("aria-pressed", "false");
  loadLevel(0);
  setStatus("A new game is ready. Solve the sequence to begin.", "success");
}

function getTileAtPoint(x, y, width, height) {
  const { cellSize, cellGap, startX, startY } = getBoardLayout(width, height);
  for (let index = 0; index < board.length; index += 1) {
    const tileX = startX + (index % BOARD_SIZE) * (cellSize + cellGap);
    const tileY = startY + Math.floor(index / BOARD_SIZE) * (cellSize + cellGap);
    if (x >= tileX && x <= tileX + cellSize && y >= tileY && y <= tileY + cellSize) {
      return index;
    }
  }
  return -1;
}

function handleTileClick(index) {
  if (transitionStarted || runExpired) {
    return;
  }
  startLevelTimer();
  if (keySpawned || keyAvailable || doorIsOpening || doorOpenProgress >= 1) {
    setStatus(keySpawned
      ? "The key appeared in the room. Switch to Player Mode and touch it to collect it."
      : "The sequence is solved. Use the collected key to open the vault.", "success");
    return;
  }

  const selectedColor = board[index];
  const expectedColor = targetSequence[selectedColorSequence.length];
  if (selectedColor !== expectedColor) {
    selectedTileIndices = [];
    selectedColorSequence = [];
    errorTileIndex = index;
    window.clearTimeout(errorTimeoutId);
    setStatus("That color is out of order. Your sequence has reset—try again.", "error");
    drawBoard();
    errorTimeoutId = window.setTimeout(() => {
      errorTileIndex = -1;
      drawBoard();
    }, 650);
    return;
  }

  errorTileIndex = -1;
  selectedTileIndices.push(index);
  selectedColorSequence.push(selectedColor);
  if (selectedColorSequence.length === targetSequence.length) {
    keySpawned = true;
    activeKeyColorIndex = 0;
    const pointsEarned = awardPoints(LEVEL_SCORE.sequence, "sequence");
    updateKeyHud();
    setStatus(`Sequence complete!${pointsText(pointsEarned)} The door needs a ${requiredDoorColor.name} key. Switch to Player Mode and touch the key to collect it.`, "success");
    updateLevelGuide();
  } else {
    setStatus(`Correct color ${selectedColorSequence.length} of ${targetSequence.length}. Keep going.`);
  }
  drawBoard();
}

function handleLockClick() {
  if (transitionStarted || runExpired) {
    return;
  }
  startLevelTimer();
  if (doorOpenProgress >= 1) {
    setStatus("The vault is open! A new puzzle will begin shortly.", "success");
  } else if (currentLevelIndex === 1 && !areAllLevelSwitchesActive()) {
    setStatus("The route is blocked. Activate both Foundry switches before unlocking the door.");
  } else if (keyAvailable && getActiveKeyColor().name !== requiredDoorColor.name) {
    setStatus(`This ${getActiveKeyColor().name} key does not match the ${requiredDoorColor.name} door. Change color and try again.`, "error");
  } else if (keyAvailable || doorIsOpening) {
    setStatus("The key is ready. Click Use Key to try the lock.", "success");
  } else if (keySpawned) {
    setStatus("Switch to Player Mode and touch the key to collect it.");
  } else {
    setStatus("The lock is closed. Match the color sequence to earn the key.");
  }
}

function handleKeyClick() {
  if (transitionStarted || runExpired) {
    return;
  }
  startLevelTimer();
  if (!keyAvailable) {
    if (keySpawned) {
      setStatus(controlMode === "player"
        ? "Touch the key in the room to collect it, then use it here."
        : "Switch to Player Mode and touch the key to collect it.");
    } else {
      setStatus("The key is still locked away. Match the color sequence first.");
    }
    return;
  }
  if (currentLevelIndex === 1 && !areAllLevelSwitchesActive()) {
    const remainingChargesText = switchChargesRemaining === 1
      ? "1 charge remains"
      : `${switchChargesRemaining} charges remain`;
    setStatus(
      `The door is still protected by the Foundry gates. Activate both switches first; ${remainingChargesText}.`,
      "error"
    );
    return;
  }
  if (doorIsOpening || doorOpenProgress >= 1) {
    return;
  }
  if (getActiveKeyColor().name !== requiredDoorColor.name) {
    setStatus(`This ${getActiveKeyColor().name} key does not match the ${requiredDoorColor.name} door. Change color and try again.`, "error");
    triggerKeyFeedback(player.x, player.y, getActiveKeyColor());
    return;
  }

  doorIsOpening = true;
  const pointsEarned = awardPoints(LEVEL_SCORE.unlock, "unlock");
  updateLevelGuide();
  updateKeyHud();
  setStatus(`Correct color! The door is unlocking${pointsText(pointsEarned) || "."}`, "success");
  const animationStart = performance.now();
  const animationDuration = 1100;

  function animateDoor(now) {
    if (runExpired) {
      return;
    }
    doorOpenProgress = Math.min((now - animationStart) / animationDuration, 1);
    drawWorld();
    if (doorOpenProgress < 1) {
      animationFrameId = window.requestAnimationFrame(animateDoor);
      return;
    }
    doorIsOpening = false;
    updateKeyHud();
    updateLevelGuide();
    if (!transitionStarted) {
      setStatus("Success! The vault is open. A fresh puzzle is on its way.", "success");
      scheduleDoorClose(2800);
    }
  }

  animationFrameId = window.requestAnimationFrame(animateDoor);
}

function getPoint(event, targetCanvas) {
  const bounds = targetCanvas.getBoundingClientRect();
  return {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
    width: bounds.width,
    height: bounds.height
  };
}

function getDoorwayBounds(width, height) {
  const doorInset = Math.max(PLAYER_RADIUS * 2, width * 0.035);
  const doorY = height * 0.2;
  const doorWidth = Math.min(92, width * 0.19);
  const doorHeight = height * 0.53;
  const doorX = getCurrentLevel().doorSide === "left"
    ? doorInset
    : width - doorInset - doorWidth;
  return { x: doorX, y: doorY, width: doorWidth, height: doorHeight };
}

function getDoorPanelCollisionBounds(width, height) {
  const doorway = getDoorwayBounds(width, height);
  const openProgress = Math.max(0, Math.min(doorOpenProgress, 1));
  const remainingWidth = doorway.width * (1 - openProgress);
  if (remainingWidth <= 0) {
    return null;
  }
  return {
    x: doorway.x,
    y: doorway.y,
    width: remainingWidth,
    height: doorway.height
  };
}

function getDoorBounds(width, height) {
  const doorway = getDoorwayBounds(width, height);
  return {
    x: doorway.x - 8,
    y: doorway.y - 8,
    width: doorway.width + 16,
    height: doorway.height + 16
  };
}

function triggerKeyFeedback(x, y, color) {
  keyFeedback = { x, y, color: color.hex, startedAt: performance.now() };
  if (!keyFeedbackFrameId) {
    keyFeedbackFrameId = window.requestAnimationFrame(animateKeyFeedback);
  }
}

function drawKeyFeedback() {
  if (!keyFeedback) {
    return;
  }
  const progress = Math.min((performance.now() - keyFeedback.startedAt) / KEY_FEEDBACK_DURATION, 1);
  context.save();
  context.globalAlpha = 1 - progress;
  context.strokeStyle = keyFeedback.color;
  context.lineWidth = 3 * (1 - progress) + 0.5;
  context.beginPath();
  context.arc(keyFeedback.x, keyFeedback.y, 8 + progress * 24, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function animateKeyFeedback(timestamp) {
  if (!keyFeedback || timestamp - keyFeedback.startedAt >= KEY_FEEDBACK_DURATION) {
    keyFeedback = null;
    keyFeedbackFrameId = 0;
    drawWorld();
    return;
  }
  drawWorld();
  keyFeedbackFrameId = window.requestAnimationFrame(animateKeyFeedback);
}

function cycleKeyColor() {
  if (transitionStarted || runExpired || !keyAvailable || doorIsOpening || doorOpenProgress >= 1) {
    return;
  }
  activeKeyColorIndex = (activeKeyColorIndex + 1) % KEY_COLORS.length;
  const activeColor = getActiveKeyColor();
  updateKeyHud();
  updateLevelGuide();
  setStatus(`Key color changed to ${activeColor.name}.`, "success");
  triggerKeyFeedback(player.x, player.y, activeColor);
  drawBoard();
}

function circleIntersectsRectangle(x, y, radius, rectangle) {
  const closestX = Math.max(rectangle.x, Math.min(x, rectangle.x + rectangle.width));
  const closestY = Math.max(rectangle.y, Math.min(y, rectangle.y + rectangle.height));
  return Math.hypot(x - closestX, y - closestY) < radius;
}

function isPlayerInsideDoorway(width, height, includePlayerRadius = true) {
  const doorway = getDoorwayBounds(width, height);
  if (includePlayerRadius) {
    return circleIntersectsRectangle(player.x, player.y, PLAYER_RADIUS, doorway);
  }
  return player.x >= doorway.x &&
    player.x <= doorway.x + doorway.width &&
    player.y >= doorway.y &&
    player.y <= doorway.y + doorway.height;
}

function isPlayerNearDoorway(width, height) {
  return circleIntersectsRectangle(
    player.x,
    player.y,
    PLAYER_RADIUS + 18,
    getDoorwayBounds(width, height)
  );
}

function scheduleDoorClose(delay) {
  window.clearTimeout(resetTimeoutId);
  resetTimeoutId = window.setTimeout(() => {
    const bounds = worldCanvas.getBoundingClientRect();
    const playerIsMoving = controlMode === "player" && hasMovementInput();
    if (doorOpenProgress >= 1 &&
      (isPlayerInsideDoorway(bounds.width, bounds.height) || playerIsMoving)) {
      scheduleDoorClose(250);
      return;
    }
    startNewBoard();
  }, delay);
}

function isWithin(point, bounds) {
  return point.x >= bounds.x &&
    point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y <= bounds.y + bounds.height;
}

function onCanvasClick(event) {
  if (transitionStarted || runExpired) {
    return;
  }
  const point = getPoint(event, canvas);
  const tileIndex = getTileAtPoint(point.x, point.y, point.width, point.height);
  if (tileIndex >= 0) {
    const now = performance.now();
    if (tileIndex === lastTileClickIndex && now - lastTileClickTime < 280) {
      return;
    }
    lastTileClickIndex = tileIndex;
    lastTileClickTime = now;
    activeTileIndex = tileIndex;
    handleTileClick(tileIndex);
  }
}

function onWorldCanvasClick(event) {
  if (transitionStarted || runExpired) {
    return;
  }
  startLevelTimer();
  const point = getPoint(event, worldCanvas);
  const clickedSwitch = getSwitchAtPoint(point);
  if (clickedSwitch) {
    activateEnvironmentalSwitch(clickedSwitch.id);
    return;
  }
  if (keySpawned && isWithin(point, getWorldKeyBounds(point.width, point.height))) {
    setStatus("Move close to the key to collect it.");
    return;
  }
  if (isWithin(point, getDoorBounds(point.width, point.height))) {
    if (keyAvailable) {
      handleKeyClick();
    } else {
      handleLockClick();
    }
  }
}

function onCanvasPointerMove(event) {
  const point = getPoint(event, canvas);
  const nextHoveredTile = getTileAtPoint(point.x, point.y, point.width, point.height);
  if (nextHoveredTile !== hoveredTileIndex) {
    hoveredTileIndex = nextHoveredTile;
    if (nextHoveredTile >= 0) {
      activeTileIndex = nextHoveredTile;
    }
    drawBoard();
  }
}

function handlePlayerInteraction() {
  const target = getPlayerInteractionTarget();
  if (target && target.type === "switch") {
    activateEnvironmentalSwitch(target.switchId);
  } else if (target && target.type === "door") {
    handleKeyClick();
  } else if (controlMode === "player" &&
    playerInitialized &&
    isPlayerNearDoorway(playerWorldWidth, playerWorldHeight)) {
    handleKeyClick();
  } else if (currentLevelIndex === 1) {
    activateNearestSwitch();
  }
}

function onGameKeyDown(event) {
  if (transitionStarted || runExpired) {
    return;
  }
  const movementKey = event.key.toLowerCase();
  const isCanvasFocused = event.target === canvas;
  const isWorldCanvasFocused = event.target === worldCanvas;
  const isInputFocused = event.target instanceof HTMLElement &&
    event.target.matches("input, textarea, select, [contenteditable='true']");

  if (movementKey === "c" && !isInputFocused && keyAvailable) {
    event.preventDefault();
    if (!event.repeat) {
      cycleKeyColor();
    }
    return;
  }

  if (movementKey === "e" && !isInputFocused) {
    const nearDoor = controlMode === "player" &&
      playerInitialized &&
      isPlayerNearDoorway(playerWorldWidth, playerWorldHeight);
    if (!nearDoor && currentLevelIndex !== 1) {
      return;
    }
    event.preventDefault();
    if (!event.repeat) {
      handlePlayerInteraction();
    }
    return;
  }

  if (controlMode === "player") {
    if (!isInputFocused &&
      ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(movementKey)) {
      event.preventDefault();
      startLevelTimer();
      movementKeys.add(movementKey);
      startPlayerAnimation();
      return;
    }
    if (isWorldCanvasFocused && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      if (keyAvailable) {
        handleKeyClick();
      } else {
        handleLockClick();
      }
    }
    return;
  }

  if (!isCanvasFocused) {
    return;
  }

  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    handleTileClick(activeTileIndex);
    return;
  }

  const row = Math.floor(activeTileIndex / BOARD_SIZE);
  const column = activeTileIndex % BOARD_SIZE;
  let nextIndex = activeTileIndex;
  if (event.key === "ArrowUp") nextIndex = Math.max(0, row - 1) * BOARD_SIZE + column;
  else if (event.key === "ArrowDown") nextIndex = Math.min(BOARD_SIZE - 1, row + 1) * BOARD_SIZE + column;
  else if (event.key === "ArrowLeft") nextIndex = row * BOARD_SIZE + Math.max(0, column - 1);
  else if (event.key === "ArrowRight") nextIndex = row * BOARD_SIZE + Math.min(BOARD_SIZE - 1, column + 1);
  else {
    return;
  }
  event.preventDefault();
  activeTileIndex = nextIndex;
  drawBoard();
}

function toggleControlMode() {
  if (transitionStarted || runExpired) {
    return;
  }
  controlMode = controlMode === "puzzle" ? "player" : "puzzle";
  clearMovementInputs();
  const playerMode = controlMode === "player";
  if (playerMode) {
    startLevelTimer();
  }
  updateTouchControlsEnabled();
  updateKeyHud();
  if (!playerMode) {
    window.cancelAnimationFrame(playerAnimationFrameId);
    playerAnimationFrameId = 0;
    lastPlayerFrameTime = 0;
    player.vx = 0;
    player.vy = 0;
  }
  controlModeLabel.textContent = playerMode ? "Player movement" : "Puzzle controls";
  controlModeButton.textContent = playerMode ? "Switch to puzzle controls" : "Switch to player mode";
  controlModeButton.setAttribute("aria-pressed", String(playerMode));
  (playerMode ? worldCanvas : canvas).focus();
  drawBoard();
  startPlayerAnimation();
}

function updateMagnetStrength() {
  magnetStrength = Number(magnetStrengthSlider.value) / 100;
  magnetStrengthValue.value = `${magnetStrengthSlider.value}%`;
  magnetStrengthValue.textContent = `${magnetStrengthSlider.value}%`;
  drawWorld();
  startPlayerAnimation();
}

function onCanvasKeyUp(event) {
  movementKeys.delete(event.key.toLowerCase());
}

function onTouchMovementPointerDown(event) {
  if (controlMode !== "player" || transitionStarted || runExpired ||
    (event.pointerType === "mouse" && event.button !== 0)) {
    return;
  }
  event.preventDefault();
  startLevelTimer();
  touchMovementPointers.set(event.pointerId, event.currentTarget.dataset.moveKey);
  startPlayerAnimation();
}

function onTouchMovementPointerEnd(event) {
  touchMovementPointers.delete(event.pointerId);
}

function preventGameplaySelection(event) {
  event.preventDefault();
}

newBoardButton.addEventListener("click", () => {
  if (currentLevelIndex === 0) {
    restartCurrentLevel();
  } else {
    startNewBoard();
  }
});
retryLevelButton.addEventListener("click", restartCurrentLevel);
playAgainButton.addEventListener("click", restartEntireGame);
lockButton.addEventListener("click", handleLockClick);
keyButton.addEventListener("click", handleKeyClick);
playerInteractionButton.addEventListener("click", () => {
  if (!getPlayerInteractionTarget()) {
    updatePlayerInteractionButton();
    return;
  }
  handlePlayerInteraction();
});
changeKeyColorButton.addEventListener("click", cycleKeyColor);
controlModeButton.addEventListener("click", toggleControlMode);
magnetStrengthSlider.addEventListener("input", updateMagnetStrength);
canvas.addEventListener("click", onCanvasClick);
worldCanvas.addEventListener("click", onWorldCanvasClick);
canvas.addEventListener("pointermove", onCanvasPointerMove);
canvas.addEventListener("pointerleave", () => {
  hoveredTileIndex = -1;
  drawBoard();
});
window.addEventListener("keydown", onGameKeyDown);
window.addEventListener("keyup", onCanvasKeyUp);
window.addEventListener("blur", clearMovementInputs);
window.addEventListener("pointerup", onTouchMovementPointerEnd);
window.addEventListener("pointercancel", onTouchMovementPointerEnd);
[
  gamePlayArea,
  touchControls
].forEach((element) => {
  element.addEventListener("selectstart", preventGameplaySelection);
  element.addEventListener("contextmenu", preventGameplaySelection);
});
gamePlayArea.addEventListener("wheel", (event) => {
  event.preventDefault();
}, { passive: false });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearMovementInputs();
    pauseLevelTimer();
  } else {
    resumeLevelTimer();
  }
});
touchMovementButtons.forEach((button) => {
  button.addEventListener("pointerdown", onTouchMovementPointerDown);
  button.addEventListener("lostpointercapture", onTouchMovementPointerEnd);
});
canvas.addEventListener("focus", drawBoard);
canvas.addEventListener("blur", drawBoard);
worldCanvas.addEventListener("focus", drawBoard);
worldCanvas.addEventListener("blur", drawBoard);

if ("ResizeObserver" in window) {
  const resizeObserver = new ResizeObserver(drawBoard);
  resizeObserver.observe(canvas);
  resizeObserver.observe(worldCanvas);
} else {
  window.addEventListener("resize", drawBoard);
}

updateLevelHud();
updateTouchControlsEnabled();
updateRunHud();
startNewBoard();