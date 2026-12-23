// Tiny synthesized sound: engine hum tied to speed, countdown beeps, pickup
// chirps, boost whoosh, spin wobble and a finish fanfare. No audio files.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return false; }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(speedRatio, drifting) {
      if (!ctx || muted) return;
      engineOsc.frequency.value = 62 + speedRatio * 190 + (drifting ? 26 : 0);
      engineGain.gain.value = 0.028 + speedRatio * 0.035;
    },
    silence() { if (engineGain) engineGain.gain.value = 0; },
    beep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.12); },
    pickup() { tone(660, 0.09, 'sine', 0.14); tone(990, 0.14, 'sine', 0.14, null, 0.07); },
    itemReady() { tone(784, 0.1, 'triangle', 0.16); tone(1175, 0.18, 'triangle', 0.16, null, 0.09); },
    boost() { tone(320, 0.42, 'sawtooth', 0.10, 980); },
    pad() { tone(520, 0.3, 'sawtooth', 0.08, 1240); },
    shell() { tone(900, 0.25, 'square', 0.07, 420); },
    hit() { tone(220, 0.4, 'square', 0.14, 70); },
    shieldPop() { tone(1150, 0.16, 'triangle', 0.14, 700); },
    lap(final) {
      tone(659, 0.14, 'triangle', 0.16);
      tone(880, 0.14, 'triangle', 0.16, null, 0.13);
      if (final) tone(1318, 0.3, 'triangle', 0.18, null, 0.26);
    },
    fanfare() {
      [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.17, null, i * 0.16));
    },
  };
}
