// Emberfall — every sound is synthesised with WebAudio: no sound files, no
// network. A tiny helper builds short tones and filtered noise bursts.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain = 0.1, freq = 1200, delay = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    chop() { noise(0.09, 0.16, 900); tone(180, 0.07, 'triangle', 0.08, 120); },
    pickup() { tone(660, 0.09, 'sine', 0.1, 990); },
    swing() { noise(0.12, 0.06, 2400); },
    hit() { tone(140, 0.12, 'square', 0.1, 70); noise(0.08, 0.1, 700); },
    hurt() { tone(220, 0.25, 'sawtooth', 0.12, 90); },
    growl() { tone(70, 0.6, 'sawtooth', 0.09, 50); },
    craft() { tone(523, 0.1, 'sine', 0.1); tone(659, 0.1, 'sine', 0.1, null, 0.09); tone(784, 0.16, 'sine', 0.1, null, 0.18); },
    build() { noise(0.14, 0.14, 500); tone(240, 0.12, 'triangle', 0.1, 180); },
    eat() { tone(440, 0.07, 'sine', 0.09); tone(520, 0.07, 'sine', 0.09, null, 0.08); },
    dawn() { tone(392, 0.22, 'sine', 0.1); tone(523, 0.22, 'sine', 0.1, null, 0.16); tone(659, 0.3, 'sine', 0.1, null, 0.32); },
    night() { tone(196, 0.4, 'sine', 0.09, 130); tone(147, 0.5, 'sine', 0.08, 98, 0.2); },
    over() { tone(330, 0.3, 'triangle', 0.11, 220); tone(220, 0.4, 'triangle', 0.11, 147, 0.25); tone(165, 0.7, 'triangle', 0.11, 110, 0.5); },
  };
}
