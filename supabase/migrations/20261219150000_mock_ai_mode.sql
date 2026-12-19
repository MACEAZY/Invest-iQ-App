-- Mock AI mode: record whether each AI response was mock or live; stats for study recommendations.
alter table public.ai_usage add column mode text not null default 'live' check (mode in ('mock', 'live'));
create index ai_usage_mode_idx on public.ai_usage (mode, created_at);

-- Daily limit for recommendations (added to the existing tiers).
update public.app_config
set value = jsonb_set(jsonb_set(value::jsonb, '{limits,free,recommend}', '5'), '{limits,pro,recommend}', '30')
where key = 'ai';

-- A student's topics with their last-30-day practice results (server-only; used by study → recommend).
create or replace function public.study_topic_stats(p_uid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select d.id as deck_id, d.course_code as code, t.name as topic,
      count(r.question_id) as answered,
      case when count(r.question_id) > 0 then round(100.0 * count(*) filter (where r.correct) / count(r.question_id)) end as accuracy
    from public.study_decks d
    join public.deck_topics t on t.deck_id = d.id
    left join public.deck_questions q on q.deck_id = d.id and q.topic = t.name
    left join public.practice_responses r on r.question_id = q.id and r.user_id = p_uid and r.created_at > now() - interval '30 days'
    where d.user_id = p_uid and d.status = 'ready'
    group by d.id, d.course_code, d.created_at, t.name, t.ord
    order by d.created_at desc, t.ord
    limit 40) x
$$;
revoke execute on function public.study_topic_stats(uuid) from public, anon, authenticated;
grant execute on function public.study_topic_stats(uuid) to service_role;

-- The app's allowance list now includes recommendations.
create or replace function public.my_ai_allowance() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); c jsonb := public._ai_cfg(); v_tier text; r jsonb := '{}';
  f text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select case when is_pro and (pro_until is null or pro_until > now()) then 'pro' else 'free' end into v_tier from public.profiles where id = v_uid;
  foreach f in array array['upload', 'tutor', 'guide', 'more', 'recommend'] loop
    r := r || jsonb_build_object(f, greatest(0, coalesce((c->'limits'->v_tier->>f)::int, 0)
      - coalesce((select n from public.ai_quota where user_id = v_uid and day = public._today() and feature = f), 0)));
  end loop;
  return jsonb_build_object('tier', v_tier, 'left', r, 'enabled', coalesce((c->>'enabled')::boolean, false));
end $$;

-- _norm was flagged by the security advisor for a mutable search_path.
alter function public._norm(text) set search_path = public;
