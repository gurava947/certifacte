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
  governamentHeading: 'DEMO DEPARTMENT',
  governamentDepartment: 'Independent Project Prototype',
  policeVereficationheading: 'TRAINING COMPLETION CERTIFICATE',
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
  kinshipPhraseCustom: '',
  approvalIntroText: 'This is to certify that Sri',
  approvalAgeSuffix: 'yrs,',
  approvalResidenceText: 'is residing within the limits of',
  approvalCriminalCasesText:
    'and he has not involved in any criminal cases and no cases pending against him, as per records available in',
  approvalDatePrefix: 'as on'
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
  // Intentionally blank — no "Demo Signatory" placeholder text, so the actual signing
  // officer's own name is what gets typed and printed, never a leftover demo value.
  signatureName: '',
  signatureDesignation: 'Prototype Editor',
  signatureNamePrefix: 'Name:',
  signatureDesignationPrefix: 'Designation:'
};

export const DEMO_LOGO = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><circle cx="100" cy="100" r="92" fill="#fff" stroke="#64748b" stroke-width="6" stroke-dasharray="12 8"/><text x="100" y="94" text-anchor="middle" font-family="Arial" font-size="40" font-weight="700" fill="#475569">DEMO</text><text x="100" y="138" text-anchor="middle" font-family="Arial" font-size="34" fill="#475569">LOGO</text></svg>'
);

/** The user's own uploaded logo, or the demo placeholder. Old records still hold the former built-in emblem URLs. */
export const logoSrc = (value?: string): string =>
  value && !/Emblem_of_Andhra_Pradesh|Appolice_emblem/.test(value) ? value : DEMO_LOGO;

export const initialImages: CertificateImages = {
  governmentLogo: '',
  governmentLogoRight: '',
  policeLogo: '',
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
  showCornerOrnaments: true,
  innerFrame: {
    enabled: false,
    style: 'solid',
    width: 1,
    color: '#138808',
    opacity: 0.6,
    offset: 10
  }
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
      governamentHeading: 'DEMO DEPARTMENT',
      governamentDepartment: 'Independent Project Prototype',
      policeVereficationheading: 'TRAINING COMPLETION CERTIFICATE',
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
