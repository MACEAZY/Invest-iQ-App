import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, auth, prettyPhone, remember, ServerDeck, ServerState, study, supabase } from './api';

export type HistType = 'win' | 'gwin' | 'deposit' | 'withdraw' | 'loss' | 'refund';
export type Hist = { t: HistType; ti: string; sub: string; a: number; ts: number; st?: string };
export type Genius = { id: string; res: (0 | 1)[]; stake: number } | null;
export type Bank = { id: string; bank: string; last4: string; name: string } | null;

export type Acad = { uni: string; dept: string; level: string; sem: string; courses: { code: string; title: string; custom?: boolean }[] };
/** A set of notes. Sample decks (tpl) live on the phone; real uploads (remote) live on the server. */
export type Deck = {
  id: string; code: string; title: string; kind: 'pdf' | 'slides' | 'photos' | 'docx' | 'txt'; fileName: string;
  tpl?: string; matched?: boolean; photos?: string[]; unreadable: number[]; createdAt: number; attempts: number; best: number | null;
  // real uploads only
  remote?: boolean;
  status?: ServerDeck['status'];
  error?: string | null;
  pageCount?: number;
  questions?: number;
  cards?: number;
  topics?: { name: string; pages: number[]; summary?: string | null }[]; // pages are 1-based
  pages?: { title: string; text: string; legible: boolean }[];
};

/** Server deck row -> app deck, keeping what the phone already loaded (pages, topics, photos). */
export function fromServerDeck(r: ServerDeck, prev?: Deck): Deck {
  return {
    ...prev,
    id: r.id, code: r.code, title: r.title ?? prev?.title ?? '', kind: r.kind, fileName: r.fileName ?? prev?.fileName ?? 'Notes',
    remote: true, status: r.status, error: r.error, pageCount: r.pageCount ?? undefined,
    unreadable: (r.unreadable ?? []).map((n) => n - 1), // the app counts pages from 0
    questions: r.questions, cards: r.cards, attempts: r.attempts, best: r.best,
    createdAt: new Date(r.createdAt).getTime(),
  };
}
export type Review = { id: string; deckId: string; code: string; topic: string; dueAt: number; status: 'scheduled' | 'passed' | 'again' };
export type Streak = { count: number; last: string | null; day: string | null; todayAnswers: number };

export type State = {
  onboarded?: boolean;
  authed: boolean;
  name: string;
  phone: string;
  avatar: number; // index into AVATARS (sample players)
  photo?: string; // the user's own picture (camera / library)
  cat: number;
  winnings: number;
  deposit: number;
  notif: boolean;
  day: { d: string; spins: number; earned: number; res: (0 | 1)[] };
  life: { earned: number; answered: number; correct: number; best: number; gwins: number; streak: number };
  hist: Hist[];
  G: Genius; // open Genius round, owned by the server (a reload can't dodge a loss)
  bank: Bank; // default payout account (only the last 4 digits are stored)
  sandbox: boolean; // top-ups are test money until a payment provider is connected
  synced: boolean; // true once this session has loaded from the server
  // ---- study
  acad?: Acad;
  pro: boolean;
  bannerLater?: Record<string, string>; // banner id -> day it was put off with "Do this later"
  freeUploads: number; // uploads left today, from the server
  decks: Deck[];
  reviews: Review[];
  streak: Streak;
  bonusSpins: number; // free spins earned by studying
  correctBank: number; // correct practice answers toward the next bonus spin
  recs?: { day: string; summary: string; items: import('./api').Rec[] }; // "What to study next", refreshed daily
  studyDays: string[]; // YYYY-MM-DD days with a practice session on this device (week strip, monthly progress)
};

const today = () => new Date().toISOString().slice(0, 10);
const emptyDay = () => ({ d: today(), spins: 0, earned: 0, res: [] as (0 | 1)[] });
const seed = (): State => ({
  onboarded: false,
  authed: false,
  name: '',
  phone: '',
  avatar: 7,
  cat: 0,
  winnings: 0,
  deposit: 0,
  notif: true,
  day: emptyDay(),
  life: { earned: 0, answered: 0, correct: 0, best: 0, gwins: 0, streak: 0 },
  G: null,
  bank: null,
  sandbox: false,
  synced: false,
  pro: false,
  freeUploads: 3,
  decks: [],
  reviews: [],
  streak: { count: 0, last: null, day: null, todayAnswers: 0 },
  bonusSpins: 0,
  correctBank: 0,
  studyDays: [],
  hist: [],
});

// Server-owned fields, mapped onto the app's state shape.
export function fromServer(p: State, r: ServerState): State {
  const pr = r.profile;
  return {
    ...p,
    synced: true,
    name: pr.name ?? p.name,
    phone: prettyPhone(pr.phone) || p.phone,
    pro: pr.is_pro || p.pro,
    acad: pr.university && pr.department
      ? { uni: pr.university, dept: pr.department, level: pr.level ?? '100', sem: pr.semester ?? 'First', courses: pr.courses ?? [] }
      : p.acad,
    deposit: Number(r.play_balance),
    winnings: Number(r.available_balance),
    day: { d: r.today.day, spins: r.today.free_used, earned: Number(r.today.earned), res: r.today.results },
    bonusSpins: r.bonus_spins,
    correctBank: r.correct_bank,
    life: { ...r.life, earned: Number(r.life.earned) },
    streak: r.streak,
    G: r.genius ? { id: r.genius.round_id, res: r.genius.results, stake: Number(r.genius.stake) } : null,
    bank: r.bank,
    sandbox: r.sandbox_payments,
  };
}

type Ctx = {
  s: State;
  set: (fn: (s: State) => State) => void;
  ready: boolean;
  /** Reload balances, today's spins, history and Genius from the server. */
  sync: () => Promise<void>;
  logout: () => Promise<void>;
};
const StoreCtx = createContext<Ctx>(null as unknown as Ctx);
const KEY = 'investiq-v3'; // v3: real backend; clears the prototype's sample money and history

// Only these fields are cached on the phone; everything about money comes from the server.
const LOCAL: (keyof State)[] = ['onboarded', 'cat', 'notif', 'photo', 'avatar', 'pro', 'freeUploads', 'decks', 'reviews', 'bannerLater', 'acad', 'studyDays', 'recs'];
const pickLocal = (s: State) => Object.fromEntries(LOCAL.filter((k) => s[k] !== undefined).map((k) => [k, s[k]])) as Partial<State>;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>(seed);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);
  const syncing = useRef<Promise<void> | null>(null);

  const sync = useCallback(() => {
    if (syncing.current) return syncing.current;
    syncing.current = (async () => {
      try {
        const [st, hist, decks, allow] = await Promise.all([api.state(), api.history(100), study.decks().catch(() => null), study.allowance().catch(() => null)]);
        setS((p) => ({
          ...fromServer(p, st),
          hist: hist.map((h) => ({ ...h, st: h.st ?? undefined })),
          freeUploads: allow ? allow.left.upload : p.freeUploads, // uploads left today (the server enforces it)
          // server decks replace the phone's copies; sample decks stay
          decks: decks ? [...decks.map((r) => fromServerDeck(r, p.decks.find((d) => d.id === r.id))), ...p.decks.filter((d) => !d.remote)] : p.decks,
        }));
      } finally {
        syncing.current = null;
      }
    })();
    return syncing.current;
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        let session = await auth.session();
        if (session && !(await remember.get())) { await auth.signOut().catch(() => {}); session = null; }
        const local = raw ? (JSON.parse(raw) as Partial<State>) : {};
        setS((p) => ({ ...p, ...local, authed: !!session }));
        if (session) await sync().catch(() => {});
      } catch {
        // offline or first launch: start logged out
      } finally {
        loaded.current = true;
        setReady(true);
      }
    })();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') setS((p) => ({ ...seed(), ...pickLocal(p), onboarded: true, acad: undefined, authed: false }));
      if (event === 'SIGNED_IN' && session) {
        setS((p) => ({ ...p, authed: true }));
        sync().catch(() => {});
        if (__DEV__) study.mode().then((m) => console.log(`[ai] server AI mode: ${m.mode}`)).catch(() => {});
      }
    });
    return () => data.subscription.unsubscribe();
  }, [sync]);

  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(pickLocal(s))).catch(() => {});
  }, [s]);

  const set = useCallback((fn: (s: State) => State) => setS((p) => fn(p)), []);
  const logout = useCallback(async () => { await auth.signOut(); }, []);
  return <StoreCtx.Provider value={{ s, set, ready, sync, logout }}>{children}</StoreCtx.Provider>;
}

export const useStore = () => useContext(StoreCtx);
