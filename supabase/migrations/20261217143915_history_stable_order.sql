-- history_stable_order
create or replace function public.get_history(p_limit integer default 100) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(row_to_json(h)::jsonb - 'seq' order by h.ts desc, h.seq desc), '[]') from (
    select
      l.id as seq,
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
        when 'genius_win' then '3/3 correct · stake ₦' || to_char(gr.stake, 'FM999,999')
        when 'genius_refund' then '2/3 correct'
        else '' end as sub,
      l.delta as a,
      (extract(epoch from l.created_at) * 1000)::bigint as ts,
      case l.kind when 'top_up' then 'Completed' when 'withdrawal' then initcap(w.status) end as st
    from public.wallet_ledger l
    left join public.spin_rounds sr on sr.id = l.ref_id and l.kind in ('spin_win','spin_stake')
    left join public.genius_rounds gr on gr.id = l.ref_id and l.kind in ('genius_win','genius_stake','genius_refund')
    left join public.top_ups tu on tu.id = l.ref_id and l.kind = 'top_up'
    left join public.withdrawals w on w.id = l.ref_id and l.kind in ('withdrawal','withdrawal_reversal')
    left join public.bank_accounts ba on ba.id = w.bank_account_id
    where l.user_id = auth.uid()
    order by l.created_at desc, l.id desc
    limit least(greatest(p_limit, 1), 300)
  ) h
$$;
revoke execute on function public.get_history(integer) from public, anon;
grant execute on function public.get_history(integer) to authenticated, service_role;;
