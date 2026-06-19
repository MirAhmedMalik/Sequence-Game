// ============================================================
// ui.js — Sequence Table by Mir Ahmed Malik
// Rendering layer: draws board, cards, chips, and handles
// user interaction. Only accesses a player's hand via the
// controlled getHand() accessor — never reads private state.
// ============================================================

const SUIT_SYMBOLS = { S: "♠", H: "♥", D: "♦", C: "♣" };
const SUIT_COLORS  = { S: "black", H: "red", D: "red", C: "black" };

const CHIP_COLORS = {
  human: "#448aff",   // blue
  bot1:  "#00e676",   // green
  bot2:  "#ff5252",   // red
  bot3:  "#e040fb"    // purple
};

const CHIP_LABELS = {
  human: "🔵",
  bot1:  "🟢",
  bot2:  "🔴",
  bot3:  "🟣"
};

let gameInstance = null;  // set by init()
let selectedCard = null;
let validCells = [];
let humanId = "human";
let isAnimating = false; // block user click during AI animation

// ─── Procedural Audio Engine ───
const SFX = {
  ctx: null,
  init() {
    if (!this.ctx && window.AudioContext) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  },
  playTone(freq, type, duration, vol = 0.1) {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },
  chip() {
    this.init();
    // A woody 'clack' double tone
    this.playTone(600, 'square', 0.05, 0.05);
    setTimeout(() => this.playTone(800, 'sine', 0.1, 0.1), 20);
  },
  card() {
    this.init();
    // A soft paper slide
    this.playTone(200, 'triangle', 0.15, 0.1);
  },
  win() {
    this.init();
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 'sine', 0.5, 0.15), i * 150);
    });
  }
};

// ─── Card display helpers ───
function formatCard(code) {
  if (code === "FREE") return "★";
  const rank = code.slice(0, -1);
  const suit = code.slice(-1);
  return rank + (SUIT_SYMBOLS[suit] || suit);
}

function cardSuitClass(code) {
  if (!code || code === "FREE") return "";
  const suit = code.slice(-1);
  return SUIT_COLORS[suit] === "red" ? "suit-red" : "suit-black";
}

// ─── Main render ───
function renderBoard() {
  const state = gameInstance.state;
  const boardEl = document.getElementById("board");
  boardEl.innerHTML = "";

  for (let row = 0; row < window.SequenceBoard.BOARD_SIZE; row++) {
    for (let col = 0; col < window.SequenceBoard.BOARD_SIZE; col++) {
      const cell = state.grid[row][col];
      const div = document.createElement("div");
      div.className = "cell";
      div.dataset.row = row;
      div.dataset.col = col;

      // FREE corner
      if (cell.isFree) {
        div.classList.add("cell-free");
        div.innerHTML = `<div class="card-inner"><span class="card-center">★</span></div>`;
      } else {
        const suitCls = cardSuitClass(cell.card);
        const rank = cell.card.slice(0, -1);
        const suit = SUIT_SYMBOLS[cell.card.slice(-1)] || cell.card.slice(-1);
        div.innerHTML = `
          <div class="card-inner ${suitCls}">
            <div class="card-corner">${rank}<br>${suit}</div>
            <div class="card-center">${suit}</div>
          </div>
        `;
      }

      // Chip overlay
      if (cell.owner && cell.owner !== "FREE") {
        div.classList.add("has-chip", `chip-${cell.owner}`);
        const chipDot = document.createElement("span");
        chipDot.className = "chip-dot";
        chipDot.textContent = CHIP_LABELS[cell.owner] || "⚪";
        div.appendChild(chipDot);
      }

      // Sequence glow
      if (cell.sequenceCount > 0) {
        div.classList.add("in-sequence");
      }

      // Valid cell highlight
      if (validCells.some(v => v.row === row && v.col === col)) {
        div.classList.add("valid-target");
        div.addEventListener("click", () => onCellClick(row, col));
      }

      boardEl.appendChild(div);
    }
  }
}

function renderHand() {
  const state = gameInstance.state;
  const hand = gameInstance.getHand(humanId);
  const handEl = document.getElementById("hand-cards");
  handEl.innerHTML = "";

  if (!hand) return;

  const isMyTurn = gameInstance.currentPlayer().id === humanId && !state.winner;

  hand.forEach((card, idx) => {
    const btn = document.createElement("button");
    btn.className = "hand-card " + cardSuitClass(card);
    btn.dataset.card = card;
    
    const rank = card.slice(0, -1);
    const suit = SUIT_SYMBOLS[card.slice(-1)] || card.slice(-1);

    btn.innerHTML = `
      <div class="card-corner">${rank}<br>${suit}</div>
      <div class="card-center">${suit}</div>
    `;

    if (selectedCard === card) {
      btn.classList.add("selected");
    }

    const dead = gameInstance.isCardDead(card);
    if (dead) btn.classList.add("dead-card");

    if (isMyTurn) {
      btn.addEventListener("click", () => onCardClick(card, dead));
    } else {
      btn.classList.add("disabled");
    }

    handEl.appendChild(btn);
  });
}

function renderInfo() {
  const state = gameInstance.state;
  const cur = gameInstance.currentPlayer();

  // Turn indicator
  const turnEl = document.getElementById("turn-info");
  const modal = document.getElementById("win-modal");
  
  if (state.winner) {
    const wp = state.players.find(p => p.id === state.winner);
    turnEl.innerHTML = `<span class="winner-text">🏆 ${wp.name} wins! 🏆</span>`;
    
    // Show modal
    document.getElementById("win-title").textContent = `🏆 ${wp.name} wins! 🏆`;
    modal.classList.remove("hidden");
    SFX.win();
  } else {
    turnEl.innerHTML = `<span class="turn-label">Turn:</span> <span class="turn-name" style="color:${CHIP_COLORS[cur.id] || '#fff'}">${cur.name}</span>`;
    modal.classList.add("hidden");
  }

  // Draw pile
  document.getElementById("draw-count").textContent = state.drawPile.length;

  // Sequence scores
  const scoresEl = document.getElementById("scores");
  scoresEl.innerHTML = "";
  for (const p of state.players) {
    const div = document.createElement("div");
    div.className = "score-item";
    div.innerHTML = `
      <span class="score-chip" style="background:${CHIP_COLORS[p.id] || '#888'}"></span>
      <span class="score-name">${p.name}</span>
      <span class="score-val">${p.sequenceCount} / ${state.requiredSequences}</span>
    `;
    scoresEl.appendChild(div);
  }
}

function renderLog() {
  const state = gameInstance.state;
  const logEl = document.getElementById("game-log");
  logEl.innerHTML = "";
  // Show last 8 log entries
  const recent = state.log.slice(-8);
  for (const msg of recent) {
    const li = document.createElement("div");
    li.className = "log-entry";
    li.textContent = msg;
    logEl.appendChild(li);
  }
  logEl.scrollTop = logEl.scrollHeight;
}

function renderAll() {
  renderBoard();
  renderHand();
  renderInfo();
  renderLog();
}

// ─── Interaction handlers ───
function onCardClick(card, isDead) {
  if (isAnimating) return; // blocked by AI animation
  SFX.init(); // enable audio on first user click

  const state = gameInstance.state;
  if (state.winner) return;
  if (gameInstance.currentPlayer().id !== humanId) return;

  if (isDead) {
    // Exchange dead card
    const result = gameInstance.exchangeDeadCard(humanId, card);
    if (result.ok) {
      selectedCard = null;
      validCells = [];
      renderAll();
      scheduleAiTurns();
    }
    return;
  }

  // Toggle selection
  SFX.card();
  const boardEl = document.getElementById("board");
  if (selectedCard === card) {
    selectedCard = null;
    validCells = [];
    boardEl.classList.remove("is-targeting");
  } else {
    selectedCard = card;
    boardEl.classList.add("is-targeting");
    if (window.SequenceDeck.isTwoEyedJack(card)) {
      validCells = [];
      for(let r=0; r<10; r++) for(let c=0; c<10; c++) {
        const cell = state.grid[r][c];
        if (!cell.isFree && cell.owner === null) validCells.push({row: r, col: c});
      }
    } else if (window.SequenceDeck.isOneEyedJack(card)) {
      validCells = [];
      for(let r=0; r<10; r++) for(let c=0; c<10; c++) {
        const cell = state.grid[r][c];
        if (!cell.isFree && cell.owner !== null && cell.owner !== humanId && cell.sequenceCount === 0) validCells.push({row: r, col: c});
      }
    } else {
      validCells = state.cardLocations[card] || [];
      validCells = validCells.filter(loc => state.grid[loc.row][loc.col].owner === null);
    }
  }
  renderAll();
}

function onCellClick(row, col) {
  if (isAnimating) return; // blocked by AI animation
  if (!selectedCard) return;
  const state = gameInstance.state;
  if (state.winner) return;
  if (gameInstance.currentPlayer().id !== humanId) return;

  SFX.chip();
  const result = gameInstance.playMove(humanId, selectedCard, row, col);
  if (result.ok) {
    selectedCard = null;
    validCells = [];
    document.getElementById("board").classList.remove("is-targeting");
    renderAll();
    scheduleAiTurns();
  }
}

// ─── AI turn scheduling ───
function scheduleAiTurns() {
  const state = gameInstance.state;
  if (state.winner) return;

  const cur = gameInstance.currentPlayer();
  if (cur.type !== "ai") return;

  // Delay for visual effect
  setTimeout(() => {
    runAiTurn(cur.id);
  }, 600);
}

function runAiTurn(botId) {
  const state = gameInstance.state;
  if (state.winner) return;
  if (gameInstance.currentPlayer().id !== botId) return;

  const hand = gameInstance.getHand(botId);  // controlled accessor — only own hand
  const playerIds = state.players.map(p => p.id);
  const move = window.SequenceAI.chooseAiMove(
    botId,
    hand,
    state.grid,
    state.cardLocations,
    state.drawPile.length,
    playerIds
  );

  if (move) {
    isAnimating = true; // block user
    // Highlight what the AI is going to do
    const boardEl = document.getElementById("board");
    // Find the child div for the specific row and col
    const cellIndex = move.row * 10 + move.col;
    const targetDiv = boardEl.children[cellIndex];
    
    // Add an attention animation class
    targetDiv.classList.add("ai-target-aiming");
    SFX.card();

    // Log the intent so user can read what's happening
    state.log.push(`${gameInstance.currentPlayer().name} is playing ${move.card}...`);
    renderInfo();
    renderLog();

    // Delay before actual placement
    setTimeout(() => {
      targetDiv.classList.remove("ai-target-aiming");
      SFX.chip();
      gameInstance.playMove(botId, move.card, move.row, move.col);
      isAnimating = false;
      renderAll();

      // If next player is also AI, schedule their turn
      if (!state.winner && gameInstance.currentPlayer().type === "ai") {
        setTimeout(() => {
          runAiTurn(gameInstance.currentPlayer().id);
        }, 1200);
      }
    }, 1200); // 1.2 second dramatic pause
    
  } else {
    // Try to exchange a dead card
    const deadCard = hand.find(c => gameInstance.isCardDead(c));
    if (deadCard) {
      SFX.card();
      gameInstance.exchangeDeadCard(botId, deadCard);
    } else {
      // Extremely rare: no valid move AND no dead cards. Skip turn.
      state.log.push(`${gameInstance.currentPlayer().name} has no valid moves — skipping.`);
      state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    }
    
    renderAll();
    
    if (!state.winner && gameInstance.currentPlayer().type === "ai") {
      setTimeout(() => {
        runAiTurn(gameInstance.currentPlayer().id);
      }, 1200);
    }
  }
}

function initGame() {
  const botSelector = document.querySelector('input[name="bots"]:checked');
  const botCount = botSelector ? parseInt(botSelector.value, 10) : 2;

  const playerConfigs = [
    { id: "human", name: "You", type: "human", color: CHIP_COLORS.human }
  ];

  if (botCount >= 1) playerConfigs.push({ id: "bot1", name: "Bot α", type: "ai", color: CHIP_COLORS.bot1 });
  if (botCount >= 2) playerConfigs.push({ id: "bot2", name: "Bot β", type: "ai", color: CHIP_COLORS.bot2 });
  if (botCount >= 3) playerConfigs.push({ id: "bot3", name: "Bot γ", type: "ai", color: CHIP_COLORS.bot3 });

  gameInstance = window.SequenceGame.createGame(playerConfigs);

  // Expose public state for console debugging (but NOT the hands!)
  window.gameState = gameInstance.state;
  window.getHand = gameInstance.getHand; // for console verification

  selectedCard = null;
  validCells = [];
  document.getElementById("board").classList.remove("is-targeting");
  
  // Hide modal on reset
  document.getElementById("win-modal").classList.add("hidden");
  
  renderAll();

  // If first player is AI (shouldn't be), kick off
  if (gameInstance.currentPlayer().type === "ai") {
    scheduleAiTurns();
  }
}

// New game button
function resetGame() {
  initGame();
}

window.SequenceUI = { initGame, resetGame, SFX };
