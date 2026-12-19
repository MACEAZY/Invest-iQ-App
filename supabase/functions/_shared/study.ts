// Prompts, output schemas, checks and file readers for study AI. Pure code: no network, no database.

export const PV = { read: 'read@1', outline: 'outline@1', questions: 'questions@1', flashcards: 'flashcards@1', guide: 'guide@1', tutor: 'tutor@1', recommend: 'recommend@1' };

// ---------- JSON schemas (structured outputs) ----------
const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const arr = (items: unknown) => ({ type: 'array', items });
const S = { type: 'string' }, I = { type: 'integer' }, B = { type: 'boolean' };

export const READ_SCHEMA = obj({ pages: arr(obj({ title: S, text: S, legible: B })) });
export const OUTLINE_SCHEMA = obj({ title: S, topics: arr(obj({ name: S, pages: arr(I), summary: S })) });
export const QUESTIONS_SCHEMA = obj({
  questions: arr(obj({
    type: { type: 'string', enum: ['mcq', 'tf', 'fill', 'short'] },
    difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
    prompt: S, options: arr(S), answer_index: I, accepted: arr(S), key_terms: arr(S), explanation: S, pages: arr(I),
  })),
});
export const CARDS_SCHEMA = obj({ cards: arr(obj({ front: S, back: S, page: I })) });
export const GUIDE_SCHEMA = obj({
  overview: S,
  sections: arr(obj({ topic: S, key_points: arr(S), terms: arr(obj({ term: S, meaning: S })), pages: arr(I) })),
  exam_tips: arr(S),
});

export const RECOMMEND_SCHEMA = obj({
  summary: S,
  items: arr(obj({ topic: S, deck_id: S, action: { type: 'string', enum: ['practice', 'flashcards', 'guide'] }, reason: S, minutes: I })),
});

// ---------- prompts ----------
export const readPrompt = (from: number, to: number, kind: 'pdf' | 'images') => [
  kind === 'pdf'
    ? `This file holds pages ${from} to ${to} of a student's notes. Return exactly one entry per page, in order.`
    : `These ${to - from + 1} photos are pages ${from} to ${to} of a student's notes, in order. Return exactly one entry per photo.`,
  'For each page: a short title (its heading, or what it is about), and the text written on it, faithfully, in reading order.',
  'Keep formulas and lists. Describe diagrams and tables briefly in [square brackets]. Leave out page furniture such as headers, footers and page numbers.',
  'Set legible to false only if most of the page cannot be read (blurred, cut off, too dark); then give whatever text you can.',
].join('\n');

export const outlinePrompt = (n: number) => [
  `Below are the ${n} pages of a student's lecture notes, each inside <page n="..."> tags.`,
  'Group them into 3 to 8 topics, in the order they are taught. Every page with real content belongs to at least one topic.',
  'For each topic give a short name (2 to 6 words), the page numbers it covers (only numbers that exist), and a one or two sentence summary.',
  'Also give a short title for the whole set of notes.',
].join('\n');

export const questionsPrompt = (topic: string, n: number, avoid: string[]) => [
  `Write ${n} practice questions on the topic "${topic}", using only the notes below (each page is inside <page n="..."> tags).`,
  'Mix the types: about 6 in 10 "mcq" (exactly 4 options, one correct, answer_index is its position from 0), about 2 in 10 "tf" (options exactly ["True","False"]),',
  'about 1 in 10 "fill" (the prompt contains ___ for one missing word or short phrase; accepted lists the right answer and common spellings),',
  'and at most 1 in 10 "short" (answered in one or two sentences; key_terms lists 2 to 4 words a good answer must contain; accepted holds one model answer).',
  'For types that do not use a field, give an empty list, and answer_index -1.',
  'Test understanding, not trivia. Wrong options must be plausible. Explanations are one or two sentences and say why the answer is right, from the notes.',
  'pages lists the page numbers the answer comes from. Mix easy, medium and hard.',
  avoid.length ? `Do not repeat these existing questions:\n- ${avoid.slice(0, 60).join('\n- ')}` : '',
].filter(Boolean).join('\n');

export const cardsPrompt = (n: number) =>
  `Make ${n} flashcards from the notes below (pages inside <page n="..."> tags). Front: a key term or a short question. Back: the answer in one or two short sentences, from the notes. page is the page it comes from. Cover every topic.`;

export const guidePrompt = () => [
  'Write a revision guide from the notes below (pages inside <page n="..."> tags) and their topics.',
  'overview: 2 to 3 sentences. One section per topic: 3 to 6 key points, the important terms with plain meanings, and the pages.',
  'exam_tips: 3 to 5 practical tips on what is likely to be examined, based only on these notes.',
].join('\n');

export const recommendPrompt = () => [
  'Below are a student\'s topics with how many practice questions they answered in the last 30 days and the percentage right (accuracy null means not practised).',
  'Recommend up to 3 things to study next, weakest or unpractised topics first. For each: the topic and deck_id exactly as given, an action',
  '("practice" for more questions, "flashcards" to memorise terms, "guide" to reread the summary when accuracy is low), a one-sentence reason that uses their numbers, and minutes (5 to 30).',
  'summary: one encouraging sentence about what to focus on today.',
].join('\n');

export const tutorSystem = (base: string) => `${base} You are tutoring a student about their own notes, which are given as search results. Answer only from them and cite them. If they do not contain the answer, say that their notes don't cover it and suggest what to look up. Keep answers short: at most about 150 words.`;

// ---------- checks on Claude's output ----------
export type Q = { qtype: string; difficulty: string; prompt: string; options: string[] | null; correct_index: number | null; accepted: string[]; key_terms: string[]; explanation: string; source_pages: number[] };

const clean = (s: unknown, max = 600) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const uniq = <T,>(a: T[]): T[] => [...new Set(a)];
const strs = (v: unknown, max: number): string[] => (Array.isArray(v) ? v : []).map((x) => clean(x, max)).filter(Boolean);

export function checkQuestions(raw: any, allowedPages: number[], avoid: Set<string>): Q[] {
  const ok: Q[] = [];
  const seen = new Set(avoid);
  const pageSet = new Set(allowedPages);
  for (const r of Array.isArray(raw?.questions) ? raw.questions : []) {
    const prompt = clean(r.prompt, 400);
    const key = prompt.toLowerCase();
    if (prompt.length < 8 || seen.has(key)) continue;
    const pages = uniq((Array.isArray(r.pages) ? r.pages : []).map(Number).filter((p: number) => pageSet.has(p)) as number[]).slice(0, 4);
    const base = { difficulty: ['easy', 'medium', 'hard'].includes(r.difficulty) ? r.difficulty : 'medium', prompt, explanation: clean(r.explanation, 500), source_pages: pages.length ? pages : allowedPages.slice(0, 1) };
    let q: Q | null = null;
    if (r.type === 'mcq') {
      const options = strs(r.options, 160);
      const idx = Number(r.answer_index);
      if (options.length >= 3 && options.length <= 4 && uniq(options.map((x: string) => x.toLowerCase())).length === options.length && Number.isInteger(idx) && idx >= 0 && idx < options.length)
        q = { ...base, qtype: 'mcq', options, correct_index: idx, accepted: [], key_terms: [] };
    } else if (r.type === 'tf') {
      const idx = Number(r.answer_index);
      if (idx === 0 || idx === 1) q = { ...base, qtype: 'tf', options: ['True', 'False'], correct_index: idx, accepted: [], key_terms: [] };
    } else if (r.type === 'fill') {
      const accepted = uniq(strs(r.accepted, 80)).slice(0, 6);
      if (accepted.length && /_{2,}/.test(prompt)) q = { ...base, qtype: 'fill', options: null, correct_index: null, accepted, key_terms: [] };
    } else if (r.type === 'short') {
      const key_terms = uniq(strs(r.key_terms, 40).map((x) => x.toLowerCase())).slice(0, 5);
      const accepted = strs(r.accepted, 400).slice(0, 1);
      if (key_terms.length >= 2) q = { ...base, qtype: 'short', options: null, correct_index: null, accepted, key_terms };
    }
    if (q && q.explanation) { ok.push(q); seen.add(key); }
  }
  return ok;
}

export type Topic = { name: string; summary: string; pages: number[] };
export function checkTopics(raw: any, pageNos: number[]): { title: string; topics: Topic[] } {
  const have = new Set(pageNos);
  const topics: Topic[] = (Array.isArray(raw?.topics) ? raw.topics : [])
    .map((t: any): Topic => ({ name: clean(t.name, 80), summary: clean(t.summary, 400), pages: uniq(((t.pages ?? []) as unknown[]).map(Number).filter((p) => have.has(p))).sort((a, b) => a - b) }))
    .filter((t: Topic) => t.name && t.pages.length)
    .slice(0, 8);
  if (!topics.length && pageNos.length) topics.push({ name: 'Main ideas', summary: '', pages: pageNos });
  return { title: clean(raw?.title, 120), topics };
}

// ---------- page text helpers ----------
export type Page = { page_no: number; title: string | null; body: string; legible: boolean };

/** Pages as tagged text, trimmed so the whole prompt stays well under Haiku's cheaper 100k-token tier. */
export function pagesText(pages: Page[], maxChars = 240_000): string {
  const per = Math.max(800, Math.floor(maxChars / Math.max(pages.length, 1)));
  return pages.filter((p) => (p.title ?? '').trim() || p.body.trim()).map((p) => `<page n="${p.page_no}">${p.title ? p.title + '\n' : ''}${p.body.slice(0, per)}</page>`).join('\n');
}

/** Split pages into search chunks of at most ~1,500 characters. */
export function chunks(pages: Page[], topicOf: (n: number) => string | null) {
  const out: { page_from: number; page_to: number; topic: string | null; content: string }[] = [];
  for (const p of pages) {
    const text = `${p.title ?? ''}\n${p.body}`.trim();
    if (!text) continue;
    const paras = text.split(/\n+/);
    let buf = '';
    for (const para of paras) {
      if (buf && buf.length + para.length > 1500) { out.push({ page_from: p.page_no, page_to: p.page_no, topic: topicOf(p.page_no), content: buf }); buf = ''; }
      buf = buf ? `${buf}\n${para}` : para.slice(0, 3000);
    }
    if (buf) out.push({ page_from: p.page_no, page_to: p.page_no, topic: topicOf(p.page_no), content: buf });
  }
  return out;
}

/** Base64 without extra packages (chunked so large files don't overflow the call stack). */
export function b64(u: Uint8Array): string {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

// ---------- file type check by bytes ----------
export function sniff(b: Uint8Array): 'pdf' | 'zip' | 'jpeg' | 'png' | 'webp' | 'text' | null {
  const s = (i: number, n: number) => String.fromCharCode(...b.slice(i, i + n));
  if (s(0, 4) === '%PDF') return 'pdf';
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) return 'zip';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b[0] === 0x89 && s(1, 3) === 'PNG') return 'png';
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'webp';
  if (b.length && !b.includes(0)) return 'text';
  return null;
}

// ---------- Word, PowerPoint and text files (no AI needed) ----------
const decodeXml = (s: string) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&amp;/g, '&');

/** Group paragraphs into ~450-word "pages" so page references stay useful. */
export function wordsToPages(paras: string[], breaksAfter = new Set<number>(), size = 450): Page[] {
  const pages: Page[] = [];
  let cur: string[] = [], words = 0;
  const flush = () => { if (cur.length) pages.push({ page_no: pages.length + 1, title: cur[0].slice(0, 80), body: cur.join('\n'), legible: true }); cur = []; words = 0; };
  paras.forEach((p, i) => {
    const t = p.trim();
    if (t) { cur.push(t); words += t.split(/\s+/).length; }
    if (words >= size || breaksAfter.has(i)) flush();
  });
  flush();
  return pages;
}

export function docxPages(files: Record<string, Uint8Array>): Page[] {
  const xml = new TextDecoder().decode(files['word/document.xml'] ?? new Uint8Array());
  if (!xml) throw new Error('not_docx');
  const paras: string[] = [];
  const breaks = new Set<number>();
  for (const p of xml.split(/<\/w:p>/)) {
    const text = [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => decodeXml(m[1])).join('');
    paras.push(text);
    if (/<w:br [^>]*w:type="page"/.test(p) || /<w:lastRenderedPageBreak\/>/.test(p)) breaks.add(paras.length - 1);
  }
  return wordsToPages(paras, breaks);
}

export function pptxPages(files: Record<string, Uint8Array>): Page[] {
  const slides = Object.keys(files).filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)![1]) - Number(b.match(/(\d+)\.xml$/)![1]));
  if (!slides.length) throw new Error('not_pptx');
  return slides.map((k, i) => {
    const xml = new TextDecoder().decode(files[k]);
    const paras = xml.split(/<\/a:p>/).map((p) => [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join('').trim()).filter(Boolean);
    const notesKey = `ppt/notesSlides/notesSlide${k.match(/(\d+)\.xml$/)![1]}.xml`;
    const notes = files[notesKey] ? [...new TextDecoder().decode(files[notesKey]).matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join(' ').trim() : '';
    return { page_no: i + 1, title: paras[0]?.slice(0, 80) ?? null, body: [...paras.slice(1), notes && !/^\d+$/.test(notes) ? `[Speaker notes] ${notes}` : ''].filter(Boolean).join('\n'), legible: true };
  });
}

export function txtPages(bytes: Uint8Array): Page[] {
  const text = new TextDecoder().decode(bytes).replace(/\r\n?/g, '\n');
  return wordsToPages(text.split(/\n{2,}|\n(?=[-•*\d])/));
}
