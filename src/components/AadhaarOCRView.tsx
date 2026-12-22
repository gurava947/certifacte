import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, ExternalLink, Eye, FileText, IdCard, Loader2, Minus, Plus, RotateCcw, RotateCw, Upload, X } from 'lucide-react';
import { CertificateRecord } from '../types';
import {
  AadhaarData,
  FieldConfidence,
  FieldKey,
  OcrWord,
  emptyAadhaarData,
  hasUsefulData,
  CardReading,
  addressBox,
  readCard,
  readScore
} from '../utils/aadhaarParser';
import { placesForPin } from '../utils/places';
import { ageFromDob, applyAadhaarToRecord, newScanRecord } from '../utils/certificateAutoPopulate';
import { OcrDetails } from '../db/ocrDetails';
import { CertificateDocument } from './CertificateDocument';

interface AadhaarOCRViewProps {
  /** The certificate being edited. OCR values are written on top of it. */
  baseRecord: CertificateRecord;
  /** Called with the filled record after every OCR run and every edit. */
  onChange: (record: CertificateRecord) => void;
  /** Opens the full form; with a field id, scrolls to and focuses that input. */
  onOpenForm: (fieldId?: string) => void;
  onOpenPreview: () => void;
  /** True when baseRecord is already in the saved list, so a scan must not overwrite it. */
  baseIsSaved: boolean;
  /** Saves the filled certificate and its card, then opens the Cards page. */
  onSaveCard: (record: CertificateRecord, details: OcrDetails) => Promise<void>;
}

type Lang = 'eng+tel' | 'eng';
type Rotation = 0 | 90 | 180 | 270;

const FIELDS: { key: FieldKey; label: string; formId?: string; placeholder?: string; wide?: boolean }[] = [
  { key: 'name', label: 'Name (as on card)', formId: 'form-common-name', wide: true },
  { key: 'dateOfBirth', label: 'Date of Birth', formId: 'form-common-age', placeholder: 'DD/MM/YYYY' },
  { key: 'gender', label: 'Gender', formId: 'form-kinship-key' },
  { key: 'relation', label: 'Relation', formId: 'form-kinship-key' },
  { key: 'relativeName', label: 'Father / Husband / Guardian', formId: 'form-appr-father' },
  { key: 'doorNumber', label: 'Door No.', formId: 'form-appr-door' },
  { key: 'village', label: 'Village / Town', formId: 'form-common-village' },
  { key: 'panchayati', label: 'Panchayati', placeholder: 'Type it if the card does not have it' },
  { key: 'mandal', label: 'Mandal', formId: 'form-appr-mandal' },
  { key: 'district', label: 'District', formId: 'form-common-district' },
  { key: 'pinCode', label: 'PIN Code' },
  { key: 'state', label: 'State (certificate only)', formId: 'form-common-state' }
];

const SELECTS: Partial<Record<FieldKey, { value: string; label: string }[]>> = {
  gender: [
    { value: '', label: 'Not read' },
    { value: 'Male', label: 'Male' },
    { value: 'Female', label: 'Female' },
    { value: 'Transgender', label: 'Transgender' }
  ],
  relation: [
    { value: '', label: 'Not read' },
    { value: 'S/O', label: 'S/O (Son of)' },
    { value: 'D/O', label: 'D/O (Daughter of)' },
    { value: 'W/O', label: 'W/O (Wife of)' },
    { value: 'H/O', label: 'H/O (Husband of)' },
    { value: 'C/O', label: 'C/O (Care of)' }
  ]
};

// ---------- image preparation ----------

/** Phone photos carry their rotation in EXIF; createImageBitmap applies it. */
const loadBitmap = (file: File) => createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);

/** Scales the long side to ~2000 px, greys and raises contrast; optionally rotates and evens out shadows. */
function prepare(bitmap: ImageBitmap, rotate: Rotation, evenLight: boolean): HTMLCanvasElement {
  const scale = Math.min(3, 2000 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const sideways = rotate === 90 || rotate === 270;
  const canvas = document.createElement('canvas');
  canvas.width = sideways ? h : w;
  canvas.height = sideways ? w : h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.filter = evenLight ? 'grayscale(1)' : 'grayscale(1) contrast(1.35)';
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotate * Math.PI) / 180);
  ctx.drawImage(bitmap, -w / 2, -h / 2, w, h);
  if (evenLight) removeShadows(canvas, ctx);
  return canvas;
}

/** Divides the photo by its own blurred background, so shaded and bright parts of the card look the same. */
function removeShadows(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const { width, height } = canvas;
  const small = document.createElement('canvas');
  small.width = Math.ceil(width / 24);
  small.height = Math.ceil(height / 24);
  const sctx = small.getContext('2d', { willReadFrequently: true })!;
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(canvas, 0, 0, small.width, small.height);
  const tones = [...sctx.getImageData(0, 0, small.width, small.height).data].filter((_, i) => i % 4 === 0).sort((a, b) => a - b);
  // Keeps the dark table around the card dark; dividing it would only turn noise into marks.
  const darkest = Math.max(1, tones[Math.floor(tones.length * 0.9)] * 0.5);
  const back = document.createElement('canvas');
  back.width = width;
  back.height = height;
  const bctx = back.getContext('2d', { willReadFrequently: true })!;
  bctx.imageSmoothingQuality = 'high';
  bctx.drawImage(small, 0, 0, width, height);
  const img = ctx.getImageData(0, 0, width, height), d = img.data, b = bctx.getImageData(0, 0, width, height).data;
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = ((d[i] / Math.max(b[i], darkest) - 0.4) * 255) / 0.6;
  ctx.putImageData(img, 0, 0);
}

/**
 * Starts the OCR engine for one language choice. Assets are self-hosted under
 * /tesseract, so OCR works even when the default jsdelivr CDN is unreachable.
 */
async function startEngine(lang: Lang, onProgress: (percent: number) => void) {
  const { createWorker } = await import('tesseract.js');
  const base = `${window.location.origin}/tesseract`;
  return createWorker(lang, 1, {
    // Load the worker straight from our own origin. The default wraps it in a blob:
    // URL, which the site's Content-Security-Policy (script-src 'self') blocks.
    workerPath: `${base}/worker.min.js`,
    workerBlobURL: false,
    // A folder, not a file: tesseract.js then picks the fastest build this device
    // supports (relaxed SIMD, SIMD, or plain), which is about 3x quicker than plain.
    corePath: base,
    langPath: `${base}/lang`,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100));
    }
  });
}

function wordsOf(data: any): OcrWord[] {
  const out: OcrWord[] = [];
  let line = 0;
  for (const b of data?.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) {
    line++;
    for (const w of l.words || []) out.push({ text: w.text, confidence: w.confidence, line, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1 });
  }
  return out;
}

/** The part of the photo with the English address, straightened and enlarged from the full-size photo. */
function addressPart(bitmap: ImageBitmap, rotate: Rotation, tilt: number, words: OcrWord[]): HTMLCanvasElement | null {
  const scale = Math.min(3, 2000 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
  const sideways = rotate === 90 || rotate === 270;
  const pageW = sideways ? h : w, pageH = sideways ? w : h;
  const box = addressBox(words, pageW, pageH);
  if (!box) return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(box.width * box.scale);
  canvas.height = Math.round(box.height * box.scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(box.scale, box.scale);
  ctx.translate(pageW / 2 - box.x, pageH / 2 - box.y);
  ctx.rotate(tilt + (rotate * Math.PI) / 180);
  ctx.filter = 'grayscale(1) contrast(1.35)';
  ctx.drawImage(bitmap, -w / 2, -h / 2, w, h);
  return canvas;
}

// ---------- zoomable card viewer ----------

const clampZoom = (z: number) => Math.min(6, Math.max(1, +z.toFixed(2)));

/** Card photo with zoom (wheel, pinch, + and −, slider, double-click or double-tap), drag to pan, and rotate. */
const CardViewer: React.FC<{ images: string[] }> = ({ images }) => {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [turn, setTurn] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(1); // live zoom for the native wheel listener and the pinch maths
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const gesture = useRef({ moved: false, lastTap: 0, type: 'mouse' });

  const zoomTo = (z: number) => {
    const next = clampZoom(z);
    zoomRef.current = next;
    setZoom(next);
    if (next === 1) setPan({ x: 0, y: 0 });
  };
  const toggleZoom = () => zoomTo(zoomRef.current >= 3 ? 1 : zoomRef.current * 2);
  const reset = () => { zoomTo(1); setTurn(0); };
  useEffect(reset, [index, images]);
  useEffect(() => { if (index >= images.length) setIndex(0); }, [images, index]);

  // React adds wheel listeners as passive, so the page would scroll while zooming. A native listener can block that.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomTo(zoomRef.current * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [images.length]);

  const spread = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };
  const startDrag = (x: number, y: number) => { drag.current = { x, y, px: pan.x, py: pan.y }; };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!pointers.current.size) gesture.current.moved = false;
    gesture.current.type = e.pointerType;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      pinch.current = { dist: spread(), zoom: zoomRef.current };
      drag.current = null;
      gesture.current.moved = true;
    } else if (pointers.current.size === 1) startDrag(e.clientX, e.clientY);
    setDragging(true);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size >= 2) {
      zoomTo(pinch.current.zoom * (spread() / pinch.current.dist));
    } else if (drag.current) {
      const dx = e.clientX - drag.current.x;
      const dy = e.clientY - drag.current.y;
      if (Math.abs(dx) + Math.abs(dy) > 8) gesture.current.moved = true;
      if (zoomRef.current > 1) setPan({ x: drag.current.px + dx, y: drag.current.py + dy });
    }
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 1) {
      const [p] = [...pointers.current.values()];
      startDrag(p.x, p.y);
    }
    if (pointers.current.size) return;
    drag.current = null;
    setDragging(false);
    // Touch screens fire no reliable dblclick: two quick taps zoom in, or back out from 300% and above.
    if (e.type === 'pointerup' && e.pointerType !== 'mouse' && !gesture.current.moved) {
      const now = Date.now();
      if (now - gesture.current.lastTap < 300) {
        toggleZoom();
        gesture.current.lastTap = 0;
      } else gesture.current.lastTap = now;
    }
  };

  if (!images.length) return null;
  const shown = Math.min(index, images.length - 1);

  return (
    <div className="space-y-2">
      {images.length > 1 && (
        <div className="flex gap-1 text-xs font-semibold">
          {images.map((_, i) => (
            <button key={i} type="button" onClick={() => setIndex(i)}
              className={`px-3 py-1.5 rounded border ${i === shown ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-300'}`}>
              Photo {i + 1}
            </button>
          ))}
        </div>
      )}
      <div
        ref={boxRef}
        data-testid="card-viewer"
        className="relative h-64 sm:h-80 lg:h-104 overflow-hidden rounded-lg border border-slate-300 bg-slate-900 select-none"
        style={{ touchAction: 'none', cursor: zoom > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={() => { if (gesture.current.type === 'mouse') toggleZoom(); }}
      >
        <img
          src={images[shown]}
          alt={`Uploaded card photo ${shown + 1}`}
          draggable={false}
          className="absolute inset-0 m-auto max-h-full max-w-full object-contain pointer-events-none"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${turn}deg)`, transition: dragging ? 'none' : 'transform .12s' }}
        />
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => zoomTo(zoomRef.current / 1.25)} className="gov-btn px-2!" aria-label="Zoom out"><Minus className="w-4 h-4" /></button>
        <input type="range" min={1} max={6} step={0.1} value={zoom} onChange={(e) => zoomTo(+e.target.value)} className="flex-1 min-w-0" aria-label="Zoom" />
        <button type="button" onClick={() => zoomTo(zoomRef.current * 1.25)} className="gov-btn px-2!" aria-label="Zoom in"><Plus className="w-4 h-4" /></button>
        <span data-testid="zoom-level" className="text-xs w-10 text-right tabular-nums text-slate-600">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setTurn((t) => (t + 90) % 360)} className="gov-btn px-2!" aria-label="Rotate"><RotateCw className="w-4 h-4" /></button>
        <button type="button" onClick={reset} className="gov-btn px-2!" aria-label="Reset view"><RotateCcw className="w-4 h-4" /></button>
      </div>
      <p className="text-[11px] text-slate-500">
        Zoom with the mouse wheel, a two-finger pinch, + and −, or the slider. Drag to move. Double-click or double-tap to zoom in.
      </p>
    </div>
  );
};

// ---------- page ----------

export const AadhaarOCRView: React.FC<AadhaarOCRViewProps> = ({ baseRecord, onChange, onOpenForm, onOpenPreview, baseIsSaved, onSaveCard }) => {
  const [lang, setLang] = useState<Lang>('eng+tel');
  const [status, setStatus] = useState<'idle' | 'reading' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [data, setData] = useState<AadhaarData>(emptyAadhaarData);
  const [confidence, setConfidence] = useState<FieldConfidence>({});
  const [edited, setEdited] = useState<Set<FieldKey>>(new Set());
  const [images, setImages] = useState<string[]>([]);
  // The record as it was before the first scan, so one card's values never leak into the next.
  const startRef = useRef<CertificateRecord>(baseRecord);
  const scanRef = useRef<CertificateRecord>(baseRecord);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [record, setRecord] = useState<CertificateRecord>(baseRecord);

  useEffect(() => () => images.forEach((u) => URL.revokeObjectURL(u)), [images]);

  // The engine starts loading when this page opens and is reused for every card,
  // so the download is usually finished by the time a photo has been chosen.
  const engineRef = useRef<{ lang: Lang; worker: ReturnType<typeof startEngine> } | null>(null);
  const stopEngine = () => {
    engineRef.current?.worker.then((w) => w.terminate()).catch(() => {});
    engineRef.current = null;
  };
  const getEngine = () => {
    if (engineRef.current?.lang !== lang) {
      stopEngine();
      const worker = startEngine(lang, setProgress);
      engineRef.current = { lang, worker };
      // A failed start is reported when a photo is read; forget it so the next try starts fresh.
      worker.catch(() => { if (engineRef.current?.worker === worker) engineRef.current = null; });
    }
    return engineRef.current!.worker;
  };
  useEffect(() => { void getEngine().catch(() => {}); }, [lang]);
  useEffect(() => stopEngine, []);

  const apply = (next: AadhaarData) => {
    setData(next);
    const filled = applyAadhaarToRecord(scanRef.current, next);
    setRecord(filled);
    onChange(filled);
  };

  const readFiles = async (list: FileList | null) => {
    const files = Array.from(list || []).filter((f) => f.type.startsWith('image/')).slice(0, 2);
    if (!files.length) return;
    setImages(files.map((f) => URL.createObjectURL(f)));
    if (status === 'idle') {
      startRef.current = baseRecord;
      scanRef.current = newScanRecord(baseRecord, baseIsSaved);
    }
    setStatus('reading');
    setProgress(0);
    setEdited(new Set());
    setMessage('Loading OCR engine… (the first time takes longer)');

    try {
      const worker = await getEngine();
      const photos: CardReading[] = [];
      for (const [fi, file] of files.entries()) {
        const bitmap = await loadBitmap(file);
        let best = { score: -1, confidence: 0, complete: false, photo: { text: '', words: [] } as CardReading };
        let tries = 0;
        const read = async (rotate: Rotation, evenLight: boolean) => {
          tries++;
          setProgress(0);
          setMessage(`Reading photo ${fi + 1} of ${files.length}${tries > 1 ? ` (try ${tries}: ${evenLight ? 'shadows removed' : `turned ${rotate}°`})` : ''}…`);
          const res = await worker.recognize(prepare(bitmap, rotate, evenLight), { rotateAuto: true }, { blocks: true, text: true });
          const confidence = res.data.confidence || 0;
          const photo: CardReading = { text: res.data.text, words: wordsOf(res.data), confidence };
          // The address is read a second time on its own, larger and in English only. Telugu and English
          // together confuse some letters with digits ("B" and "8"), and two readings can be compared.
          const part = confidence >= 45 ? addressPart(bitmap, rotate, res.data.rotateRadians || 0, photo.words) : null;
          if (part) {
            setProgress(0);
            setMessage(`Checking the address on photo ${fi + 1} of ${files.length}…`);
            try {
              await worker.reinitialize('eng');
              photo.closeUp = wordsOf((await worker.recognize(part, {}, { blocks: true, text: true })).data);
            } finally {
              await worker.reinitialize(lang);
            }
          }
          const fields = readCard([photo]);
          const score = readScore(fields) * 100 + confidence;
          // The front of a card holds only these three, so do not keep retrying for more.
          const complete = part ? Boolean(fields.village && fields.district && fields.state) : readScore(fields) >= 4 || Boolean(fields.name && fields.dateOfBirth && fields.gender);
          if (score > best.score) best = { score, confidence, complete, photo };
        };
        // Plain photo first. Text that reads poorly usually means the photo is sideways,
        // so rotations run only then; a copy without shadows is the last resort.
        await read(0, false);
        if (best.confidence < 60) {
          for (const turn of [90, 270, 180] as const) {
            if (best.complete) break;
            await read(turn, false);
          }
        }
        if (!best.complete) await read(0, true);
        bitmap.close();
        photos.push(best.photo);
      }
      // The PIN code tells which villages and mandals are possible.
      const places = await placesForPin(readCard(photos).pinCode);
      const { confidence: conf, ...parsed } = readCard(photos, places);
      if (!hasUsefulData(parsed)) {
        setStatus('error');
        setMessage('Could not read the card. Use a sharp, well-lit photo taken straight on, without glare.');
        return;
      }
      setConfidence(conf);
      apply(parsed);
      setStatus('done');
      setMessage('');
    } catch (err) {
      console.error('Aadhaar OCR failed', err);
      stopEngine();
      setStatus('error');
      const reason = err instanceof Error ? err.message : String(err || 'OCR engine file did not load');
      setMessage(
        /network|fetch|load/i.test(reason)
          ? `OCR files could not be downloaded. Check the internet connection and try again. (${reason})`
          : `OCR failed: ${reason}`
      );
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const edit = (key: FieldKey, value: string) => {
    setEdited((s) => new Set(s).add(key));
    apply({ ...data, [key]: value } as AadhaarData);
  };

  const reset = () => {
    setStatus('idle');
    setData(emptyAadhaarData());
    setConfidence({});
    setEdited(new Set());
    setImages([]);
    setRecord(startRef.current);
    onChange(startRef.current);
  };

  const saveCard = async () => {
    setSaving(true);
    try {
      await onSaveCard(record, { dateOfBirth: data.dateOfBirth, gender: data.gender, pinCode: data.pinCode, panchayati: data.panchayati });
    } finally {
      setSaving(false);
    }
  };

  /** Left border colour: green read clearly, amber needs a check, red not read, blue edited by hand. */
  const tone = (key: FieldKey) => {
    if (edited.has(key)) return 'border-l-4 !border-l-sky-500';
    if (!data[key]) return 'border-l-4 !border-l-rose-400 !bg-rose-50';
    return (confidence[key] ?? 60) >= 80 ? 'border-l-4 !border-l-emerald-500' : 'border-l-4 !border-l-amber-400 !bg-amber-50';
  };

  const age = ageFromDob(data.dateOfBirth);
  const unsure = FIELDS.filter((f) => !edited.has(f.key) && (!data[f.key] || (confidence[f.key] ?? 60) < 80)).length;

  return (
    <div className="gov-page-shell max-w-7xl space-y-5">
      <div className="gov-section gov-section--applicant">
        <div className="gov-section__head">
          <Camera className="w-5 h-5" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">Aadhaar OCR</h3>
            <p className="text-xs text-slate-500">Upload the front, or front and back, of the card. All details fill the certificate automatically.</p>
          </div>
        </div>

        <div className="gov-section__body space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={status === 'reading'}
              className="gov-btn gov-btn--primary justify-center w-full sm:w-auto">
              {status === 'reading' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {status === 'reading' ? 'Reading…' : status === 'done' ? 'Scan another card' : 'Upload card photo (1 or 2)'}
            </button>
            <div className="flex rounded-md border border-slate-300 overflow-hidden text-xs font-semibold w-full sm:w-auto">
              {(['eng+tel', 'eng'] as Lang[]).map((l) => (
                <button key={l} type="button" onClick={() => setLang(l)} disabled={status === 'reading'}
                  className={`flex-1 px-3 py-2 whitespace-nowrap ${lang === l ? 'bg-slate-800 text-white' : 'bg-white text-slate-700'}`}>
                  {l === 'eng+tel' ? 'English + తెలుగు' : 'English only'}
                </button>
              ))}
            </div>
            {(status === 'done' || status === 'error') && (
              <button type="button" onClick={reset} className="gov-btn justify-center w-full sm:w-auto sm:ml-auto">
                <X className="w-4 h-4" /> Clear
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => readFiles(e.target.files)} />
          </div>

          {status === 'reading' && (
            <div>
              <div className="h-2 w-full bg-slate-200 rounded">
                <div className="h-2 bg-[var(--gov-green)] rounded transition-all" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-xs text-slate-600 mt-1">{message} {progress > 0 && `${progress}%`}</p>
            </div>
          )}
          {status === 'error' && (
            <p className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded p-3">
              <X className="w-4 h-4 mt-0.5 shrink-0" /> {message}
            </p>
          )}
          <p className="text-[11px] text-slate-500">
            The photo is read on this device and is not uploaded or saved. It is never placed on the certificate. Only the last 4
            digits of the Aadhaar number are shown, and the number is never saved or added to the certificate.
          </p>
        </div>
      </div>

      {images.length > 0 && status !== 'idle' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="gov-section lg:sticky lg:top-4">
            <div className="gov-section__head">
              <Eye className="w-5 h-5" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">Card photo</h3>
                <p className="text-xs text-slate-500">Zoom in to check each detail</p>
              </div>
            </div>
            <div className="gov-section__body">
              <CardViewer images={images} />
            </div>
          </div>

          {status === 'done' && (
            <div className="gov-section gov-section--approver">
              <div className="gov-section__head">
                <CheckCircle2 className="w-5 h-5" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Details read from the card</h3>
                  <p className="text-xs text-slate-500">
                    {unsure ? `${unsure} field(s) need a check (amber or red).` : 'All fields read clearly.'} The certificate updates as you type.
                  </p>
                </div>
              </div>
              <div className="gov-section__body space-y-3">
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600">
                  <span><span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-1" />Read clearly</span>
                  <span><span className="inline-block w-2 h-2 rounded-full bg-amber-400 mr-1" />Check</span>
                  <span><span className="inline-block w-2 h-2 rounded-full bg-rose-400 mr-1" />Not read</span>
                  <span><span className="inline-block w-2 h-2 rounded-full bg-sky-500 mr-1" />Edited</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {FIELDS.map((f) => (
                    <div key={f.key} className={f.wide ? 'sm:col-span-2' : ''}>
                      <div className="flex items-center justify-between mb-1 gap-2">
                        <label htmlFor={`ocr-${f.key}`} className="text-xs font-semibold text-slate-700">
                          {f.label}
                          {f.key === 'dateOfBirth' && age && <span className="font-normal text-slate-500"> (age {age})</span>}
                        </label>
                        {f.formId && (
                          <button type="button" onClick={() => onOpenForm(f.formId)} title="Open this field in the full form"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline whitespace-nowrap">
                            Form <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {SELECTS[f.key] ? (
                        <select id={`ocr-${f.key}`} value={data[f.key]} onChange={(e) => edit(f.key, e.target.value)}
                          className={`w-full px-3 py-2 text-sm gov-input ${tone(f.key)}`}>
                          {SELECTS[f.key]!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      ) : (
                        <input id={`ocr-${f.key}`} type="text" value={data[f.key]} placeholder={f.placeholder || 'Not read'}
                          onChange={(e) => edit(f.key, e.target.value)}
                          className={`w-full px-3 py-2 text-sm gov-input ${tone(f.key)}`} />
                      )}
                    </div>
                  ))}
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-1">Aadhaar No.</span>
                    <span className="block px-3 py-2 text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded">
                      {data.aadhaarLast4 ? `XXXX XXXX ${data.aadhaarLast4}` : 'Not read'}
                    </span>
                  </div>
                </div>
                <div className="pt-2">
                  <button type="button" onClick={() => void saveCard()} disabled={saving} className="gov-btn gov-btn--primary justify-center w-full text-sm! py-2.5!">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <IdCard className="w-4 h-4" />} {saving ? 'Saving card…' : 'Save card'}
                  </button>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Saves the card with its certificate, link and QR. Anyone who has the link can see the certificate.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button type="button" onClick={() => onOpenForm()} className="gov-btn gov-btn--secondary justify-center flex-1">
                    <FileText className="w-4 h-4" /> Open full form
                  </button>
                  <button type="button" onClick={onOpenPreview} className="gov-btn gov-btn--secondary justify-center flex-1">
                    <Eye className="w-4 h-4" /> Preview &amp; download
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {status === 'done' && (
        <div className="gov-section">
          <div className="gov-section__head">
            <FileText className="w-5 h-5" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Generated certificate</h3>
              <p className="text-xs text-slate-500">Live preview of the filled certificate</p>
            </div>
          </div>
          <div className="gov-section__body p-2! max-w-4xl mx-auto overflow-x-auto">
            <CertificateDocument renderMode="Preview" record={record} />
          </div>
        </div>
      )}
    </div>
  );
};
