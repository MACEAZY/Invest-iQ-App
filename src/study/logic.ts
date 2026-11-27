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

export type Rewards = { spinsFromCorrect: number; streakBonus: number; streak: number; extended: boolean; bankAfter: number };

/** Apply a finished practice session: streak, bonus spins from correct answers, streak bonus. */
export function applyPractice(p: State, correct: number, answered: number): { next: State; rewards: Rewards } {
  const t = dayStr();
  const st = p.streak;
  const todayAnswers = (st.day === t ? st.todayAnswers : 0) + answered;
  let count = st.count;
  let last = st.last;
  let extended = false;
  let streakBonus = 0;
  if (todayAnswers >= STUDY.minAnswersForStreak && st.last !== t) {
    count = st.last === yesterday() ? st.count + 1 : 1;
    last = t;
    extended = true;
    if (count >= STUDY.streakBonusFrom) streakBonus = 1;
  }
  const bank = p.correctBank + correct;
  const spinsFromCorrect = Math.floor(bank / STUDY.correctPerSpin);
  const bankAfter = bank % STUDY.correctPerSpin;
  return {
    next: {
      ...p,
      streak: { count, last, day: t, todayAnswers },
      correctBank: bankAfter,
      bonusSpins: p.bonusSpins + spinsFromCorrect + streakBonus,
      life: { ...p.life, answered: p.life.answered + answered, correct: p.life.correct + correct },
    },
    rewards: { spinsFromCorrect, streakBonus, streak: count, extended, bankAfter },
  };
}
