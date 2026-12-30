import { createGame } from "./src/game.js";

let config;
let game;

async function startNewGame() {
  if (!config) {
    config = await fetch("./game-config.json").then((response) => response.json());
  }
  game = createGame(config);
  document.querySelector("#dice").textContent = "•";
  render();
}

function boardNumbers() {
  const numbers = [];
  for (let row = 10; row >= 1; row -= 1) {
    const start = (row - 1) * 10 + 1;
    const rowNumbers = Array.from({ length: 10 }, (_, index) => start + index);
    numbers.push(...(row % 2 === 0 ? rowNumbers.reverse() : rowNumbers));
  }
  return numbers;
}

function squareCenter(number) {
  const rowFromBottom = Math.floor((number - 1) / 10);
  const offset = (number - 1) % 10;
  const column = rowFromBottom % 2 === 0 ? offset : 9 - offset;
  const row = 9 - rowFromBottom;
  return `${column * 10 + 5},${row * 10 + 5}`;
}

function smoothSnakePath(points) {
  const coordinates = points.map((point) => point.split(",").map(Number));
  let path = `M ${coordinates[0].join(" ")}`;

  for (let index = 1; index < coordinates.length - 1; index += 1) {
    const previous = coordinates[index - 1];
    const corner = coordinates[index];
    const next = coordinates[index + 1];
    const incoming = [corner[0] - previous[0], corner[1] - previous[1]];
    const outgoing = [next[0] - corner[0], next[1] - corner[1]];
    const incomingLength = Math.hypot(...incoming);
    const outgoingLength = Math.hypot(...outgoing);
    const radius = Math.min(2.2, incomingLength / 3, outgoingLength / 3);
    const before = [
      corner[0] - (incoming[0] / incomingLength) * radius,
      corner[1] - (incoming[1] / incomingLength) * radius
    ];
    const after = [
      corner[0] + (outgoing[0] / outgoingLength) * radius,
      corner[1] + (outgoing[1] / outgoingLength) * radius
    ];
    path += ` L ${before.join(" ")} Q ${corner.join(" ")} ${after.join(" ")}`;
  }

  path += ` L ${coordinates.at(-1).join(" ")}`;
  return path;
}

function drawSnakeBodies(board, snakes) {
  if (!Array.isArray(snakes) || snakes.length === 0) return;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("snake-overlay");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-label", "Snake bodies and tails");

  for (const snake of snakes) {
    const points = snake.path.map(squareCenter);
    const bodyPath = smoothSnakePath(points);
    for (const [className, width] of [
      ["snake-outline", "3.25"],
      ["snake-body", "2.55"],
      ["snake-scales", "0.55"]
    ]) {
      const body = document.createElementNS("http://www.w3.org/2000/svg", "path");
      body.setAttribute("d", bodyPath);
      body.setAttribute("class", className);
      body.setAttribute("stroke-width", width);
      svg.append(body);
    }

    const [headX, headY] = points[0].split(",").map(Number);
    const [neckX, neckY] = points[1].split(",").map(Number);
    const headAngle = Math.atan2(neckY - headY, neckX - headX) * 180 / Math.PI + 180;
    const head = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    head.setAttribute("cx", headX);
    head.setAttribute("cy", headY);
    head.setAttribute("rx", "2.15");
    head.setAttribute("ry", "1.55");
    head.setAttribute("transform", `rotate(${headAngle} ${headX} ${headY})`);
    head.setAttribute("class", "snake-head");
    svg.append(head);

    const faceDirection = [
      Math.cos(headAngle * Math.PI / 180),
      Math.sin(headAngle * Math.PI / 180)
    ];
    const eyeSide = [-faceDirection[1], faceDirection[0]];
    for (const side of [-1, 1]) {
      const eye = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      eye.setAttribute("cx", headX + faceDirection[0] * 0.75 + eyeSide[0] * side * 0.65);
      eye.setAttribute("cy", headY + faceDirection[1] * 0.75 + eyeSide[1] * side * 0.65);
      eye.setAttribute("r", "0.32");
      eye.setAttribute("class", "snake-eye");
      svg.append(eye);
    }

    const [beforeTailX, beforeTailY] = points.at(-2).split(",").map(Number);
    const [tailX, tailY] = points.at(-1).split(",").map(Number);
    const tailDirection = [
      (tailX - beforeTailX) / 10,
      (tailY - beforeTailY) / 10
    ];
    const tailNormal = [-tailDirection[1], tailDirection[0]];
    const tailBase = [tailX - tailDirection[0] * 2.3, tailY - tailDirection[1] * 2.3];
    const tailTip = [tailX + tailDirection[0] * 0.65, tailY + tailDirection[1] * 0.65];
    const tail = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    tail.setAttribute("points", [
      [tailBase[0] + tailNormal[0] * 1.2, tailBase[1] + tailNormal[1] * 1.2],
      [tailBase[0] - tailNormal[0] * 1.2, tailBase[1] - tailNormal[1] * 1.2],
      tailTip
    ].map((point) => point.join(",")).join(" "));
    tail.setAttribute("class", "snake-tail");
    svg.append(tail);
  }

  board.append(svg);
}

function renderBoard() {
  const state = game.getState();
  const board = document.querySelector("#board");
  board.replaceChildren();

  for (const number of boardNumbers()) {
    const square = document.createElement("div");
    square.className = "square";
    square.dataset.square = String(number);

    if (state.board.ladders[String(number)]) {
      square.classList.add("ladder-square");
      square.insertAdjacentHTML("beforeend",
        `<span class="transport" title="Ladder to ${state.board.ladders[String(number)]}">🪜</span>`);
    }
    const snake = Array.isArray(state.board.snakes)
      ? state.board.snakes.find((item) => item.head === number)
      : null;
    const legacySnakeDestination = Array.isArray(state.board.snakes)
      ? null
      : state.board.snakes[String(number)];
    if (snake || legacySnakeDestination) {
      square.classList.add("snake-square");
      const destination = snake?.tail ?? legacySnakeDestination;
      square.title = `Snake ${snake?.id ?? ""} to ${destination}`.trim();
    }

    const label = document.createElement("span");
    label.className = "square-number";
    label.textContent = String(number);
    square.append(label);
    const pieces = document.createElement("div");
    pieces.className = "pieces";
    for (const player of state.players) {
      if (player.position === number) {
        const piece = document.createElement("span");
        piece.className = "piece";
        piece.style.background = player.color;
        piece.title = player.name;
        pieces.append(piece);
      }
    }
    square.append(pieces);
    board.append(square);
  }

  drawSnakeBodies(board, state.board.snakes);
}

function effectText(turn) {
  if (turn.effect?.includes("ladder")) return " climbed a ladder";
  if (turn.effect?.includes("snake")) return " slid down a snake";
  if (turn.effect === "bounced") return " bounced at 100";
  if (turn.effect === "three_sixes") return " lost the turn on three sixes";
  if (turn.effect?.includes("win")) return " wins!";
  return "";
}

function render() {
  const state = game.getState();
  const current = state.players.find(
    (player) => player.id === state.state.currentTurnPlayerId
  );
  document.querySelector("#turn-name").textContent =
    state.state.winnerPlayerId
      ? state.players.find((player) => player.id === state.state.winnerPlayerId).name
      : current.name;
  document.querySelector("#turn-label").textContent =
    state.state.winnerPlayerId ? "Winner" : "Current turn";

  document.querySelector("#players").innerHTML = state.players.map((player) => `
    <div class="player-row">
      <span class="player-dot" style="background:${player.color}"></span>
      <strong>${player.name}</strong>
      <span>Square ${player.position}</span>
    </div>
  `).join("");

  const history = document.querySelector("#history");
  history.innerHTML = [...state.state.history].reverse().slice(0, 8).map((turn) => {
    const player = state.players.find((candidate) => candidate.id === turn.playerId);
    return `<li>${player.name}: ${turn.diceRoll} — ${turn.from} → ${turn.to}${effectText(turn)}</li>`;
  }).join("");

  const rollButton = document.querySelector("#roll");
  rollButton.disabled = state.state.status !== "in_progress";
  rollButton.textContent =
    state.state.status === "won" ? "Game over" : "Roll dice";
  renderBoard();
}

async function animateSnake(playerId, path) {
  const state = game.getState();
  const player = state.players.find((candidate) => candidate.id === playerId);
  const rollButton = document.querySelector("#roll");
  rollButton.disabled = true;

  for (const squareNumber of path) {
    const square = document.querySelector(`.square[data-square="${squareNumber}"]`);
    const piece = [...square?.querySelectorAll(".piece") ?? []]
      .find((candidate) => candidate.title === player.name);
    if (square && (!piece || squareNumber === path[0])) {
      let movingPiece = piece;
      if (!movingPiece) {
        for (const candidateSquare of document.querySelectorAll(".square")) {
          movingPiece = [...candidateSquare.querySelectorAll(".piece")]
            .find((candidate) => candidate.title === player.name);
          if (movingPiece) break;
        }
      }
      if (movingPiece) {
        const pieces = square.querySelector(".pieces");
        pieces.append(movingPiece);
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 260));
  }

  render();
}

document.querySelector("#roll").addEventListener("click", async () => {
  if (game.getState().state.status !== "in_progress") return;
  const diceRoll = game.rollDice();
  const diceFaces = ["", "•", "••", "•••", "••••", "•••••", "••••••"];
  document.querySelector("#dice").textContent = diceFaces[diceRoll];
  const result = game.movePlayer(diceRoll);
  render();
  if (
    result.turn.effect === "snake" &&
    game.getState().rules.animateSnakeAlongPath
  ) {
    await animateSnake(result.turn.playerId, result.turn.snakePath);
  } else {
    render();
  }
});

document.querySelector("#new-game").addEventListener("click", startNewGame);
startNewGame();
