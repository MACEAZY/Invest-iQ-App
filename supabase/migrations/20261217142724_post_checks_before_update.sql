-- post_checks_before_update
create or replace function public._post(p_user uuid, p_wallet text, p_delta bigint, p_kind text, p_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_current bigint; v_after bigint;
begin
  if p_wallet = 'play' then
    select play_balance into v_current from public.wallets where user_id = p_user for update;
  elsif p_wallet = 'available' then
    select available_balance into v_current from public.wallets where user_id = p_user for update;
  else
    raise exception 'unknown_wallet';
  end if;
  if v_current is null then raise exception 'wallet_not_found'; end if;

  v_after := v_current + p_delta;
  if v_after < 0 then raise exception 'insufficient_funds' using errcode = 'P0001'; end if;

  if p_wallet = 'play' then
    update public.wallets set play_balance = v_after, updated_at = now() where user_id = p_user;
  else
    update public.wallets set available_balance = v_after, updated_at = now() where user_id = p_user;
  end if;
  insert into public.wallet_ledger (user_id, wallet, delta, kind, ref_id, balance_after)
    values (p_user, p_wallet, p_delta, p_kind, p_ref, v_after);
end $$;;
