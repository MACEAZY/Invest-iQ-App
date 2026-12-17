import { api } from '../api';
import { RULES } from '../data';
import type { State } from '../store';
import { STUDY } from './content';

const dayStr = (d = new Date()) => d.toISOString().slice(0, 10);
const yesterday = () => dayStr(new Date(Date.now() - 864e5));

/** Streak that still counts today (practised today or yesterday). */
export const liveStreak = (s: State) => (s.streak.last === dayStr() || s.streak.last === yesterday() ? s.streak.count : 0);
export const practisedToday = (s: State) => s.streak.last === dayStr();
export const geniusStake = (s: State) => (liveStreak(s) >= STUDY.discountFrom ? STUDY.discountStake : RULES.stake);
export const uploadsLeft = (s: State) => (s.pro ? Infinity : s.freeUploads);

export type Rewards = { spinsFromCorrect: number; streakBonus: number; streak: number; extended: boolean; bankAfter: number; capped?: boolean };

/** Send a finished practice session to the server, which grants bonus spins and keeps the streak. */
export async function claimPractice(set: (fn: (s: State) => State) => void, correct: number, answered: number): Promise<Rewards> {
  const r = await api.claimPractice(correct, answered);
  set((p) => ({
    ...p,
    bonusSpins: r.bonus_spins,
    correctBank: r.bankAfter,
    streak: { count: r.streak, last: r.extended || p.streak.last === dayStr() ? dayStr() : p.streak.last, day: dayStr(), todayAnswers: r.todayAnswers },
    life: { ...p.life, answered: p.life.answered + answered, correct: p.life.correct + correct },
  }));
  return r;
}
