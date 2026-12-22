/**
 * Known place names, used to check what OCR read.
 * District names: TheMapsDaily (themapsdaily.com), CC BY 4.0, joined with the names India Post uses.
 * public/places/NN.json: post offices of Andhra Pradesh and Telangana by PIN code, from India Post data.
 */
import DISTRICTS from '../data/districts.json';

export const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Puducherry',
  'Chandigarh', 'Lakshadweep', 'Andaman and Nicobar Islands', 'Dadra and Nagar Haveli and Daman and Diu'
];

/** What India Post lists for one PIN code. */
export interface PinPlaces {
  mandal: string;
  villages: string[];
  /** Every mandal in the same PIN region, to tell a mandal from a village. */
  mandals: string[];
}

export const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
/** Same as `letters`, with characters OCR mixes up made equal: I l 1 |, O 0, S 5, B 8. */
const look = (s: string) => s.toLowerCase().replace(/[l1|!]/g, 'i').replace(/0/g, 'o').replace(/5/g, 's').replace(/8/g, 'b').replace(/[^a-z]/g, '');

/** Number of single letter changes between two words, or max + 1 when there are more. */
export function editsBetween(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return Math.min(row[b.length], max + 1);
}

/** How many wrong letters a name of this length may have and still be recognised. */
const allowed = (length: number) => (length < 6 ? 0 : length < 10 ? 1 : 2);

/**
 * The name from `list` that `text` stands for. An exact match wins; with `loose`, a near match counts
 * when exactly one name is that close.
 */
export function matchName(text: string, list: string[], loose = true): { name: string; exact: boolean } | null {
  const key = letters(text);
  if (key.length < 3) return null;
  const same = list.find((n) => letters(n) === key);
  if (same) return { name: same, exact: true };
  if (!loose) return null;
  const shape = look(text);
  const alike = list.find((n) => look(n) === shape);
  if (alike) return { name: alike, exact: false };
  const near = list.map((n) => ({ n, d: editsBetween(shape, look(n), allowed(shape.length)) })).filter((x) => x.d <= allowed(shape.length)).sort((a, b) => a.d - b.d);
  if (!near.length || (near[1] && near[1].d === near[0].d && letters(near[1].n) !== letters(near[0].n))) return null;
  return { name: near[0].n, exact: false };
}

const ALL_DISTRICTS = DISTRICTS as Record<string, string[]>;

/** Districts of the state, or of every state when it is not known. Older cards print Andhra Pradesh for Telangana districts. */
export function districtsOf(state: string): string[] {
  if (state === 'Andhra Pradesh' || state === 'Telangana') return [...ALL_DISTRICTS['Andhra Pradesh'], ...ALL_DISTRICTS.Telangana];
  return ALL_DISTRICTS[state] || Object.values(ALL_DISTRICTS).flat();
}

/** Writes a listed name in capitals when the card prints capitals. */
export const inCaseOf = (printed: string, name: string) => (/[A-Z]{3}/.test(printed) && !/[a-z]{2}/.test(printed) ? name.toUpperCase() : name);

type Region = Record<string, [district: string, mandal: string, villages: string[]]>;
const regions = new Map<string, Promise<Region | null>>();

/** Post offices for a PIN code; null when it is not listed, or the list does not arrive in time. */
export async function placesForPin(pin: string): Promise<PinPlaces | null> {
  if (!/^5[0-3]\d{4}$/.test(pin)) return null;
  const id = pin.slice(0, 2);
  if (!regions.has(id)) {
    regions.set(id, fetch(`${window.location.origin}/places/${id}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  }
  const region = await Promise.race([regions.get(id)!, new Promise<null>((done) => setTimeout(() => done(null), 4000))]);
  if (!region) regions.delete(id);
  return region ? placesIn(region, pin) : null;
}

export function placesIn(region: Region, pin: string): PinPlaces | null {
  const row = region[pin];
  if (!row) return null;
  return { mandal: row[1], villages: row[2], mandals: [...new Set(Object.values(region).map((r) => r[1]).filter(Boolean))] };
}
