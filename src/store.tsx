import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

export type HistType = 'win' | 'gwin' | 'deposit' | 'withdraw' | 'loss' | 'refund';
export type Hist = { t: HistType; ti: string; sub: string; a: number; ts: number; st?: string };
export type Genius = { res: (0 | 1)[]; stake?: number } | null;

export type Acad = { uni: string; dept: string; level: string; sem: string; courses: { code: string; title: string; custom?: boolean }[] };
export type Deck = {
  id: string; code: string; title: string; kind: 'pdf' | 'slides' | 'photos'; fileName: string;
  tpl: string; matched: boolean; photos?: string[]; unreadable: number[]; createdAt: number; attempts: number; best: number | null;
};
export type Review = { id: string; deckId: string; code: string; topic: string; dueAt: number; status: 'scheduled' | 'passed' | 'again' };
export type Streak = { count: number; last: string | null; day: string | null; todayAnswers: number };

export type State = {
  onboarded?: boolean;
  authed: boolean;
  name: string;
  phone: string;
  avatar: number; // index into AVATARS (sample players)
  photo?: string; // the user's own picture (camera / library)
  pw?: string; // prototype only: scrambled locally, never sent anywhere
  cat: number;
  winnings: number;
  deposit: number;
  notif: boolean;
  day: { d: string; spins: number; earned: number; res: (0 | 1)[] };
  life: { earned: number; answered: number; correct: number; best: number; gwins: number; streak: number };
  hist: Hist[];
  G: Genius; // persisted so a reload can't dodge a Genius loss
  // ---- study
  acad?: Acad;
  pro: boolean;
  bannerLater?: Record<string, string>; // banner id -> day it was put off with "Do this later"
  freeUploads: number;
  decks: Deck[];
  reviews: Review[];
  streak: Streak;
  bonusSpins: number; // free spins earned by studying
  correctBank: number; // correct practice answers toward the next bonus spin
};

const today = () => new Date().toISOString().slice(0, 10);
const H = 36e5;
const seed = (): State => {
  const now = Date.now();
  return {
    onboarded: false,
    authed: false,
    name: 'Tobi Adebayo',
    phone: '801 234 5678',
    avatar: 7,
    cat: 0,
    winnings: 2450,
    deposit: 0,
    notif: true,
    day: { d: today(), spins: 0, earned: 0, res: [] },
    life: { earned: 24950, answered: 58, correct: 46, best: 9, gwins: 2, streak: 4 },
    G: null,
    pro: false,
    freeUploads: 1,
    decks: [],
    reviews: [],
    streak: { count: 0, last: null, day: null, todayAnswers: 0 },
    bonusSpins: 0,
    correctBank: 0,
    hist: [
      { t: 'win', ti: 'Spin win · Q07', sub: 'Correct answer', a: 500, ts: now - 26 * H },
      { t: 'withdraw', ti: 'Withdrawal to GTBank ••4417', sub: 'Same-day payout', a: -3000, ts: now - 27 * H, st: 'Completed' },
      { t: 'gwin', ti: 'Genius round won', sub: '3/3 correct · stake ₦1,000', a: 1500, ts: now - 50 * H },
      { t: 'deposit', ti: 'Wallet top-up', sub: 'Bank transfer', a: 1000, ts: now - 51 * H, st: 'Completed' },
      { t: 'loss', ti: 'Genius round lost', sub: 'Missed 2 in a row', a: -1000, ts: now - 74 * H },
      { t: 'deposit', ti: 'Wallet top-up', sub: 'Bank transfer', a: 1000, ts: now - 75 * H, st: 'Completed' },
      { t: 'win', ti: 'Spin win · Q21', sub: 'Correct answer', a: 500, ts: now - 98 * H },
    ],
  };
};

type Ctx = {
  s: State;
  set: (fn: (s: State) => State) => void;
  addHist: (h: Omit<Hist, 'ts'>) => void;
  ready: boolean;
};
const StoreCtx = createContext<Ctx>(null as unknown as Ctx);
const KEY = 'investiq-v2'; // bump to restart testers at the splash + sign-up

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(seed);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          const saved = { ...seed(), ...(JSON.parse(raw) as State) };
          if (saved.day?.d !== today()) saved.day = { d: today(), spins: 0, earned: 0, res: [] };
          setS(saved);
        }
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  }, [s]);

  const set = useCallback((fn: (s: State) => State) => setS((p) => fn(p)), []);
  const addHist = useCallback(
    (h: Omit<Hist, 'ts'>) => setS((p) => ({ ...p, hist: [{ ...h, ts: Date.now() }, ...p.hist] })),
    [],
  );
  return <StoreCtx.Provider value={{ s, set, addHist, ready }}>{children}</StoreCtx.Provider>;
}

export const useStore = () => useContext(StoreCtx);

// Not security — just avoids keeping the prototype password as plain text on the phone.
export const scramble = (pw: string) => {
  let h = 5381;
  for (let i = 0; i < pw.length; i++) h = ((h << 5) + h + pw.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};
