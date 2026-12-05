"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const statusMessage = document.querySelector("#game-status");
const newBoardButton = document.querySelector("#new-board-button");

const BOARD_SIZE = 5;
const COLORS = ["#c9f36b", "#f2a65a", "#8c7cf0", "#55c7c1", "#ef7187"];
const CELL_GAP = 12;

let board = [];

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

  const cellSize = Math.min(
    (bounds.width - CELL_GAP * (BOARD_SIZE - 1)) / BOARD_SIZE,
    (bounds.height - CELL_GAP * (BOARD_SIZE - 1)) / BOARD_SIZE
  );
  const gridWidth = cellSize * BOARD_SIZE + CELL_GAP * (BOARD_SIZE - 1);
  const gridHeight = gridWidth;
  const startX = (bounds.width - gridWidth) / 2;
  const startY = (bounds.height - gridHeight) / 2;

  board.forEach((color, index) => {
    const column = index % BOARD_SIZE;
    const row = Math.floor(index / BOARD_SIZE);
    const x = startX + column * (cellSize + CELL_GAP);
    const y = startY + row * (cellSize + CELL_GAP);

    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, cellSize, cellSize, Math.max(8, cellSize * 0.18));
    context.fill();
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