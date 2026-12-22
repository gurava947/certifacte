import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') || '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

async function sign(value: string, secret: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = request.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Missing authorization' }, 401);
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) return json({ error: 'Invalid session' }, 401);

  const input = await request.json();
  const record = input?.record;
  if (!record || typeof record !== 'object') return json({ error: 'record is required' }, 400);
  const certificateNumber = String(record.defaultData?.serialNumber || record.userApllicationData?.applicationNoBarCode || record.id || '').trim();
  if (!certificateNumber || certificateNumber.length > 160) return json({ error: 'Invalid certificate number' }, 400);

  const payload = { record };
  const canonical = JSON.stringify({ certificateNumber, payload });
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const signingSecret = Deno.env.get('CERTIFICATE_SIGNING_SECRET') || serviceRoleKey;
  if (!serviceRoleKey || !signingSecret) return json({ error: 'Function signing is not configured' }, 500);
  const signature = await sign(canonical, signingSecret);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceRoleKey);
  const { data, error } = await admin.from('certificates').upsert({ owner_id: user.id, certificate_number: certificateNumber, title: String(record.defaultData?.certifacteHeading || 'Certificate'), status: record.status === 'Revoked' ? 'revoked' : record.status === 'Expired' ? 'expired' : 'active', issued_at: typeof record.createdAt === 'string' ? record.createdAt : new Date().toISOString(), payload: { ...record, userId: user.id }, signature, signature_algorithm: 'HMAC-SHA-256' }, { onConflict: 'owner_id,certificate_number' }).select('id, verification_token, signature').single();
  if (error) return json({ error: error.message }, 400);
  await admin.from('audit_logs').insert({ actor_id: user.id, certificate_id: data.id, action: 'published', metadata: { signature_algorithm: 'HMAC-SHA-256' } });
  return json(data);
});
