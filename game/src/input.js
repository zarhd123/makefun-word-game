// Keyboard and pointer input. Tile clicks and typed letters go straight to the game;
// one-shot presses (submit, clear, shuffle, sound, start/next/again) are callbacks the
// boot code owns, so input never decides what a press means for the screens.

export function createInput(doc, game, audio, hooks) {
  function pressTile(index) {
    audio.unlock();
    if (game.selectTile(index)) audio.click();
    hooks.onChange();
  }

  doc.getElementById('board').addEventListener('click', (event) => {
    const button = event.target.closest('.tile');
    if (button !== null) pressTile(Number(button.dataset.index));
  });

  doc.getElementById('btnSubmit').addEventListener('click', () => {
    audio.unlock();
    hooks.onSubmit();
  });
  doc.getElementById('btnClear').addEventListener('click', () => {
    game.clearWord();
    hooks.onChange();
  });
  doc.getElementById('btnShuffle').addEventListener('click', () => {
    game.shuffleBoard();
    audio.click();
    hooks.onChange();
  });
  doc.getElementById('btnSound').addEventListener('click', () => {
    hooks.onToggleSound();
  });
  doc.getElementById('btnHowto').addEventListener('click', () => {
    hooks.onShowHowto();
  });
  doc.getElementById('btnStart').addEventListener('click', () => {
    audio.unlock();
    hooks.onStart();
  });
  doc.getElementById('btnNext').addEventListener('click', () => {
    audio.unlock();
    hooks.onNext();
  });
  doc.getElementById('btnAgain').addEventListener('click', () => {
    audio.unlock();
    hooks.onAgain();
  });

  doc.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === 'Enter') {
      event.preventDefault();
      audio.unlock();
      hooks.onConfirm();
      return;
    }
    if (key === 'Backspace') {
      event.preventDefault();
      const path = game.state.path;
      if (path.length > 0) game.selectTile(path[path.length - 1]);
      hooks.onChange();
      return;
    }
    if (key === 'Escape') {
      game.clearWord();
      hooks.onChange();
      return;
    }
    if (key === 'm' || key === 'M') {
      hooks.onToggleSound();
      return;
    }
    if (/^[a-zA-Z]$/.test(key)) {
      event.preventDefault();
      audio.unlock();
      if (game.typeLetter(key)) audio.click();
      hooks.onChange();
    }
  });
}
