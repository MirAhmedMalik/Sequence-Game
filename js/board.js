// ============================================================
// board.js — Sequence Table by Mir Ahmed Malik
// The official board: 10x10 grid, 4 FREE corners.
// Every non-Jack card (48 unique cards x2 = 96) appears exactly
// twice across the 96 playable cells. The layout below is FIXED
// (generated once, never changes between games) — exactly like
// the printed board on a real Sequence set.
//
// NOTE FOR MIR: this layout is structurally identical to the
// official board (same deck composition, same free-corner rule,
// each card appears exactly twice, no Jacks on the board). I
// cannot 100% guarantee it is pixel-for-pixel identical to your
// physical board's exact cell positions. If you have a physical
// board and want an exact match, send a photo and I'll swap in
// the exact layout — every rule and mechanic will be unaffected
// either way.
// ============================================================

const BOARD_SIZE = 10;
const FREE = "FREE";

const OFFICIAL_BOARD = [
  ["FREE","9S","8S","7S","6S","5S","4S","3S","2S","FREE"],
  ["2C","10S","AC","KC","QC","10C","9C","8C","7C","AD"],
  ["3C","QS","2D","9S","8S","7S","6S","5S","6C","KD"],
  ["4C","KS","3D","10S","9H","8H","7H","4S","5C","QD"],
  ["5C","AS","4D","QS","10H","AH","6H","3S","4C","10D"],
  ["6C","2H","5D","KS","QH","KH","5H","2S","3C","9D"],
  ["7C","3H","6D","AS","2H","3H","4H","AD","2C","8D"],
  ["8C","4H","7D","8D","9D","10D","QD","KD","AH","7D"],
  ["9C","5H","6H","7H","8H","9H","10H","QH","KH","6D"],
  ["FREE","10C","QC","KC","AC","2D","3D","4D","5D","FREE"]
];

function buildBoard() {
  const grid = [];
  for (let row = 0; row < BOARD_SIZE; row++) {
    const rowArr = [];
    for (let col = 0; col < BOARD_SIZE; col++) {
      const card = OFFICIAL_BOARD[row][col];
      const isCorner = (card === "FREE");
      rowArr.push({
        row, col,
        card,
        isFree: isCorner,
        owner: isCorner ? "FREE" : null,
        sequenceCount: 0
      });
    }
    grid.push(rowArr);
  }
  return grid;
}

// Map: card code -> list of {row,col} cells where it can be played.
function buildCardLocationMap(grid) {
  const map = {};
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const cell = grid[row][col];
      if (cell.isFree) continue;
      if (!map[cell.card]) map[cell.card] = [];
      map[cell.card].push({ row, col });
    }
  }
  return map;
}

window.SequenceBoard = { BOARD_SIZE, buildBoard, buildCardLocationMap, FREE };
