// ============================================================
// deck.js — Sequence Table by Mir Ahmed Malik
// Two full standard decks (104 cards total, Jacks included).
// Two-eyed Jacks (wild, place anywhere): JD, JC
// One-eyed Jacks (remove an opponent chip): JH, JS
// ============================================================

const SUITS = ["S", "H", "D", "C"];
const RANKS = ["2","3","4","5","6","7","8","9","10","J","Q","K","A"];

const TWO_EYED_JACKS = ["JD", "JC"];
const ONE_EYED_JACKS = ["JH", "JS"];

function buildDeck() {
  const oneDeck = [];
  for (const r of RANKS) for (const s of SUITS) oneDeck.push(r + s);
  return [...oneDeck, ...oneDeck]; // 2 decks = 104 cards
}

function shuffle(deck) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isTwoEyedJack(card) { return TWO_EYED_JACKS.includes(card); }
function isOneEyedJack(card) { return ONE_EYED_JACKS.includes(card); }
function isJack(card) { return isTwoEyedJack(card) || isOneEyedJack(card); }

window.SequenceDeck = {
  buildDeck, shuffle, isTwoEyedJack, isOneEyedJack, isJack,
  TWO_EYED_JACKS, ONE_EYED_JACKS
};
