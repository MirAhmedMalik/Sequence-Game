const { createGame } = require('./server/game');
const { chooseAiMove } = require('./server/ai');
const game = createGame([
  { id: 'p1', name: 'Player', type: 'human', color: 'blue' },
  { id: 'bot1', name: 'Bot 1', type: 'ai', color: 'green' }
]);

const state = game.state;
const hand = game.getHand('bot1');
const locs = state.cardLocations;
const grid = state.grid;

console.log("Testing AI move...");
try {
   const move = chooseAiMove('bot1', hand, grid, locs, state.drawPile.length, ['p1', 'bot1'], 'medium');
   console.log("AI move:", move);
} catch (e) {
   console.error("AI crash:", e);
}
