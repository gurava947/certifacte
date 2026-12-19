import React from 'react';
import { AlertTriangle, Database, FileText, LockKeyhole, ShieldCheck } from 'lucide-react';

export const InfoPanel: React.FC = () => (
  <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6" aria-labelledby="about-heading">
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
      <div className="flex gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <h1 id="about-heading" className="text-lg font-bold text-amber-950">Demo / Prototype Notice</h1>
          <p className="mt-1 text-sm leading-6 text-amber-900">This is an independent certificate editor prototype. It is <strong>not an official Government of Andhra Pradesh or Andhra Pradesh Police website</strong>, does not issue valid certificates, and has no official verification service.</p>
          <p className="mt-2 text-sm leading-6 text-amber-900" lang="te">ఇది ఒక డెమో సర్టిఫికేట్ ఎడిటర్ మాత్రమే. ఇది ఆంధ్రప్రదేశ్ ప్రభుత్వం లేదా పోలీస్ శాఖ అధికారిక వెబ్‌సైట్ కాదు. ఇక్కడ తయారు చేసే సర్టిఫికేట్‌లు అధికారికంగా చెల్లుబాటు కావు.</p>
        </div>
      </div>
    </div>

    <div className="grid gap-4 md:grid-cols-2">
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <Database className="h-5 w-5 text-emerald-600" />
        <h2 className="mt-3 font-bold text-slate-900 dark:text-white">How data is stored</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">This prototype stores records locally in your browser using IndexedDB/local storage. Data is not a government record and may be lost if browser storage is cleared.</p>
      </article>
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <LockKeyhole className="h-5 w-5 text-emerald-600" />
        <h2 className="mt-3 font-bold text-slate-900 dark:text-white">Privacy and security</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Do not enter Aadhaar numbers, OTPs, passwords, bank details, or real sensitive documents. The local demo login is not production authentication.</p>
      </article>
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <FileText className="h-5 w-5 text-emerald-600" />
        <h2 className="mt-3 font-bold text-slate-900 dark:text-white">Safe demo workflow</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Use fictional names, addresses, IDs, dates, and images. Mark exported files as “DEMO” and never submit them as official records.</p>
      </article>
      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <ShieldCheck className="h-5 w-5 text-emerald-600" />
        <h2 className="mt-3 font-bold text-slate-900 dark:text-white">Future production requirements</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">A real service would need an audited backend, role-based access, server-side signatures, QR verification, revocation status, rate limiting, backups, and formal authorization.</p>
      </article>
    </div>

    <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-600 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
      <h2 className="font-bold text-slate-900 dark:text-white">Contact / Support</h2>
      <p className="mt-1">This downloadable prototype does not provide official government support. For official police verification, contact the relevant department through a government-controlled channel that you independently verify.</p>
    </div>
  </section>
);

export default InfoPanel;
