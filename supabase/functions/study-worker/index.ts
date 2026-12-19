// Background worker: turns an uploaded file into pages, topics, search chunks, questions and flashcards.
// One small step per run (edge functions stop after 150 s on the Free plan), then it starts itself again.
// verify_jwt = false: it takes no input and only works through jobs already queued by the study function,
// so calling it can only make queued work happen sooner. pg_cron also calls it every minute when work is waiting.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { PDFDocument } from 'npm:pdf-lib@1.17.1';
import { unzipSync } from 'npm:fflate@0.8.2';
import { AIError, aiConfig, callClaude, overBudget, SYSTEM_BASE } from '../_shared/claude.ts';
import {
  CARDS_SCHEMA, cardsPrompt, checkQuestions, checkTopics, chunks, docxPages, OUTLINE_SCHEMA, outlinePrompt, Page, pagesText,
  b64 as encodeBase64, pptxPages, PV, QUESTIONS_SCHEMA, questionsPrompt, READ_SCHEMA, readPrompt, txtPages,
} from '../_shared/study.ts';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

const URL_ = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const PDF_WINDOW = 10, PHOTO_WINDOW = 4;

type Job = { id: number; deck_id: string; user_id: string; step: string; arg: any; attempts: number };
class StepFail extends Error {} // the file itself is the problem: stop, tell the student

Deno.serve((req) => {
  if (req.method === 'OPTIONS') return new Response('ok');
  EdgeRuntime.waitUntil(runOne().catch((e) => console.error('worker', e)));
  return new Response(JSON.stringify({ accepted: true }), { status: 202, headers: { 'Content-Type': 'application/json' } });
});

async function kick() {
  await fetch(`${URL_}/functions/v1/study-worker`, { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } }).catch(() => undefined);
}

async function runOne() {
  const { data } = await admin.rpc('claim_ai_job');
  const job: Job | undefined = (data as Job[] | null)?.[0];
  if (!job) return;
  const cfg = await aiConfig(admin);
  if (job.attempts > 3) { await failed({ ...job, attempts: 3 }, new StepFail('timed_out')); return; } // kept dying mid-run
  try {
    if (await overBudget(admin, cfg)) throw new AIError('busy', 'daily budget reached', true);
    await STEPS[job.step](job, cfg);
    await admin.from('ai_jobs').update({ status: 'done', done_at: new Date().toISOString(), last_error: null }).eq('id', job.id);
  } catch (e) {
    await failed(job, e);
  }
  const { count } = await admin.from('ai_jobs').select('id', { count: 'exact', head: true }).eq('status', 'queued').lte('run_after', new Date().toISOString());
  if (count) await kick();
}

async function failed(job: Job, e: unknown) {
  // An empty Anthropic balance is ours to fix, not the student's: wait like a missing key.
  const code = e instanceof AIError && /credit balance/i.test(e.message) ? 'ai_no_credit' : e instanceof AIError ? e.code : e instanceof StepFail ? e.message : 'worker_error';
  console.error('job', job.id, job.step, code, e instanceof Error ? e.message.slice(0, 300) : e);
  const waitMin = code === 'ai_not_configured' ? 10 : code === 'busy' || code === 'ai_no_credit' ? 30 : 0;
  if (waitMin) { // not the student's fault and not a real attempt: wait and try again
    await admin.from('ai_jobs').update({ status: 'queued', attempts: job.attempts - 1, last_error: code, run_after: new Date(Date.now() + waitMin * 6e4).toISOString() }).eq('id', job.id);
    await admin.from('study_decks').update({ error_code: code, updated_at: new Date().toISOString() }).eq('id', job.deck_id);
    return;
  }
  const retry = !(e instanceof StepFail) && job.attempts < 3 && !(e instanceof AIError && !e.retryable && code !== 'ai_bad_output');
  if (retry) {
    await admin.from('ai_jobs').update({ status: 'queued', last_error: code, run_after: new Date(Date.now() + 30_000 * job.attempts).toISOString() }).eq('id', job.id);
    return;
  }
  await admin.from('ai_jobs').update({ status: 'failed', last_error: code, done_at: new Date().toISOString() }).eq('id', job.id);
  if (job.step === 'flashcards' || job.arg?.more) return; // the deck is already usable
  await admin.from('study_decks').update({ status: 'failed', error_code: code, updated_at: new Date().toISOString() }).eq('id', job.deck_id);
  await removeOriginals(job.deck_id);
}

const deckOf = async (id: string) => (await admin.from('study_decks').select('*').eq('id', id).single()).data;
const setDeck = (id: string, patch: Record<string, unknown>) => admin.from('study_decks').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
const enqueue = (job: Job, step: string, arg: Record<string, unknown> = {}) => admin.from('ai_jobs').insert({ deck_id: job.deck_id, user_id: job.user_id, step, arg });

async function download(path: string): Promise<Uint8Array> {
  const { data, error } = await admin.storage.from('notes').download(path);
  if (error || !data) throw new StepFail('file_missing');
  return new Uint8Array(await data.arrayBuffer());
}

async function removeOriginals(deckId: string) {
  const d = await deckOf(deckId);
  if (d?.file_paths?.length) await admin.storage.from('notes').remove(d.file_paths);
}

async function savePages(job: Job, pages: Page[]) {
  if (!pages.length) return;
  const rows = pages.map((p) => ({ deck_id: job.deck_id, user_id: job.user_id, page_no: p.page_no, title: p.title, body: p.body.slice(0, 12000), legible: p.legible }));
  const { error } = await admin.from('deck_pages').upsert(rows);
  if (error) throw new Error(error.message);
}

const allPages = async (deckId: string): Promise<Page[]> =>
  ((await admin.from('deck_pages').select('page_no,title,body,legible').eq('deck_id', deckId).order('page_no')).data ?? []) as Page[];

// ---------------- steps ----------------
const STEPS: Record<string, (job: Job, cfg: any) => Promise<void>> = {
  // 1. Read the file into pages. PDFs and photos go to Claude a few pages at a time (scans and handwriting included).
  async read(job, cfg) {
    const d = await deckOf(job.deck_id);
    if (!d) return;
    await setDeck(d.id, { status: 'reading', error_code: null });
    const maxPages = Number(cfg.max_pages ?? 60);
    let next: number | null = null;

    if (d.source_type === 'pdf') {
      const bytes = await download(d.file_paths[0]);
      let src: PDFDocument;
      try { src = await PDFDocument.load(bytes, { updateMetadata: false }); } catch (e) {
        throw new StepFail(/encrypt/i.test(String(e)) ? 'file_locked' : 'file_unreadable');
      }
      const total = src.getPageCount();
      if (total > maxPages) throw new StepFail('too_many_pages');
      if (!total) throw new StepFail('file_empty');
      const from: number = job.arg.from ?? 1;
      const to = Math.min(from + PDF_WINDOW - 1, total);
      const part = await PDFDocument.create();
      (await part.copyPages(src, Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i))).forEach((p) => part.addPage(p));
      const b64 = encodeBase64(await part.save());
      const r = await callClaude(admin, {
        feature: 'read', promptVersion: PV.read, model: cfg.model, system: SYSTEM_BASE, schema: READ_SCHEMA, maxTokens: 12000,
        userId: job.user_id, deckId: job.deck_id,
        content: [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: b64 } }, { type: 'text', text: readPrompt(from, to, 'pdf') }],
      });
      await savePages(job, mapRead(r.json, from, to));
      await setDeck(d.id, { page_count: total });
      next = to < total ? to + 1 : null;
    } else if (d.source_type === 'images') {
      const paths: string[] = d.file_paths;
      const from: number = job.arg.from ?? 1;
      const to = Math.min(from + PHOTO_WINDOW - 1, paths.length);
      const images = [];
      for (let i = from; i <= to; i++) {
        const bytes = await download(paths[i - 1]);
        const mt = bytes[0] === 0x89 ? 'image/png' : bytes[0] === 0x52 ? 'image/webp' : 'image/jpeg';
        images.push({ type: 'image', source: { type: 'base64', media_type: mt, data: encodeBase64(bytes) } });
      }
      const r = await callClaude(admin, {
        feature: 'read', promptVersion: PV.read, model: cfg.model, system: SYSTEM_BASE, schema: READ_SCHEMA, maxTokens: 8000,
        userId: job.user_id, deckId: job.deck_id, content: [...images, { type: 'text', text: readPrompt(from, to, 'images') }],
      });
      await savePages(job, mapRead(r.json, from, to));
      await setDeck(d.id, { page_count: paths.length });
      next = to < paths.length ? to + 1 : null;
    } else {
      const bytes = await download(d.file_paths[0]);
      let pages: Page[];
      try {
        pages = d.source_type === 'txt' ? txtPages(bytes) : d.source_type === 'docx' ? docxPages(unzipSync(bytes)) : pptxPages(unzipSync(bytes));
      } catch { throw new StepFail('file_unreadable'); }
      pages = pages.slice(0, maxPages);
      if (!pages.some((p) => p.body.trim() || p.title)) throw new StepFail('file_empty');
      await savePages(job, pages);
      await setDeck(d.id, { page_count: pages.length });
    }
    await enqueue(job, next ? 'read' : 'outline', next ? { from: next } : {});
  },

  // 2. Topics and page ranges, then the search chunks the tutor uses.
  async outline(job, cfg) {
    const d = await deckOf(job.deck_id);
    if (!d) return;
    await setDeck(d.id, { status: 'outline' });
    if (cfg.delete_originals !== false) await removeOriginals(d.id); // we keep the text, not the file
    const pages = await allPages(d.id);
    const legible = pages.filter((p) => p.legible && (p.body.trim() || p.title));
    if (!legible.length) throw new StepFail('file_unreadable');
    const r = await callClaude(admin, {
      feature: 'outline', promptVersion: PV.outline, model: cfg.model, system: SYSTEM_BASE, schema: OUTLINE_SCHEMA, maxTokens: 3000,
      userId: job.user_id, deckId: d.id, content: [{ type: 'text', text: `${outlinePrompt(legible.length)}\n\n${pagesText(legible)}` }],
    });
    const { title, topics } = checkTopics(r.json, legible.map((p) => p.page_no));
    await admin.from('deck_topics').delete().eq('deck_id', d.id);
    await admin.from('deck_topics').insert(topics.map((t, i) => ({ deck_id: d.id, user_id: job.user_id, ord: i, name: t.name, pages: t.pages, summary: t.summary })));
    const topicOf = (n: number) => topics.find((t) => t.pages.includes(n))?.name ?? null;
    await admin.from('deck_chunks').delete().eq('deck_id', d.id);
    const ch = chunks(legible, topicOf).map((c) => ({ ...c, deck_id: d.id, user_id: job.user_id }));
    for (let i = 0; i < ch.length; i += 200) await admin.from('deck_chunks').insert(ch.slice(i, i + 200));
    await setDeck(d.id, {
      status: 'questions', title: d.title || title || null, model: cfg.model, prompt_version: PV.outline,
      unreadable_pages: pages.filter((p) => !p.legible).map((p) => p.page_no),
    });
    await enqueue(job, 'questions', { topic: 0 });
  },

  // 3. Questions, one topic per run. Answers go to the server-only table.
  async questions(job, cfg) {
    const d = await deckOf(job.deck_id);
    if (!d) return;
    const { data: topics } = await admin.from('deck_topics').select('*').eq('deck_id', d.id).order('ord');
    const t = topics?.[job.arg.topic ?? 0];
    if (t) {
      const target = Number(cfg.questions_target ?? 20);
      const n = Math.max(3, Math.min(8, Math.ceil(target / (topics!.length || 1))));
      const pages = (await allPages(d.id)).filter((p) => p.legible && t.pages.includes(p.page_no));
      const { data: existing } = await admin.from('deck_questions').select('prompt').eq('deck_id', d.id).eq('topic', t.name);
      const avoid = (existing ?? []).map((q) => q.prompt as string);
      if (pages.length) {
        const r = await callClaude(admin, {
          feature: 'questions', promptVersion: PV.questions, model: cfg.model, system: SYSTEM_BASE, schema: QUESTIONS_SCHEMA, maxTokens: 6000,
          userId: job.user_id, deckId: d.id, content: [{ type: 'text', text: `${questionsPrompt(t.name, n, avoid)}\n\n${pagesText(pages, 120_000)}` }],
        });
        const qs = checkQuestions(r.json, t.pages, new Set(avoid.map((a) => a.toLowerCase())));
        for (const q of qs) {
          const { data: row, error } = await admin.from('deck_questions').insert({
            deck_id: d.id, user_id: job.user_id, topic: t.name, prompt: q.prompt, options: q.options, qtype: q.qtype,
            difficulty: q.difficulty, source_pages: q.source_pages, batch: job.arg.batch ?? 1,
          }).select('id').single();
          if (error || !row) continue;
          await admin.from('deck_answers').insert({ question_id: row.id, correct_index: q.correct_index, accepted: q.accepted, key_terms: q.key_terms, explanation: q.explanation });
        }
      }
    }
    const { count } = await admin.from('deck_questions').select('id', { count: 'exact', head: true }).eq('deck_id', d.id);
    const more = topics && (job.arg.topic ?? 0) + 1 < topics.length;
    if (more) {
      await setDeck(d.id, { question_count: count ?? 0 });
      await enqueue(job, 'questions', { ...job.arg, topic: (job.arg.topic ?? 0) + 1 });
      return;
    }
    if (!count) throw new StepFail('no_questions');
    await setDeck(d.id, { status: 'ready', question_count: count, processed_at: new Date().toISOString(), error_code: null });
    if (!job.arg.more) await enqueue(job, 'flashcards');
  },

  // 4. Flashcards (the deck is already usable while these are made).
  async flashcards(job, cfg) {
    const d = await deckOf(job.deck_id);
    if (!d) return;
    const pages = (await allPages(d.id)).filter((p) => p.legible);
    const n = Math.max(8, Math.min(20, pages.length * 2));
    const r = await callClaude(admin, {
      feature: 'flashcards', promptVersion: PV.flashcards, model: cfg.model, system: SYSTEM_BASE, schema: CARDS_SCHEMA, maxTokens: 4000,
      userId: job.user_id, deckId: d.id, content: [{ type: 'text', text: `${cardsPrompt(n)}\n\n${pagesText(pages, 160_000)}` }],
    });
    const have = new Set(pages.map((p) => p.page_no));
    const cards = (r.json?.cards ?? []).map((c: any) => ({ front: String(c.front ?? '').trim().slice(0, 200), back: String(c.back ?? '').trim().slice(0, 400), page: have.has(Number(c.page)) ? Number(c.page) : null }))
      .filter((c: any) => c.front && c.back).slice(0, 25);
    await admin.from('flashcards').delete().eq('deck_id', d.id);
    if (cards.length) await admin.from('flashcards').insert(cards.map((c: any, i: number) => ({ ...c, ord: i, deck_id: d.id, user_id: job.user_id })));
    await setDeck(d.id, { card_count: cards.length });
  },
};

function mapRead(json: any, from: number, to: number): Page[] {
  const got: any[] = Array.isArray(json?.pages) ? json.pages : [];
  const out: Page[] = [];
  for (let n = from; n <= to; n++) {
    const p = got[n - from];
    out.push({ page_no: n, title: p?.title ? String(p.title).slice(0, 120) : null, body: String(p?.text ?? ''), legible: p ? p.legible !== false && String(p.text ?? '').trim().length > 0 : false });
  }
  return out;
}

export type { SupabaseClient };
