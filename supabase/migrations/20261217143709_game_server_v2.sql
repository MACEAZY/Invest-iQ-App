-- game_server_v2
-- ============ cleanup of v1 functions replaced below ============
drop function if exists public.settle_spin(uuid, boolean);
drop function if exists public.settle_genius(uuid, text);
drop function if exists public.record_study_day();
drop function if exists public.start_spin();
drop function if exists public.start_genius();
drop function if exists public.request_withdrawal(bigint, uuid);
drop function if exists public.get_weekly_leaderboard(integer);

-- ============ config ============
create table public.app_config (key text primary key, value jsonb not null);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;
-- sandbox_payments: top-ups are credited without a real payment. MUST be false before real money.
insert into public.app_config values
  ('sandbox_payments', 'true'),
  ('rules', '{"free_spins":4,"spin_cost":50,"per_win":200,"daily_cap":1500,"genius_stake":1000,"genius_stake_discount":800,"genius_discount_streak":7,"genius_win":1500,"min_withdraw":1000,"answer_window_s":16,"study_bonus_daily_max":3}');

create or replace function public._rule(k text) returns bigint language sql stable security definer set search_path = public as $$
  select (value->>k)::bigint from public.app_config where key = 'rules'
$$;
revoke execute on function public._rule(text) from public, anon, authenticated;

-- ============ trivia bank (answers never leave the server) ============
create table public.trivia_questions (
  id serial primary key,
  position smallint not null unique,
  cat text not null check (cat in ('Nigeria','Science','World')),
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options)='array' and jsonb_array_length(options)=4),
  correct_index smallint not null check (correct_index between 0 and 3),
  active boolean not null default true
);
alter table public.trivia_questions enable row level security;
revoke all on public.trivia_questions from anon, authenticated;

insert into public.trivia_questions (position, cat, prompt, options, correct_index) values
(0,'Nigeria','Which is the longest river in Nigeria?','["Niger","Benue","Ogun","Cross River"]',0),
(1,'Nigeria','What is the capital of Nigeria?','["Lagos","Abuja","Kano","Ibadan"]',1),
(2,'Nigeria','In what year did Nigeria gain independence?','["1957","1963","1960","1966"]',2),
(3,'Science','What is the chemical symbol for gold?','["Gd","Go","Ag","Au"]',3),
(4,'Science','Which planet is known as the Red Planet?','["Mars","Venus","Jupiter","Mercury"]',0),
(5,'Nigeria','How many states does Nigeria have?','["30","36","37","34"]',1),
(6,'World','Which is the largest ocean on Earth?','["Atlantic","Indian","Pacific","Arctic"]',2),
(7,'Nigeria','Who wrote “Things Fall Apart”?','["Wole Soyinka","Chimamanda Adichie","Ben Okri","Chinua Achebe"]',3),
(8,'Science','What is the hardest natural substance?','["Diamond","Quartz","Iron","Granite"]',0),
(9,'Nigeria','What is the smaller unit of the naira called?','["Cent","Kobo","Pesewa","Shilling"]',1),
(10,'Science','Which is the largest planet in our solar system?','["Saturn","Neptune","Jupiter","Earth"]',2),
(11,'Science','Which gas do plants take in for photosynthesis?','["Oxygen","Nitrogen","Hydrogen","Carbon dioxide"]',3),
(12,'Nigeria','Who was the first African to win the Nobel Prize in Literature?','["Wole Soyinka","Chinua Achebe","Naguib Mahfouz","Nadine Gordimer"]',0),
(13,'World','How many players does a football team have on the pitch?','["10","11","12","9"]',1),
(14,'Science','In computing, what does “CPU” stand for?','["Central Power Unit","Computer Processing Utility","Central Processing Unit","Core Program Unit"]',2),
(15,'World','What is the highest mountain in Africa?','["Mount Kenya","Mount Elgon","Mount Stanley","Mount Kilimanjaro"]',3),
(16,'Science','At sea level, water boils at what temperature (°C)?','["100","90","120","80"]',0),
(17,'Nigeria','Which Nigerian city is known as the “Coal City”?','["Jos","Enugu","Kaduna","Owerri"]',1),
(18,'Science','Which organ pumps blood around the body?','["Lungs","Liver","Heart","Kidney"]',2),
(19,'Science','What is the smallest prime number?','["0","1","3","2"]',3),
(20,'World','Which is the most populous country in Africa?','["Nigeria","Egypt","Ethiopia","DR Congo"]',0),
(21,'Science','Water freezes at what temperature (°F)?','["0","32","100","212"]',1),
(22,'Nigeria','What colours are on the Nigerian flag?','["Green and yellow","Red and white","Green and white","Green, white and red"]',2),
(23,'World','Which is the largest hot desert in the world?','["Kalahari","Gobi","Namib","Sahara"]',3),
(24,'World','How many continents are there?','["7","5","6","8"]',0),
(25,'World','Who painted the Mona Lisa?','["Michelangelo","Leonardo da Vinci","Raphael","Picasso"]',1),
(26,'World','What is the main language spoken in Brazil?','["Spanish","English","Portuguese","French"]',2),
(27,'Science','What is the square root of 144?','["14","11","13","12"]',3),
(28,'Nigeria','Which state is nicknamed the “Centre of Excellence”?','["Lagos","Oyo","Rivers","Abuja FCT"]',0),
(29,'Science','How many minutes are in one day?','["1,200","1,440","1,600","2,400"]',1);

-- ============ schema additions ============
alter table public.profiles
  add column semester text,
  add column courses jsonb not null default '[]',
  add column bonus_spins integer not null default 0 check (bonus_spins >= 0),
  add column answer_streak integer not null default 0,
  add column best_streak integer not null default 0,
  add column total_answered integer not null default 0,
  add column total_correct integer not null default 0,
  add column genius_wins integer not null default 0,
  add column lifetime_earned bigint not null default 0,
  add column practice_day date,
  add column practice_answers_today integer not null default 0,
  add column study_bonus_today smallint not null default 0;
grant update (semester, courses) on public.profiles to authenticated;

alter table public.daily_usage drop column bonus_spins;

alter table public.spin_rounds
  add column kind text not null default 'free' check (kind in ('free','bonus','paid')),
  add column cat smallint not null default 0,
  add column question_id integer references public.trivia_questions(id),
  add column dial_number smallint,
  add column asked_at timestamptz not null default now(),
  add column choice smallint,
  add column answered_at timestamptz;
alter table public.spin_rounds drop constraint spin_rounds_status_check;
alter table public.spin_rounds add constraint spin_rounds_status_check check (status in ('open','won','lost','capped'));

alter table public.genius_rounds
  add column results smallint[] not null default '{}',
  add column used_questions integer[] not null default '{}',
  add column q_id integer references public.trivia_questions(id),
  add column q_dial smallint,
  add column q_asked_at timestamptz;

create unique index genius_one_open_round on public.genius_rounds (user_id) where status = 'open';

-- foreign key indexes (performance advisor)
create index on public.bank_accounts (user_id);
create index on public.deck_questions (deck_id);
create index on public.deck_questions (user_id);
create index on public.review_items (deck_id);
create index on public.review_items (user_id);
create index on public.subscriptions (user_id);
create index on public.top_ups (user_id);
create index on public.withdrawals (bank_account_id);
create index on public.spin_rounds (question_id);
create index on public.genius_rounds (q_id);

-- bank accounts are added through add_bank_account() so they're validated
revoke insert on public.bank_accounts from authenticated;

-- new users: phone and name come from sign-up metadata
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone, full_name)
    values (new.id, coalesce(new.raw_user_meta_data->>'phone', new.phone), nullif(new.raw_user_meta_data->>'full_name',''))
    on conflict (id) do nothing;
  insert into public.wallets (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

-- ============ helpers ============
create or replace function public._today() returns date language sql stable as $$ select (now() at time zone 'Africa/Lagos')::date $$;

create or replace function public._balances(p_user uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('play_balance', play_balance, 'available_balance', available_balance) from public.wallets where user_id = p_user
$$;

create or replace function public._today_results(p_user uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(case when status in ('won','capped') then 1 else 0 end order by created_at), '[]')
  from public.spin_rounds where user_id = p_user and day = public._today() and status <> 'open'
$$;

create or replace function public._count_answer(p_user uuid, p_correct boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set
    total_answered = total_answered + 1,
    total_correct = total_correct + case when p_correct then 1 else 0 end,
    answer_streak = case when p_correct then answer_streak + 1 else 0 end,
    best_streak = greatest(best_streak, case when p_correct then answer_streak + 1 else 0 end),
    updated_at = now()
  where id = p_user;
end $$;

create or replace function public._live_streak(p_user uuid) returns integer language sql stable security definer set search_path = public as $$
  select case when streak_last_day >= public._today() - 1 then streak_count else 0 end from public.profiles where id = p_user
$$;

-- Close one spin. A missing or late answer is wrong.
create or replace function public._finish_spin(p_spin uuid, p_choice smallint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r public.spin_rounds; q public.trivia_questions;
  v_correct boolean; v_late boolean; v_won bigint; v_pay bigint := 0; v_status text;
begin
  select * into r from public.spin_rounds where id = p_spin for update;
  if r.status <> 'open' then raise exception 'already_answered'; end if;
  select * into q from public.trivia_questions where id = r.question_id;
  v_late := now() > r.asked_at + make_interval(secs => public._rule('answer_window_s'));
  v_correct := p_choice is not null and not v_late and p_choice = q.correct_index;

  insert into public.daily_usage (user_id, day) values (r.user_id, r.day) on conflict do nothing;
  select spin_winnings into v_won from public.daily_usage where user_id = r.user_id and day = r.day for update;
  update public.daily_usage set questions_answered = questions_answered + 1,
      correct_answers = correct_answers + case when v_correct then 1 else 0 end
    where user_id = r.user_id and day = r.day;
  perform public._count_answer(r.user_id, v_correct);

  if v_correct then
    v_pay := least(public._rule('per_win'), greatest(0, public._rule('daily_cap') - v_won));
    if v_pay > 0 then
      perform public._post(r.user_id, 'available', v_pay, 'spin_win', r.id);
      update public.daily_usage set spin_winnings = spin_winnings + v_pay where user_id = r.user_id and day = r.day;
      update public.profiles set lifetime_earned = lifetime_earned + v_pay where id = r.user_id;
    end if;
  end if;
  v_status := case when not v_correct then 'lost' when v_pay > 0 then 'won' else 'capped' end;
  update public.spin_rounds set status = v_status, win = v_pay, choice = p_choice, answered_at = now(), settled_at = now() where id = r.id;

  return jsonb_build_object('correct', v_correct, 'timed_out', v_late or p_choice is null,
    'answer_index', q.correct_index, 'answer_text', q.options->>q.correct_index, 'win', v_pay, 'status', v_status);
end $$;

-- ============ spins ============
create or replace function public.start_spin(p_cat smallint default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_day date := public._today();
  v_used smallint; v_won bigint; v_bonus integer; v_kind text; v_id uuid := gen_random_uuid();
  v_num smallint; q public.trivia_questions; v_cat text; v_pool integer; o uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if exists (select 1 from public.genius_rounds where user_id = v_uid and status = 'open') then raise exception 'genius_in_progress'; end if;
  for o in select id from public.spin_rounds where user_id = v_uid and status = 'open' loop perform public._finish_spin(o, null); end loop;

  insert into public.daily_usage (user_id, day) values (v_uid, v_day) on conflict do nothing;
  select free_spins_used, spin_winnings into v_used, v_won from public.daily_usage where user_id = v_uid and day = v_day for update;
  if v_won >= public._rule('daily_cap') then raise exception 'daily_cap'; end if;
  select bonus_spins into v_bonus from public.profiles where id = v_uid for update;

  if v_used < public._rule('free_spins') then
    v_kind := 'free';
    update public.daily_usage set free_spins_used = free_spins_used + 1 where user_id = v_uid and day = v_day;
  elsif v_bonus > 0 then
    v_kind := 'bonus';
    update public.profiles set bonus_spins = bonus_spins - 1 where id = v_uid;
  else
    v_kind := 'paid';
    perform public._post(v_uid, 'play', -public._rule('spin_cost'), 'spin_stake', v_id);
  end if;

  v_cat := (array['Nigeria','Science','World'])[p_cat];
  v_num := floor(random() * 30)::smallint;
  select count(*) into v_pool from public.trivia_questions where active and (v_cat is null or cat = v_cat);
  select * into q from public.trivia_questions where active and (v_cat is null or cat = v_cat)
    order by position offset (v_num % v_pool) limit 1;

  insert into public.spin_rounds (id, user_id, day, paid, stake, kind, cat, question_id, dial_number)
    values (v_id, v_uid, v_day, v_kind = 'paid', case when v_kind = 'paid' then public._rule('spin_cost') else 0 end, v_kind, coalesce(p_cat,0), q.id, v_num);

  return jsonb_build_object('spin_id', v_id, 'number', v_num, 'cat', q.cat, 'prompt', q.prompt, 'options', q.options, 'kind', v_kind)
    || public._balances(v_uid);
end $$;

create or replace function public.answer_spin(p_spin_id uuid, p_choice smallint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_res jsonb; v_day date := public._today();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  perform 1 from public.spin_rounds where id = p_spin_id and user_id = v_uid;
  if not found then raise exception 'spin_not_found'; end if;
  v_res := public._finish_spin(p_spin_id, p_choice);
  return v_res || public._balances(v_uid) || jsonb_build_object(
    'earned_today', coalesce((select spin_winnings from public.daily_usage where user_id = v_uid and day = v_day), 0),
    'results_today', public._today_results(v_uid));
end $$;

-- ============ Genius ============
create or replace function public._genius_json(g public.genius_rounds) returns jsonb language sql stable as $$
  select jsonb_build_object('round_id', g.id, 'stake', g.stake, 'results', to_jsonb(g.results), 'status', g.status,
    'payout', g.payout, 'pending', g.q_asked_at is not null)
$$;

-- Record one Genius answer and end the round when the rules say so.
create or replace function public._genius_record(p_round uuid, p_correct boolean) returns public.genius_rounds
language plpgsql security definer set search_path = public as $$
declare g public.genius_rounds; v_res smallint[]; v_miss int; v_n int; v_out text := 'open'; v_pay bigint := 0;
begin
  select * into g from public.genius_rounds where id = p_round for update;
  v_res := g.results || (case when p_correct then 1 else 0 end)::smallint;
  v_n := array_length(v_res, 1);
  v_miss := (select count(*) from unnest(v_res) x where x = 0);
  perform public._count_answer(g.user_id, p_correct);
  if v_miss >= 2 then v_out := 'lost';
  elsif v_n = 3 then v_out := case when v_miss = 0 then 'won' else 'refunded' end;
  end if;
  if v_out = 'won' then
    v_pay := public._rule('genius_win');
    perform public._post(g.user_id, 'available', v_pay, 'genius_win', g.id);
    update public.profiles set genius_wins = genius_wins + 1, lifetime_earned = lifetime_earned + v_pay where id = g.user_id;
  elsif v_out = 'refunded' then
    v_pay := g.stake;
    perform public._post(g.user_id, 'play', v_pay, 'genius_refund', g.id);
  end if;
  update public.genius_rounds set results = v_res, status = v_out, payout = v_pay, q_asked_at = null,
      settled_at = case when v_out = 'open' then null else now() end
    where id = g.id returning * into g;
  return g;
end $$;

create or replace function public.start_genius() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); g public.genius_rounds; v_stake bigint; v_id uuid := gen_random_uuid(); o uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into g from public.genius_rounds where user_id = v_uid and status = 'open';
  if found then return public._genius_json(g) || jsonb_build_object('resumed', true) || public._balances(v_uid); end if;
  for o in select id from public.spin_rounds where user_id = v_uid and status = 'open' loop perform public._finish_spin(o, null); end loop;
  v_stake := case when public._live_streak(v_uid) >= public._rule('genius_discount_streak')
    then public._rule('genius_stake_discount') else public._rule('genius_stake') end;
  perform public._post(v_uid, 'play', -v_stake, 'genius_stake', v_id);
  insert into public.genius_rounds (id, user_id, stake) values (v_id, v_uid, v_stake) returning * into g;
  return public._genius_json(g) || jsonb_build_object('resumed', false) || public._balances(v_uid);
end $$;

-- Ask the next Genius question. Asking again while one is pending returns the same question
-- if it is still within time; otherwise the pending one counts as a miss (a reload can't dodge it).
create or replace function public.genius_question(p_round_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); g public.genius_rounds; q public.trivia_questions; v_num smallint;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into g from public.genius_rounds where id = p_round_id and user_id = v_uid for update;
  if not found then raise exception 'round_not_found'; end if;
  if g.status <> 'open' then raise exception 'round_over'; end if;
  if g.q_asked_at is not null then
    if now() <= g.q_asked_at + make_interval(secs => public._rule('answer_window_s')) then
      select * into q from public.trivia_questions where id = g.q_id;
      return public._genius_json(g) || jsonb_build_object('number', g.q_dial, 'prompt', q.prompt, 'options', q.options,
        'step', coalesce(array_length(g.results,1),0) + 1, 'repeat', true);
    end if;
    g := public._genius_record(g.id, false);
    if g.status <> 'open' then return public._genius_json(g) || jsonb_build_object('ended', true) || public._balances(v_uid); end if;
  end if;
  v_num := floor(random() * 30)::smallint;
  select * into q from public.trivia_questions where active and not (id = any(g.used_questions))
    order by position offset (v_num % greatest(1, (select count(*) from public.trivia_questions where active and not (id = any(g.used_questions))))) limit 1;
  update public.genius_rounds set q_id = q.id, q_dial = v_num, q_asked_at = now(), used_questions = used_questions || q.id
    where id = g.id returning * into g;
  return public._genius_json(g) || jsonb_build_object('number', v_num, 'prompt', q.prompt, 'options', q.options,
    'step', coalesce(array_length(g.results,1),0) + 1, 'repeat', false);
end $$;

create or replace function public.answer_genius(p_round_id uuid, p_choice smallint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); g public.genius_rounds; q public.trivia_questions; v_late boolean; v_correct boolean;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into g from public.genius_rounds where id = p_round_id and user_id = v_uid for update;
  if not found then raise exception 'round_not_found'; end if;
  if g.status <> 'open' or g.q_asked_at is null then raise exception 'no_question_pending'; end if;
  select * into q from public.trivia_questions where id = g.q_id;
  v_late := now() > g.q_asked_at + make_interval(secs => public._rule('answer_window_s'));
  v_correct := p_choice is not null and not v_late and p_choice = q.correct_index;
  g := public._genius_record(g.id, v_correct);
  return public._genius_json(g) || jsonb_build_object('correct', v_correct, 'timed_out', v_late or p_choice is null,
    'answer_index', q.correct_index, 'answer_text', q.options->>q.correct_index) || public._balances(v_uid);
end $$;

-- ============ study rewards ============
-- Practice questions are still sample sets on the phone, so this trusts the counts it is sent,
-- within limits: at most 30 answers per call and a daily cap on bonus spins from study.
create or replace function public.claim_practice_rewards(p_correct integer, p_answered integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_day date := public._today(); p public.profiles;
  v_ans int; v_cor int; v_today int; v_count int; v_last date; v_ext boolean := false;
  v_streak_bonus int := 0; v_bank int; v_from_correct int; v_room int; v_granted_c int; v_granted_s int;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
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

-- ============ money ============
create or replace function public.sandbox_top_up(p_amount bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if coalesce((select value::text from public.app_config where key = 'sandbox_payments'), 'false') <> 'true' then raise exception 'payments_not_configured'; end if;
  if p_amount < 100 or p_amount > 50000 then raise exception 'bad_amount'; end if;
  insert into public.top_ups (user_id, amount, provider, provider_ref) values (v_uid, p_amount, 'sandbox', 'sandbox-' || gen_random_uuid())
    returning id into v_id;
  perform public._post(v_uid, 'play', p_amount, 'top_up', v_id);
  return public._balances(v_uid);
end $$;

create or replace function public.add_bank_account(p_bank_name text, p_account_number text, p_account_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_account_number !~ '^[0-9]{10}$' then raise exception 'bad_account_number'; end if;
  if length(trim(coalesce(p_bank_name,''))) < 2 or length(trim(coalesce(p_account_name,''))) < 3 then raise exception 'bad_account_details'; end if;
  if (select count(*) from public.bank_accounts where user_id = v_uid) >= 5 then raise exception 'too_many_accounts'; end if;
  update public.bank_accounts set is_default = false where user_id = v_uid;
  -- Only the last 4 digits are kept here. Real payouts will store the payment provider's recipient code instead.
  insert into public.bank_accounts (user_id, bank_name, account_name, account_last4, is_default)
    values (v_uid, trim(p_bank_name), trim(p_account_name), right(p_account_number, 4), true) returning id into v_id;
  return v_id;
end $$;

create or replace function public.request_withdrawal(p_amount bigint, p_bank_account_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid := gen_random_uuid(); v_bank uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_amount < public._rule('min_withdraw') then raise exception 'below_minimum'; end if;
  select id into v_bank from public.bank_accounts where user_id = v_uid and (id = p_bank_account_id or (p_bank_account_id is null and is_default))
    order by is_default desc limit 1;
  if v_bank is null then raise exception 'no_bank_account'; end if;
  insert into public.withdrawals (id, user_id, bank_account_id, amount) values (v_id, v_uid, v_bank, p_amount);
  perform public._post(v_uid, 'available', -p_amount, 'withdrawal', v_id);
  return jsonb_build_object('withdrawal_id', v_id) || public._balances(v_uid);
end $$;

-- ============ reads ============
create or replace function public.get_state() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); p public.profiles; d public.daily_usage; g public.genius_rounds; b public.bank_accounts;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into p from public.profiles where id = v_uid;
  select * into d from public.daily_usage where user_id = v_uid and day = public._today();
  select * into g from public.genius_rounds where user_id = v_uid and status = 'open';
  select * into b from public.bank_accounts where user_id = v_uid order by is_default desc, created_at desc limit 1;
  return jsonb_build_object(
    'profile', jsonb_build_object('name', p.full_name, 'phone', p.phone, 'avatar', p.avatar_index, 'is_pro', p.is_pro,
       'university', p.university, 'department', p.department, 'level', p.level, 'semester', p.semester, 'courses', p.courses),
    'today', jsonb_build_object('day', public._today(), 'free_used', coalesce(d.free_spins_used, 0),
       'earned', coalesce(d.spin_winnings, 0), 'results', public._today_results(v_uid)),
    'bonus_spins', p.bonus_spins, 'correct_bank', p.correct_bank,
    'life', jsonb_build_object('earned', p.lifetime_earned, 'answered', p.total_answered, 'correct', p.total_correct,
       'best', p.best_streak, 'gwins', p.genius_wins, 'streak', p.answer_streak),
    'streak', jsonb_build_object('count', p.streak_count, 'last', p.streak_last_day,
       'day', p.practice_day, 'todayAnswers', case when p.practice_day = public._today() then p.practice_answers_today else 0 end),
    'genius', case when g.id is null then null else public._genius_json(g) end,
    'bank', case when b.id is null then null else jsonb_build_object('id', b.id, 'bank', b.bank_name, 'last4', b.account_last4, 'name', b.account_name) end,
    'sandbox_payments', coalesce((select value::text from public.app_config where key = 'sandbox_payments'), 'false') = 'true',
    'rules', (select value from public.app_config where key = 'rules')
  ) || public._balances(v_uid);
end $$;

create or replace function public.get_history(p_limit integer default 100) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(row_to_json(h) order by h.ts desc), '[]') from (
    select
      case l.kind
        when 'top_up' then 'deposit' when 'withdrawal' then 'withdraw' when 'spin_win' then 'win'
        when 'genius_win' then 'gwin' when 'genius_refund' then 'refund' when 'withdrawal_reversal' then 'refund'
        else 'loss' end as t,
      case l.kind
        when 'top_up' then 'Wallet top-up'
        when 'withdrawal' then 'Withdrawal to ' || coalesce(ba.bank_name || ' ••' || ba.account_last4, 'bank')
        when 'withdrawal_reversal' then 'Withdrawal returned'
        when 'spin_win' then 'Spin win · Q' || lpad((sr.dial_number + 1)::text, 2, '0')
        when 'spin_stake' then case sr.status when 'open' then 'Paid spin' when 'lost' then 'Spin lost · Q' || lpad((sr.dial_number + 1)::text, 2, '0') else 'Paid spin · Q' || lpad((sr.dial_number + 1)::text, 2, '0') end
        when 'genius_stake' then case gr.status when 'lost' then 'Genius round lost' when 'open' then 'Genius stake · in play' else 'Genius stake' end
        when 'genius_win' then 'Genius round won'
        when 'genius_refund' then 'Genius stake returned'
      end as ti,
      case l.kind
        when 'top_up' then case tu.provider when 'sandbox' then 'Test top-up' else 'Bank transfer' end
        when 'withdrawal' then 'Same-day payout'
        when 'spin_win' then case sr.kind when 'paid' then 'Paid spin · correct answer' when 'bonus' then 'Study reward spin' else 'Free spin · correct answer' end
        when 'spin_stake' then case sr.status when 'lost' then 'Wrong answer · spin fee' else 'Spin fee' end
        when 'genius_stake' then case gr.status when 'lost' then 'Missed 2 questions' else 'Stake from Play wallet' end
        when 'genius_win' then '3/3 correct · stake ' || gr.stake
        when 'genius_refund' then '2/3 correct'
        else '' end as sub,
      l.delta as a,
      (extract(epoch from l.created_at) * 1000)::bigint as ts,
      case l.kind when 'top_up' then 'Completed'
        when 'withdrawal' then initcap(w.status) end as st
    from public.wallet_ledger l
    left join public.spin_rounds sr on sr.id = l.ref_id and l.kind in ('spin_win','spin_stake')
    left join public.genius_rounds gr on gr.id = l.ref_id and l.kind in ('genius_win','genius_stake','genius_refund')
    left join public.top_ups tu on tu.id = l.ref_id and l.kind = 'top_up'
    left join public.withdrawals w on w.id = l.ref_id and l.kind in ('withdrawal','withdrawal_reversal')
    left join public.bank_accounts ba on ba.id = w.bank_account_id
    where l.user_id = auth.uid()
    order by l.created_at desc
    limit least(greatest(p_limit, 1), 300)
  ) h
$$;

-- Leaderboard: names (first word), avatars and winnings in a period. Includes the caller's own rank.
create or replace function public.get_leaderboard(p_period text default 'week') returns jsonb
language sql stable security definer set search_path = public as $$
  with totals as (
    select l.user_id, sum(l.delta)::bigint as earned
    from public.wallet_ledger l
    where l.kind in ('spin_win','genius_win')
      and l.created_at >= case p_period when 'today' then (public._today()::timestamp at time zone 'Africa/Lagos')
                                        when 'all' then '-infinity'::timestamptz
                                        else now() - interval '7 days' end
    group by l.user_id
  ), ranked as (
    select t.user_id, t.earned, rank() over (order by t.earned desc) as rank,
           coalesce(nullif(split_part(p.full_name, ' ', 1), ''), 'Player') as name, p.avatar_index,
           case when p.total_answered > 0 then round(100.0 * p.total_correct / p.total_answered)::int else 0 end as acc
    from totals t join public.profiles p on p.id = t.user_id
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'name', name, 'av', avatar_index, 'v', earned, 'acc', acc, 'me', user_id = auth.uid()) order by rank)
                      from (select * from ranked order by rank limit 50) x), '[]'),
    'me', (select jsonb_build_object('rank', rank, 'v', earned) from ranked where user_id = auth.uid()))
$$;

-- ============ permissions ============
do $$
declare f text;
begin
  -- internal helpers: nobody but the owner
  foreach f in array array[
    'public._post(uuid,text,bigint,text,uuid)', 'public._balances(uuid)', 'public._today_results(uuid)',
    'public._count_answer(uuid,boolean)', 'public._live_streak(uuid)', 'public._finish_spin(uuid,smallint)',
    'public._genius_json(public.genius_rounds)', 'public._genius_record(uuid,boolean)', 'public._today()', 'public.handle_new_user()'
  ] loop execute format('revoke execute on function %s from public, anon, authenticated', f); end loop;
  -- the app's API: signed-in users only
  foreach f in array array[
    'public.start_spin(smallint)', 'public.answer_spin(uuid,smallint)', 'public.start_genius()', 'public.genius_question(uuid)',
    'public.answer_genius(uuid,smallint)', 'public.claim_practice_rewards(integer,integer)', 'public.sandbox_top_up(bigint)',
    'public.add_bank_account(text,text,text)', 'public.request_withdrawal(bigint,uuid)', 'public.get_state()',
    'public.get_history(integer)', 'public.get_leaderboard(text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
  -- server-only (edge functions with the service role)
  foreach f in array array['public.record_top_up(uuid,bigint,text,text)', 'public.mark_withdrawal_failed(uuid)'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
-- submit_practice_answer stays for the future server-side study AI; not used by the app yet.;
