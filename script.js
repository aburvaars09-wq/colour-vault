"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const statusMessage = document.querySelector("#game-status");
const newBoardButton = document.querySelector("#new-board-button");

const BOARD_SIZE = 5;
const COLORS = ["#c9f36b", "#f2a65a", "#8c7cf0", "#55c7c1", "#ef7187"];
const CELL_GAP = 12;

let board = [];

function roundedRect(x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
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

  const doorX = Math.max(12, width * 0.035);
  const doorY = height * 0.2;
  const doorWidth = Math.min(92, width * 0.19);
  const doorHeight = height * 0.53;
  context.fillStyle = "rgba(9, 13, 20, 0.48)";
  roundedRect(doorX - 7, doorY - 8, doorWidth + 14, doorHeight + 16, 12);
  context.fill();
  const doorGradient = context.createLinearGradient(doorX, doorY, doorX + doorWidth, doorY);
  doorGradient.addColorStop(0, "#526075");
  doorGradient.addColorStop(0.5, "#303b4d");
  doorGradient.addColorStop(1, "#465369");
  context.fillStyle = doorGradient;
  roundedRect(doorX, doorY, doorWidth, doorHeight, 9);
  context.fill();
  context.strokeStyle = "rgba(205, 218, 237, 0.38)";
  context.lineWidth = 2;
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

  context.fillStyle = "#17202c";
  context.beginPath();
  context.arc(doorX + doorWidth * 0.5, doorY + doorHeight * 0.53, 12, 0, Math.PI * 2);
  context.fill();
  context.fillRect(doorX + doorWidth * 0.5 - 4, doorY + doorHeight * 0.53, 8, 19);
  drawKey(width - 48, height * 0.28, 0.68, "#f2c56b");

  context.fillStyle = "rgba(12, 17, 25, 0.44)";
  context.fillRect(0, height - 5, width, 5);
}

function createBoard() {
  return Array.from({ length: BOARD_SIZE * BOARD_SIZE }, () => {
    const colorIndex = Math.floor(Math.random() * COLORS.length);
    return COLORS[colorIndex];
  });
}

function drawBoard() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = window.devicePixelRatio || 1;
  const width = Math.round(bounds.width * pixelRatio);
  const height = Math.round(bounds.height * pixelRatio);

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, bounds.width, bounds.height);
  drawVaultRoom(bounds.width, bounds.height);

  const cellSize = Math.min(
    (bounds.width - CELL_GAP * (BOARD_SIZE - 1) - 24) / BOARD_SIZE,
    (bounds.height - CELL_GAP * (BOARD_SIZE - 1) - 24) / BOARD_SIZE
  );
  const gridWidth = cellSize * BOARD_SIZE + CELL_GAP * (BOARD_SIZE - 1);
  const gridHeight = gridWidth;
  const startX = (bounds.width - gridWidth) / 2;
  const startY = (bounds.height - gridHeight) / 2;

  context.save();
  context.shadowColor = "rgba(7, 11, 18, 0.62)";
  context.shadowBlur = 24;
  context.shadowOffsetY = 8;
  context.fillStyle = "rgba(19, 25, 35, 0.82)";
  roundedRect(startX - 10, startY - 10, gridWidth + 20, gridHeight + 20, 22);
  context.fill();
  context.restore();

  board.forEach((color, index) => {
    const column = index % BOARD_SIZE;
    const row = Math.floor(index / BOARD_SIZE);
    const x = startX + column * (cellSize + CELL_GAP);
    const y = startY + row * (cellSize + CELL_GAP);

    context.fillStyle = "rgba(8, 12, 18, 0.4)";
    roundedRect(x, y + 3, cellSize, cellSize, Math.max(8, cellSize * 0.18));
    context.fill();
    context.save();
    context.shadowColor = `${color}66`;
    context.shadowBlur = 10;
    context.fillStyle = color;
    roundedRect(x, y, cellSize, cellSize, Math.max(8, cellSize * 0.18));
    context.fill();
    context.restore();
    context.strokeStyle = "rgba(255, 255, 255, 0.35)";
    context.lineWidth = 1.5;
    roundedRect(x + 1, y + 1, cellSize - 2, cellSize - 2, Math.max(7, cellSize * 0.16));
    context.stroke();
  });
}

function startNewBoard() {
  board = createBoard();
  drawBoard();
  statusMessage.textContent = "A fresh board is ready.";
}

newBoardButton.addEventListener("click", startNewBoard);

if ("ResizeObserver" in window) {
  const resizeObserver = new ResizeObserver(drawBoard);
  resizeObserver.observe(canvas);
} else {
  window.addEventListener("resize", drawBoard);
}

board = createBoard();
drawBoard();
// Second commit - updated colour vault