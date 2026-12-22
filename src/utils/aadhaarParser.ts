/**
 * Reads the fields of an Aadhaar card (front and/or back) from OCR text.
 * Values are kept exactly as printed (spelling, initials, capitals); only OCR noise
 * around them is trimmed. Telugu lines serve as labels, never as values.
 */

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

export interface OcrWord {
  text: string;
  confidence: number;
}

export const emptyAadhaarData = (): AadhaarData => ({
  name: '', dateOfBirth: '', gender: '', relation: '', relativeName: '', doorNumber: '',
  village: '', panchayati: '', mandal: '', district: '', state: '', pinCode: '', aadhaarLast4: ''
});

export const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Puducherry'
];

/** Printed on every card; a line containing one of these is never the holder's name. */
const NOT_A_NAME = /government|india|unique|identification|authority|aadhaa?r|aadhar|enrol|address|\bmale\b|female|transgender|dob|birth|year|download|issue|help|www|uidai|\bvid\b|father|husband|mera|pehchan|signature|valid|state|district|\bpin\b|\bcode\b|vtc|mandal/i;

/** Trims OCR debris around a value without touching the value itself. */
const tidy = (s = '') => s.replace(/\s+/g, ' ').replace(/^[\s,.;:\-_'"|]+|[\s,;:\-_'"|]+$/g, '').trim();
const latinPart = (line: string) => tidy(line.replace(/[^A-Za-z .']/g, ' '));

// "S/O", "S/0", "5/O", "S|O", "S\O", "Son of" and the same for D, W, H, C
const RELATION_RE = /(?:^|[\s,(])((?:[SDWHC5]\s*[/\\|lI1]\s*[O0o])|Son\s+of|Daughter\s+of|Wife\s+of|Husband\s+of|Care\s+of)\b\s*[:.\-]?\s*/i;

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

const LABELS: [RegExp, 'village' | 'panchayati' | 'mandal' | 'district' | 'state' | 'post' | 'pin'][] = [
  [/^(?:VTC|Village|Vill|Town|City)\s*[:.\-]\s*(.+)$/i, 'village'],
  [/^(?:Grama?\s*)?(?:Panchayat(?:h|i|hi)?|G\.?\s?P)\s*[:.\-]\s*(.+)$/i, 'panchayati'],
  [/^(?:Sub\s*District|Mandal|Mdl|Tehsil|Taluka?|Tq)\s*[:.\-]\s*(.+)$/i, 'mandal'],
  [/^(?:District|Dist|Dt)\s*[:.\-]\s*(.+)$/i, 'district'],
  [/^State\s*[:.\-]\s*(.+)$/i, 'state'],
  [/^(?:PO|P\.O|Post\s*Office|Post)\s*[:.\-]\s*(.+)$/i, 'post'],
  [/^(?:PIN|Pin\s*Code|Pincode)\s*[:.\-]?\s*(.+)$/i, 'pin']
];
const MANDAL_SUFFIX = /^(.+?)\s*(?:Mandal(?:am)?|Mdl|\(M\)|Tehsil|Taluka?|Tq)\.?$/i;
const DISTRICT_SUFFIX = /^(.+?)\s*(?:Dist(?:rict)?|Dt|\(D\))\.?$/i;
const VILLAGE_SUFFIX = /^(.+?)\s*\(V\)\.?$/i;
const PANCHAYATI_SUFFIX = /^(.+?)\s*(?:(?:Grama?\s*)?Panchayat(?:h|i|hi)?|\(\s*G\.?\s?P\.?\s*\))\.?$/i;
const DOOR = /^(?:D\.?\s?No|H\.?\s?No|Door\s*No|House\s*No|Plot\s*No|Flat\s*No|#)\s*[:.\-]?\s*(.+)$/i;
const MAIN_DOOR = /^(?:D\.?\s?No|H\.?\s?No|Door|House)/i;
const STREET = /\b(?:Road|Rd|Street|St|Nagar|Colony|Lane|Cross|Main|Near|Opp|Opposite|Behind|Layout|Apartments?|Apts?|Block|Floor|Ward|Bazar|Bazaar|Circle|Junction|Temple|School)\b/i;

/** A part of an address that is a door number: labelled, or "1-23", "1-23 Main Street", "45". "5 Ward" is not. */
const isDoorPart = (part: string) => DOOR.test(part) || /^\d+[A-Za-z]?(?:\s?[-/]|$)/.test(part);

/** "D.No. 1-23/A Main Street" gives "1-23/A"; empty when the part has no door number. */
function doorNumberIn(part: string): string {
  if (!isDoorPart(part)) return '';
  const value = part.replace(DOOR, '$1');
  const found =
    value.match(/^\d+[A-Za-z]?(?:\s?[-/]\s?(?:\d+[A-Za-z]?|[A-Za-z]{1,2}))*(?![A-Za-z0-9]|\s?[-/]\s?\w)/) ||
    // OCR sometimes glues the street on: "1-23Main"
    value.match(/^\d+(?:[-/]\d+)+/) ||
    // "D.No B-12 Main Road"
    value.match(/\b[A-Za-z]{0,2}-?\d+[A-Za-z]?(?:[-/][A-Za-z0-9]+)*/);
  return found?.[0].replace(/\s/g, '') || '';
}

/**
 * What belongs in the "Door / House Number" field. Street, landmark and other address text
 * is dropped; a value that is only a door number, such as "D.No.6-84", is left as typed.
 */
export function doorNumberOnly(text = ''): string {
  const parts = text.split(/[,;\n]/).map(tidy).filter(Boolean);
  const numbers = parts.map(doorNumberIn);
  const main = parts.findIndex((p, i) => numbers[i] && MAIN_DOOR.test(p));
  const number = main >= 0 ? numbers[main] : numbers.find(Boolean) || '';
  if (!number) return parts.length > 1 || STREET.test(text) ? '' : text;
  const isAlone = parts.length === 1 && parts[0].replace(DOOR, '$1').replace(/\s/g, '') === number;
  return isAlone ? text : number;
}

function stateIn(part: string): string {
  const p = part.toLowerCase().replace(/\s+/g, ' ');
  return STATES.find((s) => p.includes(s.toLowerCase())) || '';
}

function parseAddress(text: string, out: AadhaarData) {
  // English label first: the Telugu copy loses the names once non-Latin text is dropped.
  // e-Aadhaar letters have no label, so fall back to the first relation, VTC or door line.
  let start = text.search(/Address/i);
  if (start < 0) start = text.search(new RegExp(RELATION_RE.source + '|VTC\\s*:|D\\.?\\s?No', 'i'));
  if (start < 0) return;
  let addr = text.slice(start).replace(/^Address\s*[:.\-]?\s*/i, '');
  // stop at the Aadhaar/VID number or the "mera aadhaar" footer
  addr = addr.split(/\n\s*(?:\d{4}\s?\d{4}\s?\d{4}\b|VID\b|X{4}|Aadhaa?r\b|www|help@|1947|Issue|Download|DOB|D0B|Date\s*of\s*Birth|Year\s*of\s*Birth|Male\b|Female\b|Transgender)/i)[0];
  const lines = addr.split('\n').map((l) => l.replace(/[^\x20-\x7E]/g, ' ').trim()).filter((l) => /[A-Za-z0-9]/.test(l));
  addr = lines.join(', ');

  const pin = addr.match(/(?:PIN\s*Code\s*[:.\-]?\s*)?\b(\d{3})\s?(\d{3})\b(?!\s?\d)/i);
  if (pin) {
    out.pinCode = pin[1] + pin[2];
    addr = addr.slice(0, pin.index) + addr.slice(pin.index! + pin[0].length);
  }

  let parts = addr.split(/[,;]/).map(tidy).filter(Boolean);
  const rest: string[] = [];
  let post = '';

  for (let i = 0; i < parts.length; i++) {
    let p = parts[i];
    const rel = p.match(RELATION_RE);
    if (rel && !out.relation) {
      out.relation = relationCode(rel[1]);
      let who = tidy(p.slice(rel.index! + rel[0].length));
      // "S/O," with the name on the next part
      if (!who && parts[i + 1] && !LABELS.some(([re]) => re.test(parts[i + 1]))) who = tidy(parts[++i]);
      out.relativeName = latinPart(who);
      continue;
    }
    const label = LABELS.find(([re]) => re.test(p));
    if (label) {
      const v = tidy(p.match(label[0])![1]);
      if (label[1] === 'post') post = v;
      else if (label[1] === 'pin') { if (!out.pinCode) out.pinCode = v.replace(/\D/g, '').slice(0, 6); }
      else if (label[1] === 'state') out.state = stateIn(v) || v;
      else if (!out[label[1]]) out[label[1]] = v;
      continue;
    }
    if (isDoorPart(p)) {
      const number = doorNumberIn(p);
      if (number && (!out.doorNumber || MAIN_DOOR.test(p))) out.doorNumber = number;
      continue;
    }
    const st = stateIn(p);
    if (st) {
      out.state = out.state || st;
      continue;
    }
    if ((p.match(PANCHAYATI_SUFFIX)) && !out.panchayati) { out.panchayati = tidy(p.match(PANCHAYATI_SUFFIX)![1]); continue; }
    if ((p.match(MANDAL_SUFFIX)) && !out.mandal) { out.mandal = tidy(p.match(MANDAL_SUFFIX)![1]); continue; }
    if ((p.match(DISTRICT_SUFFIX)) && !out.district) { out.district = tidy(p.match(DISTRICT_SUFFIX)![1]); continue; }
    if ((p.match(VILLAGE_SUFFIX)) && !out.village) { out.village = tidy(p.match(VILLAGE_SUFFIX)![1]); continue; }
    if (STREET.test(p) || /\d/.test(p)) continue;
    rest.push(p);
  }

  // Unlabelled parts are printed village → mandal → district, so fill from the end.
  const seen = new Set([out.village, out.mandal, out.district].map((v) => v.toLowerCase()));
  const pool = rest.filter((p, i) => rest.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i && !seen.has(p.toLowerCase()));
  if (!out.district && pool.length) out.district = pool.pop()!;
  if (!out.mandal && pool.length >= 2) out.mandal = pool.pop()!;
  if (!out.village && pool.length) out.village = pool.pop()!;
  if (!out.village && post) out.village = post;
}

/** Lowest word confidence among the words of each value. */
function confidenceFor(out: AadhaarData, words: OcrWord[]): FieldConfidence {
  const byWord = new Map<string, number>();
  for (const w of words) {
    const k = w.text.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (k) byWord.set(k, Math.max(byWord.get(k) ?? 0, w.confidence));
  }
  const conf: FieldConfidence = {};
  (Object.keys(out) as (keyof AadhaarData)[]).forEach((key) => {
    if (key === 'aadhaarLast4' || !out[key]) return;
    const tokens = String(out[key]).toLowerCase().split(/[\s,/.\-]+/).map((t) => t.replace(/[^a-z0-9]/g, '')).filter(Boolean);
    const scores = tokens.map((t) => byWord.get(t)).filter((v): v is number => v !== undefined);
    conf[key] = scores.length ? Math.round(Math.min(...scores)) : 60;
  });
  return conf;
}

export function parseAadhaarOcrText(ocrText: string, words: OcrWord[] = []): AadhaarData & { confidence: FieldConfidence } {
  const text = ocrText.replace(/\r/g, '').replace(/[‘’`]/g, "'");
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const out = emptyAadhaarData();
  const noVid = text.replace(/\bVID\s*[:.]?\s*[\d\s]{16,24}/gi, '');
  const num = noVid.match(/X{4}\s?X{4}\s?(\d{4})\b/i) || noVid.match(/\b\d{4}\s\d{4}\s(\d{4})\b/) || noVid.match(/\b\d{8}(\d{4})\b/);
  if (num) out.aadhaarLast4 = num[1];
  out.dateOfBirth = findDob(text);
  out.gender = findGender(text);
  out.name = findName(lines);
  parseAddress(text, out);
  return { ...out, confidence: confidenceFor(out, words) };
}

/** How much of the card was read; used to pick the best of several OCR passes. */
export function readScore(d: AadhaarData): number {
  return (['name', 'dateOfBirth', 'gender', 'relativeName', 'village', 'mandal', 'district', 'state', 'pinCode'] as const)
    .filter((k) => d[k]).length + (d.aadhaarLast4 ? 1 : 0);
}

/** True when enough was read to be worth filling the form. */
export const hasUsefulData = (d: AadhaarData) => Boolean(d.name || d.dateOfBirth || d.village || d.district);
