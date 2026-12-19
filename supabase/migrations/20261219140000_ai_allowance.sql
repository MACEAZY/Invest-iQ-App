-- What a student has left today, for the app's "free uploads left" labels. Read-only.
create or replace function public.my_ai_allowance() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); c jsonb := public._ai_cfg(); v_tier text; r jsonb := '{}';
  f text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select case when is_pro and (pro_until is null or pro_until > now()) then 'pro' else 'free' end into v_tier from public.profiles where id = v_uid;
  foreach f in array array['upload', 'tutor', 'guide', 'more'] loop
    r := r || jsonb_build_object(f, greatest(0, coalesce((c->'limits'->v_tier->>f)::int, 0)
      - coalesce((select n from public.ai_quota where user_id = v_uid and day = public._today() and feature = f), 0)));
  end loop;
  return jsonb_build_object('tier', v_tier, 'left', r, 'enabled', coalesce((c->>'enabled')::boolean, false));
end $$;
revoke execute on function public.my_ai_allowance() from public, anon;
grant execute on function public.my_ai_allowance() to authenticated, service_role;
