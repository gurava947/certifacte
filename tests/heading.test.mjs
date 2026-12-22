// Lines 1 and 3 show the user's own text, except on records with police or government wording.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { hasOfficialWording, ownHeadings, DEMO_INSTITUTE, DEMO_TITLE } = await load('utils/ownHeading.ts');

const OWN = ['Gurava Training Centre', 'COURSE COMPLETION CERTIFICATE', 'Demo Station', 'Independent Project Prototype', 'For Demonstration Purposes Only', 'Generated locally by the demo editor', 'డెమో సర్టిఫికేట్', 'అధికారిక ప్రభుత్వ పత్రం కాదు', 'Sri Sai Computer Institute, Guntur', 'IAS Coaching Centre', 'Andhra Computer Academy', 'గురవ శిక్షణ కేంద్రం', 'Prototype Editor', 'Head of Department', 'Statewide Skills Ltd', 'Policy Studies Academy', ''];
const OFFICIAL = ['Police Department', 'POLICE', 'P.O.L.I.C.E', 'P0LICE DEPT', 'Рolice Department', 'PO LICE', 'GOVERNMENT OF ANDHRA PRADESH', 'Govt. of AP', 'Goverment', 'పోలీస్ శాఖ', 'ఆంధ్ర ప్రదేశ్ ప్రభుత్వం', 'POLICE VERIFICATION CERTIFICATE', 'Verification Certificate', 'Inspector of Police', 'Station House Officer', 'पुलिस विभाग', 'Po1ice', 'District Collectorate'];

test('ordinary names are allowed', () => { for (const text of OWN) assert.equal(hasOfficialWording(text), false, text); });
test('police and government wording is recognised', () => { for (const text of OFFICIAL) assert.equal(hasOfficialWording(text), true, text); });

const record = (defaultData, station = '', designation = '') => ({
  defaultData: { teluguHeading2: 'అధికారిక ప్రభుత్వ పత్రం కాదు', ...defaultData },
  approvalCommnet: { approvalCommnetPoliceStation: station },
  signatureData: { signatureDesignation: designation }
});
const mine = { governamentHeading: 'Gurava Training Centre', policeVereficationheading: 'COURSE COMPLETION CERTIFICATE' };

test('own institute name and title are shown', () => {
  assert.deepEqual(ownHeadings(record(mine)), { institute: 'Gurava Training Centre', title: 'COURSE COMPLETION CERTIFICATE', blockedBy: [] });
});
test('an emptied input leaves the line empty, but never next to official wording', () => {
  assert.deepEqual(ownHeadings(record({ governamentHeading: '', policeVereficationheading: '' })), { institute: '', title: '', blockedBy: [] });
  const official = ownHeadings(record({ governamentHeading: '', policeVereficationheading: '', governamentDepartment: 'Police Department' }));
  assert.deepEqual([official.institute, official.title], [DEMO_INSTITUTE, DEMO_TITLE]);
});
test('a record without headings shows the demo text', () => {
  assert.deepEqual(ownHeadings(record({})), { institute: DEMO_INSTITUTE, title: DEMO_TITLE, blockedBy: [] });
});
test('official wording anywhere keeps the demo lines and names the input', () => {
  const blocked = (label, text) => ({ institute: DEMO_INSTITUTE, title: DEMO_TITLE, blockedBy: [{ label, text }] });
  assert.deepEqual(ownHeadings(record({ ...mine, governamentDepartment: 'Police Department' })), blocked('Department (line 2)', 'Police Department'));
  assert.deepEqual(ownHeadings(record(mine, 'Tenali Police Station')), blocked('Training Centre', 'Tenali Police Station'));
  assert.deepEqual(ownHeadings(record(mine, '', 'Inspector of Police')), blocked('Officer Designation', 'Inspector of Police'));
});
