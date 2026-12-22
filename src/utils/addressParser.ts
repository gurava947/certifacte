/**
 * Splits the English address of an Aadhaar card into its fields.
 * A field is filled only with a value that is valid for it; anything else is left empty for the user to type.
 */
import { STATES, PinPlaces, districtsOf, editsBetween, inCaseOf, letters, matchName } from './places';

export interface AddressFields {
  relation: string;
  relativeName: string;
  doorNumber: string;
  village: string;
  panchayati: string;
  mandal: string;
  district: string;
  state: string;
  pinCode: string;
}

export interface OcrWord {
  text: string;
  confidence: number;
  /** Text line and position in the photo; absent when only plain text is available. */
  line?: number;
  x0?: number;
  x1?: number;
  y0?: number;
  y1?: number;
}

/** Stands for a word that OCR could not read clearly. */
const UNREAD = '\u00A4';
const CLEAR = 45;

/** Trims OCR debris around a value without touching the value itself. */
export const tidy = (s = '') => s.replace(/\s+/g, ' ').replace(/^[\s,.;:\-_'"|]+|[\s,;:\-_'"|]+$/g, '').trim();

// "S/O", "S/0", "5/O", "S|O", "S\O", "Son of" and the same for D, W, H, C
export const RELATION_RE = /(?:^|[\s,(])((?:[SDWHC5]\s*[/\\|lI1]\s*[O0o])|Son\s+of|Daughter\s+of|Wife\s+of|Husband\s+of|Care\s+of)\b\s*[:.\-]?\s*/i;

/** Digits of a token, without the zero of a misread "D.N0." label. */
const digitsOf = (s: string) => s.replace(/^[DH]\.?\s?N[o0]\.?/i, '').replace(/\D/g, '');

const LABELLED_NUMBER = /^[DH]\.?N[o0][.:-]*\d{1,4}[A-Za-z]?(?:[-/]\w{1,5})*,?$/i;

const script = (s: string) => (/[\u0C00-\u0C7F]/.test(s) ? 'telugu' : /[A-Za-z]/.test(s) ? 'latin' : '');

/** The word that opens the English address. */
const startOf = (words: OcrWord[]) =>
  words.find((w) => /^Addre/i.test(w.text)) || words.find((w) => /^[SDWHC]\/[O0]/i.test(w.text) || /^VTC/i.test(w.text) || LABELLED_NUMBER.test(w.text));

/** Every text line with a mark on the words of the English side. Aadhaar prints Telugu and English side by side. */
function sidesOf(words: OcrWord[]) {
  const start = startOf(words);
  const height = start ? start.y1! - start.y0! : 0;
  const lines = new Map<number, OcrWord[]>();
  for (const w of words) lines.set(w.line!, [...(lines.get(w.line!) || []), w]);
  const rows = [...lines.values()].map((row) => {
    const kinds = row.map((w) => script(w.text));
    return row.map((word, i) => {
      let side = kinds[i];
      if (!side) {
        // a number belongs to the nearest word
        let left = i - 1; while (left >= 0 && !kinds[left]) left--;
        let right = i + 1; while (right < row.length && !kinds[right]) right++;
        if (left < 0 || right >= row.length) side = kinds[left] || kinds[right] || '';
        else side = row[left + 1].x0! - row[left].x1! <= row[right].x0! - row[right - 1].x1! ? kinds[left] : kinds[right];
      }
      const outside = start && word.y0! > start.y0! - height && (word.x0! + word.x1!) / 2 < start.x0! - height;
      return { word, english: side !== 'telugu' && !outside };
    });
  });
  return { rows, height };
}

/**
 * The English side of the card as text lines. Numbers inside the Telugu text (door number, PIN) are
 * dropped along with it, and unclear words are marked.
 */
export function englishText(words: OcrWord[]): string {
  const { rows, height } = sidesOf(words);
  const teluguNumbers = rows.flat().filter((r) => !r.english).map((r) => digitsOf(r.word.text)).filter((d) => d.length > 2);
  // OCR is never sure of a number: it is good when the Telugu side shows the same one, or a door label is in front.
  const clear = (w: OcrWord) => w.confidence >= CLEAR || !/[A-Za-z0-9]/.test(w.text) || teluguNumbers.includes(digitsOf(w.text)) || LABELLED_NUMBER.test(w.text);
  const out: string[] = [];
  for (const row of rows) {
    let kept = row.filter((r) => r.english && /[A-Za-z0-9,:-]/.test(r.word.text)).map((r) => r.word);
    // specks and card art beside the text
    while (kept.length && !/[A-Za-z0-9,-]/.test(kept[kept.length - 1].text)) kept = kept.slice(0, -1);
    const gap = (a?: OcrWord, b?: OcrWord) => (a && b ? b.x0! - a.x1! : Infinity);
    while (kept.length && !clear(kept[kept.length - 1]) && gap(kept[kept.length - 2], kept[kept.length - 1]) > height) kept = kept.slice(0, -1);
    while (kept.length && !clear(kept[0]) && gap(kept[0], kept[1]) > height) kept = kept.slice(1);
    const text = kept.map((w) => (clear(w) ? w.text : UNREAD + (/,$/.test(w.text) ? ',' : ''))).join(' ');
    if (/[A-Za-z0-9\u00A4]{2}|\u00A4|\d{2}/.test(text)) out.push(text);
  }
  return out.join('\n');
}

export interface Box { x: number; y: number; width: number; height: number; scale: number }

/**
 * Where the English address is in the photo, for a second, closer reading of that part alone;
 * null when the first reading did not find it. `scale` brings the text to the size OCR reads best.
 */
export function addressBox(words: OcrWord[], width: number, height: number): Box | null {
  const start = startOf(words);
  if (!start) return null;
  const h = start.y1! - start.y0!;
  const below = words.filter((w) => w.y0! > start.y0! - h / 2 && w.confidence >= CLEAR && /[A-Za-z0-9\u0C00-\u0C7F]/.test(w.text)).sort((a, b) => a.y0! - b.y0!);
  // The card number under the address ends it, and so does an empty band.
  let bottom = start.y1!;
  const footer = below.find((w) => /^X{3,}/.test(w.text))?.y0 ?? height;
  for (const w of below) {
    if (w.y0! >= footer - h / 2 || w.y0! - bottom > h * 3) break;
    bottom = Math.max(bottom, w.y1!);
  }
  // Lines the first reading missed are still inside: an address has at least three.
  bottom = Math.max(bottom, Math.min(footer - h * 1.5, start.y1! + h * 6));
  const block = below.filter((w) => w.y0! < bottom);
  const telugu = block.filter((w) => script(w.text) === 'telugu' && w.x0! > start.x1!).map((w) => w.x0!);
  const english = block.filter((w) => script(w.text) === 'latin' && w.x0! >= start.x0! - h).map((w) => w.x1!);
  const right = telugu.length > 3 ? Math.min(...telugu) - h / 3 : Math.max(start.x1!, ...english) + h * 2;
  const x = Math.max(0, start.x0! - h * 0.7), y = Math.max(0, start.y0! - h * 0.7);
  const box = { x, y, width: Math.min(width, right) - x, height: Math.min(height, bottom + h * 1.2) - y };
  if (box.width < h * 8 || box.height < h * 2) return null;
  return { ...box, scale: Math.min(3, Math.max(0.8, 36 / h), 2400 / box.width) };
}

/** Numbers in the Telugu text: the same door number and PIN code as on the English side. */
export function teluguSideNumbers(words: OcrWord[]): string[] {
  if (!words.some((w) => script(w.text) === 'telugu')) return [];
  return sidesOf(words).rows.flat().filter((r) => !r.english && r.word.confidence >= 70 && /^[\d/,.-]*\d[\d/,.-]*[A-Za-z]?,?$/.test(r.word.text)).map((r) => tidy(r.word.text));
}

/** The same for plain text without positions. */
const englishOnly = (text: string) => text.split('\n').map((line) => {
  const tokens = line.split(/\s+/);
  const firstLatin = tokens.findIndex((t) => script(t) === 'latin');
  const telugu = tokens.map((t) => script(t) === 'telugu');
  return tokens.filter((t, i) => !telugu[i] && !(telugu.some((v, j) => v && j < i) && (firstLatin < 0 || i < firstLatin))).join(' ');
}).join('\n');

// ---------- door number ----------

const DOOR = /^(?:D\.?\s?N[o0]|H\.?\s?N[o0]|Door\s*N[o0]|House\s*N[o0]|Plot\s*N[o0]|Flat\s*N[o0]|#)\s*[:.\-]*\s*(.+)$/i;
const MAIN_DOOR = /^(?:D\.?\s?N[o0]|H\.?\s?N[o0]|Door|House)/i;
/** Words of a street, landmark or building. A part with one of these is not a village unless the card labels it so. */
const STREET = /\b(?:Road|Rd|Street|St|Veedh?i|Vidhi|Veedi|Nagar|Colony|Lane|Line|Cross|Main|Near|Nr|Opp|Opposite|Behind|Beside|Besides|Back\s?side|Layout|Apartments?|Apts?|Residency|Towers?|Enclave|Complex|Block|Floor|Phase|Sector|Ward|Bazaa?r|Circle|Cent(?:re|er)|Junction|Temple|Church|Masjid|Mosque|School|College|Hospital|Office|Station|Bus\s?Stand|Tank|Bank|Hostel|Quarters|Qtrs|Gate|Bridge|Canal|Park|Hotel|Theat(?:re|er)|Shop|House|Building|Gali|Galli)\b/i;

/** A part of an address that is a door number: labelled, or "1-23", "1-23 Main Street", "45". "5 Ward" is not. */
const isDoorPart = (part: string) => DOOR.test(part) || /^\d+[A-Za-z]?(?:\s?[-/]|$)/.test(part);

/** Splits "D.No. 1-23/A Main Street" into "1-23/A" and "Main Street"; the number is empty when there is none. */
function splitDoor(part: string): [number: string, rest: string] {
  if (!isDoorPart(part)) return ['', part];
  const value = part.replace(DOOR, '$1');
  const found =
    value.match(/^\d+[A-Za-z]?(?:\s?[-/]\s?(?:\d+[A-Za-z]?|[A-Za-z]{1,2}))*(?![A-Za-z0-9]|\s?[-/]\s?\w)/) ||
    // OCR sometimes glues the street on: "1-23Main"
    value.match(/^\d+(?:[-/]\d+)+/) ||
    // "D.No B-12 Main Road"
    value.match(/\b[A-Za-z]{0,2}-?\d+[A-Za-z]?(?:[-/][A-Za-z0-9]+)*/);
  return found ? [found[0].replace(/\s/g, ''), tidy(value.slice(found.index! + found[0].length))] : ['', ''];
}

/** "1-82/0" is a misread "1-82/C" or "1-82/D", and a long run of digits is a PIN or phone number. */
const isValidDoor = (n: string) => /^(?:[A-Za-z]{1,2}-?)?\d{1,4}[A-Za-z]{0,2}(?:[-/](?:[1-9]\d{0,4}[A-Za-z]{0,2}|[A-Za-z]{1,2}\d{0,3}))*$/.test(n) && !/^0/.test(n);

/**
 * What belongs in the "Door / House Number" field. Street, landmark and other address text
 * is dropped; a value that is only a door number, such as "D.No.6-84", is left as typed.
 */
export function doorNumberOnly(text = ''): string {
  const parts = text.split(/[,;\n]/).map(tidy).filter(Boolean);
  const numbers = parts.map((p) => splitDoor(p)[0]);
  const main = parts.findIndex((p, i) => numbers[i] && MAIN_DOOR.test(p));
  const number = main >= 0 ? numbers[main] : numbers.find(Boolean) || '';
  if (!number) return parts.length > 1 || STREET.test(text) ? '' : text;
  const isAlone = parts.length === 1 && parts[0].replace(DOOR, '$1').replace(/\s/g, '') === number;
  return isAlone ? text : number;
}

// ---------- names ----------

const NOT_A_PLACE = /\b(?:mand|mdl|dis|sub|address|government|india|unique|authority|aadhaa?r|mobile|phone|pin|code|vtc|post|state|dist|district|mandal|village|vill|panchayat\w*|son|wife|daughter|care|andhra|pradesh|telangana)\b|^[SDWHC][O0]\s/i;

/** The value when it can be the name of a place, otherwise empty. */
export function placeName(text: string): string {
  const name = tidy(text.replace(/\|(?=[.A-Za-z])/g, 'I')).replace(/\s+\(?[A-Za-z]$/, '').replace(/\.$/, '');
  const words = name.split(' ');
  const ok = /^[A-Za-z][A-Za-z.' -]*(?:\s?\([A-Za-z. ]+\))?$/.test(name) && letters(name).length >= 3 && name.length <= 32 && words.length <= 4 &&
    !NOT_A_PLACE.test(name) && !/([a-z])\1\1/i.test(name) && words.every((w) => letters(w).length < 4 || /[aeiouy]/i.test(w));
  return ok ? name : '';
}

/**
 * Cleans a saved State, District, Village or Mandal value that has other address text around it.
 * A value that is already only a name, or that has no recognisable name in it, is left as it is.
 */
export function placeOnly(text: string, kind: 'state' | 'district' | 'place', state = ''): string {
  if (!text.trim() || (placeName(text) && kind === 'place')) return text;
  if (kind === 'state') return findState(text)?.name || text;
  const parts = text.split(/[,;\n]/).map((p) => withoutEnding(tidy((LABELS.find(([re]) => re.test(tidy(p)))?.[0].exec(tidy(p)) || [])[1] || p)).value);
  if (kind === 'district') {
    if (matchName(text, districtsOf(state), false)) return text;
    const hit = parts.map((p) => matchName(p, districtsOf(state), false) && p).filter(Boolean).pop();
    return hit || text;
  }
  const names = parts.filter((p) => placeName(p) && !STREET.test(p) && !isDoorPart(p) && !matchName(p, STATES, false) && !RELATION_RE.test(p));
  return names.length === 1 ? placeName(names[0]) : text;
}

const NAME_ENDINGS = ['palle', 'palli', 'palem', 'cherla', 'cherlapalle', 'valasa', 'lanka', 'gudla', 'metla', 'nagarla', 'kallu', 'milla', 'palaya', 'palya', 'mulla'];
/** "Chinnalacheria" is "Chinnalacherla": OCR reads a small l as i. */
function fixEnding(name: string): string {
  for (const end of NAME_ENDINGS) {
    const tail = name.slice(-end.length), shape = end.replace(/l/g, 'i');
    if (name.length > end.length + 2 && tail.toLowerCase() !== end && tail.toLowerCase().replace(/l/g, 'i') === shape) return name.slice(0, -end.length) + (tail === tail.toUpperCase() ? end.toUpperCase() : end);
  }
  return name;
}

type Label = 'village' | 'panchayati' | 'mandal' | 'district' | 'state' | 'post' | 'pin';
const COLON = '\\s*[:;.\\-]+\\s*';
/** Label in front: "VTC: Tenali". The first pattern needs its colon; the second set is clear without one. */
const LABELS: [RegExp, Label][] = [
  [/^(?:VTC|V\.T\.C)\s*[:;.\-]*\s*(.+)$/i, 'village'],
  [new RegExp(`^(?:Village|Vill|Town|City)${COLON}(.+)$`, 'i'), 'village'],
  [new RegExp(`^(?:Gram(?:a)?\\s*)?(?:Pan?cha?y[aei]*th?[iy]?|G\\.?\\s?P)${COLON}(.+)$`, 'i'), 'panchayati'],
  [/^Sub[\s-]*Dist(?:rict)?\s*[:;.\-]*\s*(.+)$/i, 'mandal'],
  [new RegExp(`^(?:Mandal|Mdl|Tehsil|Taluka?|Tq)${COLON}(.+)$`, 'i'), 'mandal'],
  [/^(?:District|Dist|Dt)\s*[:;.\-]*\s*(.+)$/i, 'district'],
  [/^State\s*[:;.\-]*\s*(.+)$/i, 'state'],
  [/^(?:P\.?\s?[O0]|Post\s*Office)\s*[:;.\-]*\s+(.+)$/i, 'post'],
  [new RegExp(`^(?:P\\.?[O0]|Post)${COLON}(.+)$`, 'i'), 'post'],
  [/^PIN\s*(?:Code)?\s*[:.\-]*\s*(.*)$/i, 'pin']
];
/** Label behind: "Tenali Mandal". */
const ENDINGS: [RegExp, Label][] = [
  [/^(.+?)\s*(?:(?:Grama?\s*)?\(?\s*Pan?cha?y[aei]*th?[iy]?\s*\)?|\(\s*G\.?\s?P\.?\s*\))\.?$/i, 'panchayati'],
  [/^(.+?)\s*(?:\b(?:Mandal(?:am)?|Mdl|Tehsil|Taluka?|Tq)|\(\s*(?:M|Mdl|Mandal(?:am)?)\s*\))\.?$/i, 'mandal'],
  [/^(.+?)\s*(?:\b(?:Dist(?:rict)?|Dt)|\(\s*(?:D|Dt|Dist(?:rict)?)\s*\))\.?$/i, 'district'],
  [/^(.+?)\s*(?:\b(?:Village|Vill)|\(\s*(?:V|Vill|Village)\s*\))\.?$/i, 'village'],
  [/^(.+?)\s*(?:\b(?:Post|P\.?O)|\(\s*(?:P|PO|Post)\s*\))\.?$/i, 'post']
];

/** "Tenali Mandal MANDAL" is "Tenali", a mandal. */
function withoutEnding(text: string): { value: string; kind?: Label } {
  let value = text, kind: Label | undefined;
  for (;;) {
    const ending = ENDINGS.find(([re]) => re.test(value));
    if (!ending) return { value, kind };
    kind ??= ending[1];
    value = tidy(value.match(ending[0])![1].replace(/\s*\($/, ''));
  }
}

/** The last state name in the text, allowing a few misread letters. */
function findState(text: string): { name: string; at: number } | null {
  const words = [...text.matchAll(/[A-Za-z.]+/g)];
  let best: { name: string; at: number } | null = null;
  for (let i = words.length - 1; i >= 0 && !best; i--) {
    for (const name of STATES) {
      const target = letters(name), size = name.split(' ').length;
      for (const n of [size, size - 1, size + 1]) {
        if (n < 1 || i + n > words.length) continue;
        const got = letters(words.slice(i, i + n).map((w) => w[0]).join(''));
        const max = target.length < 6 ? 0 : target.length < 12 ? 1 : 3;
        if (editsBetween(got, target, max) <= max && got[0] === target[0]) { best = { name, at: words[i].index! }; break; }
      }
      if (best) break;
    }
  }
  if (!best) {
    const half = text.match(/\bAndhra\b(?=[^A-Za-z]*(?:$|PIN\b))/i);
    if (half) best = { name: 'Andhra Pradesh', at: half.index! };
  }
  return best;
}

/**
 * Reads the address. `clear` tells how surely a value was read (0-100); `places` is what India Post lists
 * for the PIN code. Values to be checked by eye are named in `unsure`.
 */
export function parseAddress(ocrText: string, places: PinPlaces | null = null, clear: (value: string) => number = () => 100) {
  const out: AddressFields = { relation: '', relativeName: '', doorNumber: '', village: '', panchayati: '', mandal: '', district: '', state: '', pinCode: '' };
  const unsure = new Set<keyof AddressFields>();
  const text = englishOnly(ocrText).replace(/[\u2010-\u2015]/g, '-').replace(/[^\x20-\x7E\n\u00A4]/g, ' ');

  // English label first. e-Aadhaar letters have no label, so fall back to the first relation, VTC or door line.
  let start = text.search(/Addre/i);
  if (start < 0 && /^\s*VTC/im.test(text)) start = text.search(/^\s*To\s*,?\s*$/im);
  if (start < 0) start = text.search(new RegExp(RELATION_RE.source + '|VTC\\s*:|D\\.?\\s?No', 'i'));
  if (start < 0) return { ...out, unsure };
  // stop at the Aadhaar/VID number or the "mera aadhaar" footer
  const block = text.slice(start).replace(/^Addre\w*\s*[:;.\-]*\s*/i, '')
    .split(/\n\s*(?:\d{4}\s?\d{4}\s?\d{4}\b|VID\b|X{3,}|Aadhaa?r\b|www|help@|1947|Issue|Download|DOB|D0B|Date\s*of\s*Birth|Year\s*of\s*Birth|Male\b|Female\b|Transgender|Mobile|Phone)/i)[0];
  const lines = block.split('\n').map((l) => l.trim()).filter((l) => /[A-Za-z0-9\u00A4]/.test(l));

  // A card wraps its address anywhere, so "East" and "Godavari" can be on two lines.
  // An e-Aadhaar letter puts one item on each line instead.
  const oneItemPerLine = lines.filter((l) => /^(?:VTC|P\.?O|Sub\s*Dist\w*|Dist\w*|State|Pin\s*Code)\s*[:;.]/i.test(l)).length >= 3;
  let addr = lines.join(oneItemPerLine ? ', ' : ' ');

  const pins = [...addr.matchAll(/(^|[^\d/-])([1-9]\d{2})\s?(\d{3})(?![\d/]|\s\d{4})/g)];
  const pin = pins[pins.length - 1];
  if (pin) {
    out.pinCode = pin[2] + pin[3];
    addr = addr.slice(0, pin.index) + pin[1] + ', ' + addr.slice(pin.index! + pin[0].length);
  }

  // Cut at the state: what follows it is only the PIN code.
  const state = findState(addr);
  if (state) {
    out.state = state.name;
    addr = addr.slice(0, state.at).replace(/\bState\s*[:;.\-]*\s*$/i, '');
  }

  let misreadRelation = false;
  // Put back the commas OCR misses, at every label.
  addr = addr
    .replace(/\bMAN\W{0,2}D\W{0,2}AL\b/gi, (m) => (m[1] === 'A' ? 'MANDAL' : 'Mandal'))
    .replace(/\(V+\)/gi, '(V)')
    .replace(/\b([A-Za-z]{4,}(?: [A-Za-z]{3,})?) \1\b/g, '$1, $1')
    .replace(/\s+((?:VTC|P\.?O|Post|(?:Sub[\s-]*)?Dist(?:rict)?|Mandal|Tehsil|Village|Pin\s*Code|State)\s*:)/gi, ', $1')
    .replace(/(\b(?:Mandal(?:am)?|Mdl|Village|District|Panchayath?i?)|\((?:M|V|D|GP|PO)\))\s+(?=[A-Za-z])(?!Mandal|Mdl|Village|Dist|Office|Road|Street|School|Cent)/gi, '$1, ')
    .replace(/([A-Za-z]{4,})\.\s+(?=[A-Z])/g, (m, w) => (/^(?:dist|district|state|mandal|post|vill|village|door|code)$/i.test(w) ? m : `${w}, `));

  // "S/O" read as "9/10" or "5/0" in front of the first name is not a door number
  if (!RELATION_RE.test(addr)) addr = addr.replace(/(^|,\s*)\d\s*\/\s*(?:0|10)\s+(?=[A-Za-z]{3})/, '$1C/O ').replace(/^((?:[^,]*,)?\s*)C\/O /, (m, before) => { misreadRelation = true; return `${before}C/O `; });
  const queue = addr.split(/[,;]/).map(tidy).filter(Boolean)
    .flatMap((p) => { const lost = p.match(/^(?:\u00A4[\s.:-]*)+(?=[A-Za-z])/); return lost ? [UNREAD, p.slice(lost[0].length)] : [p]; });
  const plain: string[] = [];
  const found: Partial<Record<Label, string>> = {};
  /** How many plain parts came before the post office and the mandal: a village is printed just before them. */
  const before: Partial<Record<Label, number>> = {};
  let doorIsMain = false;

  for (let i = 0; i < queue.length; i++) {
    const part = queue[i];
    const rel = !out.relation && !out.relativeName && part.match(RELATION_RE);
    if (rel) {
      out.relation = misreadRelation ? '' : rel[1];
      let who = tidy(part.slice(rel.index! + rel[0].length));
      // "S/O," with the name on the next part
      if (!who && queue[i + 1] && !LABELS.some(([re]) => re.test(queue[i + 1]))) who = tidy(queue[++i]);
      // "S/O Suresh 1-23" when the comma is missing
      const cut = who.search(/\s(?=\d|#|[DH]\.?\s?N[o0]\b|Door\s|House\s)/i);
      if (cut > 0) { queue.splice(i + 1, 0, tidy(who.slice(cut))); who = who.slice(0, cut); }
      out.relativeName = tidy(who.replace(/[^A-Za-z .']/g, ' '));
      continue;
    }
    const label = LABELS.find(([re]) => re.test(part));
    if (label) {
      const value = tidy(part.match(label[0])![1]);
      if (label[1] === 'pin') continue;
      found[label[1]] ??= withoutEnding(value).value;
      before[label[1]] ??= plain.length;
      continue;
    }
    if (isDoorPart(part)) {
      const [number, rest] = splitDoor(part);
      const main = MAIN_DOOR.test(part);
      if (isValidDoor(number) && (/\D/.test(number) || main || clear(number) >= 80) && !(main && number.length === 1 && clear(number) < 90)) {
        if (!out.doorNumber || (main && !doorIsMain)) { out.doorNumber = number; doorIsMain = main; }
      } else if (out.doorNumber || plain.length) plain.push(UNREAD); // digits where a name should be
      // "1-23 Rampuram": keep the name only when it is a known village
      if (rest && places && !STREET.test(rest) && matchName(rest, places.villages, false)) plain.push(rest);
      continue;
    }
    const { value, kind } = withoutEnding(part);
    if (kind && !(STREET.test(value) && /^(?:near|nr|opp|beside|behind)/i.test(value))) {
      found[kind] ??= value;
      before[kind] ??= plain.length;
      continue;
    }
    plain.push(part);
  }

  // ---------- district ----------
  const districts = districtsOf(out.state);
  const asDistrict = (value: string, loose = true) => {
    const hit = matchName(value.replace(UNREAD, ''), districts, loose);
    if (!hit) return '';
    if (!hit.exact) unsure.add('district');
    return hit.exact && !value.includes(UNREAD) ? tidy(value) : inCaseOf(value, hit.name);
  };
  if (found.district) {
    out.district = asDistrict(found.district);
    // "ANC Sangareddy" with a stray word in front
    const words = found.district.split(' ');
    for (let n = words.length - 1; n >= 1 && !out.district; n--) { out.district = asDistrict(words.slice(-n).join(' '), false); if (out.district) unsure.add('district'); }
    // A district formed after this list was made: only when the card labels it and it reads clearly.
    if (!out.district && clear(found.district) >= 85 && placeName(found.district)) { out.district = placeName(found.district); unsure.add('district'); }
  } else if (plain.length) {
    const last = plain[plain.length - 1];
    out.district = asDistrict(last);
    if (out.district) plain.pop();
    else {
      // "Inumella Guntur" when the comma is missing
      const words = last.split(' ');
      for (let n = Math.min(4, words.length - 1); n >= 1 && !out.district; n--) {
        out.district = asDistrict(words.slice(-n).join(' '), false);
        if (out.district) plain[plain.length - 1] = tidy(words.slice(0, -n).join(' '));
      }
    }
    // Without a district nothing tells which part is the mandal and which the village, unless they are labelled.
    if (!out.district) {
      if (!places || !plain.some((p) => matchName(p, places.villages, false))) plain.length = Math.min(plain.length, before.mandal ?? before.post ?? 0);
      else plain.splice(1 + plain.reduce((at, p, i) => (matchName(p, places.villages, false) ? i : at), -1));
    }
  }

  // ---------- village, mandal, panchayati ----------
  /** The value if it is a clear, valid name. A name that did not read clearly must be one India Post lists. */
  const asPlace = (value: string, known: string[], key: 'village' | 'mandal' | 'panchayati', labelled: boolean) => {
    const name = placeName(value);
    const exact = matchName(value.replace(UNREAD, ''), known, false);
    if (exact) return name || inCaseOf(value, exact.name);
    if (name && !/[|]/.test(value) && clear(name) >= 70 && (labelled || !STREET.test(name))) {
      const fixed = fixEnding(name);
      if (clear(name) < 85 || fixed !== name) unsure.add(key);
      return fixed;
    }
    const near = matchName(value.replace(UNREAD, ''), known);
    if (near) unsure.add(key);
    return near ? inCaseOf(value, near.name) : '';
  };
  const villages = places?.villages || [], mandals = places ? [places.mandal, ...places.mandals].filter(Boolean) : [];
  const isMandal = (p: string) => Boolean(matchName(p, mandals, false) || (places?.mandal && matchName(p, [places.mandal])));
  const usable = (p?: string) => Boolean(p) && (!STREET.test(p!) || Boolean(matchName(p!, villages, false)));

  if (found.mandal) out.mandal = asPlace(found.mandal, mandals, 'mandal', true);
  if (found.panchayati) out.panchayati = asPlace(found.panchayati, villages, 'panchayati', true);
  if (found.village) out.village = asPlace(found.village, villages, 'village', true);
  else {
    // The town or village is the last name before the post office, the mandal or the district.
    const limit = before.post ?? before.panchayati ?? before.mandal ?? plain.length;
    let names = plain.slice(0, limit);
    if (!names.length && before.mandal === 0) names = plain.slice();
    let at = names.length - 1;
    if (at > 0 && before.post === undefined && !found.mandal && names[at - 1].includes(UNREAD) && isMandal(names[at])) {
      // the unreadable name was most likely the village
      out.mandal = asPlace(names[at], mandals, 'mandal', false);
      unsure.add('mandal');
      at = -1;
    } else if (at >= 0 && before.post === undefined && !found.mandal && at > 0 && usable(names[at - 1]) && letters(names[at]) !== letters(names[at - 1])) {
      // "village, mandal, district" without labels
      if (!places || isMandal(names[at])) {
        out.mandal = asPlace(names[at], mandals, 'mandal', false);
        if (!places) { unsure.add('mandal'); unsure.add('village'); }
        at--;
      } else if (!matchName(names[at], villages, false)) unsure.add('village');
    } else if (at > 0 && !found.mandal && letters(names[at]) === letters(names[at - 1]) && isMandal(names[at])) {
      out.mandal = asPlace(names[at], mandals, 'mandal', false);
    }
    if (at >= 0 && usable(names[at])) out.village = asPlace(names[at], villages, 'village', false);
  }
  return { ...out, unsure };
}

type Reading = ReturnType<typeof parseAddress>;
const plainText = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Joins the reading of the whole card with the closer reading of its address. What both agree on is `sure`.
 * Where they differ, only a value that something else confirms is kept: the India Post list, or the number
 * printed on the Telugu side (`numbers`).
 */
export function joinReadings(first: Reading, second: Reading | null, numbers: string[], places: PinPlaces | null) {
  const out = { ...first, unsure: new Set(first.unsure), sure: new Set<keyof AddressFields>() };
  const known: Partial<Record<keyof AddressFields, string[]>> = { village: places?.villages, panchayati: places?.villages, mandal: places?.mandals };
  if (second) for (const key of Object.keys(first).filter((k) => k !== 'unsure') as (keyof AddressFields)[]) {
    const a = first[key], b = second[key];
    if (!b) continue;
    const take = (reading: Reading, check: boolean) => {
      out[key] = reading[key];
      if (check || reading.unsure.has(key)) out.unsure.add(key); else out.unsure.delete(key);
    };
    if (!a) take(second, false);
    else if (plainText(a) === plainText(b)) { take(second, false); if (!second.unsure.has(key) || !first.unsure.has(key)) { out.unsure.delete(key); out.sure.add(key); } }
    else if (key === 'doorNumber' || key === 'pinCode') {
      // "9-46" and "9-46A": the letter was missed once
      const longer = key === 'doorNumber' && [first, second].find((r) => [a, b].some((v) => v !== r[key] && new RegExp(`^${v}/?[A-Za-z]$`).test(r[key])));
      if (longer) { take(longer, true); continue; }
      // "8-19/B" and "8-19/8": the digit is a misread letter
      const alike = (v: string) => v.toUpperCase().replace(/B/g, '8').replace(/[DO]/g, '0').replace(/A/g, '4').replace(/S/g, '5');
      if (key === 'doorNumber' && alike(a) === alike(b)) { take(/[A-Za-z]/.test(b) ? second : first, true); continue; }
      const confirmed = [first, second].find((r) => numbers.some((n) => plainText(n) === plainText(r[key])));
      if (confirmed) take(confirmed, false); else { out[key] = ''; out.unsure.delete(key); }
    } else {
      const list = known[key], inList = (v: string) => Boolean(list && matchName(v, list, false));
      if (first.unsure.has(key) !== second.unsure.has(key)) take(first.unsure.has(key) ? second : first, !inList(first.unsure.has(key) ? b : a));
      else take(inList(a) && !inList(b) ? first : second, inList(a) === inList(b));
    }
  }

  // The Telugu side prints the same door number and PIN code.
  const doors = numbers.filter((n) => /\d[-/]\d/.test(n) && isValidDoor(n)), digits = (s: string) => s.replace(/\D/g, '');
  if (!out.doorNumber) {
    if (doors[0] && !first.doorNumber) { out.doorNumber = doors[0]; out.unsure.add('doorNumber'); }
  } else if (doors.length && !numbers.some((n) => digits(n) === digits(out.doorNumber))) {
    const longer = doors.find((n) => n.endsWith('-' + out.doorNumber) || n.startsWith(out.doorNumber));
    if (longer) { out.doorNumber = longer; out.unsure.add('doorNumber'); } // part of it was lost on the English side
    else if (doors.some((n) => digits(out.doorNumber).startsWith(digits(n)))) out.doorNumber = ''; // "8-76B" read as "8-768"
    else out.unsure.add('doorNumber');
  }
  if (!out.pinCode) {
    const pin = numbers.filter((n) => /^[1-9]\d{5}$/.test(n)).pop();
    if (pin) { out.pinCode = pin; out.unsure.add('pinCode'); }
  }
  return out;
}
