// The letter board: a 4x4 grid of tiles, the paths between them, and the refill rules.
// Pure logic, no drawing and no browser in it: the board is data, and every rule that
// keeps a board playable (a word always exists, the chain letter always on the board,
// exactly one gold tile) lives here.
import { GRID, LETTER_BAG } from './config.js';
import { WORD_LIST, wordsStartingWith } from './words.js';

export const TILE_COUNT = GRID * GRID;

export function rowOf(index) {
  return Math.floor(index / GRID);
}

export function colOf(index) {
  return index % GRID;
}

/** The 8 neighbours of a tile (up, down, left, right and diagonals), inside the grid. */
export function neighbours(index) {
  const row = rowOf(index);
  const col = colOf(index);
  const out = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < GRID && c >= 0 && c < GRID) out.push(r * GRID + c);
    }
  }
  return out;
}

function dealLetter(random) {
  return LETTER_BAG[random.int(LETTER_BAG.length)];
}

/**
 * A path of tile indices spelling `word` (each tile once, steps to neighbours), or null.
 * Depth-first search from every tile holding the first letter.
 */
export function findPath(board, word) {
  const letters = word.toUpperCase().split('');
  const used = new Array(TILE_COUNT).fill(false);
  const path = [];
  function walk(pos, depth) {
    if (depth === letters.length) return true;
    for (const next of neighbours(pos)) {
      if (used[next] || board.tiles[next].letter !== letters[depth]) continue;
      used[next] = true;
      path.push(next);
      if (walk(next, depth + 1)) return true;
      path.pop();
      used[next] = false;
    }
    return false;
  }
  for (let start = 0; start < TILE_COUNT; start += 1) {
    if (board.tiles[start].letter !== letters[0]) continue;
    used.fill(false);
    used[start] = true;
    path.length = 0;
    path.push(start);
    if (letters.length === 1 || walk(start, 1)) return path.slice();
  }
  return null;
}

/**
 * Any listed word the board can spell, in a shuffled order so the same board plays
 * differently by seed. When `requiredLetter` is set, only words starting with it count
 * (the chain rule). Returns { word, path } or null.
 */
export function findWord(board, random, requiredLetter) {
  const candidates = random.shuffled(WORD_LIST);
  const need = requiredLetter ? requiredLetter.toUpperCase() : null;
  for (const word of candidates) {
    if (need !== null && word[0].toUpperCase() !== need) continue;
    const path = findPath(board, word);
    if (path !== null) return { word, path };
  }
  return null;
}

/** Stamp `word` onto the board along a random walk starting at `start`. */
function stampWord(board, random, word, start) {
  const letters = word.toUpperCase().split('');
  let pos = start;
  const placed = [pos];
  board.tiles[pos].letter = letters[0];
  for (let depth = 1; depth < letters.length; depth += 1) {
    const free = neighbours(pos).filter((n) => !placed.includes(n));
    if (free.length === 0) return false;
    pos = random.pick(free);
    placed.push(pos);
    board.tiles[pos].letter = letters[depth];
  }
  return true;
}

/**
 * Make the board playable for the chain rule: the required letter is on the board and
 * some listed word starting with it can be spelled. Re-rolls the flipped tiles a few
 * times, then stamps a word outright so the game can never deadlock.
 */
function ensurePlayable(board, random, requiredLetter, flipped) {
  if (requiredLetter === null) {
    return findWord(board, random, null) !== null;
  }
  const need = requiredLetter.toUpperCase();
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (!board.tiles.some((t) => t.letter === need)) {
      board.tiles[random.pick(flipped)].letter = need;
    }
    if (findWord(board, random, need) !== null) return true;
    for (const index of flipped) board.tiles[index].letter = dealLetter(random);
  }
  const words = wordsStartingWith(need).filter((w) => w.length <= 5);
  for (const word of random.shuffled(words)) {
    if (stampWord(board, random, word, random.pick(flipped))) return true;
  }
  return findWord(board, random, need) !== null;
}

/** Exactly one gold tile on the board; a fresh one lands on a refilled tile. */
function placeGold(board, random, preferred) {
  for (const tile of board.tiles) tile.gold = false;
  const spot = preferred.length > 0 ? random.pick(preferred) : random.int(TILE_COUNT);
  board.tiles[spot].gold = true;
  return spot;
}

export function createBoard(random) {
  const board = { tiles: [] };
  for (let index = 0; index < TILE_COUNT; index += 1) {
    board.tiles.push({ letter: dealLetter(random), gold: false, index });
  }
  // A fresh board must already hold a word, or the first move is a dead end.
  let tries = 0;
  while (findWord(board, random, null) === null && tries < 12) {
    for (const tile of board.tiles) tile.letter = dealLetter(random);
    tries += 1;
  }
  placeGold(board, random, []);
  return board;
}

/**
 * Flip the used tiles to new letters. The required chain letter is guaranteed to stay
 * on the board, a word starting with it stays spellable, and a fresh gold tile appears
 * when the old one was used.
 */
export function refillTiles(board, random, usedIndices, requiredLetter) {
  const usedGold = usedIndices.some((i) => board.tiles[i].gold);
  for (const index of usedIndices) board.tiles[index].letter = dealLetter(random);
  ensurePlayable(board, random, requiredLetter, usedIndices);
  if (usedGold || !board.tiles.some((t) => t.gold)) placeGold(board, random, usedIndices);
}

/** Deal a whole fresh board, keeping the chain rule playable. */
export function reshuffleBoard(board, random, requiredLetter) {
  const all = board.tiles.map((t) => t.index);
  for (const index of all) board.tiles[index].letter = dealLetter(random);
  ensurePlayable(board, random, requiredLetter, all);
  placeGold(board, random, []);
}
