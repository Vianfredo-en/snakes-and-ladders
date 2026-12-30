export function createGame(config, random = Math.random) {
  const game = structuredClone(config);

  function currentPlayer() {
    return game.players.find((player) => player.id === game.state.currentTurnPlayerId);
  }

  function rollDice() {
    return Math.floor(random() * game.rules.diceSides) + 1;
  }

  function movePlayer(diceRoll) {
    if (game.state.status !== "in_progress") {
      throw new Error("The game is already over.");
    }
    if (!Number.isInteger(diceRoll) || diceRoll < 1 || diceRoll > game.rules.diceSides) {
      throw new Error(`Dice roll must be between 1 and ${game.rules.diceSides}.`);
    }

    const player = currentPlayer();
    const oldPosition = player.position;
    player.rolls += 1;
    game.state.lastDiceRoll = diceRoll;

    if (diceRoll === 6) {
      player.consecutiveSixes += 1;
    } else {
      player.consecutiveSixes = 0;
    }

    const turn = {
      turn: game.state.history.length + 1,
      playerId: player.id,
      diceRoll,
      from: oldPosition,
      to: oldPosition,
      effect: null
    };

    if (
      diceRoll === 6 &&
      player.consecutiveSixes >= game.rules.maxConsecutiveSixes
    ) {
      player.consecutiveSixes = 0;
      turn.effect = "three_sixes";
      game.state.history.push(turn);
      game.state.currentTurnPlayerId = nextPlayerId(player.id);
      return snapshot(turn);
    }

    let candidate = oldPosition + diceRoll;
    if (candidate > game.board.winSquare) {
      if (game.rules.requireExactRollToWin) {
        turn.effect = "bounced";
        turn.to = oldPosition;
        game.state.history.push(turn);
        game.state.currentTurnPlayerId =
          diceRoll === 6 && game.rules.extraTurnOnSix
            ? player.id
            : nextPlayerId(player.id);
        return snapshot(turn);
      }
      candidate = game.board.winSquare;
    }

    player.position = candidate;
    turn.to = candidate;

    const ladderDestination = game.board.ladders[String(candidate)];
    if (ladderDestination) {
      player.position = ladderDestination;
      turn.effect = "ladder";
      turn.to = ladderDestination;
    } else {
      const snakes = game.board.snakes;
      const snake = Array.isArray(snakes)
        ? snakes.find((item) => item.head === candidate)
        : snakes[String(candidate)]
          ? { head: candidate, tail: snakes[String(candidate)], path: [candidate, snakes[String(candidate)]] }
          : null;
      if (snake) {
        player.position = snake.tail;
        turn.effect = "snake";
        turn.to = snake.tail;
        turn.snakePath = [...snake.path];
        turn.snakeId = snake.id;
      }
    }

    if (player.position === game.board.winSquare) {
      game.state.status = "won";
      game.state.winnerPlayerId = player.id;
      turn.effect = turn.effect ? `${turn.effect}_win` : "win";
    }

    game.state.history.push(turn);

    if (game.state.status !== "in_progress") {
      return snapshot(turn);
    }

    const getsExtraTurn =
      diceRoll === 6 &&
      game.rules.extraTurnOnSix &&
      player.consecutiveSixes < game.rules.maxConsecutiveSixes;
    game.state.currentTurnPlayerId = getsExtraTurn
      ? player.id
      : nextPlayerId(player.id);

    return snapshot(turn);
  }

  function nextPlayerId(playerId) {
    const index = game.players.findIndex((player) => player.id === playerId);
    return game.players[(index + 1) % game.players.length].id;
  }

  function snapshot(turn) {
    return { game: structuredClone(game), turn };
  }

  return {
    getState: () => structuredClone(game),
    rollDice,
    movePlayer
  };
}
