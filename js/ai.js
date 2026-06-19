// ============================================================
// ai.js — Sequence Table by Mir Ahmed Malik
// SMART AI (heuristic, 1-ply lookahead per candidate move).
//
// FAIRNESS GUARANTEE: this function receives ONLY the board
// (public) and the bot's OWN hand. It has no parameter, no
// closure, and no global reference that exposes the human's or
// the other bot's hand. It literally cannot cheat.
// ============================================================

const AI_DIRECTIONS = [[0,1],[1,0],[1,1],[1,-1]];

// Longest consecutive run (own chip or FREE) passing through (row,col)
// if `owner` occupied that cell right now.
function lineLengthThrough(grid, row, col, owner) {
  let best = 1;
  for (const [dx, dy] of AI_DIRECTIONS) {
    let count = 1;
    for (const sign of [1, -1]) {
      let r = row + dx * sign, c = col + dy * sign;
      while (r >= 0 && r < 10 && c >= 0 && c < 10) {
        const cell = grid[r][c];
        const cellOwner = cell.isFree ? owner : cell.owner; // FREE matches anyone
        if (cellOwner !== owner) break;
        count++;
        r += dx * sign; c += dy * sign;
      }
    }
    if (count > best) best = count;
  }
  return best;
}

function chooseAiMove(botId, hand, grid, cardLocations, drawPileCount, playerIds) {
  const candidates = [];
  const opponents = (playerIds || ["human", "bot1", "bot2"]).filter(id => id !== botId);

  for (const card of hand) {
    let cells = [];
    if (window.SequenceDeck.isTwoEyedJack(card)) {
      for (const row of grid) for (const cell of row) {
        if (!cell.isFree && cell.owner === null) cells.push({ row: cell.row, col: cell.col, kind: "place" });
      }
    } else if (window.SequenceDeck.isOneEyedJack(card)) {
      for (const row of grid) for (const cell of row) {
        if (!cell.isFree && cell.owner !== null && cell.owner !== botId && cell.sequenceCount === 0) {
          cells.push({ row: cell.row, col: cell.col, kind: "remove" });
        }
      }
    } else {
      const locs = cardLocations[card] || [];
      for (const loc of locs) {
        const cell = grid[loc.row][loc.col];
        if (cell.owner === null) cells.push({ row: loc.row, col: loc.col, kind: "place" });
      }
    }

    for (const c of cells) {
      let score = 0;
      
      if (c.kind === "place") {
        const myLine = lineLengthThrough(grid, c.row, c.col, botId);
        // Priority 1: Complete a sequence
        score += myLine >= 5 ? 100000 : myLine * 50;

        // Priority 2: Block opponent's 4-in-a-row
        let maxOppLine = 0;
        for (const opp of opponents) {
          const oLine = lineLengthThrough(grid, c.row, c.col, opp);
          if (oLine > maxOppLine) maxOppLine = oLine;
        }
        score += maxOppLine >= 5 ? 50000 : maxOppLine * 10;
        
        // Priority 4: Smart Jack Usage -> Base penalty
        if (window.SequenceDeck.isTwoEyedJack(card)) {
          score -= 1000;
        }
        
      } else if (c.kind === "remove") {
        const victimOwner = grid[c.row][c.col].owner;
        const threatLine = lineLengthThrough(grid, c.row, c.col, victimOwner);
        
        // Priority 4: Block biggest threat, penalize frivolous use
        score += threatLine >= 4 ? 60000 : threatLine * 10;
        score -= 1000;
      }
      
      candidates.push({ card, row: c.row, col: c.col, kind: c.kind, score });
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => b.score - a.score);
  const topScore = candidates[0].score;
  const top = candidates.filter(c => c.score >= topScore - 10);
  return top[Math.floor(Math.random() * top.length)];
}

window.SequenceAI = { chooseAiMove };
