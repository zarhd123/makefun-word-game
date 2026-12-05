// Drawing only: the game state and the current screen in, DOM out. Tiles are real
// <button> elements (keyboard focusable, screen-reader labelled); the HUD, the chain
// banner, the word log and the panels are plain HTML the CSS lays out. Text is only
// written when it changes, so a frame allocates nothing.
import { MAX_MULTIPLIER, ROUND_SECONDS } from './config.js';
import { SCREEN_HOWTO, SCREEN_OVER, SCREEN_PLAY, SCREEN_ROUND_END } from './game.js';
import { TILE_COUNT } from './board.js';

function cachedText(el) {
  let value = null;
  return function set(next) {
    if (next !== value) {
      value = next;
      el.textContent = next;
    }
  };
}

export function createRenderer(doc) {
  const $ = (id) => doc.getElementById(id);
  const boardEl = $('board');
  const tiles = [];
  for (let index = 0; index < TILE_COUNT; index += 1) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'tile';
    button.dataset.index = String(index);
    const letter = doc.createElement('span');
    letter.className = 'tile-letter';
    const order = doc.createElement('span');
    order.className = 'tile-order';
    const star = doc.createElement('span');
    star.className = 'tile-star';
    star.textContent = '★';
    button.append(letter, order, star);
    boardEl.appendChild(button);
    tiles.push({ button, letter, order });
  }

  const setRound = cachedText($('roundText'));
  const setScore = cachedText($('scoreText'));
  const setTarget = cachedText($('targetText'));
  const setTimer = cachedText($('timerText'));
  const setBanner = cachedText($('bannerText'));
  const setBannerSub = cachedText($('bannerSub'));
  const setCurrent = cachedText($('currentWord'));
  const setFeedback = cachedText($('feedback'));
  const setMult = cachedText($('multText'));
  const setBest = cachedText($('bestText'));
  const timerFill = $('timerFill');
  const targetFill = $('targetFill');
  const feedbackEl = $('feedback');
  const logList = $('logList');
  const soundButton = $('btnSound');
  let lastFeedbackKind = '';
  let lastLogKey = '';
  let lastTileKey = '';
  let lastScreen = '';

  function drawTiles(state) {
    // One string key per board arrangement + selection, so unchanged boards cost nothing.
    const key = state.board.tiles.map((t) => `${t.letter}${t.gold ? 'g' : ''}`).join('')
      + '|' + state.path.join(',') + '|' + (state.chainLetter ?? '');
    if (key === lastTileKey) return;
    lastTileKey = key;
    const inPath = new Map(state.path.map((index, order) => [index, order + 1]));
    for (let index = 0; index < TILE_COUNT; index += 1) {
      const tile = state.board.tiles[index];
      const el = tiles[index];
      el.letter.textContent = tile.letter;
      const order = inPath.get(index);
      el.order.textContent = order === undefined ? '' : String(order);
      const classes = ['tile'];
      if (tile.gold) classes.push('gold');
      if (order !== undefined) classes.push('selected');
      else if (
        state.screen === SCREEN_PLAY
        && state.path.length === 0
        && state.chainLetter !== null
        && tile.letter === state.chainLetter
      ) classes.push('chain-start');
      el.button.className = classes.join(' ');
      el.button.setAttribute('aria-label', `Tile ${tile.letter}${tile.gold ? ', gold, double points' : ''}${order === undefined ? '' : `, letter ${order} of your word`}`);
    }
  }

  function drawLog(state) {
    const recent = state.wordsPlayed.slice(-6).reverse();
    const key = recent.map((w) => `${w.word}:${w.points}`).join('|');
    if (key === lastLogKey) return;
    lastLogKey = key;
    logList.innerHTML = '';
    if (recent.length === 0) {
      const li = doc.createElement('li');
      li.className = 'log-empty';
      li.textContent = 'No words yet — your words and points land here.';
      logList.appendChild(li);
      return;
    }
    for (const entry of recent) {
      const li = doc.createElement('li');
      li.textContent = `${entry.word}  +${entry.points}  ·  ×${Math.min(entry.chain, MAX_MULTIPLIER)}${entry.gold ? '  ★ gold' : ''}`;
      logList.appendChild(li);
    }
  }

  function fillPanel(el, title, lines) {
    el.querySelector('.panel-title').textContent = title;
    const list = el.querySelector('.panel-lines');
    list.innerHTML = '';
    for (const line of lines) {
      const li = doc.createElement('li');
      li.textContent = line;
      list.appendChild(li);
    }
  }

  /** Paint one frame: HUD, banner, board, side panel and the overlay for the screen. */
  function draw(state, screen, best) {
    drawTiles(state);
    setRound(`ROUND ${state.round} / 3`);
    // During a round the live total adds the round so far; once a round ends its
    // score is already inside totalScore, so adding it again would double-count.
    setScore(String(state.screen === SCREEN_PLAY ? state.totalScore + state.roundScore : state.totalScore));
    setTarget(`TARGET ${state.target}`);
    const seconds = Math.ceil(state.timeLeft);
    setTimer(`${seconds}s`);
    timerFill.style.width = `${(state.timeLeft / ROUND_SECONDS) * 100}%`;
    timerFill.classList.toggle('low', state.timeLeft <= 10);
    targetFill.style.width = `${Math.min(100, (state.roundScore / state.target) * 100)}%`;
    if (state.chainLetter === null) {
      setBanner('FIRST WORD — ANY LETTER');
      setBannerSub('Spell a word of 3+ letters to start the chain');
    } else {
      setBanner(`NEXT WORD MUST START WITH ${state.chainLetter}`);
      setBannerSub(`Chain ×${Math.min(state.chain, MAX_MULTIPLIER)} · ${state.chain} word${state.chain === 1 ? '' : 's'} in a row · longer chains pay more`);
    }
    setCurrent(state.word === '' ? 'Tap tiles or type…' : state.word.split('').join(' '));
    setFeedback(state.feedback);
    if (state.feedbackKind !== lastFeedbackKind) {
      feedbackEl.className = `feedback ${state.feedbackKind}`;
      lastFeedbackKind = state.feedbackKind;
    }
    setMult(`×${Math.min(state.chain + 1, MAX_MULTIPLIER)}`);
    setBest(`Best total ${best}`);
    soundButton.textContent = state.muted ? '🔇 Sound off' : '🔊 Sound on';
    drawLog(state);

    if (screen !== lastScreen) {
      lastScreen = screen;
      $('howtoOverlay').classList.toggle('hidden', screen !== SCREEN_HOWTO);
      $('roundOverlay').classList.toggle('hidden', screen !== SCREEN_ROUND_END);
      $('overOverlay').classList.toggle('hidden', screen !== SCREEN_OVER);
    }
    if (screen === SCREEN_ROUND_END) {
      fillPanel($('roundOverlay'), state.targetReached ? `Round ${state.round} cleared!` : `Round ${state.round} — time up`, [
        `Round score ${state.roundScore}${state.timeBonus > 0 ? ` (includes +${state.timeBonus} time bonus)` : ''}`,
        `Target was ${state.target} — ${state.targetReached ? 'reached with time to spare' : 'not reached this round'}`,
        `Words played ${state.wordsPlayed.length}${state.bestWord ? ` · best “${state.bestWord.word}” +${state.bestWord.points}` : ''}`,
        `Total so far ${state.totalScore}`,
      ]);
    } else if (screen === SCREEN_OVER) {
      fillPanel($('overOverlay'), 'Game over — nice chaining!', [
        `Total score ${state.totalScore}`,
        `Rounds ${state.roundScores.map((s, i) => `R${i + 1}: ${s}`).join('  ·  ')}`,
        `Best total ${Math.max(best, state.totalScore)}`,
      ]);
    }
    // The board is dead under an overlay; keep it inert for keyboard users too.
    boardEl.classList.toggle('inert', screen !== SCREEN_PLAY);
  }

  return { draw, tiles: tiles.map((t) => t.button) };
}
