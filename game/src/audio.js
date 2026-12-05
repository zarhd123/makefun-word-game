// Sounds only: short WebAudio bleeps, no files. The context is created on the first
// user gesture (browsers block audio before one); every call before that is a no-op.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, at, dur, type, gain) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + at;
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  return {
    /** True once sound is off; the toggle button and the M key flip it. */
    get muted() {
      return muted;
    },
    setMuted(value) {
      muted = value;
    },
    unlock() {
      ensure();
    },
    click() {
      tone(660, 0, 0.06, 'triangle', 0.08);
    },
    valid() {
      tone(523, 0, 0.09, 'triangle', 0.12);
      tone(659, 0.07, 0.09, 'triangle', 0.12);
      tone(784, 0.14, 0.14, 'triangle', 0.12);
    },
    invalid() {
      tone(196, 0, 0.16, 'sawtooth', 0.06);
      tone(147, 0.08, 0.18, 'sawtooth', 0.06);
    },
    roundEnd() {
      tone(523, 0, 0.12, 'triangle', 0.12);
      tone(659, 0.1, 0.12, 'triangle', 0.12);
      tone(784, 0.2, 0.12, 'triangle', 0.12);
      tone(1047, 0.3, 0.25, 'triangle', 0.12);
    },
  };
}
