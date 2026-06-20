// ============================================================
// ai.js — Sequence Table AI with Easy / Medium / Hard difficulty
// ============================================================

const SequenceDeck = require('./deck');
const AI_DIRECTIONS = [[0,1],[1,0],[1,1],[1,-1]];

function lineLengthThrough(grid, row, col, owner) {
  let best = 1;
  for (const [dx, dy] of AI_DIRECTIONS) {
    let count = 1;
    for (const sign of [1, -1]) {
      let r = row + dx * sign, c = col + dy * sign;
      while (r >= 0 && r < 10 && c >= 0 && c < 10) {
        const cell = grid[r][c];
        const cellOwner = cell.isFree ? owner : cell.owner;
        if (cellOwner !== owner) break;
        count++;
        r += dx * sign; c += dy * sign;
      }
    }
    if (count > best) best = count;
  }
  return best;
}

function chooseAiMove(botId, hand, grid, cardLocations, drawPileCount, playerIds, difficulty = 'medium') {
  const candidates = [];
  const opponents = (playerIds || []).filter(id => id !== botId);

  for (const card of hand) {
    let cells = [];
    if (SequenceDeck.isTwoEyedJack(card)) {
      for (const row of grid) for (const cell of row)
        if (!cell.isFree && cell.owner === null)
          cells.push({ row: cell.row, col: cell.col, kind: 'place' });
    } else if (SequenceDeck.isOneEyedJack(card)) {
      for (const row of grid) for (const cell of row)
        if (!cell.isFree && cell.owner !== null && cell.owner !== botId && cell.sequenceCount === 0)
          cells.push({ row: cell.row, col: cell.col, kind: 'remove' });
    } else {
      const locs = cardLocations[card] || [];
      for (const loc of locs) {
        const cell = grid[loc.row][loc.col];
        if (cell.owner === null) cells.push({ row: loc.row, col: loc.col, kind: 'place' });
      }
    }

    for (const c of cells) {
      let score = 0;
      if (c.kind === 'place') {
        const myLine = lineLengthThrough(grid, c.row, c.col, botId);
        score += myLine >= 5 ? 100000 : myLine * 50;

        // Center-board preference (cells near center are more flexible)
        const centerDist = Math.abs(c.row - 4.5) + Math.abs(c.col - 4.5);
        score += Math.max(0, 10 - centerDist) * 2;

        let maxOppLine = 0;
        for (const opp of opponents) {
          const oLine = lineLengthThrough(grid, c.row, c.col, opp);
          if (oLine > maxOppLine) maxOppLine = oLine;
        }
        score += maxOppLine >= 5 ? 50000 : maxOppLine * 10;

        if (SequenceDeck.isTwoEyedJack(card)) score -= 800;

      } else if (c.kind === 'remove') {
        const victimOwner = grid[c.row][c.col].owner;
        const threatLine  = lineLengthThrough(grid, c.row, c.col, victimOwner);
        score += threatLine >= 4 ? 60000 : threatLine * 12;
        score -= 800;
      }

      candidates.push({ card, row: c.row, col: c.col, kind: c.kind, score });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);

  // ── Easy: pick a random valid move (no strategy) ──
  if (difficulty === 'easy') {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  // ── Medium: pick among the top ~30% best moves ──
  if (difficulty === 'medium') {
    const topScore = candidates[0].score;
    const pool = candidates.filter(c => c.score >= topScore * 0.75);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // ── Hard: always pick the single best move ──
  return candidates[0];
}

module.exports = { chooseAiMove };
