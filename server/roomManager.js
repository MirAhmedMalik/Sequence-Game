// ============================================================
// roomManager.js — Sequence Table Room & Game Manager
// Supports: player names, AI difficulty, rematch
// ============================================================

const { createGame } = require('./game');
const { chooseAiMove } = require('./ai');

const activeRooms = new Map();

// ─── Helpers ───
function makeCode() {
  return Math.random().toString(36).substring(2, 6).toUpperCase();
}

const PLAYER_COLORS = ['blue', 'green', 'red', 'purple'];
const PLAYER_LABELS = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];

// ─── Create human multiplayer room ───
function createRoom(hostId, hostName = 'Player') {
  const roomCode = makeCode();
  activeRooms.set(roomCode, {
    roomCode,
    host: hostId,
    difficulty: 'medium',
    players: [{
      id: hostId,
      name: hostName,
      color: PLAYER_COLORS[0],
      isBot: false
    }],
    gameInstance: null,
    isPlaying: false
  });
  return roomCode;
}

// ─── Create bot room ───
function createRoomVersusBots(hostId, botCount, difficulty = 'medium', hostName = 'Player') {
  const roomCode = makeCode();
  const players = [{
    id: hostId,
    name: hostName,
    color: PLAYER_COLORS[0],
    isBot: false
  }];

  const botNames = ['Bot α', 'Bot β', 'Bot γ'];
  for (let i = 0; i < botCount; i++) {
    players.push({
      id: `bot${i + 1}`,
      name: botNames[i],
      color: PLAYER_COLORS[i + 1],
      isBot: true
    });
  }

  activeRooms.set(roomCode, {
    roomCode,
    host: hostId,
    difficulty,
    players,
    gameInstance: null,
    isPlaying: false
  });
  return roomCode;
}

// ─── Join room ───
function joinRoom(roomCode, playerId, playerName = 'Player') {
  const room = activeRooms.get(roomCode);
  if (!room)          return { ok: false, message: 'Room not found' };
  if (room.isPlaying) return { ok: false, message: 'Game already started' };
  if (room.players.length >= 3) return { ok: false, message: 'Room is full (max 3 players)' };
  if (room.players.some(p => p.id === playerId)) return { ok: true, room };

  const idx = room.players.length;
  room.players.push({
    id: playerId,
    name: playerName,
    color: PLAYER_COLORS[idx],
    isBot: false
  });
  return { ok: true, room };
}

// ─── Start game ───
function startGame(roomCode) {
  const room = activeRooms.get(roomCode);
  if (!room || room.players.length < 2) return false;

  const playerConfigs = room.players.map(p => ({
    id:    p.id,
    name:  p.name,
    type:  p.isBot ? 'ai' : 'human',
    color: p.color
  }));

  room.gameInstance = createGame(playerConfigs);
  room.isPlaying = true;
  return true;
}

// ─── Rematch: reset game state, keep same room & players ───
function rematch(roomCode) {
  const room = activeRooms.get(roomCode);
  if (!room) return;
  room.gameInstance = null;
  room.isPlaying = false;
}

// ─── Get room state (for lobby display) ───
function getRoomState(roomCode) {
  const room = activeRooms.get(roomCode);
  if (!room) return null;
  return {
    roomCode:  room.roomCode,
    host:      room.host,
    players:   room.players,
    isPlaying: room.isPlaying
  };
}

// ─── Broadcast game state to all + hands to each player ───
function broadcastGameState(io, roomCode) {
  const room = activeRooms.get(roomCode);
  if (!room || !room.isPlaying) return;

  const gameState = room.gameInstance.state;
  io.to(roomCode).emit('gameStateUpdate', gameState);

  room.players.forEach(p => {
    const hand = room.gameInstance.getHand(p.id);
    if (hand) io.to(p.id).emit('handUpdate', hand);
  });
}

// ─── Handle a move (human) ───
function handleMove(io, roomCode, playerId, action) {
  const room = activeRooms.get(roomCode);
  if (!room || !room.isPlaying) return { ok: false, error: 'No active game' };

  const { type, card, row, col } = action;
  let result;
  if (type === 'playMove')     result = room.gameInstance.playMove(playerId, card, row, col);
  else if (type === 'exchangeDead') result = room.gameInstance.exchangeDeadCard(playerId, card);
  else return { ok: false, error: 'Invalid action type' };

  if (result.ok) {
    broadcastGameState(io, roomCode);
    scheduleAiTurns(io, roomCode);
  }
  return result;
}

// ─── AI turn scheduling ───
function scheduleAiTurns(io, roomCode) {
  const room = activeRooms.get(roomCode);
  if (!room || !room.isPlaying) return;
  const state = room.gameInstance.state;
  if (state.winner) return;
  const cur = room.gameInstance.currentPlayer();
  if (cur.type !== 'ai') return;
  setTimeout(() => runAiTurn(io, roomCode, cur.id), 1100);
}

function runAiTurn(io, roomCode, botId) {
  const room = activeRooms.get(roomCode);
  if (!room || !room.isPlaying) return;
  const game = room.gameInstance;
  if (game.state.winner || game.currentPlayer().id !== botId) return;

  const hand       = game.getHand(botId);
  const playerIds  = room.players.map(p => p.id);
  const difficulty = room.difficulty || 'medium';

  const move = chooseAiMove(
    botId, hand, game.state.grid, game.state.cardLocations,
    game.state.drawPile.length, playerIds, difficulty
  );

  if (move) {
    game.playMove(botId, move.card, move.row, move.col);
  } else {
    const deadCard = hand.find(c => game.isCardDead(c));
    if (deadCard) {
      game.exchangeDeadCard(botId, deadCard);
    } else {
      game.state.log.push(`${game.currentPlayer().name} has no valid moves — skipping.`);
      game.state.currentPlayerIndex =
        (game.state.currentPlayerIndex + 1) % game.state.players.length;
    }
  }

  broadcastGameState(io, roomCode);

  if (!game.state.winner && game.currentPlayer().type === 'ai') {
    setTimeout(() => runAiTurn(io, roomCode, game.currentPlayer().id), 1200);
  }
}

module.exports = {
  activeRooms, createRoom, createRoomVersusBots, joinRoom,
  startGame, rematch, getRoomState, broadcastGameState,
  handleMove, scheduleAiTurns
};
