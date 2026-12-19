-- Study AI: real note reading, questions, flashcards, study guide and tutor (Claude via edge functions).
-- Additive: the live app's claim_practice_rewards keeps working until the new app is merged.

-- ============ settings ============
insert into public.app_config (key, value) values ('ai', '{
  "model": "claude-haiku-5-5",
  "enabled": true,
  "daily_budget_usd": 2,
  "limits": {
    "free": {"upload": 3, "tutor": 30, "guide": 3, "more": 3},
    "pro":  {"upload": 15, "tutor": 200, "guide": 20, "more": 20}
  },
  "max_mb": 15, "max_pages": 60, "max_photos": 12,
  "questions_target": 20, "delete_originals": true
}'::jsonb) on conflict (key) do nothing;

create or replace function public._ai_cfg() returns jsonb language sql stable security definer set search_path = public as $$
  select value::jsonb from public.app_config where key = 'ai'
$$;

-- ============ storage: private, no client policies (uploads use signed URLs made by the server) ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notes', 'notes', false, 15728640, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'image/jpeg', 'image/png', 'image/webp'
]) on conflict (id) do nothing;

-- ============ decks become the document record ============
alter table public.study_decks drop constraint study_decks_kind_check;
alter table public.study_decks add constraint study_decks_kind_check check (kind in ('pdf','slides','photos','docx','txt'));
alter table public.study_decks drop constraint study_decks_status_check;
alter table public.study_decks alter column status set default 'uploading';
alter table public.study_decks add constraint study_decks_status_check
  check (status in ('uploading','queued','reading','outline','questions','ready','failed','processing'));
alter table public.study_decks
  add column source_type text check (source_type in ('pdf','docx','pptx','txt','images')),
  add column file_name text,
  add column file_paths text[] not null default '{}',
  add column size_bytes bigint,
  add column page_count integer,
  add column unreadable_pages integer[] not null default '{}',
  add column error_code text,
  add column model text,
  add column prompt_version text,
  add column question_count integer not null default 0,
  add column card_count integer not null default 0,
  add column processed_at timestamptz,
  add column updated_at timestamptz not null default now();

-- decks are created and deleted by the server only
drop policy if exists study_decks_insert_own on public.study_decks;
drop policy if exists study_decks_delete_own on public.study_decks;
revoke insert, delete on public.study_decks from authenticated;

create table public.deck_pages (
  deck_id uuid not null references public.study_decks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  page_no integer not null,
  title text,
  body text not null default '',
  legible boolean not null default true,
  primary key (deck_id, page_no)
);

create table public.deck_topics (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.study_decks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  ord integer not null,
  name text not null,
  pages integer[] not null default '{}',
  summary text
);
create index deck_topics_deck_idx on public.deck_topics (deck_id, ord);

create table public.deck_chunks (
  id bigint generated always as identity primary key,
  deck_id uuid not null references public.study_decks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  page_from integer not null,
  page_to integer not null,
  topic text,
  content text not null,
  tsv tsvector generated always as (to_tsvector('english', coalesce(topic, '') || ' ' || content)) stored
  -- embedding vector(1024) is added when vector search is turned on
);
create index deck_chunks_tsv_idx on public.deck_chunks using gin (tsv);
create index deck_chunks_user_idx on public.deck_chunks (user_id, deck_id);

-- questions: more types; answers stay server-only
alter table public.deck_questions drop constraint deck_questions_options_check;
alter table public.deck_questions alter column options drop not null;
alter table public.deck_questions
  add constraint deck_questions_options_check check (options is null or (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 4)),
  add column qtype text not null default 'mcq' check (qtype in ('mcq','tf','fill','short')),
  add column difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  add column source_pages integer[] not null default '{}',
  add column batch integer not null default 1;
create index deck_questions_deck_idx on public.deck_questions (deck_id);
drop policy if exists deck_questions_select_own on public.deck_questions;
revoke all on public.deck_questions from authenticated, anon; -- the app reads questions through start_practice only

alter table public.deck_answers alter column correct_index drop not null;
alter table public.deck_answers
  add column accepted text[] not null default '{}',
  add column key_terms text[] not null default '{}',
  add column explanation text;

create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.study_decks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  ord integer not null,
  front text not null,
  back text not null,
  page integer
);
create index flashcards_deck_idx on public.flashcards (deck_id, ord);

create table public.study_guides (
  deck_id uuid primary key references public.study_decks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content jsonb not null,
  created_at timestamptz not null default now()
);

create table public.tutor_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  deck_id uuid references public.study_decks(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.tutor_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.tutor_threads(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  citations jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index tutor_messages_thread_idx on public.tutor_messages (thread_id, id);

create table public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  deck_id uuid not null references public.study_decks(id) on delete cascade,
  topic text,
  question_ids uuid[] not null,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  result jsonb
);
create index practice_sessions_user_idx on public.practice_sessions (user_id, created_at desc);

create table public.practice_responses (
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  question_id uuid not null references public.deck_questions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  response jsonb not null,
  correct boolean not null,
  reward_eligible boolean not null,
  created_at timestamptz not null default now(),
  primary key (session_id, question_id)
);
create index practice_responses_user_q_idx on public.practice_responses (user_id, question_id);

create table public.study_reward_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid not null unique references public.practice_sessions(id) on delete cascade,
  answered integer not null,
  eligible_correct integer not null,
  spins integer not null,
  streak integer not null,
  rules jsonb not null,
  created_at timestamptz not null default now()
);

create table public.ai_jobs (
  id bigint generated always as identity primary key,
  deck_id uuid not null references public.study_decks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  step text not null check (step in ('read','outline','questions','flashcards')),
  arg jsonb not null default '{}',
  status text not null default 'queued' check (status in ('queued','running','done','failed')),
  attempts integer not null default 0,
  run_after timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index ai_jobs_ready_idx on public.ai_jobs (status, run_after);

create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  deck_id uuid references public.study_decks(id) on delete set null,
  feature text not null,
  model text not null,
  prompt_version text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cost_usd numeric(12,6) not null default 0,
  latency_ms integer,
  status text not null,
  error text,
  request_id text,
  created_at timestamptz not null default now()
);
create index ai_usage_day_idx on public.ai_usage (created_at);
create index ai_usage_user_idx on public.ai_usage (user_id, created_at);

create table public.ai_quota (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  feature text not null,
  n integer not null default 0,
  primary key (user_id, day, feature)
);

-- every new table: RLS on, no client access (the app goes through the functions below)
do $$ declare t text; begin
  foreach t in array array['deck_pages','deck_topics','deck_chunks','flashcards','study_guides','tutor_threads','tutor_messages',
    'practice_sessions','practice_responses','study_reward_log','ai_jobs','ai_usage','ai_quota'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;

-- ============ server-only helpers (edge functions) ============
create or replace function public.ai_spend_today() returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(cost_usd), 0) from public.ai_usage where created_at >= (public._today()::timestamp at time zone 'Africa/Lagos')
$$;

-- Take one unit of a student's daily allowance. Checks the kill switch and the global budget first.
create or replace function public.ai_take(p_uid uuid, p_feature text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c jsonb := public._ai_cfg(); v_tier text; v_lim int; v_n int; v_day date := public._today();
begin
  if not coalesce((c->>'enabled')::boolean, false) then return jsonb_build_object('ok', false, 'reason', 'ai_paused'); end if;
  if public.ai_spend_today() >= coalesce((c->>'daily_budget_usd')::numeric, 0) then return jsonb_build_object('ok', false, 'reason', 'busy'); end if;
  select case when is_pro and (pro_until is null or pro_until > now()) then 'pro' else 'free' end into v_tier from public.profiles where id = p_uid;
  if v_tier is null then return jsonb_build_object('ok', false, 'reason', 'no_profile'); end if;
  v_lim := coalesce((c->'limits'->v_tier->>p_feature)::int, 0);
  insert into public.ai_quota (user_id, day, feature, n) values (p_uid, v_day, p_feature, 0) on conflict do nothing;
  update public.ai_quota set n = n + 1 where user_id = p_uid and day = v_day and feature = p_feature and n < v_lim returning n into v_n;
  if v_n is null then return jsonb_build_object('ok', false, 'reason', 'quota_reached', 'limit', v_lim, 'tier', v_tier); end if;
  return jsonb_build_object('ok', true, 'used', v_n, 'limit', v_lim, 'tier', v_tier);
end $$;

-- Give a unit back (e.g. the upload never arrived).
create or replace function public.ai_refund(p_uid uuid, p_feature text) returns void language sql security definer set search_path = public as $$
  update public.ai_quota set n = greatest(n - 1, 0) where user_id = p_uid and day = public._today() and feature = p_feature
$$;

-- Next job for the worker. A job stuck "running" for 4 minutes is picked up again.
create or replace function public.claim_ai_job() returns setof public.ai_jobs
language sql security definer set search_path = public as $$
  update public.ai_jobs set status = 'running', locked_at = now(), attempts = attempts + 1
  where id = (
    select id from public.ai_jobs
    where (status = 'queued' and run_after <= now()) or (status = 'running' and locked_at < now() - interval '4 minutes')
    order by id for update skip locked limit 1)
  returning *
$$;

-- Tutor search over a student's own notes (any matching word, best first).
create or replace function public.search_chunks(p_uid uuid, p_deck uuid, p_query text, p_limit int default 8)
returns table (id bigint, deck_id uuid, page_from int, page_to int, topic text, content text, rank real)
language plpgsql stable security definer set search_path = public as $$
declare v_words text[]; v_q tsquery;
begin
  select array_agg(distinct w) into v_words from regexp_split_to_table(lower(coalesce(p_query, '')), '[^[:alnum:]]+') w where length(w) > 2;
  if v_words is null then return; end if;
  v_q := to_tsquery('english', array_to_string(v_words, ' | '));
  if v_q is null or numnode(v_q) = 0 then return; end if;
  return query
    select c.id, c.deck_id, c.page_from, c.page_to, c.topic, c.content, ts_rank_cd(c.tsv, v_q) as rank
    from public.deck_chunks c
    where c.user_id = p_uid and (p_deck is null or c.deck_id = p_deck) and c.tsv @@ v_q
    order by rank desc limit least(greatest(p_limit, 1), 12);
end $$;

-- ============ study rewards, driven by server-scored answers ============
-- Same rules as claim_practice_rewards (1 bonus spin per 5 correct, streak bonus from 3 days, daily cap).
create or replace function public._study_rewards(v_uid uuid, p_correct integer, p_answered integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_day date := public._today(); p public.profiles;
  v_ans int; v_cor int; v_today int; v_count int; v_last date; v_ext boolean := false;
  v_streak_bonus int := 0; v_bank int; v_from_correct int; v_room int; v_granted_c int; v_granted_s int;
begin
  v_ans := least(greatest(coalesce(p_answered,0), 0), 30);
  v_cor := least(greatest(coalesce(p_correct,0), 0), v_ans);
  select * into p from public.profiles where id = v_uid for update;
  if p.practice_day is distinct from v_day then p.practice_answers_today := 0; p.study_bonus_today := 0; end if;
  v_today := p.practice_answers_today + v_ans;
  v_count := p.streak_count; v_last := p.streak_last_day;
  if v_today >= 5 and v_last is distinct from v_day then
    v_count := case when v_last = v_day - 1 then p.streak_count + 1 else 1 end;
    v_last := v_day; v_ext := true;
    if v_count >= 3 then v_streak_bonus := 1; end if;
  end if;
  v_bank := p.correct_bank + v_cor;
  v_from_correct := v_bank / 5;
  v_room := greatest(0, public._rule('study_bonus_daily_max') - p.study_bonus_today);
  v_granted_c := least(v_from_correct, v_room);
  v_granted_s := least(v_streak_bonus, v_room - v_granted_c);
  update public.profiles set
    practice_day = v_day, practice_answers_today = v_today,
    streak_count = v_count, streak_last_day = v_last,
    best_streak = greatest(best_streak, v_count),
    correct_bank = v_bank % 5,
    bonus_spins = bonus_spins + v_granted_c + v_granted_s,
    study_bonus_today = p.study_bonus_today + v_granted_c + v_granted_s,
    total_answered = total_answered + v_ans, total_correct = total_correct + v_cor,
    updated_at = now()
  where id = v_uid returning * into p;
  return jsonb_build_object('spinsFromCorrect', v_granted_c, 'streakBonus', v_granted_s, 'streak', v_count,
    'extended', v_ext, 'bankAfter', p.correct_bank, 'bonus_spins', p.bonus_spins,
    'capped', (v_granted_c + v_granted_s) < (v_from_correct + v_streak_bonus), 'todayAnswers', v_today);
end $$;

create or replace function public._norm(t text) returns text language sql immutable as $$
  select btrim(regexp_replace(regexp_replace(lower(coalesce(t, '')), '[^[:alnum:] ]+', ' ', 'g'), '\s+', ' ', 'g'))
$$;

-- ============ functions the app calls ============
create or replace function public.list_decks() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', d.id, 'code', d.course_code, 'title', d.title, 'kind', d.kind, 'fileName', d.file_name,
      'status', d.status, 'error', d.error_code, 'pageCount', d.page_count, 'unreadable', d.unreadable_pages,
      'questions', d.question_count, 'cards', d.card_count, 'attempts', d.attempts, 'best', d.best_score,
      'createdAt', d.created_at) order by d.created_at desc)
    from public.study_decks d where d.user_id = v_uid and d.status <> 'uploading'), '[]'::jsonb);
end $$;

create or replace function public.get_deck(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); d public.study_decks;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into d from public.study_decks where id = p_id and user_id = v_uid;
  if d.id is null then raise exception 'deck_not_found'; end if;
  return jsonb_build_object(
    'id', d.id, 'code', d.course_code, 'title', d.title, 'kind', d.kind, 'fileName', d.file_name,
    'status', d.status, 'error', d.error_code, 'pageCount', d.page_count, 'unreadable', d.unreadable_pages,
    'questions', d.question_count, 'cards', d.card_count, 'attempts', d.attempts, 'best', d.best_score, 'createdAt', d.created_at,
    'hasGuide', exists (select 1 from public.study_guides g where g.deck_id = d.id),
    'topics', coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'pages', t.pages, 'summary', t.summary) order by t.ord)
      from public.deck_topics t where t.deck_id = d.id), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('n', pg.page_no, 'title', pg.title, 'text', left(pg.body, 4000), 'legible', pg.legible) order by pg.page_no)
      from public.deck_pages pg where pg.deck_id = d.id), '[]'::jsonb));
end $$;

-- Start a practice set. Questions come without answers; unseen questions first.
create or replace function public.start_practice(p_deck uuid, p_topic text default null, p_count integer default 10) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_ids uuid[]; v_sid uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.study_decks where id = p_deck and user_id = v_uid and status = 'ready') then raise exception 'deck_not_ready'; end if;
  select array_agg(id) into v_ids from (
    select q.id from public.deck_questions q
    where q.deck_id = p_deck and q.user_id = v_uid and (p_topic is null or q.topic = p_topic)
    order by exists (select 1 from public.practice_responses r where r.user_id = v_uid and r.question_id = q.id), random()
    limit least(greatest(coalesce(p_count, 10), 1), 20)) x;
  if v_ids is null then raise exception 'no_questions'; end if;
  insert into public.practice_sessions (user_id, deck_id, topic, question_ids) values (v_uid, p_deck, p_topic, v_ids) returning id into v_sid;
  return jsonb_build_object('session', v_sid, 'questions', (
    select jsonb_agg(jsonb_build_object('id', q.id, 'type', q.qtype, 'prompt', q.prompt, 'options', q.options,
      'topic', q.topic, 'difficulty', q.difficulty, 'pages', q.source_pages) order by array_position(v_ids, q.id))
    from public.deck_questions q where q.id = any (v_ids)));
end $$;

-- Check one answer. The right answer and explanation are revealed only now. Answering twice returns the first result.
create or replace function public.answer_practice(p_session uuid, p_question uuid, p_choice smallint default null, p_text text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); s public.practice_sessions; q public.deck_questions; a public.deck_answers;
  v_ok boolean; v_first boolean; v_elig boolean; v_norm text; v_hits int; r public.practice_responses;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into s from public.practice_sessions where id = p_session and user_id = v_uid;
  if s.id is null then raise exception 'session_not_found'; end if;
  if s.finished_at is not null then raise exception 'session_finished'; end if;
  if not (p_question = any (s.question_ids)) then raise exception 'question_not_in_session'; end if;
  select * into q from public.deck_questions where id = p_question;
  select * into a from public.deck_answers where question_id = p_question;

  select * into r from public.practice_responses where session_id = p_session and question_id = p_question;
  if r.session_id is not null then
    v_ok := r.correct; v_elig := r.reward_eligible;
  else
    if q.qtype in ('mcq', 'tf') then
      v_ok := p_choice is not null and p_choice = a.correct_index;
    elsif q.qtype = 'fill' then
      v_norm := public._norm(p_text);
      v_ok := v_norm <> '' and exists (select 1 from unnest(a.accepted) x where public._norm(x) = v_norm);
    else -- short: most key terms present. Never earns spins.
      v_norm := ' ' || public._norm(p_text) || ' ';
      select count(*) into v_hits from unnest(a.key_terms) k where position(' ' || public._norm(k) || ' ' in v_norm) > 0;
      v_ok := cardinality(a.key_terms) > 0 and v_hits::numeric / cardinality(a.key_terms) >= 0.6;
    end if;
    v_first := not exists (select 1 from public.practice_responses x where x.user_id = v_uid and x.question_id = p_question);
    v_elig := v_first and q.qtype in ('mcq', 'tf', 'fill');
    insert into public.practice_responses (session_id, question_id, user_id, response, correct, reward_eligible)
    values (p_session, p_question, v_uid, jsonb_build_object('choice', p_choice, 'text', left(p_text, 500)), v_ok, v_elig);
  end if;
  return jsonb_build_object('correct', v_ok, 'answerIndex', a.correct_index,
    'answerText', coalesce(case when a.correct_index is not null then q.options->>a.correct_index::int end, a.accepted[1]),
    'explanation', a.explanation, 'pages', q.source_pages, 'counts', v_elig);
end $$;

-- Finish the set: score from stored answers, give rewards once, record the audit row.
create or replace function public.finish_practice(p_session uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); s public.practice_sessions; v_ans int; v_cor int; v_elig int; v_pct int; v_rw jsonb; v_res jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into s from public.practice_sessions where id = p_session and user_id = v_uid for update;
  if s.id is null then raise exception 'session_not_found'; end if;
  if s.finished_at is not null then return s.result; end if;
  select count(*), count(*) filter (where correct), count(*) filter (where correct and reward_eligible)
    into v_ans, v_cor, v_elig from public.practice_responses where session_id = p_session;
  v_pct := case when v_ans > 0 then round(100.0 * v_cor / v_ans) else 0 end;
  v_rw := public._study_rewards(v_uid, v_elig, v_ans);
  v_res := v_rw || jsonb_build_object('answered', v_ans, 'correct', v_cor, 'counted', v_elig, 'pct', v_pct);
  update public.practice_sessions set finished_at = now(), result = v_res where id = p_session;
  if v_ans > 0 then
    update public.study_decks set attempts = attempts + 1, best_score = greatest(coalesce(best_score, 0), v_pct), updated_at = now() where id = s.deck_id;
  end if;
  insert into public.study_reward_log (user_id, session_id, answered, eligible_correct, spins, streak, rules)
  values (v_uid, p_session, v_ans, v_elig, (v_rw->>'spinsFromCorrect')::int + (v_rw->>'streakBonus')::int, (v_rw->>'streak')::int,
    jsonb_build_object('per_spin', 5, 'daily_max', public._rule('study_bonus_daily_max')));
  return v_res;
end $$;

create or replace function public.get_flashcards(p_deck uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'front', front, 'back', back, 'page', page) order by ord)
    from public.flashcards where deck_id = p_deck and user_id = v_uid), '[]'::jsonb);
end $$;

create or replace function public.get_guide(p_deck uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return (select content from public.study_guides where deck_id = p_deck and user_id = v_uid);
end $$;

-- ============ permissions ============
do $$ declare f text; begin
  foreach f in array array['public.list_decks()', 'public.get_deck(uuid)', 'public.start_practice(uuid,text,integer)',
    'public.answer_practice(uuid,uuid,smallint,text)', 'public.finish_practice(uuid)', 'public.get_flashcards(uuid)', 'public.get_guide(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
  foreach f in array array['public._ai_cfg()', 'public.ai_spend_today()', 'public.ai_take(uuid,text)', 'public.ai_refund(uuid,text)',
    'public.claim_ai_job()', 'public.search_chunks(uuid,uuid,text,integer)', 'public._study_rewards(uuid,integer,integer)'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- The old per-answer function wrote spins to the wrong place and had no cap. Never used by the app.
drop function if exists public.submit_practice_answer(uuid, smallint);

-- ============ background worker kick (every minute, only when there is work) ============
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.schedule('study-worker-kick', '* * * * *', $cron$
  select net.http_post(
    url := 'https://wsktoyatskfgoimgchyf.supabase.co/functions/v1/study-worker',
    body := '{}'::jsonb, headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 5000)
  where exists (select 1 from public.ai_jobs where (status = 'queued' and run_after <= now()) or (status = 'running' and locked_at < now() - interval '4 minutes'))
$cron$);
