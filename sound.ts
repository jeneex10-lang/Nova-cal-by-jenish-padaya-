let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(v: boolean) {
  muted = v;
}

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

interface ToneOpts {
  freq: number;
  dur?: number;
  at?: number;
  type?: OscillatorType;
  gain?: number;
  sweepTo?: number;
}

function tone({ freq, dur = 0.18, at = 0, type = "sine", gain = 0.12, sweepTo }: ToneOpts) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  /** soft UI tap */
  tap() {
    tone({ freq: 620, dur: 0.07, type: "triangle", gain: 0.06 });
  },
  /** patient sent a request */
  send() {
    tone({ freq: 660, dur: 0.12, type: "triangle", gain: 0.09 });
    tone({ freq: 880, dur: 0.14, at: 0.1, type: "triangle", gain: 0.09 });
  },
  /** nurse call bell — two tone chime, loops on the nurse device */
  ring() {
    tone({ freq: 1046, dur: 0.2, type: "sine", gain: 0.11 });
    tone({ freq: 1318, dur: 0.26, at: 0.18, type: "sine", gain: 0.11 });
  },
  /** emergency siren sweep */
  siren() {
    tone({ freq: 620, sweepTo: 1180, dur: 0.5, type: "sawtooth", gain: 0.07 });
    tone({ freq: 1180, sweepTo: 640, dur: 0.5, at: 0.5, type: "sawtooth", gain: 0.07 });
  },
  /** confirmation / resolved */
  done() {
    tone({ freq: 784, dur: 0.12, type: "sine", gain: 0.09 });
    tone({ freq: 1046, dur: 0.14, at: 0.11, type: "sine", gain: 0.09 });
    tone({ freq: 1318, dur: 0.2, at: 0.22, type: "sine", gain: 0.08 });
  },
  /** rejected / disabled */
  err() {
    tone({ freq: 200, dur: 0.16, type: "square", gain: 0.05 });
  },
};

export function vibrate(pattern: number | number[]) {
  if (muted) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
}
