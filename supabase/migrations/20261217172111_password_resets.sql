-- password_resets
-- One-time codes for "Forget Password". Server-only: only hashes are stored.
create table public.password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  phone text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts smallint not null default 0,
  verified_at timestamptz,
  token_hash text,
  token_expires_at timestamptz,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.password_resets (phone, created_at desc);
create index on public.password_resets (user_id);
alter table public.password_resets enable row level security;
revoke all on public.password_resets from anon, authenticated;
grant all on public.password_resets to service_role;

-- sandbox_otp: no SMS provider yet, so the code is returned to the app and shown as a test code.
-- MUST be false before launch (anyone with a phone number could reset that account).
insert into public.app_config values ('sandbox_otp', 'true') on conflict (key) do nothing;
