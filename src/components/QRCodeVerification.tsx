import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Copy, QrCode, Upload } from 'lucide-react';
import { CertificateRecord } from '../types';
import { isSupabaseConfigured } from '../lib/supabase';
import { publishCertificate, publishLocalCertificate } from '../lib/remoteCertificates';

interface Props {
  record: CertificateRecord;
  onToast?: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export const QRCodeVerification: React.FC<Props> = ({ record, onToast }) => {
  const [qr, setQr] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setQr('');
    setUrl('');
  }, [record.id, record.updatedAt]);

  const publish = async () => {
    setBusy(true);
    try {
      const result = isSupabaseConfigured ? await publishCertificate(record) : publishLocalCertificate(record);
      const dataUrl = await QRCode.toDataURL(result.url, { width: 240, margin: 2, errorCorrectionLevel: 'M' });
      setQr(dataUrl);
      setUrl(result.url);
      onToast?.(
        isSupabaseConfigured ? 'Certificate published. QR verification link created.' : 'Portable demo QR created. Copy the link to verify on another device.',
        'success'
      );
    } catch (error) {
      onToast?.(error instanceof Error ? error.message : 'Could not publish certificate.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      onToast?.('Verification link copied.', 'success');
    } catch {
      onToast?.('Copy failed. Select and copy the link manually.', 'error');
    }
  };

  return (
    <section className="gov-section gov-section--verify">
      <div className="gov-section__head">
        <QrCode className="h-5 w-5" />
        <div>
          <h3>QR verification</h3>
          <p>Publish a read-only verification link for this record</p>
        </div>
      </div>
      <div className="gov-section__body">
        {!isSupabaseConfigured && (
          <p className="gov-inset-card text-xs text-[#5c3a1a] mb-3">Demo mode: filtered public payload only. Configure Supabase for production signing.</p>
        )}
        <button type="button" disabled={busy} onClick={publish} className="gov-btn gov-btn--primary">
          <Upload className="h-3.5 w-3.5" /> {busy ? 'Publishing…' : 'Publish & generate QR'}
        </button>
        {qr && (
          <div className="mt-4 flex flex-col items-center gap-3 border border-[var(--gov-border)] rounded-lg bg-[#f8fafc] p-3 sm:flex-row sm:items-start">
            <img src={qr} alt="QR code for public certificate verification" className="h-40 w-40" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-xs font-bold text-[var(--accent-application)]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Public verification ready
              </div>
              <p className="mt-2 break-all text-[11px] text-[var(--gov-muted)]">{url}</p>
              <button type="button" onClick={copy} className="gov-btn gov-btn--secondary mt-2">
                <Copy className="h-3 w-3" /> Copy link
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};