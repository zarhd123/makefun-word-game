// The screenshot scenes behind ?shot=howto|play|chain|end. Each one plays the real
// rules forward from a fresh game, steered by a simple autopilot, so the frame is what
// a short game really looks like and the same seed always gives the same frame. Two
// paces: the fast pilot clears rounds (it finds the best word and plays on), the
// human-paced pilot plays one short word every few seconds, the way a person does —
// so the play and chain scenes stay mid-round instead of clearing it.
import { findPath, findWord } from './board.js';
import { WORD_LIST } from './words.js';
import { SCREEN_HOWTO, SCREEN_PLAY, SCREEN_ROUND_END } from './game.js';

/** The fast pilot: submit words until the round ends (target reached or time out). */
function playFast(game) {
  const state = game.state;
  let guard = 0;
  while (state.screen === SCREEN_PLAY && guard < 200) {
    guard += 1;
    const found = findWord(state.board, state.random, state.chainLetter);
    if (found === null) {
      game.tick(2);
      continue;
    }
    for (const index of found.path) game.selectTile(index);
    game.submitWord();
    game.tick(3 + state.random.next() * 2);
  }
}

/** A short word the board can spell (3-4 letters first), or any word when none fits. */
function findShortWord(board, random, requiredLetter) {
  const need = requiredLetter === null ? null : requiredLetter.toUpperCase();
  const short = random.shuffled(WORD_LIST.filter((w) => w.length <= 4));
  for (const word of short) {
    if (need !== null && word[0].toUpperCase() !== need) continue;
    const path = findPath(board, word);
    if (path !== null) return { word, path };
  }
  return findWord(board, random, requiredLetter);
}

/** Play the real game forward for `seconds` at a human pace: one short word, then wait. */
function playHuman(game, seconds) {
  const state = game.state;
  let elapsed = 0;
  while (elapsed < seconds && state.screen === SCREEN_PLAY) {
    const found = findShortWord(state.board, state.random, state.chainLetter);
    if (found === null) {
      game.tick(1);
      elapsed += 1;
      continue;
    }
    for (const index of found.path) game.selectTile(index);
    game.submitWord();
    const rest = 8 + state.random.next() * 2;
    game.tick(rest);
    elapsed += rest;
  }
}

/**
 * Set `game` to the named scene (howto, play, chain or end; any other name is howto)
 * and return the screen to draw over it. Play stages round 2 mid-round, chain stages
 * round 3 with a long chain built, end plays round 1 out to its real finish.
 */
export function stageShot(name, game) {
  const state = game.state;
  if (name === 'play') {
    game.startGame();
    playFast(game);
    if (state.screen !== SCREEN_ROUND_END) return state.screen;
    game.nextRound();
    playHuman(game, 28);
    if (state.screen !== SCREEN_PLAY) return state.screen;
    // Leave a word half-spelled, so the frame shows a word in progress as well
    // as the words already played and the feedback from the last one.
    const next = findShortWord(state.board, state.random, state.chainLetter);
    if (next !== null && next.path.length >= 2) {
      game.selectTile(next.path[0]);
      game.selectTile(next.path[1]);
    }
    return SCREEN_PLAY;
  }
  if (name === 'chain') {
    game.startGame();
    playFast(game);
    if (state.screen !== SCREEN_ROUND_END) return state.screen;
    game.nextRound();
    playFast(game);
    if (state.screen !== SCREEN_ROUND_END) return state.screen;
    game.nextRound();
    playHuman(game, 55);
    return state.screen === SCREEN_PLAY ? SCREEN_PLAY : state.screen;
  }
  if (name === 'end') {
    game.startGame();
    playFast(game);
    return state.screen === SCREEN_ROUND_END ? SCREEN_ROUND_END : SCREEN_PLAY;
  }
  return SCREEN_HOWTO;
}
