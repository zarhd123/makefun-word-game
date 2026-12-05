// Boot and the one loop: input is handled as it arrives, the round clock advances in
// real time (clamped so a hidden tab pauses the game instead of skipping ahead), and
// the renderer repaints only when something changed.
//
// ?seed=N fixes the dealt letters. ?shot=howto|play|chain|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_GAME_OVER,
  EVENT_INVALID,
  EVENT_ROUND_END,
  EVENT_VALID,
  SCREEN_HOWTO,
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_ROUND_END,
  createGame,
} from './game.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const state = game.state;
const audio = createAudio();
const renderer = createRenderer(document);
let best = readBest();
let needsDraw = true;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// Screen readers (and anyone watching the page's text) hear the screen changes.
function announce(message) {
  status.textContent = message;
}

function onSubmit() {
  const events = game.submitWord();
  if (events & EVENT_VALID) audio.valid();
  else if (events & EVENT_INVALID) audio.invalid();
  if (events & EVENT_ROUND_END) {
    audio.roundEnd();
    announce(`Round ${state.round} over. Round score ${state.roundScore}.`);
  } else if (events & EVENT_GAME_OVER) {
    audio.roundEnd();
    if (state.totalScore > best) {
      best = state.totalScore;
      saveBest(best);
    }
    announce(`Game over. Total score ${state.totalScore}. Best ${best}.`);
  }
  needsDraw = true;
}

function onConfirm() {
  if (state.screen === SCREEN_HOWTO) {
    if (state.pausedForHowto) {
      state.pausedForHowto = false;
      state.screen = SCREEN_PLAY;
      document.getElementById('btnStart').textContent = 'Start playing';
      announce('Back to the game.');
    } else {
      game.startGame();
      announce(`Round 1. Target ${state.target} points in 90 seconds.`);
    }
  } else if (state.screen === SCREEN_ROUND_END) {
    game.nextRound();
    announce(`Round ${state.round}. Target ${state.target} points.`);
  } else if (state.screen === SCREEN_OVER) {
    game.startGame();
    announce(`Round 1. Target ${state.target} points in 90 seconds.`);
  } else if (state.screen === SCREEN_PLAY) {
    onSubmit();
  }
  needsDraw = true;
}

function runShot(name) {
  const screen = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(state, screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  createInput(document, game, audio, {
    onChange() {
      needsDraw = true;
    },
    onSubmit,
    onConfirm,
    onToggleSound() {
      const next = !audio.muted;
      audio.setMuted(next);
      state.muted = next;
      needsDraw = true;
    },
    onShowHowto() {
      if (state.screen === SCREEN_PLAY) {
        state.pausedForHowto = true;
        state.screen = SCREEN_HOWTO;
        document.getElementById('btnStart').textContent = 'Back to the game';
        announce('How to play. The round is paused.');
        needsDraw = true;
      }
    },
    onStart: onConfirm,
    onNext: onConfirm,
    onAgain: onConfirm,
  });

  let last = performance.now();
  let lastSecond = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    if (state.screen === SCREEN_PLAY) {
      const events = game.tick(dt);
      if (events & EVENT_ROUND_END) {
        audio.roundEnd();
        announce(`Round ${state.round} over. Round score ${state.roundScore}.`);
        needsDraw = true;
      } else if (events & EVENT_GAME_OVER) {
        audio.roundEnd();
        if (state.totalScore > best) {
          best = state.totalScore;
          saveBest(best);
        }
        announce(`Game over. Total score ${state.totalScore}. Best ${best}.`);
        needsDraw = true;
      }
      const second = Math.ceil(state.timeLeft);
      if (second !== lastSecond) {
        lastSecond = second;
        needsDraw = true;
      }
    }
    if (needsDraw) {
      renderer.draw(state, state.screen, best);
      needsDraw = false;
    }
  }

  announce('CHAINSPELL. How to play: spell words on touching tiles. Every word after the first must start with the last letter of the last word.');
  requestAnimationFrame(frame);
}

// A handle for scripted playtests: the live state and the game API, read-only use.
window.__chainspell = { state, game };

if (shot) runShot(shot);
else runGame();
