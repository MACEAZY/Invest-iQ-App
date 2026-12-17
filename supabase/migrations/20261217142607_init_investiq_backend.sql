-- init_investiq_backend
-- ===================== PROFILES =====================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique,
  full_name text,
  university text,
  department text,
  level text,
  avatar_index smallint not null default 0,
  photo_url text,
  is_pro boolean not null default false,
  pro_until timestamptz,
  streak_count integer not null default 0 check (streak_count >= 0),
  streak_last_day date,
  correct_bank smallint not null default 0 check (correct_bank between 0 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone) on conflict (id) do nothing;
  insert into public.wallets (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

-- wallets table must exist before the trigger function runs; created below, trigger attached at the end.

-- ===================== WALLETS (rules in docs/WALLET.md) =====================
create table public.wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  play_balance bigint not null default 0 check (play_balance >= 0),
  available_balance bigint not null default 0 check (available_balance >= 0),
  updated_at timestamptz not null default now()
);

create table public.wallet_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  wallet text not null check (wallet in ('play','available')),
  delta bigint not null check (delta <> 0),
  kind text not null,
  ref_id uuid,
  balance_after bigint not null check (balance_after >= 0),
  created_at timestamptz not null default now(),
  -- Rule 5: there is no kind that moves money from 'available' into 'play'.
  constraint ledger_play_kinds check (wallet <> 'play' or kind in ('top_up','spin_stake','genius_stake','genius_refund')),
  constraint ledger_available_kinds check (wallet <> 'available' or kind in ('spin_win','genius_win','withdrawal','withdrawal_reversal')),
  constraint ledger_sign check (
    (kind in ('spin_stake','genius_stake','withdrawal') and delta < 0)
    or (kind in ('top_up','genius_refund','spin_win','genius_win','withdrawal_reversal') and delta > 0)
  )
);
create index wallet_ledger_user_idx on public.wallet_ledger (user_id, created_at desc);

-- single place that moves money; only security definer functions below call it
create or replace function public._post(p_user uuid, p_wallet text, p_delta bigint, p_kind text, p_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_after bigint;
begin
  if p_wallet = 'play' then
    update public.wallets set play_balance = play_balance + p_delta, updated_at = now()
      where user_id = p_user returning play_balance into v_after;
  elsif p_wallet = 'available' then
    update public.wallets set available_balance = available_balance + p_delta, updated_at = now()
      where user_id = p_user returning available_balance into v_after;
  else
    raise exception 'unknown_wallet';
  end if;
  if v_after is null then raise exception 'wallet_not_found'; end if;
  if v_after < 0 then raise exception 'insufficient_funds' using errcode = 'P0001'; end if;
  insert into public.wallet_ledger (user_id, wallet, delta, kind, ref_id, balance_after)
    values (p_user, p_wallet, p_delta, p_kind, p_ref, v_after);
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===================== TOP-UPS & BANK ACCOUNTS =====================
create table public.top_ups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount bigint not null check (amount > 0),
  provider text not null,
  provider_ref text not null unique,
  status text not null default 'success' check (status in ('pending','success','failed')),
  created_at timestamptz not null default now()
);

create table public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  bank_name text not null,
  account_name text not null,
  account_last4 text not null check (account_last4 ~ '^[0-9]{4}$'),
  provider_recipient_code text,   -- reference from the payment provider; full account number is never stored here
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  bank_account_id uuid not null references public.bank_accounts(id),
  amount bigint not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','processing','paid','failed')),
  provider_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index withdrawals_user_idx on public.withdrawals (user_id, created_at desc);

-- ===================== DAILY USAGE & SPINS =====================
create table public.daily_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'Africa/Lagos')::date),
  free_spins_used smallint not null default 0 check (free_spins_used >= 0),
  bonus_spins smallint not null default 0 check (bonus_spins >= 0),
  spin_winnings bigint not null default 0 check (spin_winnings >= 0),
  questions_answered integer not null default 0,
  correct_answers integer not null default 0,
  primary key (user_id, day)
);

create table public.spin_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  paid boolean not null,
  stake bigint not null default 0 check (stake >= 0),
  status text not null default 'open' check (status in ('open','won','lost','capped')),
  win bigint not null default 0 check (win >= 0),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index spin_rounds_user_idx on public.spin_rounds (user_id, created_at desc);

create table public.genius_rounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  stake bigint not null check (stake > 0),
  status text not null default 'open' check (status in ('open','won','lost','refunded')),
  payout bigint not null default 0 check (payout >= 0),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index genius_rounds_user_idx on public.genius_rounds (user_id, created_at desc);

-- ===================== STUDY =====================
create table public.study_decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_code text not null,
  title text,
  kind text not null check (kind in ('pdf','slides','photos')),
  file_path text,                 -- path in the private 'notes' storage bucket
  status text not null default 'processing' check (status in ('processing','ready','failed')),
  attempts integer not null default 0,
  best_score smallint,
  created_at timestamptz not null default now()
);
create index study_decks_user_idx on public.study_decks (user_id, created_at desc);

create table public.deck_questions (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.study_decks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic text,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 4),
  created_at timestamptz not null default now()
);

-- answers are readable only by the server, so a client cannot look up the right option
create table public.deck_answers (
  question_id uuid primary key references public.deck_questions(id) on delete cascade,
  correct_index smallint not null check (correct_index >= 0)
);

create table public.review_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  deck_id uuid references public.study_decks(id) on delete cascade,
  topic text,
  due_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','passed','again')),
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null default 'pro' check (plan in ('pro')),
  status text not null check (status in ('active','cancelled','expired')),
  provider_ref text unique,
  current_period_end timestamptz not null,
  created_at timestamptz not null default now()
);

-- ===================== GAME FUNCTIONS (called by the app) =====================
-- Start a spin: 4 free spins a day (+ bonus spins from studying), then ₦50 from the Play wallet.
create or replace function public.start_spin() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_day date := (now() at time zone 'Africa/Lagos')::date;
  v_used smallint; v_bonus smallint;
  v_paid boolean := false;
  v_id uuid := gen_random_uuid();
  v_play bigint;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  insert into public.daily_usage (user_id, day) values (v_uid, v_day) on conflict do nothing;
  select free_spins_used, bonus_spins into v_used, v_bonus
    from public.daily_usage where user_id = v_uid and day = v_day for update;
  if v_used < 4 + v_bonus then
    update public.daily_usage set free_spins_used = free_spins_used + 1 where user_id = v_uid and day = v_day;
  else
    v_paid := true;
    perform public._post(v_uid, 'play', -50, 'spin_stake', v_id);
  end if;
  insert into public.spin_rounds (id, user_id, day, paid, stake)
    values (v_id, v_uid, v_day, v_paid, case when v_paid then 50 else 0 end);
  select play_balance into v_play from public.wallets where user_id = v_uid;
  return jsonb_build_object('spin_id', v_id, 'paid', v_paid, 'play_balance', v_play);
end $$;

-- Settle a spin. Server-only (called from an edge function after the answer is checked).
-- A right answer pays ₦200, capped at ₦1,500 per day.
create or replace function public.settle_spin(p_spin_id uuid, p_correct boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r public.spin_rounds;
  v_won bigint; v_pay bigint := 0;
begin
  select * into r from public.spin_rounds where id = p_spin_id for update;
  if not found then raise exception 'spin_not_found'; end if;
  if r.status <> 'open' then raise exception 'already_settled'; end if;

  insert into public.daily_usage (user_id, day) values (r.user_id, r.day) on conflict do nothing;
  select spin_winnings into v_won from public.daily_usage where user_id = r.user_id and day = r.day for update;

  update public.daily_usage set
      questions_answered = questions_answered + 1,
      correct_answers = correct_answers + case when p_correct then 1 else 0 end
    where user_id = r.user_id and day = r.day;

  if p_correct then
    v_pay := least(200, greatest(0, 1500 - v_won));
    if v_pay > 0 then
      perform public._post(r.user_id, 'available', v_pay, 'spin_win', r.id);
      update public.daily_usage set spin_winnings = spin_winnings + v_pay
        where user_id = r.user_id and day = r.day;
    end if;
  end if;

  update public.spin_rounds set
      status = case when not p_correct then 'lost' when v_pay > 0 then 'won' else 'capped' end,
      win = v_pay, settled_at = now()
    where id = r.id;
  return jsonb_build_object('win', v_pay, 'status', case when not p_correct then 'lost' when v_pay > 0 then 'won' else 'capped' end);
end $$;

-- Genius stake: ₦1,000, or ₦800 on a 7-day study streak. Debited from the Play wallet.
create or replace function public.start_genius() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_streak integer;
  v_stake bigint;
  v_id uuid := gen_random_uuid();
  v_play bigint;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select streak_count into v_streak from public.profiles where id = v_uid;
  v_stake := case when v_streak >= 7 then 800 else 1000 end;
  perform public._post(v_uid, 'play', -v_stake, 'genius_stake', v_id);
  insert into public.genius_rounds (id, user_id, stake) values (v_id, v_uid, v_stake);
  select play_balance into v_play from public.wallets where user_id = v_uid;
  return jsonb_build_object('round_id', v_id, 'stake', v_stake, 'play_balance', v_play);
end $$;

-- Settle a Genius round. Server-only.
-- 'won' pays ₦1,500 to Available to withdraw; 'refunded' ("close one") returns the stake to the Play wallet.
create or replace function public.settle_genius(p_round_id uuid, p_outcome text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.genius_rounds; v_payout bigint := 0;
begin
  if p_outcome not in ('won','lost','refunded') then raise exception 'bad_outcome'; end if;
  select * into r from public.genius_rounds where id = p_round_id for update;
  if not found then raise exception 'round_not_found'; end if;
  if r.status <> 'open' then raise exception 'already_settled'; end if;
  if p_outcome = 'won' then
    v_payout := 1500;
    perform public._post(r.user_id, 'available', v_payout, 'genius_win', r.id);
  elsif p_outcome = 'refunded' then
    v_payout := r.stake;
    perform public._post(r.user_id, 'play', v_payout, 'genius_refund', r.id);
  end if;
  update public.genius_rounds set status = p_outcome, payout = v_payout, settled_at = now() where id = r.id;
  return jsonb_build_object('payout', v_payout, 'status', p_outcome);
end $$;

-- Answer a practice question. The server checks the answer; the client never sees the right option.
create or replace function public.submit_practice_answer(p_question_id uuid, p_choice smallint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_day date := (now() at time zone 'Africa/Lagos')::date;
  v_correct boolean; v_bank smallint; v_bonus_earned boolean := false;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select (a.correct_index = p_choice) into v_correct
    from public.deck_answers a join public.deck_questions q on q.id = a.question_id
    where a.question_id = p_question_id and q.user_id = v_uid;
  if v_correct is null then raise exception 'question_not_found'; end if;

  insert into public.daily_usage (user_id, day) values (v_uid, v_day) on conflict do nothing;
  update public.daily_usage set
      questions_answered = questions_answered + 1,
      correct_answers = correct_answers + case when v_correct then 1 else 0 end
    where user_id = v_uid and day = v_day;

  if v_correct then
    -- every 5 correct practice answers earn one bonus spin
    update public.profiles set correct_bank = correct_bank + 1 where id = v_uid returning correct_bank into v_bank;
    if v_bank >= 5 then
      update public.profiles set correct_bank = 0 where id = v_uid;
      update public.daily_usage set bonus_spins = bonus_spins + 1 where user_id = v_uid and day = v_day;
      v_bonus_earned := true;
    end if;
  end if;
  return jsonb_build_object('correct', v_correct, 'bonus_spin_earned', v_bonus_earned);
end $$;

-- Record that the user studied today (keeps the streak going).
create or replace function public.record_study_day() returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_day date := (now() at time zone 'Africa/Lagos')::date;
  v_last date; v_count integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select streak_last_day, streak_count into v_last, v_count from public.profiles where id = v_uid for update;
  if v_last = v_day then return v_count; end if;
  if v_last = v_day - 1 then v_count := v_count + 1; else v_count := 1; end if;
  update public.profiles set streak_count = v_count, streak_last_day = v_day, updated_at = now() where id = v_uid;
  return v_count;
end $$;

-- Withdraw from Available to withdraw only.
create or replace function public.request_withdrawal(p_amount bigint, p_bank_account_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid := gen_random_uuid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  perform 1 from public.bank_accounts where id = p_bank_account_id and user_id = v_uid;
  if not found then raise exception 'bank_account_not_found'; end if;
  insert into public.withdrawals (id, user_id, bank_account_id, amount) values (v_id, v_uid, p_bank_account_id, p_amount);
  perform public._post(v_uid, 'available', -p_amount, 'withdrawal', v_id);
  return v_id;
end $$;

-- Server-only: credit a verified top-up to the Play wallet. Idempotent on provider_ref.
create or replace function public.record_top_up(p_user uuid, p_amount bigint, p_provider text, p_provider_ref text) returns text
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into public.top_ups (user_id, amount, provider, provider_ref, status)
    values (p_user, p_amount, p_provider, p_provider_ref, 'success')
    on conflict (provider_ref) do nothing returning id into v_id;
  if v_id is null then return 'duplicate'; end if;
  perform public._post(p_user, 'play', p_amount, 'top_up', v_id);
  return 'credited';
end $$;

-- Server-only: a failed payout returns the money to Available to withdraw.
create or replace function public.mark_withdrawal_failed(p_withdrawal_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare w public.withdrawals;
begin
  select * into w from public.withdrawals where id = p_withdrawal_id for update;
  if not found or w.status in ('paid','failed') then raise exception 'cannot_fail_withdrawal'; end if;
  update public.withdrawals set status = 'failed', updated_at = now() where id = w.id;
  perform public._post(w.user_id, 'available', w.amount, 'withdrawal_reversal', w.id);
end $$;

-- ===================== LEADERBOARD =====================
create view public.weekly_leaderboard as
  select p.id as user_id,
         coalesce(split_part(p.full_name, ' ', 1), 'Player') as first_name,
         sum(l.delta)::bigint as earned
  from public.wallet_ledger l
  join public.profiles p on p.id = l.user_id
  where l.kind in ('spin_win','genius_win') and l.created_at >= now() - interval '7 days'
  group by p.id, p.full_name
  order by earned desc;

-- ===================== ROW LEVEL SECURITY =====================
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.top_ups enable row level security;
alter table public.bank_accounts enable row level security;
alter table public.withdrawals enable row level security;
alter table public.daily_usage enable row level security;
alter table public.spin_rounds enable row level security;
alter table public.genius_rounds enable row level security;
alter table public.study_decks enable row level security;
alter table public.deck_questions enable row level security;
alter table public.deck_answers enable row level security;
alter table public.review_items enable row level security;
alter table public.subscriptions enable row level security;

-- profiles: read own; edit only display fields (pro, streak and wallet fields are server-owned)
create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, university, department, level, avatar_index, photo_url) on public.profiles to authenticated;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- wallets & ledger: read only
create policy wallets_select_own on public.wallets for select to authenticated using (user_id = (select auth.uid()));
create policy ledger_select_own on public.wallet_ledger for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.wallets, public.wallet_ledger from anon, authenticated;
grant select on public.wallets, public.wallet_ledger to authenticated;

-- read-only own rows
create policy top_ups_select_own on public.top_ups for select to authenticated using (user_id = (select auth.uid()));
create policy withdrawals_select_own on public.withdrawals for select to authenticated using (user_id = (select auth.uid()));
create policy daily_usage_select_own on public.daily_usage for select to authenticated using (user_id = (select auth.uid()));
create policy spin_rounds_select_own on public.spin_rounds for select to authenticated using (user_id = (select auth.uid()));
create policy genius_rounds_select_own on public.genius_rounds for select to authenticated using (user_id = (select auth.uid()));
create policy subscriptions_select_own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy review_items_select_own on public.review_items for select to authenticated using (user_id = (select auth.uid()));
create policy deck_questions_select_own on public.deck_questions for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.top_ups, public.withdrawals, public.daily_usage, public.spin_rounds, public.genius_rounds, public.subscriptions, public.review_items, public.deck_questions from anon, authenticated;
grant select on public.top_ups, public.withdrawals, public.daily_usage, public.spin_rounds, public.genius_rounds, public.subscriptions, public.review_items, public.deck_questions to authenticated;

-- bank accounts: user can add, see and remove their own
create policy bank_accounts_own on public.bank_accounts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.bank_accounts from anon, authenticated;
grant select, insert, delete on public.bank_accounts to authenticated;

-- study decks: user manages their own uploads; processing status is server-owned
create policy study_decks_select_own on public.study_decks for select to authenticated using (user_id = (select auth.uid()));
create policy study_decks_insert_own on public.study_decks for insert to authenticated with check (user_id = (select auth.uid()));
create policy study_decks_delete_own on public.study_decks for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.study_decks from anon, authenticated;
grant select, insert, delete on public.study_decks to authenticated;

create policy review_items_update_own on public.review_items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (status) on public.review_items to authenticated;

-- deck_answers: no client access at all (service role only)
revoke all on public.deck_answers from anon, authenticated;

-- ===================== FUNCTION PERMISSIONS =====================
revoke execute on function public._post(uuid, text, bigint, text, uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

revoke execute on function public.start_spin() from public, anon;
revoke execute on function public.start_genius() from public, anon;
revoke execute on function public.submit_practice_answer(uuid, smallint) from public, anon;
revoke execute on function public.record_study_day() from public, anon;
revoke execute on function public.request_withdrawal(bigint, uuid) from public, anon;
grant execute on function public.start_spin() to authenticated;
grant execute on function public.start_genius() to authenticated;
grant execute on function public.submit_practice_answer(uuid, smallint) to authenticated;
grant execute on function public.record_study_day() to authenticated;
grant execute on function public.request_withdrawal(bigint, uuid) to authenticated;

revoke execute on function public.settle_spin(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.settle_genius(uuid, text) from public, anon, authenticated;
revoke execute on function public.record_top_up(uuid, bigint, text, text) from public, anon, authenticated;
revoke execute on function public.mark_withdrawal_failed(uuid) from public, anon, authenticated;

revoke all on public.weekly_leaderboard from anon;
grant select on public.weekly_leaderboard to authenticated;;
