import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';

// Short synthesized effects in assets/sfx (WAV, mono). Swap the files to change the sound design.
const SRC = {
  tick: require('../assets/sfx/tick.wav'),
  win: require('../assets/sfx/win.wav'),
  jackpot: require('../assets/sfx/jackpot.wav'),
  lose: require('../assets/sfx/lose.wav'),
  beep: require('../assets/sfx/beep.wav'),
  beepLast: require('../assets/sfx/beep-last.wav'),
};
export type Sfx = keyof typeof SRC;

const VOLUME: Record<Sfx, number> = { tick: 0.45, win: 0.9, jackpot: 1, lose: 0.8, beep: 0.6, beepLast: 0.75 };
const TICK_POOL = 5; // the dial ticks faster than one player can restart, so rotate through a few

let players: Partial<Record<Sfx, AudioPlayer>> = {};
let ticks: AudioPlayer[] = [];
let next = 0;
let ready = false;

export function initSound() {
  if (ready) return;
  ready = true;
  try {
    // Respect the iPhone silent switch, like most games.
    setAudioModeAsync({ playsInSilentMode: false }).catch(() => {});
    (Object.keys(SRC) as Sfx[]).forEach((k) => {
      if (k === 'tick') return;
      const p = createAudioPlayer(SRC[k]);
      p.volume = VOLUME[k];
      players[k] = p;
    });
    ticks = Array.from({ length: TICK_POOL }, () => {
      const p = createAudioPlayer(SRC.tick);
      p.volume = VOLUME.tick;
      return p;
    });
  } catch {
    ready = false;
  }
}

export function play(k: Sfx) {
  const p = k === 'tick' ? ticks[next++ % (ticks.length || 1)] : players[k];
  if (!p) return;
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {}
}

// ---- Haptics (no-ops where unsupported, e.g. web)
const safe = (fn: () => Promise<void>) => { try { fn().catch(() => {}); } catch {} };
export const haptic = {
  tick: () => safe(() => Haptics.selectionAsync()),
  tap: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  heavy: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  win: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  lose: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
  warn: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};

// Dial ticks arrive very fast at the start of a spin; cap them so sound and haptics stay crisp.
let lastTick = 0;
export function dialTick() {
  const now = Date.now();
  if (now - lastTick < 38) return;
  lastTick = now;
  play('tick');
  haptic.tick();
}
