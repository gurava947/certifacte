import React, { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, Edit3, ExternalLink, Link2, Loader2, QrCode, ScanText, Search, Share2, Trash2, X } from 'lucide-react';
import { CertificateRecord } from '../types';
import { OcrDetails, getOcrDetails, saveOcrDetails } from '../db/ocrDetails';
import { isSupabaseConfigured } from '../lib/supabase';
import { getPublishedLinks, publishCertificate, publishLocalCertificate } from '../lib/remoteCertificates';
import { doorNumberOf } from '../utils/aadhaarParser';
import { ageFromDob } from '../utils/certificateAutoPopulate';
import { resolveKinshipPhrase } from '../utils/kinshipPhrase';
import { CertificateMiniPreview } from './CertificateMiniPreview';

const PAGE = 12;

interface OcrCardsProps {
  records: CertificateRecord[];
  userId: string;
  /** The card that was just saved: its link is created at once and it is brought into view. */
  newCardId: string | null;
  onScan: () => void;
  onView: (record: CertificateRecord) => void;
  onEdit: (record: CertificateRecord) => void;
  onDownload: (record: CertificateRecord) => void;
  onDelete: (record: CertificateRecord) => void;
  onToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

type DeviceField = 'panchayati' | 'pinCode';

interface Card {
  record: CertificateRecord;
  name: string;
  /** Label and value of each detail that is known. */
  person: [string, string][];
  /** Always these six, in this order. Those with a field are kept on this device and edited on the card. */
  address: { label: string; value: string; field?: DeviceField }[];
  searchText: string;
}

function toCard(record: CertificateRecord, details?: OcrDetails): Card {
  const subject = record.approvalCommentSubject;
  const home = record.approvalCommnet;
  const name = subject?.name?.trim() || 'Name not read';
  const applicationNo = record.userApllicationData?.applicationNoBarCode || record.userApllicationData?.applicationNo || '';
  const age = ageFromDob(details?.dateOfBirth) || String(subject?.age || '');
  const known = (items: [string, string | undefined][]) =>
    items.map(([label, value]): [string, string] => [label, value?.trim() || '']).filter(([, value]) => value);
  const person = known([
    [resolveKinshipPhrase(record.defaultData).trim(), home?.approvalCommnetFatherName],
    ['Date of birth', details?.dateOfBirth],
    ['Age', age],
    ['Gender', details?.gender],
    ['Application no.', applicationNo]
  ]);
  const door = home?.approvalCommnetDoorNumber?.trim() || '';
  const address: Card['address'] = [
    { label: 'Door no.', value: doorNumberOf(door) || door },
    { label: 'Village', value: subject?.village?.trim() || '' },
    { label: 'Panchayati', value: details?.panchayati || '', field: 'panchayati' },
    { label: 'Mandal', value: home?.approvalCommnetMandal?.trim() || '' },
    { label: 'District', value: subject?.district?.trim() || '' },
    { label: 'PIN code', value: details?.pinCode || '', field: 'pinCode' }
  ];
  return {
    record, name, person, address,
    searchText: [name, ...person.map(([, value]) => value), ...address.map((a) => a.value)].join(' ').toLowerCase()
  };
}

/** Panchayati and PIN code are not on the certificate form, so they are typed right here. */
const EditableValue: React.FC<{ label: string; name: string; field: DeviceField; value: string; onSave: (value: string) => Promise<void> }> = ({
  label, name, field, value, onSave
}) => {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <>
        {value}{' '}
        <button type="button" onClick={() => setDraft(value)} aria-label={`${value ? 'Change' : 'Add'} the ${label} of ${name}`}>
          {value ? <Edit3 className="w-3.5 h-3.5" /> : 'Add'}
        </button>
      </>
    );
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void onSave(draft.trim()).then(() => setDraft(null), () => { /* already reported; keep the text */ }); }}>
      <input
        autoFocus
        value={draft}
        aria-label={`${label} of ${name}`}
        onChange={(e) => setDraft(field === 'pinCode' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null); }}
        {...(field === 'pinCode' ? { inputMode: 'numeric', pattern: '[0-9]{6}', title: 'A PIN code has 6 digits' } : { maxLength: 60 })}
      />
      <button type="submit">Save</button>
    </form>
  );
};

/** Draws the certificate only when its card is near the screen, and after the card has settled; a page of them is heavy. */
const CertificateThumb: React.FC<{ record: CertificateRecord }> = ({ record }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (near || !ref.current) return;
    let timer = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      timer = window.setTimeout(() => startTransition(() => setNear(true)), 450);
    }, { rootMargin: '600px' });
    io.observe(ref.current);
    return () => { io.disconnect(); window.clearTimeout(timer); };
  }, [near]);
  return <span ref={ref} className="ocr-card__sheet" aria-hidden="true">{near && <CertificateMiniPreview record={record} />}</span>;
};

/** Drawn as SVG on the card, which is quick; `savable` gives a PNG that a phone can save or share. */
const QrImage: React.FC<{ url: string; name: string; savable?: boolean }> = ({ url, name, savable }) => {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    // Long demo links need the lowest correction level to stay scannable.
    const options = { width: 640, margin: 2, errorCorrectionLevel: url.length > 200 ? 'L' : 'M' } as const;
    (savable
      ? QRCode.toDataURL(url, options)
      : QRCode.toString(url, { ...options, type: 'svg' }).then((svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`))
      .then((data) => { if (live) setSrc(data); })
      .catch((err) => console.error('QR could not be drawn', err));
    return () => { live = false; };
  }, [url, savable]);
  return src ? <img src={src} alt={`QR code that opens the certificate of ${name}`} /> : <Loader2 className="w-5 h-5 animate-spin" />;
};

export const OcrCards: React.FC<OcrCardsProps> = ({
  records, userId, newCardId, onScan, onView, onEdit, onDownload, onDelete, onToast
}) => {
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [details, setDetails] = useState<Record<string, OcrDetails>>({});
  const [links, setLinks] = useState<Record<string, string>>({});
  const [linksReady, setLinksReady] = useState(!isSupabaseConfigured);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState<Card | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const autoLinked = useRef<string | null>(null);

  useEffect(() => {
    let live = true;
    getOcrDetails(userId)
      .then((found) => { if (live) setDetails(found); })
      .catch((err) => console.warn('Card details could not be read on this device', err));
    if (isSupabaseConfigured) {
      getPublishedLinks()
        .then((found) => { if (live) setLinks((prev) => ({ ...found, ...prev })); })
        .catch((err) => console.warn('Certificate links could not be loaded', err))
        .finally(() => { if (live) setLinksReady(true); });
    }
    return () => { live = false; };
  }, [userId]);

  const createLink = useCallback(async (record: CertificateRecord) => {
    setBusyId(record.id);
    try {
      const { url } = await publishCertificate(record);
      setLinks((prev) => ({ ...prev, [record.id]: url }));
    } catch (err) {
      console.error('Creating the link failed', err);
      onToast(`Link not created: ${err instanceof Error ? err.message : 'try again'}`, 'error');
    } finally {
      setBusyId(null);
    }
  }, [onToast]);

  // Demo links are made from the record itself, so every card has one without publishing anything.
  useEffect(() => {
    if (isSupabaseConfigured) return;
    setLinks(Object.fromEntries(records.filter((r) => r.source === 'ocr').map((r) => [r.id, publishLocalCertificate(r).url])));
  }, [records]);

  // A card that was just saved gets its link and QR without another tap.
  useEffect(() => {
    const record = records.find((r) => r.id === newCardId);
    if (!isSupabaseConfigured || !record || !linksReady || links[record.id] || autoLinked.current === record.id) return;
    autoLinked.current = record.id;
    void createLink(record);
  }, [newCardId, linksReady, links, records, createLink]);

  const cards = useMemo(
    () => records.filter((r) => r.source === 'ocr').map((r) => toCard(r, details[r.id])),
    [records, details]
  );
  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? cards.filter((c) => words.every((w) => c.searchText.includes(w))) : cards;
  }, [cards, query]);

  useEffect(() => {
    if (zoomed) dialogRef.current?.showModal?.();
  }, [zoomed]);

  const saveDetail = async (id: string, field: DeviceField, value: string) => {
    try {
      // Read the saved copy first, so an edit made before the page finished loading loses nothing.
      const saved = (await getOcrDetails(userId))[id];
      const next: OcrDetails = { dateOfBirth: '', gender: '', pinCode: '', ...saved, [field]: value };
      await saveOcrDetails(id, userId, next);
      setDetails((prev) => ({ ...prev, [id]: next }));
      onToast('Address updated', 'success');
    } catch (err) {
      console.error('Saving the address failed', err);
      onToast('Address not saved on this device. Try again.', 'error');
      throw err;
    }
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onToast('Link copied', 'success');
    } catch {
      onToast('The browser blocked copying. Press and hold the link to copy it.', 'error');
    }
  };
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const share = (card: Card, url: string) => {
    navigator.share({ title: `Certificate of ${card.name}`, url }).catch(() => { /* closed by the user */ });
  };

  return (
    <section className="management-ui gov-page-shell ocr-cards" aria-labelledby="ocr-cards-title">
      <header className="ocr-cards__head">
        <h2 id="ocr-cards-title">Cards</h2>
        <button type="button" onClick={onScan} className="gov-btn gov-btn--primary"><ScanText className="w-4 h-4" /> Scan a card</button>
        <div className="ocr-cards__search" role="search">
          <Search className="w-4 h-4" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
            placeholder="Search name, village, district or PIN code"
            aria-label="Search cards"
            disabled={!cards.length}
          />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search"><X className="w-4 h-4" /></button>}
        </div>
        <p role="status">{query ? `${found.length} of ${cards.length} cards` : cards.length === 1 ? '1 card' : `${cards.length} cards`}</p>
      </header>

      {!cards.length && (
        <section className="ocr-cards__empty">
          <h3>No cards yet</h3>
          <p>Scan a card, check the details, then choose Save card. It appears here with its certificate, link and QR.</p>
        </section>
      )}
      {cards.length > 0 && !found.length && (
        <section className="ocr-cards__empty">
          <h3>No card matches “{query}”</h3>
          <p>Check the spelling, or search by village, district or PIN code.</p>
        </section>
      )}

      <ul className="ocr-cards__list">
        {found.slice(0, shown).map((card) => {
          const { record, name } = card;
          const url = links[record.id];
          return (
            <li key={record.id} className={`ocr-card${record.id === newCardId ? ' ocr-card--new' : ''}`}>
              <header className="ocr-card__face">
                <h3>{name}</h3>
                <section>
                  <h4>Person</h4>
                  <ul>{card.person.map(([label, value]) => <li key={label}><span>{label}</span> {value}</li>)}</ul>
                </section>
                <section>
                  <h4>Address</h4>
                  <ul>
                    {card.address.map(({ label, value, field }) => (
                      <li key={label}>
                        <span>{label}</span>{' '}
                        {field
                          ? <EditableValue label={label} name={name} field={field} value={value} onSave={(next) => saveDetail(record.id, field, next)} />
                          : value || <em>Not read</em>}
                      </li>
                    ))}
                  </ul>
                </section>
              </header>

              <section className="ocr-card__sleeve">
                <figure>
                  <button type="button" onClick={() => onView(record)} aria-label={`Open the certificate of ${name}`}>
                    <CertificateThumb record={record} />
                  </button>
                  <figcaption>Certificate</figcaption>
                </figure>

                {url ? (
                  <figure>
                    <button type="button" className="ocr-card__qr" onClick={() => setZoomed(card)} aria-label={`Enlarge the QR code of ${name}`}>
                      <QrImage url={url} name={name} />
                    </button>
                    <figcaption>QR, tap to enlarge</figcaption>
                  </figure>
                ) : (
                  <section className="ocr-card__nolink">
                    {busyId === record.id || !linksReady ? (
                      <p><Loader2 className="w-4 h-4 animate-spin" /> {linksReady ? 'Creating link…' : 'Loading link…'}</p>
                    ) : (
                      <>
                        <button type="button" onClick={() => void createLink(record)} className="gov-btn gov-btn--primary"><QrCode className="w-4 h-4" /> Create link and QR</button>
                        <p>Anyone who has the link can see the certificate.</p>
                      </>
                    )}
                  </section>
                )}
              </section>

              {url && (
                <p className="ocr-card__link">
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                  <a href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '')}</a>
                  <button type="button" onClick={() => void copy(url)} aria-label={`Copy the link of ${name}`} title="Copy link"><Copy className="w-4 h-4" /></button>
                  {canShare && <button type="button" onClick={() => share(card, url)} aria-label={`Share the link of ${name}`} title="Share link"><Share2 className="w-4 h-4" /></button>}
                </p>
              )}

              <footer>
                <button type="button" onClick={() => onView(record)}><ExternalLink className="w-4 h-4" /> Open</button>
                <button type="button" onClick={() => onDownload(record)}><Download className="w-4 h-4" /> PDF</button>
                <button type="button" onClick={() => onEdit(record)}><Edit3 className="w-4 h-4" /> Edit</button>
                <button type="button" onClick={() => onDelete(record)} className="ocr-card__delete"><Trash2 className="w-4 h-4" /> Delete</button>
              </footer>
            </li>
          );
        })}
      </ul>
      {found.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="gov-btn gov-btn--secondary ocr-cards__more">
          Show more ({found.length - shown} left)
        </button>
      )}

      {zoomed && links[zoomed.record.id] && (
        <dialog ref={dialogRef} className="ocr-qr-dialog" aria-label={`QR code of ${zoomed.name}`} onClose={() => setZoomed(null)}
          onClick={(e) => { if (e.target === e.currentTarget) dialogRef.current?.close(); }}>
          <section>
            <h3>{zoomed.name}</h3>
            <QrImage url={links[zoomed.record.id]} name={zoomed.name} savable />
            <p>Scan with a phone camera to open the certificate.</p>
            <button type="button" onClick={() => dialogRef.current?.close()} className="gov-btn gov-btn--secondary">Close</button>
          </section>
        </dialog>
      )}
    </section>
  );
};
