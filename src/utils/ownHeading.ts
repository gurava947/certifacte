import { CertificateRecord } from '../types';

/**
 * The institute name (line 1) and certificate title (line 3) show the user's own text.
 * This editor makes demo certificates, so a record with police or government wording in its
 * headings, centre or signature keeps the fixed demo lines and cannot pass for an official paper.
 */
export const DEMO_INSTITUTE = 'DEMO DEPARTMENT';
export const DEMO_TITLE = 'TRAINING COMPLETION CERTIFICATE';

/** Letters of other scripts and digits that look like Latin letters. */
const LOOKALIKE: Record<string, string> = {
  '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '|': 'i', '!': 'i',
  а: 'a', с: 'c', е: 'e', і: 'i', о: 'o', р: 'p', ѕ: 's', т: 't', м: 'm', н: 'h', к: 'k', в: 'b', у: 'y', х: 'x', ӏ: 'l',
  α: 'a', ε: 'e', ι: 'i', ο: 'o', ρ: 'p', τ: 't', ν: 'v', κ: 'k', ԁ: 'd', ɡ: 'g', ı: 'i'
};

/** Found anywhere, also with spaces, dots or look-alike letters between: "P.O.L.I.C.E", "P0LICE". */
const OFFICIAL_PARTS = ['police', 'polise', 'poiice', 'government', 'governament', 'goverment', 'govt', 'ministry', 'magistrate', 'tahsildar', 'tehsildar', 'collectorate', 'constable', 'stationhouse', 'criminal', 'antecedent', 'republicofindia', 'stateof', 'uidai'];
/** Short words that are also parts of ordinary ones, so they must stand alone. */
const OFFICIAL_WORDS = /\b(?:court|gov|dsp|dgp|cid|cbi|municipal|secretariat|clearance|verification|commissioner|commissionerate)\b/i;
const OFFICIAL_TELUGU = /పోలీస|పోలిస|ప్రభుత్వ|న్యాయస్థాన|కలెక్టర|తహసీల్దార|पुलिस|सरकार|शासन/;
/** "అధికారిక ప్రభుత్వ పత్రం కాదు" says that it is not an official paper. */
const DISCLAIMER = /కాదు[\s.]*$/;

export function hasOfficialWording(text = ''): boolean {
  if (!text.trim() || DISCLAIMER.test(text)) return false;
  const plain = [...text.normalize('NFKD').toLowerCase()].map((c) => LOOKALIKE[c] ?? c).join('');
  const joined = plain.replace(/[^a-z]/g, '');
  return OFFICIAL_PARTS.some((w) => joined.includes(w)) || OFFICIAL_WORDS.test(plain) || OFFICIAL_TELUGU.test(text.normalize('NFC'));
}

/** Everything on the certificate that says who issued it. */
const issuerTexts = (r: CertificateRecord): (string | undefined)[] => [
  r.defaultData?.governamentHeading, r.defaultData?.governamentDepartment, r.defaultData?.policeVereficationheading,
  r.defaultData?.certifacteHeading, r.defaultData?.issuedByHeading, r.defaultData?.teluguHeading1, r.defaultData?.teluguHeading2,
  r.approvalCommnet?.approvalCommnetPoliceStation, r.signatureData?.signatureDesignation, r.signatureData?.signatureName
];

/** The two lines as printed, and whether police or government wording kept them on the demo text. */
export function ownHeadings(record: CertificateRecord): { institute: string; title: string; locked: boolean } {
  const locked = issuerTexts(record).some(hasOfficialWording);
  const own = (text: string | undefined, demo: string) => (!locked && text?.trim()) || demo;
  return {
    institute: own(record.defaultData?.governamentHeading, DEMO_INSTITUTE),
    title: own(record.defaultData?.policeVereficationheading, DEMO_TITLE),
    locked
  };
}
