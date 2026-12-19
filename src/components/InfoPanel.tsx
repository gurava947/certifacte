import React from 'react';
import { AlertTriangle, Database, FileText, LockKeyhole, ShieldCheck } from 'lucide-react';

const infoCards = [
  { icon: Database, title: 'How data is stored', accent: 'gov-section--application' as const, text: 'This prototype stores records locally in your browser using IndexedDB/local storage. Data is not a government record and may be lost if browser storage is cleared.' },
  { icon: LockKeyhole, title: 'Privacy and security', accent: 'gov-section--approver' as const, text: 'Do not enter Aadhaar numbers, OTPs, passwords, bank details, or real sensitive documents. The local demo login is not production authentication.' },
  { icon: FileText, title: 'Safe demo workflow', accent: 'gov-section--demo' as const, text: 'Use fictional names, addresses, IDs, dates, and images. Mark exported files as “DEMO” and never submit them as official records.' },
  { icon: ShieldCheck, title: 'Future production requirements', accent: 'gov-section--meta' as const, text: 'A real service would need an audited backend, role-based access, server-side signatures, QR verification, revocation status, rate limiting, backups, and formal authorization.' }
];

export const InfoPanel: React.FC = () => (
  <section className="management-ui gov-page-shell max-w-5xl space-y-6" aria-labelledby="about-heading">
    <div className="gov-section gov-section--demo">
      <div className="gov-section__body">
        <div className="flex gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-demo)]" />
          <div>
            <h1 id="about-heading" className="text-lg font-bold text-[var(--gov-navy-dark)]">
              Demo / Prototype Notice
            </h1>
            <p className="mt-1 text-sm leading-6 text-[var(--gov-text)]">
              This is an independent certificate editor prototype. It is <strong>not an official Government of Andhra Pradesh or Andhra Pradesh Police website</strong>, does not issue valid certificates, and has no official verification service.
            </p>
            <p className="mt-2 text-sm leading-6 text-[var(--gov-text)]" lang="te">
              ఇది ఒక డెమో సర్టిఫికేట్ ఎడిటర్ మాత్రమే. ఇది ఆంధ్రప్రదేశ్ ప్రభుత్వం లేదా పోలీస్ శాఖ అధికారిక వెబ్‌సైట్ కాదు. ఇక్కడ తయారు చేసే సర్టిఫికేట్‌లు అధికారికంగా చెల్లుబాటు కావు.
            </p>
          </div>
        </div>
      </div>
    </div>

    <div className="grid gap-4 md:grid-cols-2">
      {infoCards.map((card) => (
        <article key={card.title} className={`gov-section ${card.accent}`}>
          <div className="gov-section__body">
            <card.icon className="h-5 w-5 text-[var(--gov-navy)]" />
            <h2 className="mt-3 font-bold text-[var(--gov-navy-dark)]">{card.title}</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--gov-muted)]">{card.text}</p>
          </div>
        </article>
      ))}
    </div>

    <div className="gov-section gov-section--meta">
      <div className="gov-section__body text-sm leading-6 text-[var(--gov-muted)]">
        <h2 className="font-bold text-[var(--gov-navy-dark)]">Contact / Support</h2>
        <p className="mt-1">
          This downloadable prototype does not provide official government support. For official police verification, contact the relevant department through a government-controlled channel that you independently verify.
        </p>
      </div>
    </div>
  </section>
);

export default InfoPanel;