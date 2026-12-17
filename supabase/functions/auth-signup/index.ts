// Creates an Investiq account from a phone number and password.
// Phone OTP is not wired yet (no SMS provider), so the account is keyed to a
// placeholder email built from the phone number. The app signs in with the same pair.
// Deployed with verify_jwt = false: it runs before the user has a session.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// 0801 234 5678 / 801 234 5678 / +234 801 234 5678 -> 2348012345678
export function normalisePhone(raw: string): string | null {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (d.startsWith('234')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^[789][01]\d{8}$/.test(d) ? `234${d}` : null;
}
export const loginEmail = (e164: string) => `${e164}@phone.investiq.study`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  let body: { action?: string; phone?: string; password?: string; name?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }

  const phone = normalisePhone(body.phone ?? '');
  if (!phone) return json({ error: 'bad_phone' }, 400);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: existing, error: lookupErr } = await admin.from('profiles').select('id').eq('phone', phone).maybeSingle();
  if (lookupErr) return json({ error: 'lookup_failed' }, 500);

  if (body.action === 'check') return json({ phone, exists: !!existing });
  if (body.action !== 'create') return json({ error: 'bad_action' }, 400);

  if (existing) return json({ error: 'phone_taken' }, 409);
  const password = String(body.password ?? '');
  const name = String(body.name ?? '').trim().slice(0, 24);
  if (password.length < 6 || password.length > 72) return json({ error: 'weak_password' }, 400);
  if (name.length < 3) return json({ error: 'bad_name' }, 400);

  const { data, error } = await admin.auth.admin.createUser({
    email: loginEmail(phone),
    password,
    email_confirm: true,
    user_metadata: { phone, full_name: name },
  });
  if (error) {
    const taken = /already|registered|exists/i.test(error.message);
    return json({ error: taken ? 'phone_taken' : 'create_failed' }, taken ? 409 : 500);
  }
  return json({ phone, email: loginEmail(phone), user_id: data.user?.id });
});
