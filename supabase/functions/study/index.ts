// Study API for signed-in students: upload notes, delete a deck, tutor, study guide, more questions.
// The student is always the one in the verified login token; IDs in the body are only checked against it.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { AIError, aiConfig, aiMode, callClaude, SYSTEM_BASE } from '../_shared/claude.ts';
import { GUIDE_SCHEMA, guidePrompt, Page, pagesText, PV, RECOMMEND_SCHEMA, recommendPrompt, sniff, tutorSystem } from '../_shared/study.ts';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

const URL_ = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (error: string, status = 400, extra: Record<string, unknown> = {}) => json({ error, ...extra }, status);

const MIME: Record<string, { kinds: string[]; source: string }> = {
  'application/pdf': { kinds: ['pdf', 'slides'], source: 'pdf' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { kinds: ['pdf', 'docx'], source: 'docx' },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': { kinds: ['slides'], source: 'pptx' },
  'text/plain': { kinds: ['pdf', 'txt'], source: 'txt' },
  'image/jpeg': { kinds: ['photos'], source: 'images' },
  'image/png': { kinds: ['photos'], source: 'images' },
  'image/webp': { kinds: ['photos'], source: 'images' },
};
const EXPECT: Record<string, string[]> = { pdf: ['pdf'], docx: ['zip'], pptx: ['zip'], txt: ['text'], images: ['jpeg', 'png', 'webp'] };

const kickWorker = () => EdgeRuntime.waitUntil(
  fetch(`${URL_}/functions/v1/study-worker`, { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } }).catch(() => undefined),
);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('method_not_allowed', 405);
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who } = await admin.auth.getUser(token);
  const uid = who?.user?.id;
  if (!uid) return fail('not_authenticated', 401);
  let b: any;
  try { b = await req.json(); } catch { return fail('bad_json'); }
  try {
    switch (b.action) {
      case 'create': return await create(uid, b);
      case 'finish': return await finish(uid, b);
      case 'delete': return await remove(uid, b);
      case 'tutor': return await tutor(uid, b);
      case 'guide': return await guide(uid, b);
      case 'more': return await more(uid, b);
      case 'recommend': return await recommend(uid);
      case 'mode': return json({ mode: aiMode() });
      default: return fail('bad_action');
    }
  } catch (e) {
    if (e instanceof AIError) return fail(e.code === 'ai_not_configured' ? 'ai_not_ready' : e.retryable ? 'busy' : 'ai_failed', 503);
    console.error(b.action, e);
    return fail('server_error', 500);
  }
});

const ownDeck = async (uid: string, id: unknown) => {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await admin.from('study_decks').select('*').eq('id', id).eq('user_id', uid).maybeSingle()).data;
};
const take = async (uid: string, feature: string) => (await admin.rpc('ai_take', { p_uid: uid, p_feature: feature })).data as { ok: boolean; reason?: string; limit?: number };

// ---- upload: 1) create gives signed upload URLs, 2) the app uploads, 3) finish checks the files and queues the work
async function create(uid: string, b: any) {
  const cfg = await aiConfig(admin);
  const kind = String(b.kind ?? '');
  const code = String(b.code ?? '').trim().slice(0, 20);
  const files: { name: string; mime: string; size: number }[] = Array.isArray(b.files) ? b.files : [];
  if (!['pdf', 'slides', 'photos'].includes(kind) || !code || !files.length) return fail('bad_request');
  if (files.length > (kind === 'photos' ? Number(cfg.max_photos ?? 12) : 1)) return fail('too_many_files');
  const maxBytes = Number(cfg.max_mb ?? 15) * 1024 * 1024;
  const sources = new Set<string>();
  for (const f of files) {
    const m = MIME[String(f.mime)];
    if (!m || !m.kinds.includes(kind)) return fail('unsupported_type');
    if (!(Number(f.size) > 0) || Number(f.size) > maxBytes) return fail('file_too_large', 400, { maxMb: cfg.max_mb });
    sources.add(m.source);
  }
  if (sources.size !== 1) return fail('unsupported_type');
  const source = [...sources][0];
  const q = await take(uid, 'upload');
  if (!q?.ok) return fail(q?.reason ?? 'quota_reached', 429, { limit: q?.limit });

  const id = crypto.randomUUID();
  const ext = (f: { name: string; mime: string }) => ({ 'application/pdf': 'pdf', 'text/plain': 'txt', 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' } as Record<string, string>)[f.mime]
    ?? (source === 'docx' ? 'docx' : 'pptx');
  const paths = files.map((f, i) => `${uid}/${id}/${String(i + 1).padStart(2, '0')}.${ext(f)}`);
  const storedKind = source === 'docx' ? 'docx' : source === 'txt' ? 'txt' : kind;
  const fileName = kind === 'photos' ? `${files.length} photo${files.length > 1 ? 's' : ''} of notes` : String(files[0].name ?? 'Notes').slice(0, 120);
  const { error } = await admin.from('study_decks').insert({
    id, user_id: uid, course_code: code, title: String(b.title ?? '').slice(0, 120) || null, kind: storedKind, source_type: source,
    file_name: fileName, file_paths: paths, size_bytes: files.reduce((s, f) => s + Number(f.size), 0), status: 'uploading',
  });
  if (error) { await admin.rpc('ai_refund', { p_uid: uid, p_feature: 'upload' }); throw error; }
  const uploads = [];
  for (const p of paths) {
    const { data, error: e } = await admin.storage.from('notes').createSignedUploadUrl(p);
    if (e || !data) throw e ?? new Error('sign_failed');
    uploads.push({ path: p, token: data.token });
  }
  return json({ deckId: id, uploads });
}

async function finish(uid: string, b: any) {
  const d = await ownDeck(uid, b.deckId);
  if (!d) return fail('deck_not_found', 404);
  if (d.status !== 'uploading') return json({ ok: true, status: d.status });
  for (const p of d.file_paths as string[]) {
    const { data: signed } = await admin.storage.from('notes').createSignedUrl(p, 60);
    if (!signed) return fail('upload_missing');
    const head = await fetch(signed.signedUrl, { headers: { Range: 'bytes=0-31' } });
    if (!head.ok) return fail('upload_missing');
    const kindOk = EXPECT[d.source_type].includes(sniff(new Uint8Array(await head.arrayBuffer())) ?? '');
    if (!kindOk) {
      await admin.storage.from('notes').remove(d.file_paths);
      await admin.from('study_decks').delete().eq('id', d.id);
      await admin.rpc('ai_refund', { p_uid: uid, p_feature: 'upload' });
      return fail('unsupported_type');
    }
  }
  await admin.from('study_decks').update({ status: 'queued', updated_at: new Date().toISOString() }).eq('id', d.id);
  await admin.from('ai_jobs').insert({ deck_id: d.id, user_id: uid, step: 'read', arg: {} });
  kickWorker();
  return json({ ok: true, status: 'queued' });
}

async function remove(uid: string, b: any) {
  const d = await ownDeck(uid, b.deckId);
  if (!d) return json({ ok: true });
  const { data: listed } = await admin.storage.from('notes').list(`${uid}/${d.id}`);
  const paths = [...new Set([...(d.file_paths ?? []), ...(listed ?? []).map((o) => `${uid}/${d.id}/${o.name}`)])];
  if (paths.length) await admin.storage.from('notes').remove(paths);
  await admin.from('study_decks').delete().eq('id', d.id); // pages, chunks, questions, cards, sessions go with it
  if (d.status === 'uploading') await admin.rpc('ai_refund', { p_uid: uid, p_feature: 'upload' });
  return json({ ok: true });
}

// ---- tutor: search the student's own notes, answer only from them, with page citations
async function tutor(uid: string, b: any) {
  const message = String(b.message ?? '').trim().slice(0, 1000);
  if (message.length < 2) return fail('bad_request');
  const deck = b.deckId ? await ownDeck(uid, b.deckId) : null;
  if (b.deckId && !deck) return fail('deck_not_found', 404);
  let threadId: string | null = typeof b.threadId === 'string' ? b.threadId : null;
  if (threadId) {
    const { data: t } = await admin.from('tutor_threads').select('id').eq('id', threadId).eq('user_id', uid).maybeSingle();
    if (!t) threadId = null;
  }
  const history = threadId
    ? ((await admin.from('tutor_messages').select('role,content').eq('thread_id', threadId).order('id', { ascending: false }).limit(6)).data ?? []).reverse()
    : [];
  const { data: hits } = await admin.rpc('search_chunks', { p_uid: uid, p_deck: deck?.id ?? null, p_query: `${history.filter((h) => h.role === 'user').slice(-1)[0]?.content ?? ''} ${message}`, p_limit: 8 });
  const found = (hits ?? []) as { id: number; deck_id: string; page_from: number; page_to: number; topic: string | null; content: string }[];

  if (!threadId) threadId = (await admin.from('tutor_threads').insert({ user_id: uid, deck_id: deck?.id ?? null }).select('id').single()).data!.id;
  let reply: string;
  let mode: 'mock' | 'live' | 'none' = 'none'; // 'none': no AI call was needed
  let citations: { page: number; deckId: string; topic: string | null; quote: string }[] = [];
  if (!found.length) {
    reply = "I couldn't find that in your notes. Try asking with words your lecturer uses, or upload the notes that cover it.";
  } else {
    const q = await take(uid, 'tutor');
    if (!q?.ok) return fail(q?.reason ?? 'quota_reached', 429, { limit: q?.limit });
    const cfg = await aiConfig(admin);
    const r = await callClaude(admin, {
      feature: 'tutor', promptVersion: PV.tutor, model: cfg.model, system: tutorSystem(SYSTEM_BASE), maxTokens: 700, timeoutMs: 45_000,
      userId: uid, deckId: deck?.id ?? null,
      history: history.map((h) => ({ role: h.role as 'user' | 'assistant', content: h.content })),
      content: [
        ...found.map((c) => ({
          type: 'search_result', source: `chunk:${c.id}`, title: `Page ${c.page_from}${c.topic ? ` · ${c.topic}` : ''}`,
          content: [{ type: 'text', text: c.content }], citations: { enabled: true },
        })),
        { type: 'text', text: message },
      ],
    });
    reply = r.text.trim();
    mode = r.mode;
    const seen = new Set<string>();
    for (const blk of r.blocks) for (const c of blk.citations ?? []) {
      const ch = found[c.search_result_index];
      if (!ch) continue;
      const k = `${ch.deck_id}:${ch.page_from}`;
      if (seen.has(k)) continue;
      seen.add(k);
      citations.push({ page: ch.page_from, deckId: ch.deck_id, topic: ch.topic, quote: String(c.cited_text ?? '').slice(0, 200) });
    }
    citations = citations.slice(0, 5);
  }
  await admin.from('tutor_messages').insert([
    { thread_id: threadId, user_id: uid, role: 'user', content: message },
    { thread_id: threadId, user_id: uid, role: 'assistant', content: reply, citations },
  ]);
  return json({ threadId, reply, citations, mode });
}

async function guide(uid: string, b: any) {
  const d = await ownDeck(uid, b.deckId);
  if (!d) return fail('deck_not_found', 404);
  if (d.status !== 'ready') return fail('deck_not_ready');
  const { data: have } = await admin.from('study_guides').select('content').eq('deck_id', d.id).maybeSingle();
  if (have) return json({ guide: have.content, mode: 'cached' });
  const q = await take(uid, 'guide');
  if (!q?.ok) return fail(q?.reason ?? 'quota_reached', 429, { limit: q?.limit });
  const cfg = await aiConfig(admin);
  const pages = ((await admin.from('deck_pages').select('page_no,title,body,legible').eq('deck_id', d.id).order('page_no')).data ?? []) as Page[];
  const { data: topics } = await admin.from('deck_topics').select('name,pages').eq('deck_id', d.id).order('ord');
  try {
    const r = await callClaude(admin, {
      feature: 'guide', promptVersion: PV.guide, model: cfg.model, system: SYSTEM_BASE, schema: GUIDE_SCHEMA, maxTokens: 5000, timeoutMs: 100_000,
      userId: uid, deckId: d.id,
      content: [{ type: 'text', text: `${guidePrompt()}\n\nTopics: ${(topics ?? []).map((t) => `${t.name} (pages ${t.pages.join(', ')})`).join('; ')}\n\n${pagesText(pages.filter((p) => p.legible), 200_000)}` }],
    });
    await admin.from('study_guides').upsert({ deck_id: d.id, user_id: uid, content: r.json });
    return json({ guide: r.json, mode: r.mode });
  } catch (e) {
    await admin.rpc('ai_refund', { p_uid: uid, p_feature: 'guide' });
    throw e;
  }
}

async function more(uid: string, b: any) {
  const d = await ownDeck(uid, b.deckId);
  if (!d) return fail('deck_not_found', 404);
  if (d.status !== 'ready') return fail('deck_not_ready');
  const { count } = await admin.from('ai_jobs').select('id', { count: 'exact', head: true }).eq('deck_id', d.id).in('status', ['queued', 'running']);
  if (count) return json({ ok: true, already: true });
  const q = await take(uid, 'more');
  if (!q?.ok) return fail(q?.reason ?? 'quota_reached', 429, { limit: q?.limit });
  await admin.from('ai_jobs').insert({ deck_id: d.id, user_id: uid, step: 'questions', arg: { topic: 0, more: true, batch: Date.now() % 100000 } });
  kickWorker();
  return json({ ok: true });
}

// ---- personalised recommendations: weakest or unpractised topics first, from the student's own results
async function recommend(uid: string) {
  const { data: stats } = await admin.rpc('study_topic_stats', { p_uid: uid });
  const rows = (stats ?? []) as { deck_id: string; code: string; topic: string; answered: number; accuracy: number | null }[];
  if (!rows.length) return json({ summary: 'Upload your notes and practise once to get recommendations.', items: [], mode: 'none' });
  const q = await take(uid, 'recommend');
  if (!q?.ok) return fail(q?.reason ?? 'quota_reached', 429, { limit: q?.limit });
  const cfg = await aiConfig(admin);
  try {
    const r = await callClaude(admin, {
      feature: 'recommend', promptVersion: PV.recommend, model: cfg.model, system: SYSTEM_BASE, schema: RECOMMEND_SCHEMA, maxTokens: 800, timeoutMs: 45_000,
      userId: uid, content: [{ type: 'text', text: `${recommendPrompt()}\n\n<stats>${JSON.stringify(rows)}</stats>` }],
    });
    const known = new Map(rows.map((x) => [`${x.deck_id}|${x.topic}`, x]));
    const items = (Array.isArray(r.json?.items) ? r.json.items : [])
      .filter((i: any) => known.has(`${i.deck_id}|${i.topic}`) && ['practice', 'flashcards', 'guide'].includes(i.action))
      .filter((i: any, k: number, all: any[]) => all.findIndex((x) => x.deck_id === i.deck_id && x.topic === i.topic) === k) // one card per topic
      .slice(0, 3)
      .map((i: any) => ({
        topic: String(i.topic), deckId: String(i.deck_id), code: known.get(`${i.deck_id}|${i.topic}`)!.code, action: i.action,
        reason: String(i.reason ?? '').slice(0, 200), minutes: Math.min(30, Math.max(5, Number(i.minutes) || 10)),
      }));
    return json({ summary: String(r.json?.summary ?? '').slice(0, 240), items, mode: r.mode });
  } catch (e) {
    await admin.rpc('ai_refund', { p_uid: uid, p_feature: 'recommend' });
    throw e;
  }
}
