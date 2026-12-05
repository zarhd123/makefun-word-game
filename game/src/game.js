// CHAINSPELL's rules and state, with no drawing and no browser in it: rounds, the
// 90-second timer, the chain rule, scoring and feedback. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without the game
// knowing about screens or sound. The current word is a path of tile indices.

import {
  GOLD_DOUBLE,
  MAX_MULTIPLIER,
  MAX_WORD,
  MIN_WORD,
  ROUNDS,
  ROUND_SECONDS,
  TARGETS,
  TIME_BONUS_PER_SECOND,
} from './config.js';
import { createBoard, findPath, neighbours, refillTiles, reshuffleBoard } from './board.js';
import { WORD_SET } from './words.js';

export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_OVER = 'over';

export const EVENT_VALID = 1;
export const EVENT_INVALID = 2;
export const EVENT_ROUND_END = 4;
export const EVENT_GAME_OVER = 8;

export function createGame(random) {
  const state = {
    random,
    screen: SCREEN_HOWTO,
    round: 1,
    roundScore: 0,
    totalScore: 0,
    best: 0,
    timeLeft: ROUND_SECONDS,
    target: TARGETS[0],
    chain: 0,
    /** The letter the next word must start with; null before the first word. */
    chainLetter: null,
    board: createBoard(random),
    /** The word being spelled: tile indices in order, plus its letters. */
    path: [],
    word: '',
    feedback: '',
    feedbackKind: '',
    wordsPlayed: [],
    bestWord: null,
    timeBonus: 0,
    targetReached: false,
    muted: false,
    /** True when the how-to panel was opened mid-round (it pauses the round). */
    pausedForHowto: false,
    roundScores: [],
  };

  function resetRound() {
    state.board = createBoard(random);
    state.path = [];
    state.word = '';
    state.roundScore = 0;
    state.timeLeft = ROUND_SECONDS;
    state.target = TARGETS[state.round - 1];
    state.chain = 0;
    state.chainLetter = null;
    state.wordsPlayed = [];
    state.bestWord = null;
    state.timeBonus = 0;
    state.targetReached = false;
    state.feedback = 'Spell any word of 3+ letters to start the chain.';
    state.feedbackKind = 'hint';
  }

  function startGame() {
    state.round = 1;
    state.totalScore = 0;
    state.roundScores = [];
    resetRound();
    state.screen = SCREEN_PLAY;
  }

  function endRound(reached) {
    state.targetReached = reached;
    if (reached) {
      state.timeBonus = Math.ceil(state.timeLeft) * TIME_BONUS_PER_SECOND;
      state.roundScore += state.timeBonus;
    }
    state.totalScore += state.roundScore;
    state.roundScores.push(state.roundScore);
    state.path = [];
    state.word = '';
    state.screen = state.round >= ROUNDS ? SCREEN_OVER : SCREEN_ROUND_END;
    return state.screen === SCREEN_OVER ? EVENT_GAME_OVER : EVENT_ROUND_END;
  }

  function nextRound() {
    state.round += 1;
    resetRound();
    state.screen = SCREEN_PLAY;
  }

  /** The multiplier for the next valid word: x1, x2, ... up to the cap. */
  function multiplier() {
    return Math.min(state.chain + 1, MAX_MULTIPLIER);
  }

  function setFeedback(text, kind) {
    state.feedback = text;
    state.feedbackKind = kind;
  }

  function canSelect(index) {
    if (state.path.length === 0) return true;
    if (state.path.includes(index)) return false;
    return neighbours(state.path[state.path.length - 1]).includes(index);
  }

  /**
   * Tap a tile: add it when it touches the word so far, tap the last tile again to
   * take it back. Returns false when the tile cannot join the word.
   */
  function selectTile(index) {
    if (state.screen !== SCREEN_PLAY) return false;
    if (state.path.length > 0 && state.path[state.path.length - 1] === index) {
      state.path.pop();
      state.word = state.word.slice(0, -1);
      return true;
    }
    if (!canSelect(index)) {
      setFeedback('Tiles must touch — pick a neighbour of the last letter.', 'bad');
      return false;
    }
    state.path.push(index);
    state.word += state.board.tiles[index].letter;
    return true;
  }

  /**
   * Type a letter: it joins the word on a neighbouring tile holding it (any tile for
   * the first letter). Returns false when no such tile is free.
   */
  function typeLetter(letter) {
    if (state.screen !== SCREEN_PLAY) return false;
    const upper = letter.toUpperCase();
    const last = state.path.length === 0 ? null : state.path[state.path.length - 1];
    const options = last === null
      ? state.board.tiles.map((t) => t.index)
      : neighbours(last);
    const free = options.filter((i) => !state.path.includes(i) && state.board.tiles[i].letter === upper);
    if (free.length === 0) return false;
    // Prefer a tile that keeps the most continuations open: the one with the most
    // free neighbours holding a letter that can extend a listed word.
    let best = free[0];
    let bestCount = -1;
    for (const index of free) {
      const count = neighbours(index).filter((n) => !state.path.includes(n) && n !== index).length;
      if (count > bestCount) {
        bestCount = count;
        best = index;
      }
    }
    state.path.push(best);
    state.word += upper;
    return true;
  }

  function clearWord() {
    state.path = [];
    state.word = '';
  }

  /**
   * Submit the word being spelled. Checks, in order: length, the chain rule, the word
   * list, and that the tiles connect. On success the tiles flip, the chain advances
   * and the score grows; on failure the word stays selected with the reason shown.
   */
  function submitWord() {
    if (state.screen !== SCREEN_PLAY) return 0;
    const word = state.word;
    if (word.length < MIN_WORD) {
      setFeedback(`Too short — words need ${MIN_WORD}+ letters.`, 'bad');
      return EVENT_INVALID;
    }
    if (word.length > MAX_WORD) {
      setFeedback(`Too long — words are at most ${MAX_WORD} letters.`, 'bad');
      return EVENT_INVALID;
    }
    if (state.chainLetter !== null && word[0] !== state.chainLetter) {
      setFeedback(`Chain! This word must start with ${state.chainLetter}.`, 'bad');
      return EVENT_INVALID;
    }
    if (!WORD_SET.has(word.toLowerCase())) {
      setFeedback(`“${word}” is not in the word list — try another.`, 'bad');
      return EVENT_INVALID;
    }
    if (findPath(state.board, word) === null) {
      setFeedback('Those tiles do not connect — spell it on touching tiles.', 'bad');
      return EVENT_INVALID;
    }
    const usedGold = state.path.some((i) => state.board.tiles[i].gold);
    const mult = multiplier();
    let points = word.length * mult;
    if (usedGold) points *= GOLD_DOUBLE;
    state.chain += 1;
    state.roundScore += points;
    const entry = { word, points, chain: state.chain, gold: usedGold };
    state.wordsPlayed.push(entry);
    if (state.bestWord === null || points > state.bestWord.points) state.bestWord = entry;
    state.chainLetter = word[word.length - 1];
    refillTiles(state.board, random, state.path.slice(), state.chainLetter);
    clearWord();
    const goldNote = usedGold ? ' · GOLD ×2!' : '';
    setFeedback(`+${points} — “${word}” · CHAIN ×${Math.min(state.chain, MAX_MULTIPLIER)}${goldNote}`, 'good');
    if (state.roundScore >= state.target) return endRound(true) | EVENT_VALID;
    return EVENT_VALID;
  }

  /** Deal fresh letters (the chain and score stay); the chain letter stays playable. */
  function shuffleBoard() {
    if (state.screen !== SCREEN_PLAY) return;
    clearWord();
    reshuffleBoard(state.board, random, state.chainLetter);
    setFeedback('Fresh letters — the chain letter is still on the board.', 'hint');
  }

  /** One fixed step: the round clock. Returns EVENT_ROUND_END / EVENT_GAME_OVER at 0. */
  function tick(dt) {
    if (state.screen !== SCREEN_PLAY) return 0;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) return endRound(false);
    return 0;
  }

  resetRound();
  return {
    state,
    startGame,
    nextRound,
    selectTile,
    typeLetter,
    clearWord,
    submitWord,
    shuffleBoard,
    tick,
    multiplier,
  };
}
