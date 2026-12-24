export type KinshipPhraseKey = 'son_of' | 'daughter_of' | 'wife_of' | 'husband_of' | 'custom';

export interface DefaultData {
  governamentHeading: string;
  governamentDepartment: string;
  policeVereficationheading: string;
  certifacteHeading: string;
  issuedByHeading: string;
  serialNumberPrefix?: string;
  serialNumber?: string;
  teluguHeading1?: string;
  teluguHeading2?: string;
  noteText?: string;
  noteLabel?: string;
  applicationNoLabel?: string;
  applicationDateLabel?: string;
  barcodeBlockLabel?: string;
  approverCommentsHeading?: string;
  /** Replaces hardcoded "s/o." in approval paragraph (son of, daughter of, etc.) */
  kinshipPhraseKey?: KinshipPhraseKey;
  kinshipPhraseCustom?: string;
  approvalIntroText?: string;
  approvalAgeSuffix?: string;
  approvalResidenceText?: string;
  approvalCriminalCasesText?: string;
  approvalDatePrefix?: string;
}

export interface UserApplicationData {
  applicationNo: string;
  applicationDateOfMonthYear: string;
  applicationName?: string;
  /** Optional manual override; when empty, barcode is generated from applicationNoBarCode. */
  barCodeImage: string;
  applicationNoBarCode: string;
  applicationIssuedDateOfMonthYear: string;
  useManualBarcodeImage?: boolean;
}

export interface ApprovalCommentSubject {
  name: string;
  age: number | string;
  village: string;
  district: string;
  state: string;
  occupation: string;
  reason: string;
}

export interface ApprovalComment {
  approvalCommnetName: string;
  approvalCommnetAge: string;
  approvalCommnetFatherName: string;
  approvalCommnetDoorNumber: string;
  approvalCommnetVilage: string;
  approvalCommnetMandal: string;
  approvalCommnetDistic: string;
  approvalCommnetState: string;
  approvalCommnetPoliceStation: string;
  approvalCommnetDate: string;
}

export interface SignatureData {
  certifiedByLabel: string;
  signatureImage: string;
  signatureName: string;
  signatureDesignation: string;
  signatureNamePrefix?: string;
  signatureDesignationPrefix?: string;
}

export interface CertificateImages {
  governmentLogo: string;
  governmentLogoRight?: string;
  borderImage?: string;
  commonOrnament?: string;
  policeLogo: string;
  watermarkLogo: string;
  emblemLogo: string;
  barcode: string;
  signature: string;
  symbolBadge: string;
  esdLogo: string;
  footerBadge: string;
}

export type ThemeStyle =
  | 'default'
  | 'classic'
  | 'modern'
  | 'emblem'
  | 'tricolor'
  | 'revenue'
  | 'khadi'
  | 'legal'
  | 'custom';

export interface ThemeSettings {
  id: ThemeStyle;
  name: string;
  background?: string;
  customBgUrl?: string;
  bgOpacity?: number;
  bgSize?: string;
  bgPosition?: string;
}

export type BorderStyleType =
  | 'default'
  | 'classic'
  | 'double'
  | 'minimal'
  | 'decorative'
  | 'custom'
  | 'triple'
  | 'dotted'
  | 'ridge'
  | 'stamp'
  | 'floral'
  | 'scalloped'
  | 'beaded'
  | 'rope'
  | 'zigzag'
  | 'corner-bloom';

export type InnerFrameStyle = 'solid' | 'double' | 'dashed' | 'dotted' | 'groove' | 'ridge';

export interface InnerFrameSettings {
  enabled: boolean;
  style: InnerFrameStyle;
  width: number; // in px
  color: string;
  opacity: number; // 0 to 1
  /** Gap in px between the outer frame and this inner frame */
  offset: number;
}

export interface BorderSettings {
  style: BorderStyleType;
  /** Government-style preset (ap-official, ap-gold, etc.) */
  presetId?: string;
  width: number; // in px
  color: string;
  radius: number; // in px
  opacity: number; // 0 to 1
  pattern?: string;
  frameInset?: number;
  bandOpacity?: number;
  cornerOpacity?: number;
  showCornerOrnaments?: boolean;
  /** Optional secondary border drawn inside the main frame, independently customizable */
  innerFrame?: InnerFrameSettings;
}

export interface ElementLayout {
  x?: number;
  y?: number;
  width?: number | string;
  height?: number | string;
  scale?: number;
  scaleX?: number; // Text width / transform scaleX multiplier (0.8 = 80%, 1.0 = 100%, 1.2 = 120%)
  scaleY?: number; // Transform scaleY multiplier
  rotation?: number; // Rotation in degrees (-180 to 180)
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number | string;
  fontStyle?: 'normal' | 'italic' | 'oblique';
  letterSpacing?: number;
  lineHeight?: number;
  color?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  opacity?: number;
  visible?: boolean;
  locked?: boolean;
  lockAspectRatio?: boolean;
  aspectRatio?: number; // width / height
}

export type CanvasPresetType = 'a4-standard' | 'a4-300dpi' | 'fhd' | '4k' | 'custom';

export interface CanvasDimensions {
  width: number; // e.g. 860, 1920, 2480
  height: number; // e.g. 1215, 1080, 3508
  preset?: CanvasPresetType;
  dpi?: number; // 72, 150, 300
}

export interface CertificateLayoutConfig {
  elements: {
    [elementKey: string]: ElementLayout;
  };
  canvas?: CanvasDimensions;
  showGrid?: boolean;
  gridSize?: number;
  snapToGrid?: boolean;
  showSafeArea?: boolean;
  showCenterAxis?: boolean;
}

export interface PrintHistory {
  timestamp: string;
  userId: string;
}

export interface CertificateRecord {
  id: string;
  userId?: string;
  defaultData: DefaultData;
  userApllicationData: UserApplicationData;
  approvalCommentSubject: ApprovalCommentSubject;
  approvalCommnet: ApprovalComment;
  signatureData?: SignatureData;
  images?: CertificateImages;
  theme?: ThemeSettings;
  border?: BorderSettings;
  layout?: CertificateLayoutConfig;
  createdAt: string;
  updatedAt: string;
  status?: 'Draft' | 'Saved' | 'Active' | 'Revoked' | 'Expired';
  printStatus?: boolean;
  lastPrinted?: PrintHistory;
  /**
   * Internal: when an in-progress edit of an already-saved record is auto-saved
   * as a crash-recovery draft, this preserves that record's real `id` so restoring
   * the draft later updates the original record instead of creating a duplicate.
   */
  draftOriginalId?: string;
  /** 'ocr' when the certificate was filled from a scanned card; such records are listed on the Cards page. */
  source?: 'ocr';
}

export type PaperSize = 'a4' | 'a3' | 'letter' | 'legal' | 'custom';
export type PageOrientation = 'portrait' | 'landscape';

export interface PrintSettings {
  x: number; // in mm (-20 to 20)
  y: number; // in mm (-20 to 20)
  scale: number; // in % (80 to 120)
  paperSize?: PaperSize;
  orientation?: PageOrientation;
  fitToPage?: boolean;
  centerHorizontally?: boolean;
  centerVertically?: boolean;
  margins?: 'none' | 'minimum' | 'standard';
}

export interface ExportSettings {
  resolutionMultiplier: 1 | 2 | 3 | number; // 1x, 2x, 3x, or custom
  customWidth?: number;
  customHeight?: number;
  dpi?: number;
  format?: 'pdf' | 'png' | 'jpeg';
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  authProvider: 'google' | 'email' | 'magic_link' | 'guest';
  role?: 'user' | 'issuer' | 'reviewer' | 'admin' | 'super_admin';
  accountStatus?: 'active' | 'suspended' | 'deactivated';
  institutionId?: string;
}

export type ViewType = 'new' | 'preview' | 'layout' | 'records' | 'last-output' | 'themes' | 'images' | 'print-settings' | 'info' | 'verify' | 'profile' | 'aadhaar-ocr' | 'ocr-cards';
