import fs from "node:fs/promises";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { createGame } from "./game.js";

const config = JSON.parse(await fs.readFile(
  new URL("../game-config.json", import.meta.url),
  "utf8"
));
const game = createGame(config);
const rl = readline.createInterface({ input, output });

console.log("Snakes and Ladders");
console.log("==================");

while (game.getState().state.status === "in_progress") {
  const state = game.getState();
  const player = state.players.find(
    (candidate) => candidate.id === state.state.currentTurnPlayerId
  );
  const answer = await rl.question(
    `\n${player.name}, position ${player.position}. Press Enter to roll (or q to quit): `
  );
  if (answer.trim().toLowerCase() === "q") break;

  const result = game.movePlayer(game.rollDice());
  const turn = result.turn;
  const effectText = {
    ladder: " climbed a ladder",
    snake: " slid down a snake",
    bounced: " bounced at 100",
    three_sixes: " rolled three sixes and forfeits the turn",
    win: " wins!"
  }[turn.effect] ?? "";

  console.log(
    `${player.name} rolled ${turn.diceRoll}: ${turn.from} -> ${turn.to}${effectText}`
  );
}

const finalState = game.getState();
if (finalState.state.winnerPlayerId) {
  const winner = finalState.players.find(
    (player) => player.id === finalState.state.winnerPlayerId
  );
  console.log(`\n${winner.name} wins!`);
}

rl.close();
