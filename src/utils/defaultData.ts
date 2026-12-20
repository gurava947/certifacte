import {
  CertificateRecord,
  DefaultData,
  UserApplicationData,
  ApprovalCommentSubject,
  ApprovalComment,
  SignatureData,
  CertificateImages,
  ThemeSettings,
  BorderSettings,
  PrintSettings,
  UserProfile
} from '../types';
import { getDefaultLayoutConfig } from './layoutConstants';

export const initialDefaultData: DefaultData = {
  governamentHeading: 'CERTIFICATE MANAGEMENT SYSTEM — DEMO',
  governamentDepartment: 'Independent Project Prototype',
  policeVereficationheading: 'SAMPLE VERIFICATION CERTIFICATE',
  certifacteHeading: 'For Demonstration Purposes Only',
  issuedByHeading: 'Generated locally by the demo editor',
  serialNumberPrefix: '',
  serialNumber: '',
  teluguHeading1: 'డెమో సర్టిఫికేట్',
  teluguHeading2: 'అధికారిక ప్రభుత్వ పత్రం కాదు',
  noteText: 'Demo only. This document is not digitally signed, cannot be officially verified, and must not be used as a government record.',
  noteLabel: 'Note',
  applicationNoLabel: 'Application No',
  applicationDateLabel: 'Application Date',
  barcodeBlockLabel: 'Application No',
  approverCommentsHeading: 'Approver comments',
  kinshipPhraseKey: 'son_of',
  kinshipPhraseCustom: ''
};

export const initialUserApplicationData: UserApplicationData = {
  // applicationNo / applicationNoBarCode intentionally blank — no "DEMO-0001" /
  // "SAMPLE-0001" style placeholder text, so new/sample records never ship with
  // a leftover sample value that the user has to type over.
  applicationNo: '',
  applicationDateOfMonthYear: '01/01/2026',
  applicationName: 'Demo Applicant',
  barCodeImage: '',
  applicationNoBarCode: '',
  applicationIssuedDateOfMonthYear: '01/01/2026',
  useManualBarcodeImage: false
};

export const initialApprovalCommentSubject: ApprovalCommentSubject = {
  name: 'Demo Applicant',
  age: 25,
  village: 'Sample Village',
  district: 'Sample District',
  state: 'Sample State',
  occupation: 'DEMO USER',
  reason: 'requested a demonstration certificate'
};

export const initialApprovalComment: ApprovalComment = {
  approvalCommnetName: 'Demo Applicant',
  approvalCommnetAge: 'Age-25',
  approvalCommnetFatherName: 'Sample Parent',
  approvalCommnetDoorNumber: 'Sample Address',
  approvalCommnetVilage: 'Sample Village',
  approvalCommnetMandal: 'Sample Mandal',
  approvalCommnetDistic: 'Sample District',
  approvalCommnetState: 'Sample State',
  approvalCommnetPoliceStation: 'Demo Station',
  approvalCommnetDate: '01/01/2026'
};

export const initialSignatureData: SignatureData = {
  certifiedByLabel: 'Certified By',
  signatureImage: 'https://res.cloudinary.com/ddpo2ryvh/image/upload/v1785444678/Ps-main-floder/ps-30-07-2026-data/3c0ea0b0-e145-4954-9e34-42d50a9ff012-removebg-preview_l8ksek.png',
  signatureName: 'Sunil Kumar Reddy',
  signatureDesignation: 'Prototype Editor',
  signatureNamePrefix: 'Name:',
  signatureDesignationPrefix: 'Designation:'
};

export const initialImages: CertificateImages = {
  governmentLogo: 'https://upload.wikimedia.org/wikipedia/commons/3/37/Emblem_of_Andhra_Pradesh.svg',
  policeLogo: 'https://res.cloudinary.com/ddpo2ryvh/image/upload/v1786278629/Appolice_emblem_-removebg-preview_eglxyh.png',
  watermarkLogo: 'https://upload.wikimedia.org/wikipedia/commons/3/37/Emblem_of_Andhra_Pradesh.svg',
  emblemLogo: 'https://res.cloudinary.com/ddpo2ryvh/image/upload/v1786294568/106841-removebg-preview_aaomvb.png',
  barcode: 'https://res.cloudinary.com/ddpo2ryvh/image/upload/v1786280962/barcode-1012601699589_stefsy.png',
  signature: 'https://res.cloudinary.com/ddpo2ryvh/image/upload/v1785444678/Ps-main-floder/ps-30-07-2026-data/3c0ea0b0-e145-4954-9e34-42d50a9ff012-removebg-preview_l8ksek.png',
  symbolBadge: 'https://res.cloudinary.com/ddpo2ryvh/image/upload/v1786279510/106493-removebg-preview_ywqkkj.png',
  esdLogo: 'https://res.cloudinary.com/ddpo2ryvh/image/upload/v1786282293/IMG_20260809_185941_sgcmpo.png',
  footerBadge: 'https://res.cloudinary.com/ddpo2ryvh/image/upload/v1786279902/106496-removebg-preview_pypdgq.png'
};

export const defaultTheme: ThemeSettings = {
  id: 'default',
  name: 'Demo Certificate Paper',
  bgOpacity: 1,
  bgSize: 'cover',
  bgPosition: 'center'
};

export const defaultBorder: BorderSettings = {
  style: 'default',
  presetId: 'ap-official',
  width: 2,
  color: 'rgba(49, 151, 190, 0.78)',
  radius: 0,
  opacity: 1,
  frameInset: 20,
  bandOpacity: 0.82,
  cornerOpacity: 0.72,
  showCornerOrnaments: true
};

export const defaultPrintSettings: PrintSettings = {
  x: 0,
  y: 0,
  scale: 100
};

export const defaultUser: UserProfile = {
  id: 'usr-guravak947',
  name: 'Gurava K',
  email: 'guravak947@gmail.com',
  avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=GuravaK',
  authProvider: 'google'
};

export const createInitialRecord = (userId?: string): CertificateRecord => {
  const now = new Date().toISOString();
  return {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'rec-default-001',
    userId: userId || defaultUser.id,
    defaultData: { ...initialDefaultData },
    userApllicationData: { ...initialUserApplicationData },
    approvalCommentSubject: { ...initialApprovalCommentSubject },
    approvalCommnet: { ...initialApprovalComment },
    signatureData: { ...initialSignatureData },
    images: { ...initialImages },
    theme: { ...defaultTheme },
    border: { ...defaultBorder },
    layout: getDefaultLayoutConfig(),
    createdAt: now,
    updatedAt: now,
    status: 'Saved'
  };
};

export const createBlankRecord = (userId?: string): CertificateRecord => {
  const now = new Date().toISOString();
  return {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `rec-${Date.now()}`,
    userId: userId || defaultUser.id,
    defaultData: {
      governamentHeading: 'CERTIFICATE MANAGEMENT SYSTEM — DEMO',
      governamentDepartment: 'Independent Project Prototype',
      policeVereficationheading: 'SAMPLE VERIFICATION CERTIFICATE',
      certifacteHeading: 'For Demonstration Purposes Only',
      issuedByHeading: '',
      serialNumberPrefix: '',
      serialNumber: '',
      teluguHeading1: 'డెమో సర్టిఫికేట్',
      teluguHeading2: 'అధికారిక ప్రభుత్వ పత్రం కాదు',
      noteText: 'Demo only. This document is not digitally signed, cannot be officially verified, and must not be used as a government record.',
    },
    userApllicationData: {
      applicationNo: '',
      applicationDateOfMonthYear: '',
      applicationName: '',
      barCodeImage: initialImages.barcode,
      applicationNoBarCode: '',
      applicationIssuedDateOfMonthYear: ''
    },
    approvalCommentSubject: {
      name: '',
      age: '',
      village: '',
      district: '',
      state: 'Andhra Pradesh',
      occupation: '',
      reason: ''
    },
    approvalCommnet: {
      approvalCommnetName: '',
      approvalCommnetAge: '',
      approvalCommnetFatherName: '',
      approvalCommnetDoorNumber: '',
      approvalCommnetVilage: '',
      approvalCommnetMandal: '',
      approvalCommnetDistic: '',
      approvalCommnetState: 'Andhra Pradesh',
      approvalCommnetPoliceStation: '',
      approvalCommnetDate: ''
    },
    signatureData: { ...initialSignatureData },
    images: { ...initialImages },
    theme: { ...defaultTheme },
    border: { ...defaultBorder },
    layout: getDefaultLayoutConfig(),
    createdAt: now,
    updatedAt: now,
    status: 'Draft'
  };
};

// Legacy placeholder values that used to be saved as real field data (e.g. "SAMPLE-0001",
// "DEMO-0001") before the inputs were fixed to start blank. Any record loaded from
// IndexedDB/drafts that still carries one of these exact values has it scrubbed here so old
// saved/sample data never reappears — only what the user actually types is ever shown.
const LEGACY_SAMPLE_VALUES = new Set(['sample-0001', 'demo-0001', 'sample0001', 'demo0001']);

const stripIfLegacySample = (value?: string): string =>
  value && LEGACY_SAMPLE_VALUES.has(value.trim().toLowerCase()) ? '' : (value ?? '');

export const stripLegacySampleValues = (record: CertificateRecord): CertificateRecord => ({
  ...record,
  defaultData: {
    ...record.defaultData,
    serialNumber: stripIfLegacySample(record.defaultData?.serialNumber)
  },
  userApllicationData: {
    ...record.userApllicationData,
    applicationNo: stripIfLegacySample(record.userApllicationData?.applicationNo),
    applicationNoBarCode: stripIfLegacySample(record.userApllicationData?.applicationNoBarCode)
  }
});
