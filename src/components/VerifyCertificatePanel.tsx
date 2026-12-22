import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Search, ShieldCheck, XCircle } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { verifyCertificate, verifyLocalCertificate } from '../lib/remoteCertificates';
import { CertificateMiniPreview } from './CertificateMiniPreview';
import { exportDocumentToPDF } from '../utils/pdfExport';
import { CertificateRecord } from '../types';

/** Production verifications return the full stored `CertificateRecord` as
 * `payload` (see supabase/schema.sql's verify_certificate function); demo-mode
 * verifications only ever carry a filtered subset (no `defaultData`/`images`).
 * This lets the panel render the actual certificate visual whenever the real,
 * signed record is available instead of just a bare field list. */
function asFullCertificateRecord(payload: unknown): CertificateRecord | null {
  if (!payload || typeof payload !== 'object') return null;
  if (!('defaultData' in payload) || !('userApllicationData' in payload)) return null;
  return payload as CertificateRecord;
}

export const VerifyCertificatePanel: React.FC = () => {
  const [token, setToken] = useState(() => new URLSearchParams(window.location.search).get('verify') || '');
  const [result, setResult] = useState<any>(null);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  const runVerification = async (value = token) => {
    setBusy(true);
    setError('');
    setSearched(true);
    setResult(null);
    try {
      if (!value.trim()) throw new Error('Enter a verification token or open a QR link.');
      const verified = isSupabaseConfigured ? await verifyCertificate(value.trim()) : verifyLocalCertificate(value.trim());
      setResult(verified);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (token) void runVerification(token);
  }, []);

  const fullRecord = asFullCertificateRecord(result?.payload);

  const handleDownloadPdf = async () => {
    if (!fullRecord || downloading) return;
    setDownloading(true);
    try {
      await exportDocumentToPDF(fullRecord);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'PDF download failed.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className={`management-ui gov-page-shell ${fullRecord ? 'max-w-5xl' : 'max-w-2xl'}`} aria-labelledby="verify-heading">
      <div className="gov-section gov-section--verify">
        <div className="gov-section__head">
          <ShieldCheck className="h-6 w-6" />
          <div>
            <h3 id="verify-heading">Public Certificate Verification</h3>
            <p>Check a published certificate without signing in</p>
          </div>
        </div>
        <div className="gov-section__body">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runVerification();
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste verification token"
              className="gov-input min-w-0 flex-1"
            />
            <button type="submit" className="gov-btn gov-btn--primary shrink-0" disabled={busy}>
              <Search className="h-4 w-4" /> {busy ? 'Checking…' : 'Verify'}
            </button>
          </form>
          {!isSupabaseConfigured && (
            <p className="mt-4 gov-inset-card text-xs text-[#5c3a1a]">Demo verification runs in this browser only. Production requires Supabase configuration.</p>
          )}
          {error && (
            <div className="mt-4 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <XCircle className="h-5 w-5 shrink-0" />
              {error}
            </div>
          )}
          {searched && !busy && !error && !result && (
            <div className="mt-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              No certificate was found for this verification token.
            </div>
          )}
          {result && (
            <div className="mt-4 gov-section gov-section--application border-l-[5px]">
              <div className="gov-section__body">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-[var(--accent-application)]">
                    <CheckCircle2 className="h-5 w-5" /> PS
                  </div>
                  <span className="rounded-full border border-[var(--accent-application)] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[var(--accent-application)]">
                    {result.status}
                  </span>
                </div>

                {fullRecord ? (
                  <>
                    <div className="mt-4 w-full bg-slate-200 p-3 sm:p-6 rounded-xl border border-slate-300 flex items-center justify-center overflow-visible">
                      <div
                        className="a4-sheet-preview relative bg-white shadow-xl rounded-sm"
                        style={{ width: '100%', maxWidth: '900px', aspectRatio: '210 / 297', minHeight: '480px' }}
                      >
                        <CertificateMiniPreview record={fullRecord} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={downloading}
                      className="gov-btn gov-btn--primary mt-4 w-full sm:w-auto"
                    >
                      <Download className="h-4 w-4" /> {downloading ? 'Preparing PDF…' : 'Download PDF'}
                    </button>
                  </>
                ) : (
                  <>
                    <dl className="mt-4 grid gap-2 sm:grid-cols-2 text-sm">
                      <div>
                        <dt className="text-xs text-[var(--gov-muted)]">Certificate number</dt>
                        <dd className="font-semibold">{result.certificate_number}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[var(--gov-muted)]">Status</dt>
                        <dd className="font-semibold uppercase">{result.status}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-[var(--gov-muted)]">Title</dt>
                        <dd className="font-semibold">PS</dd>
                      </div>
                    </dl>
                    <p className="mt-4 gov-inset-card text-xs text-[#5c3a1a]">
                      This is a demo-mode link (no Supabase-configured deployment published it), so only a filtered summary is available — the full certificate cannot be shown here.
                    </p>
                  </>
                )}


                <div className="mt-4 flex items-center gap-2 text-xs text-[var(--gov-muted)]">
                  <span className="font-semibold">Certificate number:</span> {result.certificate_number}
                </div>
                <p className="mt-2 text-xs text-[var(--gov-muted)]">
                  {fullRecord
                    ? 'Fetched live from the signed record in Supabase — this is the certificate as issued, not a government authentication service.'
                    : 'Not government authentication — demo database match only.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};