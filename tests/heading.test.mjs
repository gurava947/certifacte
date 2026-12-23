// Lines 1 and 3 always show the user's own text as typed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { ownHeadings, DEMO_INSTITUTE, DEMO_TITLE } = await load('utils/ownHeading.ts');

const record = (defaultData) => ({ defaultData });
const mine = { governamentHeading: 'Gurava Training Centre', policeVereficationheading: 'COURSE COMPLETION CERTIFICATE' };

test('own institute name and title are shown, whatever their wording', () => {
  assert.deepEqual(ownHeadings(record(mine)), { institute: 'Gurava Training Centre', title: 'COURSE COMPLETION CERTIFICATE' });
  const official = { governamentHeading: 'GOVERNMENT OF ANDHRA PRADESH', policeVereficationheading: 'POLICE VERIFICATION CERTIFICATE' };
  assert.deepEqual(ownHeadings(record(official)), { institute: official.governamentHeading, title: official.policeVereficationheading });
});
test('an emptied input leaves the line empty', () => {
  assert.deepEqual(ownHeadings(record({ governamentHeading: '', policeVereficationheading: '' })), { institute: '', title: '' });
});
test('a record without headings shows the demo text', () => {
  assert.deepEqual(ownHeadings(record({})), { institute: DEMO_INSTITUTE, title: DEMO_TITLE });
});

