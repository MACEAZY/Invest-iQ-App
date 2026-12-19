// Investiq backend (Supabase). Every rule that touches money runs on the server;
// the app only calls these functions and shows what they return.
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Public values: the URL and the publishable key are meant to ship in the app.
// Access is controlled by row-level security and function permissions on the server.
export const SUPABASE_URL = 'https://wsktoyatskfgoimgchyf.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_PxKQHkeECvLaXgHpLtHryA_HJqmSt5l';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** A server error with a stable code (e.g. 'insufficient_funds', 'daily_cap'). */
export class ApiError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

const CODES = [
  'insufficient_funds', 'daily_cap', 'genius_in_progress', 'already_answered', 'spin_not_found', 'round_not_found',
  'round_over', 'no_question_pending', 'below_minimum', 'no_bank_account', 'bad_account_number', 'bad_account_details',
  'too_many_accounts', 'payments_not_configured', 'bad_amount', 'not_authenticated',
  'deck_not_ready', 'deck_not_found', 'no_questions', 'session_finished', 'session_not_found',
];

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const code = CODES.find((c) => error.message?.includes(c)) ?? (/fetch|network/i.test(error.message) ? 'network' : 'server');
    throw new ApiError(code, error.message);
  }
  return data as T;
}

// ---------- phone helpers ----------
/** 0801 234 5678 / 801 234 5678 / +234… → 2348012345678, or null. */
export function e164(raw: string): string | null {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('234')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^[789][01]\d{8}$/.test(d) ? `234${d}` : null;
}
/** 2348012345678 → "801 234 5678" */
export const prettyPhone = (p?: string | null) => (p ? p.replace(/^234/, '').replace(/(\d{3})(\d{3})(\d+)/, '$1 $2 $3') : '');
const loginEmail = (phone: string) => `${phone}@phone.investiq.study`;

// ---------- auth ----------
async function signupFn<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('auth-signup', { body });
  if (error) {
    // FunctionsHttpError carries the JSON body in error.context
    let code = 'server';
    try {
      const ctx = (error as unknown as { context?: Response }).context;
      const j = ctx ? await ctx.json() : null;
      if (j?.error) code = j.error;
    } catch {
      code = 'network';
    }
    throw new ApiError(code, error.message);
  }
  return data as T;
}

async function resetFn<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('auth-reset', { body });
  if (error) {
    let code = 'server';
    let extra: Record<string, unknown> = {};
    try {
      const ctx = (error as unknown as { context?: Response }).context;
      const j = ctx ? await ctx.json() : null;
      if (j?.error) { code = j.error; extra = j; }
    } catch {
      code = 'network';
    }
    const e = new ApiError(code, error.message) as ApiError & { extra?: Record<string, unknown> };
    e.extra = extra;
    throw e;
  }
  return data as T;
}

/** Forget Password: phone → one-time code → new password. */
export const reset = {
  /** Sends the code. While no SMS provider is connected, the server returns it as testCode. */
  send: async (phone: string) => {
    const r = await resetFn<{ sent: boolean; resend_in: number; test_code?: string }>({ action: 'send', phone });
    return { resendIn: r.resend_in, testCode: r.test_code };
  },
  verify: async (phone: string, code: string) =>
    (await resetFn<{ reset_token: string }>({ action: 'verify', phone, code })).reset_token,
  /** Sets the new password, then signs in with it. */
  finish: async (phone: string, token: string, password: string) => {
    await resetFn<{ ok: boolean }>({ action: 'reset', phone, reset_token: token, password });
    await auth.signIn(phone, password);
  },
};

// "Remember me": when off, the session is dropped the next time the app starts.
const REMEMBER_KEY = 'investiq-remember';
export const remember = {
  set: (on: boolean) => AsyncStorage.setItem(REMEMBER_KEY, on ? '1' : '0').catch(() => {}),
  get: async () => (await AsyncStorage.getItem(REMEMBER_KEY).catch(() => null)) !== '0',
};

export const auth = {
  phoneExists: async (phone: string) => (await signupFn<{ exists: boolean }>({ action: 'check', phone })).exists,
  signUp: async (phone: string, password: string, name: string) => {
    const r = await signupFn<{ phone: string; email: string }>({ action: 'create', phone, password, name });
    const { error } = await supabase.auth.signInWithPassword({ email: r.email, password });
    if (error) throw new ApiError('sign_in_failed', error.message);
  },
  signIn: async (phoneInput: string, password: string) => {
    const phone = e164(phoneInput);
    if (!phone) throw new ApiError('bad_phone');
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(phone), password });
    if (error) throw new ApiError(/invalid/i.test(error.message) ? 'invalid_credentials' : /fetch|network/i.test(error.message) ? 'network' : 'server', error.message);
  },
  signOut: () => supabase.auth.signOut(),
  session: async () => (await supabase.auth.getSession()).data.session,
};

// ---------- shapes the server returns ----------
export type Balances = { play_balance: number; available_balance: number };
export type ServerState = Balances & {
  profile: { name: string | null; phone: string | null; avatar: number; is_pro: boolean; university: string | null; department: string | null; level: string | null; semester: string | null; courses: { code: string; title: string; custom?: boolean }[] };
  today: { day: string; free_used: number; earned: number; results: (0 | 1)[] };
  bonus_spins: number;
  correct_bank: number;
  life: { earned: number; answered: number; correct: number; best: number; gwins: number; streak: number };
  streak: { count: number; last: string | null; day: string | null; todayAnswers: number };
  genius: GeniusRound | null;
  bank: { id: string; bank: string; last4: string; name: string } | null;
  sandbox_payments: boolean;
};
export type HistRow = { t: 'win' | 'gwin' | 'deposit' | 'withdraw' | 'loss' | 'refund'; ti: string; sub: string; a: number; ts: number; st: string | null };
export type Question = { number: number; prompt: string; options: string[]; cat?: string };
export type Spin = Question & Balances & { spin_id: string; kind: 'free' | 'bonus' | 'paid'; cat: string };
export type Answer = { correct: boolean; timed_out: boolean; answer_index: number; answer_text: string };
export type SpinAnswer = Answer & Balances & { win: number; status: string; earned_today: number; results_today: (0 | 1)[] };
export type GeniusRound = { round_id: string; stake: number; results: (0 | 1)[]; status: 'open' | 'won' | 'lost' | 'refunded'; payout: number; pending: boolean };
export type GeniusQ = GeniusRound & Partial<Question> & Partial<Balances> & { step?: number; repeat?: boolean; ended?: boolean };
export type GeniusAnswer = GeniusRound & Answer & Balances;
export type PracticeRewards = { spinsFromCorrect: number; streakBonus: number; streak: number; extended: boolean; bankAfter: number; bonus_spins: number; capped: boolean; todayAnswers: number };
export type ServerDeck = {
  id: string; code: string; title: string | null; kind: 'pdf' | 'slides' | 'photos' | 'docx' | 'txt'; fileName: string | null;
  status: 'queued' | 'reading' | 'outline' | 'questions' | 'ready' | 'failed' | 'uploading' | 'processing'; error: string | null;
  pageCount: number | null; unreadable: number[]; questions: number; cards: number; attempts: number; best: number | null; createdAt: string;
};
export type DeckDetail = ServerDeck & {
  hasGuide: boolean;
  topics: { name: string; pages: number[]; summary: string | null }[];
  pages: { n: number; title: string | null; text: string; legible: boolean }[];
};
export type LiveQ = { id: string; type: 'mcq' | 'tf' | 'fill' | 'short'; prompt: string; options: string[] | null; topic: string | null; difficulty: string; pages: number[] };
export type LiveAnswer = { correct: boolean; answerIndex: number | null; answerText: string | null; explanation: string | null; pages: number[]; counts: boolean };
export type LiveResult = PracticeRewards & { answered: number; correct: number; counted: number; pct: number };
export type Card = { id: string; front: string; back: string; page: number | null };
export type Guide = { overview: string; sections: { topic: string; key_points: string[]; terms: { term: string; meaning: string }[]; pages: number[] }[]; exam_tips: string[] };
export type Citation = { page: number; deckId: string; topic: string | null; quote: string };
export type AIModeTag = 'mock' | 'live' | 'none' | 'cached';
export type Rec = { topic: string; deckId: string; code: string; action: 'practice' | 'flashcards' | 'guide'; reason: string; minutes: number };
export type PickedFile = { uri: string; name: string; mime: string; size: number };

/** Study edge function: uploads, tutor, study guide, more questions. Errors come back as { error: code }. */
async function studyFn<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('study', { body });
  if (error) {
    let code = /fetch|network|Failed to send/i.test(error.message) ? 'network' : 'server';
    const ctx = (error as { context?: Response }).context;
    try { if (ctx && typeof ctx.json === 'function') code = (await ctx.json()).error ?? code; } catch { /* not json */ }
    throw new ApiError(code, error.message);
  }
  // Development log: was this answer from the mock AI or from Claude?
  if (__DEV__ && data && typeof data === 'object' && 'mode' in data) console.log(`[ai:${(data as { mode: string }).mode}] study.${String(body.action)}`);
  return data as T;
}

async function readBytes(uri: string): Promise<ArrayBuffer> {
  const r = await fetch(uri);
  if (!r.ok && r.status !== 0) throw new ApiError('upload_failed');
  return r.arrayBuffer();
}

export const study = {
  decks: () => rpc<ServerDeck[]>('list_decks'),
  allowance: () => rpc<{ tier: 'free' | 'pro'; enabled: boolean; left: { upload: number; tutor: number; guide: number; more: number } }>('my_ai_allowance'),
  deck: (id: string) => rpc<DeckDetail>('get_deck', { p_id: id }),
  start: (deckId: string, topic?: string | null, count = 10) => rpc<{ session: string; questions: LiveQ[] }>('start_practice', { p_deck: deckId, p_topic: topic ?? null, p_count: count }),
  answer: (session: string, question: string, choice: number | null, text: string | null) =>
    rpc<LiveAnswer>('answer_practice', { p_session: session, p_question: question, p_choice: choice, p_text: text }),
  finish: (session: string) => rpc<LiveResult>('finish_practice', { p_session: session }),
  cards: (deckId: string) => rpc<Card[]>('get_flashcards', { p_deck: deckId }),
  /** Upload notes: the server hands out one signed upload per file, then checks them and starts reading. */
  upload: async (o: { code: string; title: string; kind: 'pdf' | 'slides' | 'photos'; files: PickedFile[] }, onProgress?: (done: number, total: number) => void) => {
    const made = await studyFn<{ deckId: string; uploads: { path: string; token: string }[] }>({
      action: 'create', code: o.code, title: o.title, kind: o.kind, files: o.files.map((f) => ({ name: f.name, mime: f.mime, size: f.size })),
    });
    try {
      for (let i = 0; i < made.uploads.length; i++) {
        const u = made.uploads[i];
        const body = await readBytes(o.files[i].uri);
        const { error } = await supabase.storage.from('notes').uploadToSignedUrl(u.path, u.token, body, { contentType: o.files[i].mime, upsert: true });
        if (error) throw new ApiError(/fetch|network/i.test(error.message) ? 'network' : 'upload_failed', error.message);
        onProgress?.(i + 1, made.uploads.length);
      }
      await studyFn<{ ok: boolean }>({ action: 'finish', deckId: made.deckId });
    } catch (e) {
      await studyFn({ action: 'delete', deckId: made.deckId }).catch(() => undefined); // gives the upload back
      throw e;
    }
    return made.deckId;
  },
  remove: (deckId: string) => studyFn<{ ok: boolean }>({ action: 'delete', deckId }),
  tutor: (message: string, deckId?: string, threadId?: string | null) => studyFn<{ threadId: string; reply: string; citations: Citation[]; mode: AIModeTag }>({ action: 'tutor', message, deckId, threadId }),
  guide: (deckId: string) => studyFn<{ guide: Guide; mode: AIModeTag }>({ action: 'guide', deckId }),
  recommend: () => studyFn<{ summary: string; items: Rec[]; mode: AIModeTag }>({ action: 'recommend' }),
  /** Which AI the server is using: 'mock' (default, free) or 'live' (Claude). */
  mode: () => studyFn<{ mode: 'mock' | 'live' }>({ action: 'mode' }),
  more: (deckId: string) => studyFn<{ ok: boolean; already?: boolean }>({ action: 'more', deckId }),
};

export type BoardRow = { rank: number; name: string; av: number; v: number; acc: number; me: boolean };

// ---------- game & money ----------
export const api = {
  state: () => rpc<ServerState>('get_state'),
  history: (limit = 100) => rpc<HistRow[]>('get_history', { p_limit: limit }),
  leaderboard: (period: 'today' | 'week' | 'all') => rpc<{ rows: BoardRow[]; me: { rank: number; v: number } | null }>('get_leaderboard', { p_period: period }),

  startSpin: (cat: number) => rpc<Spin>('start_spin', { p_cat: cat }),
  answerSpin: (spinId: string, choice: number | null) => rpc<SpinAnswer>('answer_spin', { p_spin_id: spinId, p_choice: choice }),
  startGenius: () => rpc<GeniusRound & Balances & { resumed: boolean }>('start_genius'),
  geniusQuestion: (roundId: string) => rpc<GeniusQ>('genius_question', { p_round_id: roundId }),
  answerGenius: (roundId: string, choice: number | null) => rpc<GeniusAnswer>('answer_genius', { p_round_id: roundId, p_choice: choice }),

  claimPractice: (correct: number, answered: number) => rpc<PracticeRewards>('claim_practice_rewards', { p_correct: correct, p_answered: answered }),

  topUp: (amount: number) => rpc<Balances>('sandbox_top_up', { p_amount: amount }),
  addBank: (bank: string, accountNumber: string, accountName: string) => rpc<string>('add_bank_account', { p_bank_name: bank, p_account_number: accountNumber, p_account_name: accountName }),
  withdraw: (amount: number) => rpc<Balances & { withdrawal_id: string }>('request_withdrawal', { p_amount: amount, p_bank_account_id: null }),

  updateProfile: async (patch: Partial<{ full_name: string; university: string; department: string; level: string; semester: string; courses: unknown; avatar_index: number }>) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw new ApiError('not_authenticated');
    const { error } = await supabase.from('profiles').update(patch).eq('id', data.user.id);
    if (error) throw new ApiError('server', error.message);
  },
};

/** Words a student can act on, for any error code. */
export function friendly(e: unknown): string {
  const code = e instanceof ApiError ? e.code : 'server';
  return ({
    network: 'No connection. Check your internet and try again.',
    insufficient_funds: 'Not enough in your wallet for that.',
    daily_cap: 'You’ve hit today’s spin limit.',
    below_minimum: 'That’s below the minimum withdrawal.',
    no_bank_account: 'Add a payout account first.',
    bad_account_number: 'Account numbers are 10 digits.',
    bad_account_details: 'Check the bank and account name.',
    too_many_accounts: 'You can save up to 5 payout accounts.',
    payments_not_configured: 'Top-ups aren’t available yet.',
    bad_amount: 'Choose an amount between ₦100 and ₦50,000.',
    invalid_credentials: 'Wrong phone number or password.',
    bad_phone: 'Enter a valid Nigerian phone number.',
    phone_taken: 'This number already has an account. Log in instead.',
    weak_password: 'Use at least 6 characters.',
    bad_name: 'Use at least 3 characters.',
    not_authenticated: 'Please log in again.',
    no_account: 'There’s no account with this number. Create one instead.',
    wait: 'Please wait a moment before asking for another code.',
    too_many_requests: 'Too many codes requested. Try again in an hour.',
    sms_not_configured: 'We can’t send codes right now. Please try again later.',
    bad_code: 'That code isn’t right. Check it and try again.',
    code_expired: 'That code has expired. Ask for a new one.',
    no_code: 'Ask for a new code.',
    too_many_attempts: 'Too many wrong tries. Ask for a new code.',
    bad_token: 'This reset link has expired. Start again.',
    token_expired: 'This reset has expired. Start again.',
    reset_failed: 'We couldn’t change your password. Please try again.',
    quota_reached: 'You’ve used today’s allowance for this. It resets at midnight.',
    busy: 'Our study AI is busy right now. Please try again in a little while.',
    ai_paused: 'Study AI is paused for maintenance. Please try again later.',
    ai_not_ready: 'Study AI is still being switched on. Please try again soon.',
    ai_failed: 'The AI couldn’t do that this time. Please try again.',
    unsupported_type: 'That file type isn’t supported. Use PDF, Word, PowerPoint (.pptx), text or photos.',
    file_too_large: 'That file is too big. The limit is 15 MB.',
    too_many_files: 'That’s too many photos. Pick up to 12.',
    upload_failed: 'The upload didn’t finish. Check your connection and try again.',
    upload_missing: 'The upload didn’t finish. Please try again.',
    deck_not_found: 'Those notes were deleted.',
    deck_not_ready: 'Your notes are still being read. Give it a minute.',
    no_questions: 'There are no questions for this yet.',
  } as Record<string, string>)[code] ?? 'Something went wrong. Please try again.';
}
