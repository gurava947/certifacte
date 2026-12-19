import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search, ShieldCheck, XCircle } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { verifyCertificate, verifyLocalCertificate } from '../lib/remoteCertificates';

export const VerifyCertificatePanel: React.FC = () => {
  const [token, setToken] = useState(() => new URLSearchParams(window.location.search).get('verify') || '');
  const [result, setResult] = useState<any>(null);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const runVerification = async (value = token) => {
    setBusy(true); setError(''); setSearched(true); setResult(null);
    try {
      if (!value.trim()) throw new Error('Enter a verification token or open a QR link.');
      const verified = isSupabaseConfigured ? await verifyCertificate(value.trim()) : verifyLocalCertificate(value.trim());
      setResult(verified);
    } catch (e) { setError(e instanceof Error ? e.message : 'Verification failed.'); }
    finally { setBusy(false); }
  };

  useEffect(() => { if (token) void runVerification(token); }, []);

  return <section className="mx-auto max-w-2xl px-4 py-10" aria-labelledby="verify-heading">
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center gap-3"><ShieldCheck className="h-7 w-7 text-emerald-600" /><div><h1 id="verify-heading" className="text-xl font-bold">Public Certificate Verification</h1><p className="text-sm text-slate-500">Check a published certificate without signing in.</p></div></div>
      <form onSubmit={(e) => { e.preventDefault(); void runVerification(); }} className="mt-6 flex gap-2"><input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste verification token" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800" /><button className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white" disabled={busy}><Search className="h-4 w-4" /> {busy ? 'Checking…' : 'Verify'}</button></form>
      {!isSupabaseConfigured && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Demo verification is active in this browser. Production links require Supabase configuration.</p>}
      {error && <div className="mt-5 flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800"><XCircle className="h-5 w-5 shrink-0" />{error}</div>}
      {searched && !busy && !error && !result && <div className="mt-5 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"><AlertTriangle className="h-5 w-5 shrink-0" />No certificate was found for this verification token.</div>}
      {result && <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm"><div className="flex items-center gap-2 font-bold text-emerald-800"><CheckCircle2 className="h-5 w-5" /> Record found</div><dl className="mt-4 grid gap-2 sm:grid-cols-2"><div><dt className="text-xs text-slate-500">Certificate number</dt><dd className="font-semibold">{result.certificate_number}</dd></div><div><dt className="text-xs text-slate-500">Status</dt><dd className="font-semibold uppercase">{result.status}</dd></div><div className="sm:col-span-2"><dt className="text-xs text-slate-500">Title</dt><dd className="font-semibold">{result.title}</dd></div></dl><p className="mt-4 text-xs text-emerald-900">This result confirms only that a matching record exists in this application database. It is not government authentication.</p></div>}
    </div>
  </section>;
};
