// Every tuning number and colour in one place. The playfield is a fixed 1280x800 logical
// area; the layout scales to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

export const GRID = 4;
export const MIN_WORD = 3;
export const MAX_WORD = 7;
export const ROUND_SECONDS = 90;
export const ROUNDS = 3;
/** Points target per round; reaching it clears the round early with a time bonus. */
export const TARGETS = [60, 90, 120];
/** Time bonus points per second left when a round is cleared early. */
export const TIME_BONUS_PER_SECOND = 2;
/** The chain multiplier caps here (1st word x1, 2nd x2, ... up to x5). */
export const MAX_MULTIPLIER = 5;
/** A word that uses the gold tile scores double. */
export const GOLD_DOUBLE = 2;

/**
 * Letter bag for dealing tiles, weighted by English frequency (vowels kept common so
 * boards stay playable). Drawn one letter at a time, with replacement.
 */
export const LETTER_BAG =
  'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOOUUUUUU' +
  'NNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

export const PALETTE = {
  backdrop: '#14332c',
  felt: '#1d4a3e',
  feltDark: '#173c32',
  panel: '#f7efdc',
  panelEdge: '#d9c9a3',
  tile: '#fdf8ea',
  tileEdge: '#cbb98d',
  tileSelected: '#f4b942',
  tileGold: '#f2c94c',
  tileGoldEdge: '#b8860b',
  ink: '#22312b',
  muted: '#6b7a72',
  accent: '#e76f51',
  gold: '#f4b942',
  good: '#2a9d8f',
  bad: '#d64545',
  banner: '#f4b942',
  bannerInk: '#3a2a00',
};

export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_LETTER = 'Georgia, "Times New Roman", serif';

/** Where the best total score is kept between visits (this browser only). */
export const BEST_KEY = 'chainspell.best';
