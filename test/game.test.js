import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createGame } from "../src/game.js";

const config = JSON.parse(fs.readFileSync(new URL("../game-config.json", import.meta.url)));

test("moves and alternates turns", () => {
  const game = createGame(config, () => 0);
  const result = game.movePlayer(3);
  assert.equal(result.turn.to, 4);
  assert.equal(result.game.state.currentTurnPlayerId, "p2");
});

test("ladder and snake effects", () => {
  const ladderConfig = structuredClone(config);
  ladderConfig.players[0].position = 1;
  const ladderGame = createGame(ladderConfig);
  assert.equal(ladderGame.movePlayer(1).turn.to, 38);

  const snakeConfig = structuredClone(config);
  snakeConfig.players[0].position = 10;
  const snakeGame = createGame(snakeConfig);
  const result = snakeGame.movePlayer(6);
  assert.equal(result.turn.to, 6);
  assert.deepEqual(result.turn.snakePath, [16, 6]);
  assert.equal(result.turn.snakeId, "s1");
});

test("three consecutive sixes forfeit the turn", () => {
  const game = createGame(config);
  game.movePlayer(6);
  game.movePlayer(6);
  const result = game.movePlayer(6);
  assert.equal(result.turn.effect, "three_sixes");
  assert.equal(result.game.players[0].consecutiveSixes, 0);
  assert.equal(result.game.state.currentTurnPlayerId, "p2");
});

test("exact roll is required to win", () => {
  const gameConfig = structuredClone(config);
  gameConfig.players[0].position = 98;
  const game = createGame(gameConfig);
  const result = game.movePlayer(3);
  assert.equal(result.turn.effect, "bounced");
  assert.equal(result.game.players[0].position, 98);
  assert.equal(result.game.state.status, "in_progress");
});

test("player wins on square 100", () => {
  const gameConfig = structuredClone(config);
  gameConfig.players[0].position = 94;
  const game = createGame(gameConfig);
  const result = game.movePlayer(6);
  assert.equal(result.game.state.status, "won");
  assert.equal(result.game.state.winnerPlayerId, "p1");
});
