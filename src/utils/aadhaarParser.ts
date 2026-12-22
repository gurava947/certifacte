/**
 * Reads the fields of an Aadhaar card (front and/or back) from OCR text.
 * Values are kept exactly as printed (spelling, initials, capitals); only OCR noise
 * around them is trimmed. Telugu lines serve as labels, never as values.
 */

import { OcrWord, englishText, joinReadings, parseAddress, teluguSideNumbers, tidy } from './addressParser';
import type { PinPlaces } from './places';

export type { OcrWord } from './addressParser';
export { addressBox, doorNumberOnly, placeOnly } from './addressParser';

export type Relation = 'S/O' | 'D/O' | 'W/O' | 'H/O' | 'C/O';

export interface AadhaarData {
  name: string;
  /** DD/MM/YYYY, or a bare year when the card prints "Year of Birth". */
  dateOfBirth: string;
  gender: '' | 'Male' | 'Female' | 'Transgender';
  relation: '' | Relation;
  relativeName: string;
  /** The door or house number alone; street and landmark parts of the address are not taken. */
  doorNumber: string;
  village: string;
  /** Most cards do not print it, so it is often typed by hand. */
  panchayati: string;
  mandal: string;
  district: string;
  state: string;
  pinCode: string;
  /** Only the last 4 digits are kept. The full number is never stored. */
  aadhaarLast4: string;
}

export type FieldKey = Exclude<keyof AadhaarData, 'aadhaarLast4'>;
/** OCR confidence 0-100 per field; absent when the field was not read. */
export type FieldConfidence = Partial<Record<FieldKey, number>>;

export const emptyAadhaarData = (): AadhaarData => ({
  name: '', dateOfBirth: '', gender: '', relation: '', relativeName: '', doorNumber: '',
  village: '', panchayati: '', mandal: '', district: '', state: '', pinCode: '', aadhaarLast4: ''
});

/** Printed on every card; a line containing one of these is never the holder's name. */
const NOT_A_NAME = /government|india|unique|identification|authority|aadhaa?r|aadhar|enrol|address|\bmale\b|female|transgender|dob|birth|year|download|issue|help|www|uidai|\bvid\b|father|husband|mera|pehchan|signature|valid|state|district|\bpin\b|\bcode\b|vtc|mandal/i;

const latinPart = (line: string) => tidy(line.replace(/[^A-Za-z .']/g, ' '));

function relationCode(raw: string): Relation {
  const r = raw.replace(/\s/g, '').toUpperCase().replace(/^5/, 'S');
  if (r.startsWith('D')) return 'D/O';
  if (r.startsWith('W')) return 'W/O';
  if (r.startsWith('H')) return 'H/O';
  if (r.startsWith('C')) return 'C/O';
  return 'S/O';
}

function findDob(text: string): string {
  const labelled = text.match(/(?:DOB|D0B|Date\s*of\s*Birth|Birth|పుట్టిన\s*తేదీ|జన్మ\s*తేదీ)[^0-9]{0,15}(\d{2})\s*[/\-.]\s*(\d{2})\s*[/\-.]\s*(\d{4})/i);
  if (labelled) return `${labelled[1]}/${labelled[2]}/${labelled[3]}`;
  const year = text.match(/(?:Year\s*of\s*Birth|YOB|పుట్టిన\s*సంవత్సరం)[^0-9]{0,15}((?:19|20)\d{2})/i);
  if (year) return year[1];
  for (const m of text.matchAll(/(\d{2})[/\-.](\d{2})[/\-.]((?:19|20)\d{2})/g)) {
    const before = text.slice(Math.max(0, m.index! - 25), m.index);
    if (!/issue|download|print|generat/i.test(before)) return `${m[1]}/${m[2]}/${m[3]}`;
  }
  return '';
}

function findGender(text: string): AadhaarData['gender'] {
  if (/\bFEMALE\b|స్త్రీ|మహిళ/i.test(text)) return 'Female';
  if (/\bTRANSGENDER\b/i.test(text)) return 'Transgender';
  if (/\bMALE\b|పురుషుడు|పురుష/i.test(text)) return 'Male';
  return '';
}

function looksLikeName(line: string): boolean {
  const t = latinPart(line);
  const words = t.split(' ').filter((w) => w.replace(/\./g, '').length > 0);
  const letters = line.replace(/[^A-Za-z]/g, '').length;
  if (/[\d:]/.test(line)) return false;
  return words.length >= 1 && words.length <= 6 && letters >= 3 && t.length <= 45 && !NOT_A_NAME.test(line) &&
    // mostly Latin letters: rejects Telugu lines and OCR garbage
    letters >= line.replace(/[\s.]/g, '').length * 0.7;
}

function findName(lines: string[]): string {
  const dobLine = lines.findIndex((l) => /DOB|D0B|Birth|YOB|పుట్టిన|జన్మ/i.test(l));
  if (dobLine > 0) {
    for (let i = dobLine - 1; i >= Math.max(0, dobLine - 3); i--) if (looksLikeName(lines[i])) return latinPart(lines[i]);
  }
  // e-Aadhaar letters print "To" and then the name
  const to = lines.findIndex((l) => /^\s*To\s*[,:]?\s*$/i.test(l));
  if (to >= 0) for (let i = to + 1; i <= to + 2 && i < lines.length; i++) if (looksLikeName(lines[i])) return latinPart(lines[i]);
  return '';
}

const tokensOf = (value: string) => value.toLowerCase().split(/[\s,/.\-]+/).map((t) => t.replace(/[^a-z0-9]/g, '')).filter(Boolean);

function wordConfidence(words: OcrWord[]) {
  const byWord = new Map<string, number>();
  const note = (k: string, c: number) => { if (k) byWord.set(k, Math.max(byWord.get(k) ?? 0, c)); };
  for (const w of words) {
    note(w.text.toLowerCase().replace(/[^a-z0-9]/g, ''), w.confidence);
    for (const t of tokensOf(w.text)) note(t, w.confidence);
  }
  return byWord;
}

/** Lowest word confidence among the words of each value. */
function confidenceFor(out: AadhaarData, words: OcrWord[]): FieldConfidence {
  const byWord = wordConfidence(words);
  const conf: FieldConfidence = {};
  (Object.keys(out) as (keyof AadhaarData)[]).forEach((key) => {
    if (key === 'aadhaarLast4' || !out[key]) return;
    const scores = tokensOf(String(out[key])).map((t) => byWord.get(t)).filter((v): v is number => v !== undefined);
    conf[key] = scores.length ? Math.round(Math.min(...scores)) : 60;
  });
  return conf;
}

/** How clearly a value was read: its least clear word. A word that both readings show is clear. */
function clearnessOf(words: OcrWord[], other: OcrWord[] = []) {
  const byWord = wordConfidence(words), again = wordConfidence(other);
  return (value: string) => {
    const scores = tokensOf(value).map((t) => (again.has(t) && byWord.has(t) ? Math.max(byWord.get(t)!, again.get(t)!, 85) : byWord.get(t))).filter((v): v is number => v !== undefined);
    return scores.length ? Math.min(...scores) : words.length ? 60 : 100;
  };
}

/** One photo as read by OCR. */
export interface CardReading {
  text: string;
  /** How well the whole page read, 0-100. */
  confidence?: number;
  words: OcrWord[];
  /** The address part read again, enlarged and in English only. */
  closeUp?: OcrWord[];
}

/** Reads one card from its photos. `places` is what India Post lists for the PIN code, when known. */
export function readCard(photos: CardReading[], places: PinPlaces | null = null): AadhaarData & { confidence: FieldConfidence } {
  const text = photos.map((p) => p.text).join('\n').replace(/\r/g, '').replace(/[‘’`]/g, "'");
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const noVid = text.replace(/\bVID\s*[:.]?\s*[\d\s]{16,24}/gi, '');
  const num = noVid.match(/X{4}\s?X{4}\s?(\d{4})\b/i) || noVid.match(/\b\d{4}\s\d{4}\s(\d{4})\b/) || noVid.match(/\b\d{8}(\d{4})\b/);

  // Only one side of a card has the address.
  const addresses = photos.map(({ text: raw, words, closeUp, confidence: page = 100 }) => {
    const whole = parseAddress(words.some((w) => w.line !== undefined) ? englishText(words) : raw, places, clearnessOf(words, closeUp));
    const close = closeUp?.length ? parseAddress(englishText(closeUp), places, clearnessOf(closeUp, words)) : null;
    const joined = joinReadings(whole, close, teluguSideNumbers(words), places);
    // On a page that hardly read, pieces of words look like names: keep only what a list confirms.
    if (page < 55 && !close) Object.assign(joined, { doorNumber: '', village: '', panchayati: '', mandal: '' });
    return joined;
  });
  const filled = (a: (typeof addresses)[number]) => [a.relativeName, a.doorNumber, a.village, a.mandal, a.district, a.state, a.pinCode].filter(Boolean).length;
  const { unsure, sure, relation, ...fields } = addresses.reduce((best, a) => (filled(a) > filled(best) ? a : best));

  const out: AadhaarData = {
    ...emptyAadhaarData(),
    ...fields,
    relation: relation ? relationCode(relation) : '',
    name: findName(lines),
    dateOfBirth: findDob(text),
    gender: findGender(text),
    aadhaarLast4: num?.[1] || ''
  };
  const confidence = confidenceFor(out, photos.flatMap((p) => [...p.words, ...(p.closeUp || [])]));
  // Two readings that agree are green. A value that had to be worked out is shown as "check this", however sharp the print was.
  for (const key of sure) if (out[key]) confidence[key] = Math.max(confidence[key] ?? 0, 85);
  for (const key of unsure) if (out[key]) confidence[key] = Math.min(confidence[key] ?? 60, 65);
  return { ...out, confidence };
}

/** The same for plain text. */
export const parseAadhaarOcrText = (ocrText: string) => readCard([{ text: ocrText, words: [] }]);

/** How much of the card was read; used to pick the best of several OCR passes. */
export function readScore(d: AadhaarData): number {
  return (['name', 'dateOfBirth', 'gender', 'relativeName', 'village', 'mandal', 'district', 'state', 'pinCode'] as const)
    .filter((k) => d[k]).length + (d.aadhaarLast4 ? 1 : 0);
}

/** True when enough was read to be worth filling the form. */
export const hasUsefulData = (d: AadhaarData) => Boolean(d.name || d.dateOfBirth || d.village || d.district || d.pinCode);
