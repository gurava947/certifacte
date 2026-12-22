import { AadhaarData, doorNumberOnly } from './aadhaarParser';
import { CertificateRecord, KinshipPhraseKey } from '../types';
import { applyCommonField } from '../components/CommonFields';

/** Whole years from DD/MM/YYYY or a bare year. */
export function ageFromDob(dob?: string, today = new Date()): string {
  if (!dob) return '';
  const full = dob.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  const year = full ? +full[3] : +(dob.match(/(19|20)\d{2}/)?.[0] ?? 0);
  if (!year) return '';
  let age = today.getFullYear() - year;
  if (full && (today.getMonth() + 1 < +full[2] || (today.getMonth() + 1 === +full[2] && today.getDate() < +full[1]))) age--;
  return age > 0 && age < 120 ? String(age) : '';
}

/** The record as the form shows it: only the door number stays in "Door / House Number". */
export function withDoorNumberOnly(record: CertificateRecord): CertificateRecord {
  const door = record.approvalCommnet?.approvalCommnetDoorNumber;
  const only = doorNumberOnly(door);
  return !door || only === door ? record : { ...record, approvalCommnet: { ...record.approvalCommnet, approvalCommnetDoorNumber: only } };
}

/**
 * The record a new scan is written to. When the open certificate is already saved, or was
 * filled by an earlier scan, it belongs to someone else, so the scan gets its own id, no application number, and
 * none of that person's details; the layout, images and fixed texts are kept.
 */
export function newScanRecord(base: CertificateRecord, baseIsSaved: boolean): CertificateRecord {
  if (!baseIsSaved && base.source !== 'ocr') return { ...base, source: 'ocr' };
  const now = new Date().toISOString();
  let record: CertificateRecord = {
    ...base,
    id: crypto.randomUUID(),
    source: 'ocr',
    status: 'Draft',
    createdAt: now,
    updatedAt: now,
    printStatus: false,
    lastPrinted: undefined,
    draftOriginalId: undefined,
    defaultData: { ...base.defaultData, serialNumber: '' },
    userApllicationData: { ...base.userApllicationData, applicationNo: '', applicationNoBarCode: '' }
  };
  for (const key of ['name', 'age', 'village', 'district', 'state'] as const) record = applyCommonField(record, key, '');
  return {
    ...record,
    approvalCommnet: { ...record.approvalCommnet, approvalCommnetFatherName: '', approvalCommnetDoorNumber: '', approvalCommnetMandal: '' }
  };
}

const KINSHIP: Record<string, KinshipPhraseKey> = { 'S/O': 'son_of', 'D/O': 'daughter_of', 'W/O': 'wife_of', 'H/O': 'husband_of' };

/**
 * Writes the Aadhaar details into the certificate through the same path as the
 * Common Details inputs. Empty values leave the existing field alone.
 * The Aadhaar number is never written to the record.
 */
export function applyAadhaarToRecord(base: CertificateRecord, d: AadhaarData): CertificateRecord {
  let record = base;
  const common = (key: 'name' | 'age' | 'village' | 'district' | 'state', value: string) => {
    if (value.trim()) record = applyCommonField(record, key, value.trim());
  };
  common('name', d.name);
  common('age', ageFromDob(d.dateOfBirth));
  common('village', d.village);
  common('district', d.district);
  common('state', d.state);

  const appr = { ...record.approvalCommnet };
  if (d.relativeName) appr.approvalCommnetFatherName = d.relativeName;
  if (d.doorNumber) appr.approvalCommnetDoorNumber = d.doorNumber;
  if (d.mandal) appr.approvalCommnetMandal = d.mandal;

  const kinship: KinshipPhraseKey | undefined = d.relation
    ? d.relation === 'C/O' ? 'custom' : KINSHIP[d.relation]
    : d.gender === 'Female' ? 'daughter_of' : d.gender === 'Male' ? 'son_of' : undefined;
  const defaultData = kinship
    ? { ...record.defaultData, kinshipPhraseKey: kinship, ...(kinship === 'custom' ? { kinshipPhraseCustom: 'C/o. ' } : {}) }
    : record.defaultData;

  return { ...record, approvalCommnet: appr, defaultData, updatedAt: new Date().toISOString() };
}
