// Mock AI: realistic answers in exactly the shapes Claude returns, built from the student's own text.
// Used when AI_MODE is not "live". Makes no network requests and costs nothing.

type Block = { type: string; text?: string; source?: string; title?: string; content?: { type: string; text: string }[] };

const STOP = new Set('the a an and or of to in on for with by from as at is are was were be been this that these those it its into than then which who what when where how why can may will would should could their there they them your our not also such using used use each other more most some any all one two'.split(' '));

// Deterministic pseudo-random numbers, so the same notes always give the same mock output.
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

const textOf = (content: unknown[]) => (content as Block[]).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('\n');
const pagesIn = (t: string) => [...t.matchAll(/<page n="(\d+)">([\s\S]*?)<\/page>/g)].map((m) => {
  const [title, ...rest] = m[2].split('\n');
  return { n: Number(m[1]), title: title.trim(), body: rest.join('\n').trim() || title.trim() };
});
// Sentences worth asking about. Shouting lines (often injected instructions) are skipped.
const shouting = (x: string) => { const l = x.replace(/[^A-Za-z]/g, ''); return l.length > 10 && l.replace(/[^A-Z]/g, '').length / l.length > 0.6; };
const sentences = (s: string) => s.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.split(' ').length >= 6 && x.length < 300 && !shouting(x));

/** The most "content-like" word in a sentence: a long word that isn't a stop word. */
function keyTerm(s: string): string | null {
  const words = s.replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((w) => w.length >= 4 && !STOP.has(w.toLowerCase()) && !/^\d+$/.test(w));
  if (!words.length) return null;
  const caps = words.filter((w) => /^[A-Z]/.test(w) && w !== words[0]);
  return (caps.length ? caps : words).sort((a, b) => b.length - a.length)[0];
}

// Generic study material for PDFs and photos, which mock mode can't actually read.
const PLACEHOLDER = [
  ['Learning objectives', 'By the end of this lecture students should be able to define the key terms and explain how they relate. Each section builds on the definitions introduced in the previous one. Revision questions at the end check understanding of the main ideas.'],
  ['Key definitions', 'A definition states the essential meaning of a term in a precise way. Examples help students recognise a concept in new situations. Counter-examples show the limits of a definition and prevent common mistakes.'],
  ['Core principles', 'A principle is a general rule that explains many specific cases. Principles are usually supported by evidence from experiments or observation. Applying a principle correctly requires checking that its conditions are met.'],
  ['Worked example', 'A worked example shows each step of a solution in order. Students should note why each step follows from the previous one. Comparing two worked examples highlights the pattern behind the method.'],
  ['Common mistakes', 'Many errors come from skipping steps or misreading the question. Checking units and signs catches most calculation errors. Writing a short plan before answering reduces confusion in long questions.'],
  ['Summary', 'Active recall improves long-term memory more than rereading notes. Spaced repetition means reviewing material over several days. Practice questions reveal which topics still need revision.'],
];

export function mockReply(feature: string, content: unknown[], hasSchema: boolean): { json: any; text: string; blocks: any[] } {
  const prompt = textOf(content);
  const r = rng(feature + prompt.slice(0, 4000) + prompt.length);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  let json: any = null;

  if (feature === 'read') {
    const m = prompt.match(/pages (\d+) to (\d+)/);
    const from = Number(m?.[1] ?? 1), to = Number(m?.[2] ?? from);
    json = { pages: Array.from({ length: to - from + 1 }, (_, i) => {
      const [title, text] = PLACEHOLDER[(from + i - 1) % PLACEHOLDER.length];
      return { title: `${title} (mock)`, text: `[Mock AI reading — page ${from + i}] ${text}`, legible: true };
    }) };
  } else if (feature === 'outline') {
    const pages = pagesIn(prompt);
    const per = Math.max(1, Math.ceil(pages.length / Math.min(6, Math.max(1, Math.ceil(pages.length / 2)))));
    const topics: { name: string; pages: number[]; summary: string }[] = [];
    for (let i = 0; i < pages.length; i += per) {
      const group = pages.slice(i, i + per);
      let name = (group[0].title || keyTerm(group[0].body) || `Part ${topics.length + 1}`).replace(/\s*\(mock\)$/, '').slice(0, 56);
      if (topics.some((t) => t.name === name)) name = `${name} (${topics.length + 1})`; // topic names stay unique
      topics.push({
        name,
        pages: group.map((p) => p.n),
        summary: sentences(group.map((p) => p.body).join(' '))[0] ?? `Covers pages ${group.map((p) => p.n).join(', ')}.`,
      });
    }
    json = { title: pages[0]?.title?.replace(/\s*\(mock\)$/, '') || 'Lecture notes', topics };
  } else if (feature === 'questions') {
    const n = Number(prompt.match(/Write (\d+) practice questions/)?.[1] ?? 5);
    const avoid = new Set((prompt.split('Do not repeat these existing questions:')[1] ?? '').split('\n- ').map((x) => x.trim().toLowerCase()).filter(Boolean));
    const pages = pagesIn(prompt);
    const pool = pages.flatMap((p) => sentences(p.body).map((s) => ({ s, page: p.n, term: keyTerm(s) }))).filter((x) => x.term);
    const terms = [...new Set(pool.map((x) => x.term!))];
    const filler = ['evidence', 'structure', 'process', 'function', 'variable', 'system'];
    const out: any[] = [];
    const types = ['mcq', 'tf', 'mcq', 'fill', 'mcq', 'tf', 'mcq', 'short'];
    const offset = avoid.size; // "more questions" starts further into the notes
    for (let k = 0; k < pool.length * 2 && out.length < n; k++) {
      const it = pool[(k + offset) % pool.length];
      const type = types[out.length % types.length];
      const blanked = it.s.replace(new RegExp(`\\b${it.term!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`), '___');
      const others = shuffle([...terms.filter((t) => t !== it.term), ...filler]);
      const explanation = `Page ${it.page} of your notes says: "${it.s.slice(0, 160)}${it.s.length > 160 ? '…' : ''}"`;
      const base = { difficulty: pick(['easy', 'medium', 'hard']), explanation, pages: [it.page], options: [] as string[], answer_index: -1, accepted: [] as string[], key_terms: [] as string[] };
      let q: any;
      if (type === 'mcq') {
        const options = shuffle([it.term!, ...others.slice(0, 3)]);
        q = { ...base, type, prompt: `Which word completes this point from your notes? "${blanked}"`, options, answer_index: options.indexOf(it.term!) };
      } else if (type === 'tf') {
        const truth = r() > 0.5;
        const statement = truth ? it.s : it.s.replace(it.term!, others[0]);
        q = { ...base, type, prompt: `True or false: ${statement}`, options: ['True', 'False'], answer_index: truth ? 0 : 1 };
      } else if (type === 'fill') {
        q = { ...base, type, prompt: blanked, accepted: [it.term!] };
      } else {
        const kt = [...new Set(sentences(pages.find((p) => p.n === it.page)?.body ?? it.s).map(keyTerm).filter(Boolean) as string[])].slice(0, 3);
        q = { ...base, type, prompt: `In one or two sentences, explain what your notes say about ${it.term!.toLowerCase()}.`, accepted: [it.s], key_terms: kt.length >= 2 ? kt : [it.term!, ...others.slice(0, 1)] };
      }
      if (avoid.has(q.prompt.toLowerCase()) || out.some((x) => x.prompt === q.prompt)) continue;
      out.push(q);
    }
    json = { questions: out };
  } else if (feature === 'flashcards') {
    const n = Number(prompt.match(/Make (\d+) flashcards/)?.[1] ?? 10);
    const items = pagesIn(prompt).flatMap((p) => sentences(p.body).map((s) => ({ s, p: p.n, term: keyTerm(s) }))).filter((x) => x.term);
    json = { cards: items.slice(0, n).map((x) => ({ front: x.term!, back: x.s.slice(0, 220), page: x.p })) };
  } else if (feature === 'guide') {
    const pages = pagesIn(prompt);
    const topics = [...(prompt.match(/Topics: (.*)/)?.[1] ?? '').matchAll(/([^;()]+?) \(pages ([\d, ]+)\)/g)].map((m) => ({ topic: m[1].trim(), pages: m[2].split(',').map((x) => Number(x.trim())) }));
    const secs = (topics.length ? topics : [{ topic: 'Main ideas', pages: pages.map((p) => p.n) }]).map((t) => {
      const ss = pages.filter((p) => t.pages.includes(p.n)).flatMap((p) => sentences(p.body));
      return { topic: t.topic, key_points: ss.slice(0, 4), terms: ss.slice(0, 3).map((s) => ({ term: keyTerm(s) ?? 'Term', meaning: s.slice(0, 140) })), pages: t.pages };
    });
    json = { overview: `These notes cover ${secs.map((s) => s.topic.toLowerCase()).join(', ')}. (Mock AI guide built from your pages.)`, sections: secs, exam_tips: ['Learn the definitions word for word.', 'Practise explaining each topic in your own words.', 'Redo the questions you got wrong after two days.'] };
  } else if (feature === 'recommend') {
    const stats: any[] = JSON.parse(prompt.match(/<stats>([\s\S]*?)<\/stats>/)?.[1] ?? '[]');
    const ranked = [...stats].sort((a, b) => (a.accuracy ?? -1) - (b.accuracy ?? -1));
    json = {
      summary: ranked.length ? `Focus on ${ranked[0].topic} first: it's your weakest topic right now. (Mock AI)` : 'Upload some notes and practise once to get recommendations. (Mock AI)',
      items: ranked.slice(0, 3).map((s, i) => ({
        topic: s.topic, deck_id: s.deck_id,
        action: !s.answered ? 'practice' : s.accuracy < 50 ? 'guide' : i % 2 ? 'flashcards' : 'practice',
        reason: s.answered === 0 ? 'You haven’t practised this yet.' : `You got ${s.accuracy}% right on ${s.answered} question${s.answered === 1 ? '' : 's'}.`,
        minutes: s.answered && s.accuracy < 50 ? 15 : 10,
      })),
    };
  }

  if (hasSchema) return { json, text: JSON.stringify(json), blocks: [{ type: 'text', text: JSON.stringify(json) }] };

  // Tutor: answer from the first search result, with a citation in Claude's search_result_location shape.
  const results = (content as Block[]).filter((b) => b.type === 'search_result');
  if (!results.length) {
    const text = "Your notes don't seem to cover that. (Mock AI)";
    return { json: null, text, blocks: [{ type: 'text', text }] };
  }
  // Like the live tutor: if the best passage doesn't really answer the question, say the notes don't cover it.
  const asked = (content as Block[]).filter((b) => b.type === 'text').map((b) => b.text ?? '').join(' ').toLowerCase();
  const words = [...new Set(asked.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !STOP.has(w)))];
  const best = results.map((b) => {
    const hay = (b.content?.[0]?.text ?? '').toLowerCase();
    return { b, hits: words.filter((w) => hay.includes(w.slice(0, Math.max(4, w.length - 2)))).length };
  }).sort((a, z) => z.hits - a.hits)[0];
  if (!best || best.hits < Math.max(1, Math.ceil(words.length * 0.34))) {
    const text = "Your notes don't seem to cover that. Try asking with words from your notes, or upload notes on this topic. (Mock AI)";
    return { json: null, text, blocks: [{ type: 'text', text }] };
  }
  const first = best.b;
  const firstIdx = results.indexOf(first);
  const quote = sentences(first.content?.[0]?.text ?? '')[0] ?? (first.content?.[0]?.text ?? '').slice(0, 200);
  const blocks: any[] = [
    { type: 'text', text: 'Here’s what your notes say: ' },
    { type: 'text', text: quote, citations: [{ type: 'search_result_location', source: first.source, title: first.title, cited_text: quote, search_result_index: firstIdx, start_block_index: 0, end_block_index: 0 }] },
    { type: 'text', text: ' In short, focus on that idea and try explaining it in your own words. (Mock AI answer.)' },
  ];
  return { json: null, text: blocks.map((b) => b.text).join(''), blocks };
}
