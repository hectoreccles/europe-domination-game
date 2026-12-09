// Small synthesised sound effects; nothing is downloaded.
export const SFX = (function () {
  let ctx: AudioContext | null = null,
    on = true;
  try {
    on = localStorage.getItem('edf-sound') !== 'off';
  } catch (_e) {}
  function ac() {
    if (!on) return null;
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq: number, at: number, dur: number, type?: OscillatorType, vol?: number, slide?: number) {
    const c = ac();
    if (!c) return;
    const t = c.currentTime + at,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function thump(at: number, freq?: number, vol?: number) {
    const c = ac();
    if (!c) return;
    const t = c.currentTime + at,
      len = Math.floor(c.sampleRate * 0.25),
      buf = c.createBuffer(1, len, c.sampleRate),
      d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = buf;
    f.type = 'lowpass';
    f.frequency.value = freq || 400;
    g.gain.value = vol || 0.5;
    src.connect(f);
    f.connect(g);
    g.connect(c.destination);
    src.start(t);
    tone(freq ? freq / 3.5 : 90, at, 0.18, 'sine', (vol || 0.5) * 0.4, 50);
  }
  /** A burst of noise through a band-pass filter that sweeps from f0 to f1: paper, quills and wax. */
  function rustle(at: number, dur: number, f0: number, f1: number, q: number, vol: number) {
    const c = ac();
    if (!c) return;
    const t = c.currentTime + at,
      len = Math.floor(c.sampleRate * dur),
      buf = c.createBuffer(1, len, c.sampleRate),
      d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = buf;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(c.destination);
    src.start(t);
  }
  return {
    on: function () {
      return on;
    },
    toggle: function (this: { tick(): void }) {
      on = !on;
      try {
        localStorage.setItem('edf-sound', on ? 'on' : 'off');
      } catch (_e) {}
      if (on) this.tick();
    },
    tick: function () {
      tone(880, 0, 0.05, 'triangle', 0.05);
    },
    /** A quill's three quick strokes: an order written down. */
    quill: function () {
      rustle(0, 0.07, 3200, 4800, 2.5, 0.09);
      rustle(0.08, 0.06, 4200, 3000, 2.5, 0.07);
      rustle(0.15, 0.1, 3600, 5200, 2.5, 0.08);
    },
    /** A seal pressed into wax: a soft thud and the squeeze of the wax. */
    seal: function () {
      thump(0, 320, 0.55);
      rustle(0.02, 0.16, 900, 500, 1.2, 0.07);
    },
    /** A page turned: a swish rising through the paper. */
    page: function () {
      rustle(0, 0.22, 700, 2600, 0.9, 0.06);
    },
    select: function () {
      tone(520, 0, 0.07, 'triangle', 0.08);
      tone(780, 0.05, 0.08, 'triangle', 0.06);
    },
    cancel: function () {
      tone(480, 0, 0.12, 'triangle', 0.07, 300);
    },
    order: function () {
      thump(0, 380, 0.5);
      thump(0.16, 380, 0.45);
    },
    coin: function () {
      tone(1318, 0, 0.09, 'square', 0.04);
      tone(1760, 0.07, 0.22, 'square', 0.04);
    },
    build: function () {
      thump(0, 2400, 0.25);
      thump(0.14, 2400, 0.25);
      tone(660, 0.28, 0.25, 'triangle', 0.06);
    },
    tech: function () {
      [523, 659, 784].forEach(function (f, i) {
        tone(f, i * 0.09, 0.3, 'triangle', 0.07);
      });
    },
    diplo: function () {
      tone(587, 0, 0.25, 'sine', 0.08);
      tone(880, 0.12, 0.35, 'sine', 0.07);
    },
    turn: function () {
      [196, 294, 392].forEach(function (f) {
        tone(f, 0, 1.1, 'sine', 0.07);
        tone(f * 2.76, 0, 0.5, 'sine', 0.015);
      });
    },
    victory: function () {
      [392, 523, 659, 784].forEach(function (f, i) {
        tone(f, 0.35 + i * 0.11, i === 3 ? 0.6 : 0.16, 'sawtooth', 0.045);
      });
    },
    defeat: function () {
      [330, 294, 220].forEach(function (f, i) {
        tone(f, 0.35 + i * 0.22, 0.35, 'sawtooth', 0.04);
      });
      thump(0.35, 250, 0.6);
    },
  };
})();
