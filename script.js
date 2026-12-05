"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const statusMessage = document.querySelector("#game-status");
const newBoardButton = document.querySelector("#new-board-button");
const targetSequenceElement = document.querySelector("#target-sequence");
const lockButton = document.querySelector("#lock-button");
const keyButton = document.querySelector("#key-button");
const controlModeButton = document.querySelector("#control-mode-button");
const controlModeLabel = document.querySelector("#control-mode-label");
const magnetStrengthSlider = document.querySelector("#magnet-strength-slider");
const magnetStrengthValue = document.querySelector("#magnet-strength-value");

const BOARD_SIZE = 5;
const COLORS = ["#c9f36b", "#f2a65a", "#8c7cf0", "#55c7c1", "#ef7187"];
const COLOR_NAMES = ["lime", "orange", "violet", "teal", "pink"];
const CELL_GAP = 12;
const PLAYER_RADIUS = 11;
const MAGNET_RANGE = 120;
const PLAYER_ACCELERATION = 760;
const MAGNET_ACCELERATION = 680;
const PLAYER_MAX_SPEED = 220;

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
let keyAvailable = false;
let doorOpenProgress = 0;
let doorIsOpening = false;
let levelComplete = false;
let controlMode = "puzzle";
let magnetStrength = Number(magnetStrengthSlider.value) / 100;
let player = { x: 0, y: 0, vx: 0, vy: 0 };
let playerInitialized = false;
let playerCanvasWidth = 0;
let playerCanvasHeight = 0;
let playerAnimationFrameId = 0;
let lastPlayerFrameTime = 0;
const movementKeys = new Set();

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
  return [
    { x: width * 0.06, y: height * 0.87 },
    { x: width * 0.94, y: height * 0.87 }
  ];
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
}

function drawKey(x, y, scale, color) {
  context.save();
  context.translate(x, y);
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
  const wallGradient = context.createLinearGradient(0, 0, 0, height);
  wallGradient.addColorStop(0, "#354050");
  wallGradient.addColorStop(0.7, "#252d3b");
  wallGradient.addColorStop(1, "#171e29");
  context.fillStyle = wallGradient;
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(width * 0.5, height * 0.28, 8, width * 0.5, height * 0.35, width * 0.72);
  glow.addColorStop(0, "rgba(111, 130, 165, 0.22)");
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
  floorGradient.addColorStop(0, "#303949");
  floorGradient.addColorStop(1, "#1c2430");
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
  context.restore();

  if (keyAvailable) {
    drawKey(width - 48, height * 0.28, 0.68, "#f2c56b");
  }

  context.fillStyle = "rgba(12, 17, 25, 0.44)";
  context.fillRect(0, height - 5, width, 5);
}

function createBoard() {
  const tiles = shuffle(COLORS);
  while (tiles.length < BOARD_SIZE * BOARD_SIZE) {
    tiles.push(COLORS[Math.floor(Math.random() * COLORS.length)]);
  }
  return shuffle(tiles);
}

function createTargetSequence() {
  return shuffle(COLORS);
}

function getBoardLayout(width, height) {
  const cellSize = Math.min(
    (width - CELL_GAP * (BOARD_SIZE - 1) - 24) / BOARD_SIZE,
    (height - CELL_GAP * (BOARD_SIZE - 1) - 24) / BOARD_SIZE
  );
  const gridWidth = cellSize * BOARD_SIZE + CELL_GAP * (BOARD_SIZE - 1);
  const startX = (width - gridWidth) / 2;
  const startY = (height - gridWidth) / 2;
  return { cellSize, gridWidth, startX, startY };
}

function keepPlayerInBounds(width, height) {
  if (!playerInitialized) {
    player.x = width - PLAYER_RADIUS - 12;
    player.y = height * 0.76;
    playerInitialized = true;
  } else if (playerCanvasWidth && playerCanvasHeight &&
    (width !== playerCanvasWidth || height !== playerCanvasHeight)) {
    player.x *= width / playerCanvasWidth;
    player.y *= height / playerCanvasHeight;
  }

  player.x = Math.max(PLAYER_RADIUS, Math.min(width - PLAYER_RADIUS, player.x));
  player.y = Math.max(PLAYER_RADIUS, Math.min(height - PLAYER_RADIUS, player.y));
  playerCanvasWidth = width;
  playerCanvasHeight = height;
}

function updatePlayerPhysics(deltaTime, width, height) {
  if (controlMode !== "player") {
    player.vx = 0;
    player.vy = 0;
    return false;
  }

  const horizontal = Number(movementKeys.has("arrowright") || movementKeys.has("d")) -
    Number(movementKeys.has("arrowleft") || movementKeys.has("a"));
  const vertical = Number(movementKeys.has("arrowdown") || movementKeys.has("s")) -
    Number(movementKeys.has("arrowup") || movementKeys.has("w"));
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

  const doorway = getDoorwayBounds(width, height);
  const doorBlocksPlayer = doorOpenProgress < 1;
  const nextX = player.x + player.vx * deltaTime;
  if (!doorBlocksPlayer || !circleIntersectsRectangle(nextX, player.y, PLAYER_RADIUS, doorway)) {
    player.x = nextX;
  } else {
    player.vx = 0;
  }
  const nextY = player.y + player.vy * deltaTime;
  if (!doorBlocksPlayer || !circleIntersectsRectangle(player.x, nextY, PLAYER_RADIUS, doorway)) {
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

  if (doorOpenProgress >= 1 && !levelComplete && isPlayerInsideDoorway(width, height, false)) {
    levelComplete = true;
    setStatus("You passed through the vault door! Level complete.", "success");
    scheduleDoorClose(2800);
  }

  const remainingSpeed = Math.hypot(player.vx, player.vy);
  const attractionActive = magnetStrength > 0 && nearest && nearest.distance > 2;
  if (!movementKeys.size && remainingSpeed < 0.5 && !attractionActive) {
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
  const shouldContinue = updatePlayerPhysics(deltaTime, playerCanvasWidth, playerCanvasHeight);
  drawBoard();

  if (shouldContinue) {
    playerAnimationFrameId = window.requestAnimationFrame(animatePlayer);
  } else {
    playerAnimationFrameId = 0;
    lastPlayerFrameTime = 0;
  }
}

function startPlayerAnimation() {
  if (controlMode !== "player" || !playerInitialized || playerAnimationFrameId) {
    return;
  }
  lastPlayerFrameTime = 0;
  playerAnimationFrameId = window.requestAnimationFrame(animatePlayer);
}

function drawBoard() {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) {
    return;
  }
  const pixelRatio = window.devicePixelRatio || 1;
  const width = Math.round(bounds.width * pixelRatio);
  const height = Math.round(bounds.height * pixelRatio);

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, bounds.width, bounds.height);
  keepPlayerInBounds(bounds.width, bounds.height);
  drawVaultRoom(bounds.width, bounds.height);
  drawMagneticSurfaces(bounds.width, bounds.height);

  const { cellSize, gridWidth, startX, startY } = getBoardLayout(bounds.width, bounds.height);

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
    const x = startX + column * (cellSize + CELL_GAP);
    const y = startY + row * (cellSize + CELL_GAP);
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
  drawPlayer(bounds.width, bounds.height);
}

function startNewBoard() {
  const bounds = canvas.getBoundingClientRect();
  const keepDoorOpen = doorOpenProgress >= 1 &&
    isPlayerInsideDoorway(bounds.width, bounds.height);
  window.clearTimeout(resetTimeoutId);
  window.clearTimeout(errorTimeoutId);
  window.cancelAnimationFrame(animationFrameId);
  board = createBoard();
  targetSequence = createTargetSequence();
  selectedTileIndices = [];
  selectedColorSequence = [];
  activeTileIndex = 0;
  hoveredTileIndex = -1;
  errorTileIndex = -1;
  keyAvailable = false;
  doorOpenProgress = keepDoorOpen ? 1 : 0;
  doorIsOpening = false;
  levelComplete = keepDoorOpen && levelComplete;
  keyButton.disabled = true;
  renderTargetSequence();
  drawBoard();
  setStatus("A fresh board is ready.");
  if (keepDoorOpen) {
    scheduleDoorClose(250);
  }
  startPlayerAnimation();
}

function getTileAtPoint(x, y, width, height) {
  const { cellSize, startX, startY } = getBoardLayout(width, height);
  for (let index = 0; index < board.length; index += 1) {
    const tileX = startX + (index % BOARD_SIZE) * (cellSize + CELL_GAP);
    const tileY = startY + Math.floor(index / BOARD_SIZE) * (cellSize + CELL_GAP);
    if (x >= tileX && x <= tileX + cellSize && y >= tileY && y <= tileY + cellSize) {
      return index;
    }
  }
  return -1;
}

function handleTileClick(index) {
  if (keyAvailable || doorIsOpening || doorOpenProgress >= 1) {
    setStatus("The sequence is solved. Click the key to open the vault.", "success");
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
    keyAvailable = true;
    keyButton.disabled = false;
    setStatus("Sequence complete! The key is yours. Click it to unlock the vault.", "success");
  } else {
    setStatus(`Correct color ${selectedColorSequence.length} of ${targetSequence.length}. Keep going.`);
  }
  drawBoard();
}

function handleLockClick() {
  if (doorOpenProgress >= 1) {
    setStatus("The vault is open! A new puzzle will begin shortly.", "success");
  } else if (keyAvailable || doorIsOpening) {
    setStatus("The key is ready. Click the key to open the vault.", "success");
  } else {
    setStatus("The lock is closed. Match the color sequence to earn the key.");
  }
}

function handleKeyClick() {
  if (!keyAvailable) {
    setStatus("The key is still locked away. Match the color sequence first.");
    return;
  }
  if (doorIsOpening || doorOpenProgress >= 1) {
    return;
  }

  doorIsOpening = true;
  keyButton.disabled = true;
  setStatus("The key turns... the vault is opening!", "success");
  const animationStart = performance.now();
  const animationDuration = 1100;

  function animateDoor(now) {
    doorOpenProgress = Math.min((now - animationStart) / animationDuration, 1);
    drawBoard();
    if (doorOpenProgress < 1) {
      animationFrameId = window.requestAnimationFrame(animateDoor);
      return;
    }
    doorIsOpening = false;
    setStatus("Success! The vault is open. A fresh puzzle is on its way.", "success");
    scheduleDoorClose(2800);
  }

  animationFrameId = window.requestAnimationFrame(animateDoor);
}

function getPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
    width: bounds.width,
    height: bounds.height
  };
}

function getDoorwayBounds(width, height) {
  const doorX = Math.max(PLAYER_RADIUS * 2, width * 0.035);
  const doorY = height * 0.2;
  const doorWidth = Math.min(92, width * 0.19);
  const doorHeight = height * 0.53;
  return { x: doorX, y: doorY, width: doorWidth, height: doorHeight };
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

function scheduleDoorClose(delay) {
  window.clearTimeout(resetTimeoutId);
  resetTimeoutId = window.setTimeout(() => {
    const bounds = canvas.getBoundingClientRect();
    const playerIsMoving = controlMode === "player" && movementKeys.size > 0;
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
  const point = getPoint(event);
  const tileIndex = getTileAtPoint(point.x, point.y, point.width, point.height);
  if (tileIndex >= 0) {
    activeTileIndex = tileIndex;
    handleTileClick(tileIndex);
    return;
  }

  const keyBounds = {
    x: point.width - 58,
    y: point.height * 0.28 - 8,
    width: 48,
    height: 38
  };
  if (keyAvailable && isWithin(point, keyBounds)) {
    handleKeyClick();
    return;
  }
  if (isWithin(point, getDoorBounds(point.width, point.height))) {
    handleLockClick();
  }
}

function onCanvasPointerMove(event) {
  const point = getPoint(event);
  const nextHoveredTile = getTileAtPoint(point.x, point.y, point.width, point.height);
  if (nextHoveredTile !== hoveredTileIndex) {
    hoveredTileIndex = nextHoveredTile;
    if (nextHoveredTile >= 0) {
      activeTileIndex = nextHoveredTile;
    }
    drawBoard();
  }
}

function onGameKeyDown(event) {
  const movementKey = event.key.toLowerCase();
  const isCanvasFocused = event.target === canvas;
  const isInputFocused = event.target instanceof HTMLElement &&
    event.target.matches("input, textarea, select, [contenteditable='true']");

  if (controlMode === "player") {
    if (!isInputFocused &&
      ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(movementKey)) {
      event.preventDefault();
      movementKeys.add(movementKey);
      startPlayerAnimation();
      return;
    }
    if (isCanvasFocused && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      handleTileClick(activeTileIndex);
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
  controlMode = controlMode === "puzzle" ? "player" : "puzzle";
  movementKeys.clear();
  const playerMode = controlMode === "player";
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
  canvas.setAttribute(
    "aria-label",
    playerMode
      ? "Color Vault player area. Use Arrow Keys or WASD to move. Press Enter to select the focused puzzle tile."
      : "Color Vault puzzle board. Use the arrow keys to choose a tile and Enter to select it."
  );
  canvas.focus();
  drawBoard();
  startPlayerAnimation();
}

function updateMagnetStrength() {
  magnetStrength = Number(magnetStrengthSlider.value) / 100;
  magnetStrengthValue.value = `${magnetStrengthSlider.value}%`;
  magnetStrengthValue.textContent = `${magnetStrengthSlider.value}%`;
  drawBoard();
  startPlayerAnimation();
}

function onCanvasKeyUp(event) {
  movementKeys.delete(event.key.toLowerCase());
}

newBoardButton.addEventListener("click", startNewBoard);
lockButton.addEventListener("click", handleLockClick);
keyButton.addEventListener("click", handleKeyClick);
controlModeButton.addEventListener("click", toggleControlMode);
magnetStrengthSlider.addEventListener("input", updateMagnetStrength);
canvas.addEventListener("click", onCanvasClick);
canvas.addEventListener("pointermove", onCanvasPointerMove);
canvas.addEventListener("pointerleave", () => {
  hoveredTileIndex = -1;
  drawBoard();
});
window.addEventListener("keydown", onGameKeyDown);
window.addEventListener("keyup", onCanvasKeyUp);
window.addEventListener("blur", () => movementKeys.clear());
canvas.addEventListener("focus", drawBoard);
canvas.addEventListener("blur", drawBoard);

if ("ResizeObserver" in window) {
  const resizeObserver = new ResizeObserver(drawBoard);
  resizeObserver.observe(canvas);
} else {
  window.addEventListener("resize", drawBoard);
}

startNewBoard();