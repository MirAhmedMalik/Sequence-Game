// ============================================================
// game.js — Sequence Table by Mir Ahmed Malik
// Core rules engine with ANTI-CHEATING ARCHITECTURE.
//
// Player hands are stored in a PRIVATE Map inside a closure.
// The returned state object contains only PUBLIC information:
//   board, chip positions, whose turn, draw-pile count, etc.
// Hands are NEVER attached to the state — access is only
// through the controlled getHand(playerId) accessor.
//
// AI bots receive their own hand via getHand() and can NEVER
// read another player's cards — blocked at the code level.
// ============================================================

const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]];

/**
 * Creates a new game instance.
 * Returns { state, getHand, playMove, exchangeDeadCard }
 *   - state: public game state (no hands!)
 *   - getHand(playerId): returns a COPY of that player's hand
 *   - playMove / exchangeDeadCard: game actions
 */
function createGame(playerConfigs) {
  const HAND_SIZE = playerConfigs.length === 2 ? 7 : 6;
  // playerConfigs: [{id, name, type:'human'|'ai', color}, ...]  (length 3)
  const grid = window.SequenceBoard.buildBoard();
  const cardLocations = window.SequenceBoard.buildCardLocationMap(grid);
  const fullDeck = window.SequenceDeck.shuffle(window.SequenceDeck.buildDeck());

  // ─── PRIVATE HAND STORAGE (closure-captured, never on state) ───
  const hands = new Map();
  playerConfigs.forEach(p => hands.set(p.id, []));

  // Deal cards round-robin
  let d = 0;
  for (let i = 0; i < HAND_SIZE; i++) {
    for (const p of playerConfigs) {
      hands.get(p.id).push(fullDeck[d++]);
    }
  }
  const drawPile = fullDeck.slice(d);

  // ─── PUBLIC STATE (no hand data!) ───
  const state = {
    grid,
    cardLocations,
    players: playerConfigs.map(p => ({
      id: p.id,
      name: p.name,
      type: p.type,
      color: p.color,
      sequenceCount: 0,
      handCount: HAND_SIZE  // public: how many cards they hold (not which)
    })),
    drawPile,          // cards remaining (public knowledge: count only matters)
    discardPile: [],
    currentPlayerIndex: 0,
    confirmedSequences: [],  // [{cells:[{row,col}...], owner}]
    requiredSequences: playerConfigs.length === 3 ? 1 : 2,
    winner: null,
    log: []
  };

  // ─── CONTROLLED ACCESSOR ───
  function getHand(playerId) {
    const h = hands.get(playerId);
    if (!h) return null;
    return [...h]; // always return a COPY
  }

  // ─── INTERNAL HELPERS ───
  function currentPlayer() {
    return state.players[state.currentPlayerIndex];
  }

  function advanceTurn() {
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  }

  function cellOwnerForSequence(cell) {
    return cell.isFree ? "FREE" : cell.owner;
  }

  function recalcSequences() {
    const grid = state.grid;
    const size = window.SequenceBoard.BOARD_SIZE;
    const seen = new Set(state.confirmedSequences.map(s => s.key));

    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        for (const [dx, dy] of DIRECTIONS) {
          const endRow = row + dx * 4;
          const endCol = col + dy * 4;
          if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) continue;

          const cells = [];
          for (let k = 0; k < 5; k++) cells.push(grid[row + dx * k][col + dy * k]);

          const owners = cells.map(cellOwnerForSequence);
          const realOwners = owners.filter(o => o !== "FREE");
          if (realOwners.length === 0) continue;
          const owner = realOwners[0];
          if (owner === null) continue;
          if (!realOwners.every(o => o === owner)) continue;

          // 2-sequence-per-chip limit (FREE exempt)
          if (!cells.every(c => c.isFree || c.sequenceCount < 2)) continue;

          const key = cells.map(c => `${c.row},${c.col}`).join("|") + ":" + owner;
          if (seen.has(key)) continue;

          seen.add(key);
          state.confirmedSequences.push({
            key, owner,
            cells: cells.map(c => ({ row: c.row, col: c.col }))
          });
          cells.forEach(c => { if (!c.isFree) c.sequenceCount++; });

          const p = state.players.find(pl => pl.id === owner);
          if (p) p.sequenceCount++;
        }
      }
    }
  }

  function checkWinner() {
    const winner = state.players.find(p => p.sequenceCount >= state.requiredSequences);
    if (winner) state.winner = winner.id;
  }

  // ─── PUBLIC: get valid cells for a card ───
  function getValidCellsForCard(playerId, card) {
    const valid = [];
    if (window.SequenceDeck.isTwoEyedJack(card)) {
      for (const row of state.grid) for (const cell of row) {
        if (!cell.isFree && cell.owner === null) valid.push({ row: cell.row, col: cell.col });
      }
    } else if (window.SequenceDeck.isOneEyedJack(card)) {
      for (const row of state.grid) for (const cell of row) {
        if (!cell.isFree && cell.owner !== null && cell.owner !== playerId && cell.sequenceCount === 0) {
          valid.push({ row: cell.row, col: cell.col });
        }
      }
    } else {
      const locs = state.cardLocations[card] || [];
      for (const loc of locs) {
        const cell = state.grid[loc.row][loc.col];
        if (cell.owner === null) valid.push(loc);
      }
    }
    return valid;
  }

  // ─── PUBLIC: is a card dead? ───
  function isCardDead(card) {
    if (window.SequenceDeck.isJack(card)) return false;
    const locs = state.cardLocations[card] || [];
    if (locs.length === 0) return false;
    return locs.every(loc => state.grid[loc.row][loc.col].owner !== null);
  }

  // ─── PUBLIC: play a move ───
  function playMove(playerId, card, row, col) {
    const player = state.players.find(p => p.id === playerId);
    const hand = hands.get(playerId);
    if (!player || currentPlayer().id !== playerId) return { ok: false, error: "Not your turn" };
    if (!hand || !hand.includes(card)) return { ok: false, error: "Card not in hand" };

    const valid = getValidCellsForCard(playerId, card);
    const match = valid.find(v => v.row === row && v.col === col);
    if (!match) return { ok: false, error: "Invalid placement" };

    const cell = state.grid[row][col];

    if (window.SequenceDeck.isOneEyedJack(card)) {
      const removedOwner = cell.owner;
      cell.owner = null;
      state.log.push(`${player.name} removed a ${removedOwner} chip at (${row},${col}) with ${card}`);
    } else {
      cell.owner = playerId;
      state.log.push(`${player.name} placed ${card} at (${row},${col})`);
    }

    // Remove card from hand, discard it, draw replacement
    hand.splice(hand.indexOf(card), 1);
    state.discardPile.push(card);
    if (state.drawPile.length > 0) {
      hand.push(state.drawPile.shift());
    }
    player.handCount = hand.length;

    recalcSequences();
    checkWinner();
    if (!state.winner) advanceTurn();

    return { ok: true };
  }

  // ─── PUBLIC: exchange a dead card ───
  function exchangeDeadCard(playerId, card) {
    const player = state.players.find(p => p.id === playerId);
    const hand = hands.get(playerId);
    if (!player || currentPlayer().id !== playerId) return { ok: false, error: "Not your turn" };
    if (!hand || !hand.includes(card)) return { ok: false, error: "Card not in hand" };
    if (!isCardDead(card)) return { ok: false, error: "Card is not dead" };

    hand.splice(hand.indexOf(card), 1);
    state.discardPile.push(card);
    if (state.drawPile.length > 0) {
      hand.push(state.drawPile.shift());
    }
    player.handCount = hand.length;
    state.log.push(`${player.name} exchanged dead card ${card}`);
    advanceTurn();
    return { ok: true };
  }

  // Return public API — hands map is NEVER exposed
  return {
    state,
    getHand,
    getValidCellsForCard,
    isCardDead,
    playMove,
    exchangeDeadCard,
    currentPlayer
  };
}

window.SequenceGame = { createGame };
