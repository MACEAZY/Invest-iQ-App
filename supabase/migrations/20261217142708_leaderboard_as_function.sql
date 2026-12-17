-- leaderboard_as_function
drop view if exists public.weekly_leaderboard;

-- Leaderboard: first names and weekly winnings only, for the top N. Callable by signed-in users.
create or replace function public.get_weekly_leaderboard(p_limit integer default 20)
returns table (user_id uuid, first_name text, earned bigint)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(split_part(p.full_name, ' ', 1), 'Player'), sum(l.delta)::bigint
  from public.wallet_ledger l
  join public.profiles p on p.id = l.user_id
  where l.kind in ('spin_win','genius_win') and l.created_at >= now() - interval '7 days'
  group by p.id, p.full_name
  order by 3 desc
  limit least(greatest(p_limit, 1), 100);
$$;

revoke execute on function public.get_weekly_leaderboard(integer) from public, anon;
grant execute on function public.get_weekly_leaderboard(integer) to authenticated;

comment on table public.deck_answers is 'Server-only. No client policies on purpose: the right answer never reaches the app.';;
