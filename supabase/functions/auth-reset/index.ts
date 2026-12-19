// "Forget Password": phone → one-time code → new password.
//   send   { phone }                    → code (by SMS; in sandbox it is returned as test_code)
//   verify { phone, code }               → reset_token (one-time, 15 minutes)
//   reset  { phone, reset_token, password }
// Only hashes of the code and token are stored. Deployed with verify_jwt = false:
// the student is logged out when they use it.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const CODE_TTL_MIN = 10;
const TOKEN_TTL_MIN = 15;
const MAX_ATTEMPTS = 5;
const RESEND_AFTER_S = 30;
const MAX_SENDS_PER_HOUR = 5;

function normalisePhone(raw: string): string | null {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (d.startsWith('234')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^[789][01]\d{8}$/.test(d) ? `234${d}` : null;
}
async function sha256(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
}
const randomCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32))).map((x) => x.toString(16).padStart(2, '0')).join('');
const minutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  let body: { action?: string; phone?: string; code?: string; reset_token?: string; password?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }

  const phone = normalisePhone(body.phone ?? '');
  if (!phone) return json({ error: 'bad_phone' }, 400);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // latest request for this phone
  const latest = async () =>
    (await db.from('password_resets').select('*').eq('phone', phone).order('created_at', { ascending: false }).limit(1).maybeSingle()).data;

  if (body.action === 'send') {
    const { data: profile } = await db.from('profiles').select('id').eq('phone', phone).maybeSingle();
    if (!profile) return json({ error: 'no_account' }, 404);

    const hourAgo = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from('password_resets').select('id', { count: 'exact', head: true }).eq('phone', phone).gte('created_at', hourAgo);
    if ((count ?? 0) >= MAX_SENDS_PER_HOUR) return json({ error: 'too_many_requests' }, 429);
    const last = await latest();
    if (last && Date.now() - new Date(last.created_at).getTime() < RESEND_AFTER_S * 1000) {
      return json({ error: 'wait', retry_in: RESEND_AFTER_S - Math.floor((Date.now() - new Date(last.created_at).getTime()) / 1000) }, 429);
    }

    const { data: cfg } = await db.from('app_config').select('value').eq('key', 'sandbox_otp').maybeSingle();
    const sandbox = cfg?.value === true;
    if (!sandbox) return json({ error: 'sms_not_configured' }, 503); // connect an SMS provider here

    const code = randomCode();
    const { data: row, error } = await db.from('password_resets')
      .insert({ user_id: profile.id, phone, code_hash: 'pending', expires_at: minutes(CODE_TTL_MIN) }).select('id').single();
    if (error || !row) return json({ error: 'server' }, 500);
    await db.from('password_resets').update({ code_hash: await sha256(`${row.id}:${code}`) }).eq('id', row.id);
    return json({ sent: true, expires_in: CODE_TTL_MIN * 60, resend_in: RESEND_AFTER_S, ...(sandbox ? { test_code: code } : {}) });
  }

  if (body.action === 'verify') {
    const r = await latest();
    if (!r || r.used_at || r.verified_at) return json({ error: 'no_code' }, 400);
    if (new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'code_expired' }, 400);
    if (r.attempts >= MAX_ATTEMPTS) return json({ error: 'too_many_attempts' }, 429);
    const ok = (await sha256(`${r.id}:${String(body.code ?? '').replace(/\D/g, '')}`)) === r.code_hash;
    if (!ok) {
      await db.from('password_resets').update({ attempts: r.attempts + 1 }).eq('id', r.id);
      return json({ error: 'bad_code', attempts_left: MAX_ATTEMPTS - r.attempts - 1 }, 400);
    }
    const token = randomToken();
    await db.from('password_resets').update({ verified_at: new Date().toISOString(), token_hash: await sha256(token), token_expires_at: minutes(TOKEN_TTL_MIN) }).eq('id', r.id);
    return json({ reset_token: token, expires_in: TOKEN_TTL_MIN * 60 });
  }

  if (body.action === 'reset') {
    const password = String(body.password ?? '');
    if (password.length < 6 || password.length > 72) return json({ error: 'weak_password' }, 400);
    const r = await latest();
    if (!r || !r.token_hash || r.used_at) return json({ error: 'bad_token' }, 400);
    if (new Date(r.token_expires_at).getTime() < Date.now()) return json({ error: 'token_expired' }, 400);
    if ((await sha256(String(body.reset_token ?? ''))) !== r.token_hash) return json({ error: 'bad_token' }, 400);
    // mark used first so a token can never be replayed, even if the update below fails
    const { data: claimed } = await db.from('password_resets').update({ used_at: new Date().toISOString() }).eq('id', r.id).is('used_at', null).select('id');
    if (!claimed?.length) return json({ error: 'bad_token' }, 400);
    const { error } = await db.auth.admin.updateUserById(r.user_id, { password });
    if (error) return json({ error: 'reset_failed' }, 500);
    return json({ ok: true });
  }

  return json({ error: 'bad_action' }, 400);
});
