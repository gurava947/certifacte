import { CertificateRecord } from '../types';
import { requireSupabase } from './supabase';

export type RemoteCertificateStatus = 'active' | 'revoked' | 'expired';

export interface RemoteCertificate {
  id: string;
  verification_token: string;
  certificate_number: string;
  status: RemoteCertificateStatus;
  title: string;
  issued_at: string | null;
  expires_at: string | null;
  payload: CertificateRecord;
}

export interface PublicVerificationResult {
  certificate_number: string;
  status: RemoteCertificateStatus | string;
  title: string;
  issued_at: string | null;
  expires_at: string | null;
  signature?: string | null;
  payload?: Record<string, unknown>;
}

function certificateStatus(record: CertificateRecord): RemoteCertificateStatus {
  return record.status === 'Revoked' ? 'revoked' : record.status === 'Expired' ? 'expired' : 'active';
}

const LOCAL_VERIFICATION_PREFIX = 'certificate-demo-verification:';

function encodeDemoPayload(value: PublicVerificationResult) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeDemoPayload(token: string): PublicVerificationResult | null {
  if (!token.startsWith('demo-')) return null;
  try {
    const encoded = token.slice(5).replace(/-/g, '+').replace(/_/g, '/');
    const padded = encoded + '='.repeat((4 - (encoded.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as PublicVerificationResult;
  } catch {
    return null;
  }
}

function certificateNumber(record: CertificateRecord) {
  return record.defaultData?.serialNumber || record.userApllicationData?.applicationNoBarCode || record.id;
}

function publicPayload(record: CertificateRecord): Record<string, unknown> {
  return {
    certificateNumber: certificateNumber(record),
    title: record.defaultData?.certifacteHeading || 'Certificate',
    issuedAt: record.createdAt,
    expiresAt: null,
    status: certificateStatus(record)
  };
}

export async function getRemoteCertificates(): Promise<CertificateRecord[]> {
  const client = requireSupabase();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error('Sign in is required to load certificates.');

  const { data, error } = await client
    .from('certificates')
    .select('payload, updated_at')
    .eq('owner_id', auth.user.id)
    .order('updated_at', { ascending: false });
  if (error) throw error;

  return (data || [])
    .map((row) => row.payload as CertificateRecord)
    .filter((record) => Boolean(record?.id));
}

export async function saveRemoteCertificate(record: CertificateRecord): Promise<CertificateRecord> {
  const client = requireSupabase();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error('Sign in is required to save certificates.');

  const payload: CertificateRecord = { ...record, userId: auth.user.id, status: record.status || 'Saved' };
  const number = certificateNumber(payload);
  const values = {
    owner_id: auth.user.id,
    certificate_number: number,
    status: certificateStatus(payload),
    title: payload.defaultData?.certifacteHeading || 'Certificate',
    issued_at: payload.createdAt || null,
    payload
  };
  // Update this record's own row when it has one. Matching on the number alone would add a
  // second row when the number is edited, and the link and QR already shared would stay on the old one.
  const { data: own, error: findError } = await client
    .from('certificates')
    .select('id')
    .eq('owner_id', auth.user.id)
    .eq('payload->>id', payload.id)
    .order('updated_at', { ascending: false })
    .limit(1);
  if (findError) throw findError;
  const table = client.from('certificates');
  const { data, error } = await (own?.length
    ? table.update(values).eq('id', own[0].id)
    : table.upsert(values, { onConflict: 'owner_id,certificate_number' })
  ).select('payload').single();
  if (error?.code === '23505') throw new Error(`Number ${number} is already used by another certificate`);
  if (error) throw error;
  return (data?.payload as CertificateRecord) || payload;
}

export async function deleteRemoteCertificate(record: CertificateRecord): Promise<void> {
  const client = requireSupabase();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error('Sign in is required to delete certificates.');

  const { data: rows, error: findError } = await client
    .from('certificates')
    .select('id, payload')
    .eq('owner_id', auth.user.id)
    .eq('certificate_number', certificateNumber(record));
  if (findError) throw findError;
  const ids = (rows || [])
    .filter((row) => (row.payload as CertificateRecord | null)?.id === record.id)
    .map((row) => row.id);
  if (!ids.length) return;
  const { error } = await client.from('certificates').delete().in('id', ids);
  if (error) throw error;
}

export function verificationUrl(token: string) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('verify', token);
  return url.toString();
}

// Routes through a tiny server-rendered page (api/share) so that chat apps
// unfurling the link (WhatsApp/Telegram/etc.) see a proper title/description
// card before being redirected into the app's own /?verify=<token> view.
export function shareUrl(token: string) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.pathname = '/api/share';
  url.searchParams.set('token', token);
  return url.toString();
}

/** Links of the signed-in user's published certificates, by certificate record id. */
export async function getPublishedLinks(): Promise<Record<string, string>> {
  const { data, error } = await requireSupabase()
    .from('certificates')
    .select('verification_token, record_id:payload->>id')
    .not('signature', 'is', null)
    .order('updated_at', { ascending: true });
  if (error) throw error;
  const links: Record<string, string> = {};
  for (const row of (data || []) as unknown as { verification_token: string; record_id: string | null }[]) {
    if (row.record_id) links[row.record_id] = shareUrl(row.verification_token);
  }
  return links;
}

export function publishLocalCertificate(record: CertificateRecord): { id: string; token: string; url: string } {
  const result: PublicVerificationResult = {
    certificate_number: certificateNumber(record),
    status: publicPayload(record).status as string,
    title: String(publicPayload(record).title),
    issued_at: record.createdAt || null,
    expires_at: null,
    payload: publicPayload(record)
  };
  // The demo token contains only the filtered public payload, making a copied
  // QR link portable without pretending to be a signed production credential.
  const token = `demo-${encodeDemoPayload(result)}`;
  localStorage.setItem(`${LOCAL_VERIFICATION_PREFIX}${token}`, JSON.stringify(result));
  return { id: record.id, token, url: verificationUrl(token) };
}

export function verifyLocalCertificate(token: string): PublicVerificationResult | null {
  const portableResult = decodeDemoPayload(token.trim());
  if (portableResult) return portableResult;
  try {
    const raw = localStorage.getItem(`${LOCAL_VERIFICATION_PREFIX}${token.trim()}`);
    return raw ? JSON.parse(raw) as PublicVerificationResult : null;
  } catch {
    return null;
  }
}

export async function publishCertificate(record: CertificateRecord): Promise<{ id: string; token: string; url: string }> {
  const client = requireSupabase();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error('Sign in is required before publishing a certificate.');

  const { data, error } = await client.functions.invoke('publish-certificate', { body: { record } });
  if (error) throw error;
  if (!data) throw new Error('The certificate was not published.');
  if (!data?.id || !data?.verification_token) throw new Error('The publish function returned an incomplete result.');
  return { id: data.id, token: data.verification_token, url: shareUrl(data.verification_token) };
}

export async function verifyCertificate(token: string) {
  const client = requireSupabase();
  const { data, error } = await client.rpc('verify_certificate', { token });
  if (error) throw error;
  return (data?.[0] || null) as PublicVerificationResult | null;
}

export async function revokeCertificate(id: string) {
  const client = requireSupabase();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) throw new Error('Sign in is required.');
  const { error } = await client.from('certificates').update({ status: 'revoked' }).eq('id', id).eq('owner_id', auth.user.id);
  if (error) throw error;
  await client.from('audit_logs').insert({ actor_id: auth.user.id, certificate_id: id, action: 'revoked' });
}
