import { useCallback, useEffect } from 'react';
import { study } from '../api';
import { Deck, fromServerDeck, useStore } from '../store';
import { Page, TEMPLATES } from './content';

/** Topics and pages for any deck, sample or real, in the shape the note viewer uses. */
export function view(d: Deck): { topics: string[]; pages: Page[]; questionCount: number } {
  if (!d.remote && d.tpl && TEMPLATES[d.tpl]) {
    const t = TEMPLATES[d.tpl];
    return { topics: t.topics, pages: t.pages, questionCount: t.questions.filter((q) => !d.unreadable.includes(q.page - 1)).length };
  }
  const topics = (d.topics ?? []).map((t) => t.name);
  const topicOf = (n: number) => d.topics?.find((t) => t.pages.includes(n))?.name ?? '';
  const pages: Page[] = (d.pages ?? []).map((p, i) => ({
    title: p.title || `${d.kind === 'slides' ? 'Slide' : 'Page'} ${i + 1}`,
    topic: topicOf(i + 1),
    lines: p.text.split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 40),
  }));
  return { topics, pages, questionCount: d.questions ?? 0 };
}

export const processing = (d: Deck) => !!d.remote && d.status !== 'ready' && d.status !== 'failed';

/** Step the server is on, for the progress list. */
export const STEPS = ['queued', 'reading', 'outline', 'questions', 'ready'] as const;
export const stepIndex = (d: Deck) => Math.max(0, STEPS.indexOf((d.status ?? 'queued') as (typeof STEPS)[number]));

/** Loads a real deck's pages and topics, and keeps checking while the server is still reading it. */
export function useDeckDetail(d: Deck | undefined) {
  const { set } = useStore();
  const id = d?.id;
  const remote = !!d?.remote;
  const busy = d ? processing(d) : false;
  const hasPages = !!d?.pages;
  const load = useCallback(async () => {
    if (!id) return;
    const r = await study.deck(id);
    set((p) => ({
      ...p,
      decks: p.decks.map((x) => (x.id !== id ? x : {
        ...fromServerDeck(r, x),
        topics: r.topics,
        pages: r.pages.map((pg) => ({ title: pg.title ?? '', text: pg.text, legible: pg.legible })),
      })),
    }));
  }, [id, set]);
  useEffect(() => {
    if (!remote) return;
    if (!hasPages || busy) load().catch(() => {});
    if (!busy) return;
    const t = setInterval(() => load().catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [remote, busy, hasPages, load]);
  return load;
}

/** Words for the student when processing stops or waits. */
export function deckProblem(code?: string | null): string | null {
  if (!code) return null;
  return ({
    ai_not_configured: 'Waiting for the study AI to be switched on. Your notes are saved and will be read automatically.',
    busy: 'Our study AI is busy right now. Your notes are saved and will be read shortly.',
    ai_no_credit: 'Our study AI is paused for a moment. Your notes are saved and will be read automatically.',
    too_many_pages: 'This file has more than 60 pages. Split it into smaller parts and upload them one at a time.',
    file_locked: 'This PDF is password-protected. Save an unlocked copy and upload that.',
    file_unreadable: 'We couldn’t read this file. Try a PDF export, or clearer photos.',
    file_empty: 'This file has no text we could read.',
    file_missing: 'The upload didn’t finish. Delete this and upload again.',
    no_questions: 'We couldn’t write questions from these notes. Try notes with more text.',
    timed_out: 'Reading took too long. Delete this and try a smaller file.',
  } as Record<string, string>)[code] ?? 'Something went wrong while reading your notes. Delete this and upload again.';
}
