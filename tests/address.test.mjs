// What the Aadhaar OCR page may put in each address field. All people and cards here are fictional.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './load.mjs';

const { parseAadhaarOcrText, readCard, doorNumberOnly, placeOnly } = await load('utils/aadhaarParser.ts');
const { placesIn } = await load('utils/places.ts');
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

const KEYS = ['doorNumber', 'village', 'panchayati', 'mandal', 'district', 'pinCode', 'state'];
const ADDRESSES = [
 ['plain back', 'Address:\nS/O Suresh Demo, 1-23,\nMain Street, Sampleville,\nDemo Mandal, Guntur,\nAndhra Pradesh - 522001', ['1-23','Sampleville','','Demo','Guntur','522001','Andhra Pradesh']],
 ['number and street together', 'Address: S/O Suresh Demo, 1-23 Main Street,\nSampleville, Demo Mandal, Guntur, Andhra Pradesh - 522001', ['1-23','Sampleville','','Demo','Guntur','522001','Andhra Pradesh']],
 ['panchayati suffix', 'Address:\nW/O Ram Demo, D.No 6-84/A, Near Temple,\nRampuram, Kotha Panchayati, Tadikonda Mandal,\nGuntur District, Andhra Pradesh - 522236', ['6-84/A','Rampuram','Kotha','Tadikonda','Guntur','522236','Andhra Pradesh']],
 ['gram panchayat label', 'Address:\nC/O Ram Demo, H.No: 12-3-456/B/1, 5 Ward, Gandhi Nagar,\nRampuram, Gram Panchayat: Kothapalli, Mandal: Bapatla,\nDistrict: Guntur, State: Andhra Pradesh, PIN Code: 522101', ['12-3-456/B/1','Rampuram','Kothapalli','Bapatla','Guntur','522101','Andhra Pradesh']],
 ['(GP) form', 'Address:\nD/O Ram Demo, 45, Rampuram (V), Kothapalli (GP), Bapatla (M), Guntur (D), Andhra Pradesh, 522101', ['45','Rampuram','Kothapalli','Bapatla','Guntur','522101','Andhra Pradesh']],
 ['e-Aadhaar labels', 'To\nRavi Demo\nS/O Suresh Demo\n1-23/2\nMAIN ROAD\nVTC: Sampleville\nPO: Kothuru\nSub District: Tenali\nDistrict: Guntur\nState: Andhra Pradesh\nPIN Code: 522201\nMobile: 9000000000', ['1-23/2','Sampleville','','Tenali','Guntur','522201','Andhra Pradesh']],
 ['no door number', 'Address:\nS/O Suresh Demo, Main Bazar, Sampleville, Demo Mandal, Guntur, Andhra Pradesh - 522001', ['','Sampleville','','Demo','Guntur','522001','Andhra Pradesh']],
 ['flat and door', 'Address:\nS/O Suresh Demo, Flat No 302, D.No 40-1-52, 2nd Lane, Vijayawada, Vijayawada Urban Mandal, Krishna, Andhra Pradesh - 520010', ['40-1-52','Vijayawada','','Vijayawada Urban','Krishna','520010','Andhra Pradesh']],
 ['labelled door with extra words', 'Address:\nS/O Suresh Demo, D.No 1-23 MAIN ROAD NEAR SAI BABA TEMPLE, Sampleville, Demo Mandal, Guntur, Andhra Pradesh - 522001', ['1-23','Sampleville','','Demo','Guntur','522001','Andhra Pradesh']],
 ['door label without number', 'Address:\nS/O Suresh Demo, Door No Near Temple Street Old Colony, Sampleville, Demo Mandal, Guntur, Andhra Pradesh - 522001', ['','Sampleville','','Demo','Guntur','522001','Andhra Pradesh']],
];

for (const [name, text, expected] of ADDRESSES) {
  test(`address: ${name}`, () => {
    const card = parseAadhaarOcrText(text);
    assert.deepEqual(KEYS.map((k) => card[k]), expected);
  });
}

test('photos of demo cards: Telugu and English side by side', () => {
  const words = (rows) => rows.map(([text, confidence, line, x0, y0, x1, y1]) => ({ text, confidence, line, x0, y0, x1, y1 }));
  for (const card of read('./demo-cards.json')) {
    const photo = [{ text: card.text, confidence: card.confidence, words: words(card.words), closeUp: words(card.closeUp) }];
    const pin = readCard(photo).pinCode;
    const result = readCard(photo, placesIn(read(`../public/places/${pin.slice(0, 2)}.json`), pin));
    for (const [key, value] of Object.entries(card.expected)) assert.equal(result[key].toLowerCase(), value.toLowerCase(), `${key} of: ${card.address}`);
  }
});

test('junk never reaches a place field', () => {
  const card = parseAadhaarOcrText('Address:\nS/O Suresh Demo, 1-23, Xq9# zz, 80880, ~~ |, Qwrtp\nXXXX XXXX 0000');
  assert.deepEqual([card.village, card.mandal, card.district, card.state], ['', '', '', '']);
});

const DOORS = [['1-23, Main Street','1-23'],['1-23 Main Street','1-23'],['D.No.6-84','D.No.6-84'],['D.No.6-84, Main Road, Near Temple','6-84'],['1-23Main','1-23'],['4th Ward',''],['5 Ward, Gandhi Nagar',''],['Main Street',''],
 ['Near Ramalayam Temple, 1-23, Main Bazar, Kothapeta','1-23'],['45A','45A'],['Flat No 302, D.No 40-1-52, 2nd Lane','40-1-52'],['D.No B-12 Main Road Near School','B-12'],['Door No Near Temple Street',''],['House No: 12-3-456/B/1 Gandhi Nagar Colony','12-3-456/B/1'],
 ['Sample Address','Sample Address'],['',''],['S/O Suresh Demo, 1-23/A, MAIN ROAD, SAMPLEVILLE','1-23/A'],['H.NO 1-23/2 OPP SCHOOL VTC Sampleville','1-23/2']];

test('door number field keeps only the door number', () => {
  for (const [typed, expected] of DOORS) assert.equal(doorNumberOnly(typed), expected, typed);
});

const SAVED = [['state','Andhra Pradesh - 522001','Andhra Pradesh'],['state','Telangana','Telangana'],['state','AP','AP'],['state','',''],['state','State: ANDHRA PRADESH PIN CODE','Andhra Pradesh'],['district','Guntur, Andhra Pradesh','Guntur'],['district','Guntur District','Guntur'],['district','DIST: PRAKASAM','PRAKASAM'],['district','My Own District Name','My Own District Name'],['district','Palnadu','Palnadu'],['district','East Godavari','East Godavari'],
['place','VTC: Tenali','Tenali'],['place','1-23, Main Road, Kothapalli','Kothapalli'],['place','Kothapalli','Kothapalli'],['place','Gandhi Nagar','Gandhi Nagar'],['place','Tenali Mandal','Tenali'],['place','కొత్తపల్లి','కొత్తపల్లి'],['place','Ward 5','Ward 5'],['place','Rampuram, 522001','Rampuram']];

test('saved state, district and village values are cleaned', () => {
  for (const [kind, saved, expected] of SAVED) assert.equal(placeOnly(saved, kind), expected, saved);
});
