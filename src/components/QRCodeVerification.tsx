import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Copy, QrCode, Upload } from 'lucide-react';
import { CertificateRecord } from '../types';
import { isSupabaseConfigured } from '../lib/supabase';
import { publishCertificate, publishLocalCertificate } from '../lib/remoteCertificates';

interface Props { record: CertificateRecord; onToast?: (text: string, type?: 'success' | 'error' | 'info') => void; }

export const QRCodeVerification: React.FC<Props> = ({ record, onToast }) => {
  const [qr, setQr] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { setQr(''); setUrl(''); }, [record.id, record.updatedAt]);

  const publish = async () => {
    setBusy(true);
    try {
      const result = isSupabaseConfigured ? await publishCertificate(record) : publishLocalCertificate(record);
      const dataUrl = await QRCode.toDataURL(result.url, { width: 240, margin: 2, errorCorrectionLevel: 'M' });
      setQr(dataUrl);
      setUrl(result.url);
      onToast?.(isSupabaseConfigured ? 'Certificate published. QR verification link created.' : 'Portable demo QR created. Copy the link to verify it on another device.', 'success');
    } catch (error) {
      onToast?.(error instanceof Error ? error.message : 'Could not publish certificate.', 'error');
    } finally { setBusy(false); }
  };

  const copy = async () => {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); onToast?.('Verification link copied.', 'success'); }
    catch { onToast?.('Copy failed. Select and copy the link manually.', 'error'); }
  };

  return (
    <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
      <div className="flex items-start gap-3">
        <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold text-emerald-950 dark:text-emerald-100">QR verification</h3>
          <p className="mt-1 text-xs leading-5 text-emerald-900 dark:text-emerald-200">Publish this record, generate a QR code, and open the link to view only the approved public verification result.</p>
          {!isSupabaseConfigured && <p className="mt-2 rounded-lg bg-amber-100 p-2 text-xs font-semibold text-amber-800">Demo mode: this QR contains a filtered public payload and can be copied to another device. Add Supabase variables for production signing and server-backed verification.</p>}
          <button type="button" disabled={busy} onClick={publish} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
            <Upload className="h-3.5 w-3.5" /> {busy ? 'Publishing…' : 'Publish & generate QR'}
          </button>
          {qr && <div className="mt-4 flex flex-col items-center gap-3 rounded-lg bg-white p-3 sm:flex-row sm:items-start"><img src={qr} alt="QR code for public certificate verification" className="h-40 w-40" /><div className="min-w-0 flex-1"><div className="flex items-center gap-1 text-xs font-bold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Public verification ready</div><p className="mt-2 break-all text-[11px] text-slate-600">{url}</p><button type="button" onClick={copy} className="mt-2 inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-semibold"><Copy className="h-3 w-3" /> Copy link</button></div></div>}
        </div>
      </div>
    </section>
  );
};
