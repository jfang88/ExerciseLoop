// Audio coach: beeps (Web Audio), spoken cues (Speech Synthesis),
// vibration, and keeping the screen awake (Wake Lock).
// Every API is optional; missing ones are skipped silently.

let ctx = null;
let wakeLock = null;
let wantWake = false;

/** Must be called from a user gesture (tap) so mobile browsers allow sound. */
export function unlockAudio() {
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    // A silent blip finishes the unlock on iOS.
    tone(1, 0.01, 0);
  } catch {
    ctx = null;
  }
  try {
    // Priming speech inside the gesture lets later cues play on iOS.
    const s = globalThis.speechSynthesis;
    if (s && !s.speaking) s.speak(new SpeechSynthesisUtterance(''));
  } catch {
    /* no speech */
  }
}

function tone(freq, seconds, volume = 0.25, type = 'sine') {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0001), t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export const beep = {
  count: () => tone(660, 0.12, 0.25),
  tick: () => tone(1250, 0.05, 0.14),
  go: () => {
    tone(880, 0.35, 0.3);
  },
  rest: () => tone(440, 0.35, 0.25),
  done: () => {
    tone(660, 0.15, 0.3);
    setTimeout(() => tone(880, 0.15, 0.3), 160);
    setTimeout(() => tone(1100, 0.4, 0.3), 320);
  },
};

// Rep counts waiting for the coach to finish talking.
const pendingCounts = [];

function speak(text, rate) {
  const u = new SpeechSynthesisUtterance(text);
  u.rate = rate;
  u.pitch = 1;
  globalThis.speechSynthesis.speak(u);
}

/** Say something now, interrupting anything in progress. */
export function say(text) {
  pendingCounts.length = 0; // counts from the previous move are stale now
  try {
    const s = globalThis.speechSynthesis;
    if (!s || !text) return;
    s.cancel();
    speak(text, 1.05);
  } catch {
    /* no speech */
  }
}

/**
 * Count a rep out loud without ever dropping a number. If the coach is
 * mid-sentence, the number waits and is spoken as soon as it finishes; if
 * several pile up they are spoken together ("2, 3") so the count catches up.
 */
export function sayCount(n) {
  pendingCounts.push(n);
  flushCounts();
}

/** Speak any waiting counts once the coach is quiet. Call it often (every tick). */
export function flushCounts() {
  if (!pendingCounts.length) return;
  try {
    const s = globalThis.speechSynthesis;
    if (!s) {
      pendingCounts.length = 0;
      return;
    }
    if (s.speaking || s.pending) return;
    const text = pendingCounts.join(', ');
    pendingCounts.length = 0;
    speak(text, 1.2);
  } catch {
    pendingCounts.length = 0;
  }
}

export function hush() {
  pendingCounts.length = 0;
  try {
    globalThis.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
}

export function buzz(pattern) {
  try {
    globalThis.navigator?.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}

async function requestWake() {
  try {
    if (!wantWake || wakeLock || document.visibilityState !== 'visible') return;
    wakeLock = await navigator.wakeLock?.request('screen');
    wakeLock?.addEventListener?.('release', () => {
      wakeLock = null;
    });
  } catch {
    wakeLock = null;
  }
}

function onVisibility() {
  if (document.visibilityState === 'visible') requestWake();
}

export function keepAwake(on) {
  wantWake = on;
  if (on) {
    document.addEventListener('visibilitychange', onVisibility);
    requestWake();
  } else {
    document.removeEventListener('visibilitychange', onVisibility);
    try {
      wakeLock?.release();
    } catch {
      /* ignore */
    }
    wakeLock = null;
  }
}
