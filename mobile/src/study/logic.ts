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
    studyDays: answered > 0 && !(p.studyDays ?? []).includes(dayStr()) ? [...(p.studyDays ?? []), dayStr()].slice(-120) : p.studyDays ?? [],
  }));
  return r;
}

/** Local YYYY-MM-DD for a Date (the week strip and month are in the student's own time zone). */
export const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Days the student practised: the saved log plus the current streak run (covers other devices). */
export function studiedDays(s: State): Set<string> {
  const days = new Set<string>(s.studyDays ?? []);
  const n = liveStreak(s);
  if (n && s.streak.last) {
    const last = new Date(s.streak.last + 'T12:00:00Z');
    for (let i = 0; i < n; i++) days.add(new Date(last.getTime() - i * 864e5).toISOString().slice(0, 10));
  }
  return days;
}

export type WeekDay = { label: string; date: number; state: 'done' | 'missed' | 'today' | 'future' };
/** Monday–Sunday of the current week, with what happened on each day. */
export function thisWeek(s: State): { days: WeekDay[]; range: string } {
  const done = studiedDays(s);
  const now = new Date();
  const todayKey = localDay(now);
  const mon = new Date(now); mon.setHours(12, 0, 0, 0); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const days = labels.map((label, i) => {
    const d = new Date(mon); d.setDate(mon.getDate() + i);
    const key = localDay(d);
    const state: WeekDay['state'] = done.has(key) || done.has(d.toISOString().slice(0, 10)) ? 'done' : key === todayKey ? 'today' : key < todayKey ? 'missed' : 'future';
    return { label, date: d.getDate(), state };
  });
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  const m = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short' });
  const range = m(mon) === m(sun) ? `${m(mon)} ${mon.getDate()}–${sun.getDate()}` : `${m(mon)} ${mon.getDate()}–${m(sun)} ${sun.getDate()}`;
  return { days, range };
}

/** Share of this month's days with a practice session (0–1). */
export function monthProgress(s: State): number {
  const done = studiedDays(s);
  const now = new Date();
  const prefix = localDay(now).slice(0, 7);
  const inMonth = [...done].filter((d) => d.startsWith(prefix)).length;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.min(1, inMonth / daysInMonth);
}
