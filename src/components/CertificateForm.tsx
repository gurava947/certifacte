import React, { useState, useEffect, useRef, useCallback, useDeferredValue } from 'react';
import { withCleanAddress } from '../utils/certificateAutoPopulate';
import { CertificateDocument } from './CertificateDocument';
import { DEMO_INSTITUTE, DEMO_TITLE } from '../utils/ownHeading';
import {
  CertificateRecord,
  DefaultData,
  UserApplicationData,
  ApprovalCommentSubject,
  ApprovalComment,
  SignatureData
} from '../types';
import { KINSHIP_PHRASE_OPTIONS } from '../utils/kinshipPhrase';
import {
  initialDefaultData,
  initialUserApplicationData,
  initialApprovalCommentSubject,
  initialApprovalComment,
  initialSignatureData,
  createBlankRecord,
  stripLegacySampleValues
} from '../utils/defaultData';
import { CommonFields, applyCommonField, applyCommonDate } from './CommonFields';
import { saveDraft, getDraft, deleteDraft } from '../db/indexedDB';
import {
  Eye,
  Save,
  RotateCcw,
  Sparkles,
  Building2,
  User,
  FileText,
  CheckCircle2,
  ShieldCheck,
  PenTool,
  Upload,
  Clock,
  Database,
  RefreshCw,
  AlertCircle,
  Check,
  CloudOff
} from 'lucide-react';
import { cleanSignaturePhoto, fileToDataUrl, getImageUploadError, SignatureInkColor } from '../utils/imageUploads';

interface CertificateFormProps {
  currentRecord: CertificateRecord | null;
  userId?: string;
  /** Called with every edit, so the preview shows it however it is opened. */
  onChange: (record: CertificateRecord) => void;
  onGeneratePreview: (record: CertificateRecord) => void;
  onSave: (record: CertificateRecord) => void;
  onClear: () => void;
  isEditing: boolean;
}

export const CertificateForm: React.FC<CertificateFormProps> = ({
  currentRecord,
  userId,
  onChange,
  onGeneratePreview,
  onSave,
  onClear,
  isEditing
}) => {
  const [formData, setFormData] = useState<CertificateRecord>(() => {
    return currentRecord ? withCleanAddress(stripLegacySampleValues(currentRecord)) : createBlankRecord(userId);
  });

  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [lastAutoSaveTime, setLastAutoSaveTime] = useState<string | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [recoveredDraft, setRecoveredDraft] = useState<CertificateRecord | null>(null);
  const [showDraftBanner, setShowDraftBanner] = useState<boolean>(false);
  const [secondsUntilNextSave, setSecondsUntilNextSave] = useState<number>(30);
  const [signaturePhotoSource, setSignaturePhotoSource] = useState<string | null>(null);
  const [signatureCleanupStrength, setSignatureCleanupStrength] = useState(65);
  const [signatureInkColor, setSignatureInkColor] = useState<SignatureInkColor>('original');
  const [signatureUploadStatus, setSignatureUploadStatus] = useState<{ message: string; error?: boolean } | null>(null);

  const sigFileRef = useRef<HTMLInputElement>(null);
  const barcodeFileRef = useRef<HTMLInputElement>(null);
  const signatureProcessingId = useRef(0);
  /** The record as it last came in, and as it last went out: only real edits are passed on. */
  const receivedRef = useRef<CertificateRecord>(formData);
  const sentRef = useRef<CertificateRecord | null>(null);
  const formDataRef = useRef<CertificateRecord>(formData);
  const isDirtyRef = useRef<boolean>(isDirty);

  // Keep refs in sync for the interval callback
  useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  // When currentRecord prop changes (e.g. user clicked Edit in Saved Records), update local form state
  useEffect(() => {
    if (currentRecord && currentRecord !== sentRef.current) {
      const received = withCleanAddress(stripLegacySampleValues(currentRecord));
      receivedRef.current = received;
      setFormData(received);
      if (currentRecord.updatedAt) {
        setLastAutoSaveTime(formatTimeHHMMSS(currentRecord.updatedAt));
      }
      setIsDirty(false);
    }
  }, [currentRecord]);

  useEffect(() => {
    if (formData === receivedRef.current || formData === sentRef.current) return;
    sentRef.current = formData;
    onChange(formData);
  }, [formData, onChange]);

  // Format timestamp to HH:MM:SS
  const formatTimeHHMMSS = (isoString?: string | Date) => {
    if (!isoString) {
      const now = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    }
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return String(isoString);
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    } catch {
      return String(isoString);
    }
  };

  // Perform the draft auto-save operation
  const performDraftAutoSave = useCallback(async (forced: boolean = false) => {
    // Only auto-save if user made changes or if manually forced
    if (!isDirtyRef.current && !forced) {
      return;
    }

    try {
      setAutoSaveStatus('saving');
      const recordToSave = {
        ...formDataRef.current,
        userId: userId || formDataRef.current.userId
      };
      const saved = await saveDraft(recordToSave, userId);
      const timeStr = formatTimeHHMMSS(saved.updatedAt);
      setLastAutoSaveTime(timeStr);
      setAutoSaveStatus('saved');
      setIsDirty(false);

      // Revert status to 'idle' after 3.5 seconds
      setTimeout(() => {
        setAutoSaveStatus((prev) => (prev === 'saved' ? 'idle' : prev));
      }, 3500);
    } catch (err) {
      console.error('Auto-save draft failed:', err);
      setAutoSaveStatus('error');
    }
  }, [userId]);

  // Check for recovered draft on mount (for crash recovery)
  useEffect(() => {
    async function checkForDraft() {
      // If we are editing an existing record, don't prompt crash recovery unless needed
      if (isEditing) return;

      try {
        const draft = await getDraft(userId);
        if (draft) {
          // Check if draft has substantial data (e.g. applicant name or custom text)
          const hasData = Boolean(
            draft.approvalCommentSubject?.name ||
            draft.userApllicationData?.applicationNo ||
            draft.approvalCommnet?.approvalCommnetName
          );

          if (hasData) {
            setRecoveredDraft(draft);
            setShowDraftBanner(true);
          }
        }
      } catch (err) {
        console.error('Error checking for existing draft:', err);
      }
    }

    checkForDraft();
  }, [userId, isEditing]);

  // 30-Second Auto-Save Interval Timer
  useEffect(() => {
    // Timer to save every 30 seconds
    const interval = setInterval(() => {
      performDraftAutoSave(false);
      setSecondsUntilNextSave(30);
    }, 30000);

    // 1-second countdown tick for user feedback
    const countdownInterval = setInterval(() => {
      setSecondsUntilNextSave((prev) => (prev <= 1 ? 30 : prev - 1));
    }, 1000);

    return () => {
      clearInterval(interval);
      clearInterval(countdownInterval);
    };
  }, [performDraftAutoSave]);

  // Handlers for nested state updates (all mark form as dirty)
  // Typing stays quick on slow phones: the certificate is redrawn just after the letters appear.
  const previewData = useDeferredValue(formData);

  const handleDefaultDataChange = (field: keyof DefaultData, value: string) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      defaultData: {
        ...prev.defaultData,
        [field]: value
      }
    }));
  };

  const handleApplicationDataChange = (
    field: keyof UserApplicationData,
    value: string | boolean
  ) => {
    setIsDirty(true);
    setFormData((prev) => {
      const app = { ...prev.userApllicationData, [field]: value };

      if (field === 'applicationNo' && typeof value === 'string') {
        const code = value.replace(/^\s*:?\s*/, '').trim();
        app.applicationNo = code;
        app.applicationNoBarCode = code.replace(/\s+/g, '');
      }
      if (field === 'applicationDateOfMonthYear' && typeof value === 'string') {
        const dateVal = value.replace(/^\s*:?\s*/, '').trim();
        app.applicationDateOfMonthYear = dateVal;
      }
      if (field === 'applicationNoBarCode' && typeof value === 'string') {
        app.applicationNoBarCode = value.replace(/\s+/g, '').trim();
      }

      return { ...prev, userApllicationData: app };
    });
  };

  const handleCommonChange = (field: keyof ApprovalCommentSubject, value: string) => {
    setIsDirty(true);
    setFormData((prev) => applyCommonField(prev, field, value));
  };

  const handleSubjectChange = (field: keyof ApprovalCommentSubject, value: string | number) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      approvalCommentSubject: {
        ...prev.approvalCommentSubject,
        [field]: value
      }
    }));
  };

  const handleApprovalCommentChange = (field: keyof ApprovalComment, value: string) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      approvalCommnet: {
        ...prev.approvalCommnet,
        [field]: value
      }
    }));
  };

  const handleSignatureDataChange = (field: keyof SignatureData, value: string) => {
    setIsDirty(true);
    setFormData((prev) => ({
      ...prev,
      signatureData: {
        ...(prev.signatureData || initialSignatureData),
        [field]: value
      }
    }));
  };

  const handleSignatureUpload = async (file: File) => {
    if (!file) return;
    signatureProcessingId.current += 1;
    const validationError = getImageUploadError(file);
    if (validationError) {
      setSignaturePhotoSource(null);
      setSignatureUploadStatus({ message: validationError, error: true });
      return;
    }
    try {
      setSignatureUploadStatus({ message: 'Preparing signature photo…' });
      setSignaturePhotoSource(await fileToDataUrl(file));
    } catch (error) {
      setSignaturePhotoSource(null);
      setSignatureUploadStatus({
        message: error instanceof Error ? `Signature image could not be read: ${error.message}` : 'Signature image could not be read.',
        error: true
      });
    }
  };

  const handleSignatureUrlChange = (value: string) => {
    signatureProcessingId.current += 1;
    setSignaturePhotoSource(null);
    setSignatureUploadStatus(null);
    handleSignatureDataChange('signatureImage', value);
  };

  const handleBarcodeUpload = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        handleApplicationDataChange('barCodeImage', result);
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (!signaturePhotoSource) return;
    const processingId = ++signatureProcessingId.current;
    setSignatureUploadStatus({ message: 'Removing paper background while preserving ink…' });
    cleanSignaturePhoto(signaturePhotoSource, signatureCleanupStrength, signatureInkColor)
      .then((result) => {
        if (signatureProcessingId.current !== processingId) return;
        handleSignatureDataChange('signatureImage', result);
        setSignatureUploadStatus({ message: 'Signature cleaned. The paper background is transparent.' });
      })
      .catch((error: unknown) => {
        if (signatureProcessingId.current !== processingId) return;
        setSignatureUploadStatus({
          message: error instanceof Error ? `Signature processing failed: ${error.message}` : 'Signature processing failed. Please try another image.',
          error: true
        });
      });
    return () => {
      if (signatureProcessingId.current === processingId) signatureProcessingId.current += 1;
    };
  }, [signaturePhotoSource, signatureCleanupStrength, signatureInkColor]);

  // Restore Recovered Draft
  const handleRestoreDraft = () => {
    if (recoveredDraft) {
      // If this draft was auto-saved while editing an already-saved record, restore it
      // under that record's real id so saving later updates it instead of creating a duplicate.
      const { draftOriginalId, ...rest } = recoveredDraft;
      setFormData(withCleanAddress(stripLegacySampleValues({
        ...rest,
        id: draftOriginalId || recoveredDraft.id
      } as CertificateRecord)));
      setLastAutoSaveTime(formatTimeHHMMSS(recoveredDraft.updatedAt));
      setIsDirty(false);
      setShowDraftBanner(false);
    }
  };

  // Discard Recovered Draft
  const handleDiscardDraft = async () => {
    try {
      await deleteDraft(userId);
      setRecoveredDraft(null);
      setShowDraftBanner(false);
    } catch (err) {
      console.error('Failed to discard draft:', err);
    }
  };

  // Helper to load standard sample template data
  const handleLoadSample = () => {
    setIsDirty(true);
    setFormData({
      id: isEditing ? formData.id : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `rec-${Date.now()}`),
      userId: formData.userId || userId,
      defaultData: { ...initialDefaultData },
      userApllicationData: { ...initialUserApplicationData },
      approvalCommentSubject: { ...initialApprovalCommentSubject },
      approvalCommnet: { ...initialApprovalComment },
      signatureData: { ...initialSignatureData },
      images: formData.images,
      theme: formData.theme,
      border: formData.border,
      createdAt: formData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'Draft'
    });
  };

  const handleManualSaveDraft = async () => {
    await performDraftAutoSave(true);
  };

  const handleClearFormClick = async () => {
    try {
      await deleteDraft(userId);
    } catch (err) {
      console.warn('Draft deletion notice:', err);
    }
    setIsDirty(false);
    setLastAutoSaveTime(null);
    onClear();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGeneratePreview(formData);
  };

  const handleOfficialSave = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDirty(false);
    onSave(formData);
  };

  const signature = formData.signatureData || initialSignatureData;

  return (
    <div className="management-ui certificate-data-form gov-page-shell max-w-5xl">
      {/* Draft Crash Recovery Banner */}
      {showDraftBanner && recoveredDraft && (
        <div
          id="draft-recovery-banner"
          className="mb-5 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-amber-950">Auto-Saved Draft Recovered</h4>
                <span className="text-[11px] font-mono bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-medium">
                  {formatTimeHHMMSS(recoveredDraft.updatedAt)}
                </span>
              </div>
              <p className="text-xs text-amber-900/80 mt-0.5">
                We found an uncommitted draft for applicant{' '}
                <strong className="font-semibold text-amber-950">
                  {recoveredDraft.approvalCommentSubject?.name || 'Unnamed Applicant'}
                </strong>{' '}
                from your previous session. Would you like to restore it?
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center flex-shrink-0">
            <button
              type="button"
              id="btn-discard-recovered-draft"
              onClick={handleDiscardDraft}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              Discard Draft
            </button>
            <button
              type="button"
              id="btn-restore-recovered-draft"
              onClick={handleRestoreDraft}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Restore Draft</span>
            </button>
          </div>
        </div>
      )}

      {/* Header Banner with Auto-Save Indicator */}
      <div className="gov-section gov-section--meta p-5 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  isEditing
                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                    : 'gov-soft-success'
                }`}
              >
                {isEditing ? 'Editing Existing Record' : 'New Certificate Form'}
              </span>

              {/* Small Status Indicator: Last saved: [HH:MM:SS] */}
              <div
                id="last-saved-status-indicator"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold gov-soft-success shadow-2xs transition-all"
                title="Dynamic timestamp of last successful auto-save to IndexedDB"
              >
                <Clock className="w-3 h-3 gov-icon-application" />
                <span>
                  {lastAutoSaveTime ? `Last saved: ${lastAutoSaveTime}` : 'Last saved: --:--:--'}
                </span>
              </div>

              {/* Auto-Save Engine State Badge */}
              <div
                id="auto-save-indicator-badge"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs border font-medium transition-all ${
                  autoSaveStatus === 'saving'
                    ? 'bg-sky-50 text-sky-800 border-sky-300 animate-pulse'
                    : autoSaveStatus === 'saved'
                    ? 'gov-soft-success'
                    : autoSaveStatus === 'error'
                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                    : isDirty
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
                title="Your form is automatically saved to IndexedDB every 30 seconds to protect against browser crashes."
              >
                {autoSaveStatus === 'saving' ? (
                  <>
                    <RefreshCw className="w-3 h-3 animate-spin text-sky-600" />
                    <span>Saving draft to IndexedDB...</span>
                  </>
                ) : autoSaveStatus === 'saved' ? (
                  <>
                    <Check className="w-3 h-3 gov-icon-application" />
                    <span>Auto-save synced</span>
                  </>
                ) : autoSaveStatus === 'error' ? (
                  <>
                    <CloudOff className="w-3 h-3 text-rose-600" />
                    <span>Auto-save failed</span>
                  </>
                ) : isDirty ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
                    <span>Unsaved edits (Next save: {secondsUntilNextSave}s)</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3 h-3 gov-icon-application" />
                    <span>Auto-save active (30s)</span>
                  </>
                )}
              </div>

              {isEditing && formData.id && (
                <span className="text-xs font-mono text-slate-500">ID: {formData.id.slice(0, 8)}...</span>
              )}
            </div>

            <h2 className="text-xl font-bold text-slate-900 mt-1.5">
              {isEditing ? 'Modify Certificate Data' : 'Certificate Data Entry Form'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
              <span>All changes are automatically protected in IndexedDB every 30 seconds.</span>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              id="manual-save-draft-btn"
              onClick={handleManualSaveDraft}
              className="gov-btn gov-btn--secondary"
              title="Immediately save current state as draft in IndexedDB"
            >
              <Database className="w-3.5 h-3.5" />
              Save Draft Now
            </button>

            <button type="button" id="load-sample-btn" onClick={handleLoadSample} className="gov-btn gov-btn--secondary">
              <Sparkles className="w-3.5 h-3.5" />
              Load Sample
            </button>

          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <CommonFields record={formData} onChange={handleCommonChange}
          onDateChange={(value) => {
            setIsDirty(true);
            setFormData((prev) => applyCommonDate(prev, value));
          }}
        />

        {/* SECTION 1: Government & Certificate Headings */}
        <div className="gov-section gov-section--demo">
          <div className="gov-section__head">
            <Building2 className="w-5 h-5 " />
            <div>
              <h3 className="text-sm font-bold text-slate-900">1. Demo Header & Project Headings</h3>
              <p className="text-xs text-slate-500">Configure fictional header text and Telugu headings for this prototype</p>
            </div>
          </div>
          <div className="gov-section__body grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="gov-inset-card sm:col-span-2 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-amber-950">Certificate top Telugu lines (demo)</h4>
                <p className="text-xs text-amber-900/80 mt-0.5">
                  సర్టిఫికేట్ పైన కనిపించే ఆ రెండు తెలుగు వరుసలు — ఇక్కడ మార్చండి.
                </p>
              </div>
              <div>
                <label htmlFor="form-telugu-h1" className="block text-xs font-semibold text-slate-800 mb-1">
                  Line 1 — green heading (ఉదా: డెమో సర్టిఫికేట్)
                </label>
                <input
                  id="form-telugu-h1"
                  type="text"
                  lang="te"
                  value={formData.defaultData.teluguHeading1 ?? ''}
                  onChange={(e) => handleDefaultDataChange('teluguHeading1', e.target.value)}
                  placeholder="డెమో సర్టిఫికేట్"
                  className="gov-input w-full text-base"
                />
              </div>
              <div>
                <label htmlFor="form-telugu-h2" className="block text-xs font-semibold text-slate-800 mb-1">
                  Line 2 — disclaimer (ఉదా: అధికారిక ప్రభుత్వ పత్రం కాదు)
                </label>
                <input
                  id="form-telugu-h2"
                  type="text"
                  lang="te"
                  value={formData.defaultData.teluguHeading2 ?? ''}
                  onChange={(e) => handleDefaultDataChange('teluguHeading2', e.target.value)}
                  placeholder="అధికారిక ప్రభుత్వ పత్రం కాదు"
                  className="gov-input w-full text-base"
                />
              </div>
            </div>

            <div>
              <label htmlFor="form-gov-heading" className="block text-xs font-semibold text-slate-700 mb-1">
                Institute Name (line 1)
              </label>
              <input
                id="form-gov-heading"
                type="text"
                value={formData.defaultData.governamentHeading}
                onChange={(e) => handleDefaultDataChange('governamentHeading', e.target.value)}
                placeholder={DEMO_INSTITUTE}
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>

            <div>
              <label htmlFor="form-gov-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                Department (line 2)
              </label>
              <input
                id="form-gov-dept"
                type="text"
                value={formData.defaultData.governamentDepartment}
                onChange={(e) => handleDefaultDataChange('governamentDepartment', e.target.value)}
                placeholder="Independent Project Prototype"
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>

            <div>
              <label htmlFor="form-police-verif-heading" className="block text-xs font-semibold text-slate-700 mb-1">
                Certificate Title (line 3)
              </label>
              <input
                id="form-police-verif-heading"
                type="text"
                value={formData.defaultData.policeVereficationheading}
                onChange={(e) => handleDefaultDataChange('policeVereficationheading', e.target.value)}
                placeholder={DEMO_TITLE}
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>

            <div>
              <label htmlFor="form-cert-heading" className="block text-xs font-semibold text-slate-700 mb-1">
                Subheading (line 4)
              </label>
              <input
                id="form-cert-heading"
                type="text"
                value={formData.defaultData.certifacteHeading}
                onChange={(e) => handleDefaultDataChange('certifacteHeading', e.target.value)}
                placeholder="For Demonstration Purposes Only"
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="form-issued-by-heading" className="block text-xs font-semibold text-slate-700 mb-1">
                Issued By (line 5)
              </label>
              <input
                id="form-issued-by-heading"
                type="text"
                value={formData.defaultData.issuedByHeading}
                onChange={(e) => handleDefaultDataChange('issuedByHeading', e.target.value)}
                placeholder="Generated locally by the demo editor"
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>

            <div>
              <label htmlFor="form-serial-no" className="block text-xs font-semibold text-slate-700 mb-1">
                APESD Serial Number
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.defaultData.serialNumberPrefix || ''}
                  onChange={(e) => handleDefaultDataChange('serialNumberPrefix', e.target.value)}
                  onFocus={(e) => e.target.select()}
                  placeholder="APESD AE : "
                  className="gov-input w-32 text-sm font-mono text-slate-600"
                />
                <input
                  id="form-serial-no"
                  type="text"
                  value={formData.defaultData.serialNumber || ''}
                  onChange={(e) => handleDefaultDataChange('serialNumber', e.target.value)}
                  onFocus={(e) => e.target.select()}
                  placeholder="0740323"
                  className="gov-input flex-1 text-sm font-mono font-bold"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="form-note-text" className="block text-xs font-semibold text-slate-700 mb-1">
                Footer note text
              </label>
              <textarea
                id="form-note-text"
                rows={2}
                value={formData.defaultData.noteText || ''}
                onChange={(e) => handleDefaultDataChange('noteText', e.target.value)}
                placeholder="Demo only. This document is not digitally signed…"
                className="gov-input"
              />
            </div>

            <div>
              <label htmlFor="form-note-label" className="block text-xs font-semibold text-slate-700 mb-1">
                Footer note label
              </label>
              <input
                id="form-note-label"
                type="text"
                value={formData.defaultData.noteLabel || 'Note'}
                onChange={(e) => handleDefaultDataChange('noteLabel', e.target.value)}
                className="gov-input"
              />
            </div>

            <div>
              <label htmlFor="form-approver-heading" className="block text-xs font-semibold text-slate-700 mb-1">
                Approver section heading
              </label>
              <input
                id="form-approver-heading"
                type="text"
                value={formData.defaultData.approverCommentsHeading || 'Approver comments'}
                onChange={(e) => handleDefaultDataChange('approverCommentsHeading', e.target.value)}
                className="gov-input"
              />
            </div>

            <div>
              <label htmlFor="form-app-no-label" className="block text-xs font-semibold text-slate-700 mb-1">
                “Application No” label (certificate)
              </label>
              <input
                id="form-app-no-label"
                type="text"
                value={formData.defaultData.applicationNoLabel || 'Application No'}
                onChange={(e) => handleDefaultDataChange('applicationNoLabel', e.target.value)}
                className="gov-input"
              />
            </div>

            <div>
              <label htmlFor="form-app-date-label" className="block text-xs font-semibold text-slate-700 mb-1">
                “Application Date” label (certificate)
              </label>
              <input
                id="form-app-date-label"
                type="text"
                value={formData.defaultData.applicationDateLabel || 'Application Date'}
                onChange={(e) => handleDefaultDataChange('applicationDateLabel', e.target.value)}
                className="gov-input"
              />
            </div>
          </div>
        </div>

        <div className="gov-section">
          <div className="gov-section__head">
            <Eye className="w-5 h-5" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Live preview</h3>
              <p className="text-xs text-slate-500">The certificate changes as you type.</p>
            </div>
          </div>
          <div className="gov-section__body p-2! max-w-4xl mx-auto overflow-x-auto">
            <CertificateDocument renderMode="Preview" record={previewData} />
          </div>
        </div>

        {/* SECTION 2: Application Details & Barcode */}
        <div className="gov-section gov-section--application">
          <div className="gov-section__head">
            <FileText className="w-5 h-5 " />
            <div>
              <h3 className="text-sm font-bold text-slate-900">2. Application Tracking & Barcode Data</h3>
              <p className="text-xs text-slate-500">Application identifier, timestamps, and scannable barcode details</p>
            </div>
          </div>
          <div className="gov-section__body grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="form-app-no" className="block text-xs font-semibold text-slate-700 mb-1">
                Application No (Display)
              </label>
              <input
                id="form-app-no"
                type="text"
                value={formData.userApllicationData.applicationNo}
                onChange={(e) => handleApplicationDataChange('applicationNo', e.target.value)}
                onFocus={(e) => e.target.select()}
                placeholder="Enter application number"
                className="w-full px-3 py-2 text-sm gov-input font-mono"
              />
            </div>

            <div>
              <label htmlFor="form-app-date" className="block text-xs font-semibold text-slate-700 mb-1">
                Application Date
              </label>
              <input
                id="form-app-date"
                type="text"
                value={formData.userApllicationData.applicationDateOfMonthYear}
                onChange={(e) => handleApplicationDataChange('applicationDateOfMonthYear', e.target.value)}
                placeholder="01/01/2026"
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>


            <div>
              <label htmlFor="form-barcode-no" className="block text-xs font-semibold text-slate-700 mb-1">
                Barcode Number
              </label>
              <input
                id="form-barcode-no"
                type="text"
                value={formData.userApllicationData.applicationNoBarCode}
                onChange={(e) => handleApplicationDataChange('applicationNoBarCode', e.target.value)}
                onFocus={(e) => e.target.select()}
                placeholder="1228989699889"
                className="w-full px-3 py-2 text-sm gov-input font-mono"
              />
            </div>

            <div className="gov-inset-card sm:col-span-2 !border-l-[var(--accent-application)] !bg-[#f4faf4]">
              <p className="text-xs font-semibold" style={{ color: 'var(--accent-application)' }}>
                Barcode is generated automatically from the barcode number above and updates in the preview.
              </p>
              <label className="mt-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!formData.userApllicationData.useManualBarcodeImage}
                  onChange={(e) => handleApplicationDataChange('useManualBarcodeImage', e.target.checked)}
                  className="rounded border-slate-300"
                />
                Use custom barcode image instead (optional)
              </label>
              {formData.userApllicationData.useManualBarcodeImage && (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    id="form-barcode-image"
                    type="text"
                    value={formData.userApllicationData.barCodeImage}
                    onChange={(e) => handleApplicationDataChange('barCodeImage', e.target.value)}
                    placeholder="https://… or upload"
                    className="gov-input flex-1 text-xs font-mono"
                  />
                  <input
                    type="file"
                    ref={barcodeFileRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleBarcodeUpload(file);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => barcodeFileRef.current?.click()}
                    className="px-3 py-2 text-xs font-semibold bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer flex items-center gap-1"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 3: Certificate Subject (Applicant Details) */}
        <div className="gov-section gov-section--applicant">
          <div className="gov-section__head">
            <User className="w-5 h-5 " />
            <div>
              <h3 className="text-sm font-bold text-slate-900">3. Certificate Subject (Applicant Details)</h3>
              <p className="text-xs text-slate-500">Occupation and purpose</p>
            </div>
          </div>
          <div className="gov-section__body grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">


            <div>
              <label htmlFor="form-subject-occupation" className="block text-xs font-semibold text-slate-700 mb-1">
                Occupation
              </label>
              <input
                id="form-subject-occupation"
                type="text"
                value={formData.approvalCommentSubject.occupation}
                onChange={(e) => handleSubjectChange('occupation', e.target.value)}
                placeholder="PRIVATE JOB"
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>




            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="form-subject-reason" className="block text-xs font-semibold text-slate-700 mb-1">
                Reason / Purpose Statement
              </label>
              <input
                id="form-subject-reason"
                type="text"
                value={formData.approvalCommentSubject.reason}
                onChange={(e) => handleSubjectChange('reason', e.target.value)}
                placeholder="requested certificate for job verification"
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>
          </div>
        </div>

        {/* SECTION 4: Approver Comments Details */}
        <div className="gov-section gov-section--approver">
          <div className="gov-section__head">
            <CheckCircle2 className="w-5 h-5 " />
            <div>
              <h3 className="text-sm font-bold text-slate-900">4. Completion Details</h3>
              <p className="text-xs text-slate-500">Remaining fields of the completion paragraph</p>
            </div>
          </div>
          <div className="gov-section__body grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">


            <div className="sm:col-span-2 lg:col-span-3 p-3 rounded-lg border border-[var(--gov-border)] bg-slate-50/80">
              <p className="text-xs font-bold text-slate-800 mb-2">Certificate text customization — relationship phrase</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="form-kinship-key" className="block text-xs font-semibold text-slate-700 mb-1">
                    Relationship on certificate (short form)
                  </label>
                  <select
                    id="form-kinship-key"
                    value={formData.defaultData.kinshipPhraseKey || 'son_of'}
                    onChange={(e) =>
                      handleDefaultDataChange('kinshipPhraseKey', e.target.value as typeof formData.defaultData.kinshipPhraseKey)
                    }
                    className="gov-input gov-select-modern w-full text-sm"
                  >
                    {KINSHIP_PHRASE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                {(formData.defaultData.kinshipPhraseKey || 'son_of') === 'custom' && (
                  <div>
                    <label htmlFor="form-kinship-custom" className="block text-xs font-semibold text-slate-700 mb-1">
                      Custom phrase
                    </label>
                    <input
                      id="form-kinship-custom"
                      type="text"
                      value={formData.defaultData.kinshipPhraseCustom || ''}
                      onChange={(e) => handleDefaultDataChange('kinshipPhraseCustom', e.target.value)}
                      placeholder="e.g. S/o. or C/o."
                      className="gov-input w-full text-sm"
                    />
                  </div>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                Certificate, PDF & print use the short form (S/o., D/o., W/o., H/o.) before the parent/spouse name below.
              </p>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  ['approvalIntroText', 'Text before applicant name', 'This is to certify that Sri'],
                  ['approvalAgeSuffix', 'Text after age', 'yrs,'],
                  ['approvalResidenceText', 'Text before police station', 'is residing within the limits of'],
                  [
                    'approvalCriminalCasesText',
                    'Text after police station',
                    'and he has not involved in any criminal cases and no cases pending against him, as per records available in'
                  ],
                  ['approvalDatePrefix', 'Text before date', 'as on']
                ] as const).map(([field, label, defaultValue]) => (
                  <div key={field}>
                    <label htmlFor={`form-${field}`} className="block text-xs font-semibold text-slate-700 mb-1">
                      {label}
                    </label>
                    <input
                      id={`form-${field}`}
                      type="text"
                      value={formData.defaultData[field] ?? defaultValue}
                      onChange={(e) => handleDefaultDataChange(field, e.target.value)}
                      placeholder={defaultValue}
                      className="gov-input w-full text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="form-appr-father" className="block text-xs font-semibold text-slate-700 mb-1">
                Parent / spouse name (after relationship phrase)
              </label>
              <input
                id="form-appr-father"
                type="text"
                value={formData.approvalCommnet.approvalCommnetFatherName}
                onChange={(e) => handleApprovalCommentChange('approvalCommnetFatherName', e.target.value)}
                placeholder="Subba Rao"
                className="w-full px-3 py-2 text-sm gov-input gov-input--approver"
              />
            </div>

            <div>
              <label htmlFor="form-appr-door" className="block text-xs font-semibold text-slate-700 mb-1">
                Door / House Number
              </label>
              <input
                id="form-appr-door"
                type="text"
                value={formData.approvalCommnet.approvalCommnetDoorNumber}
                onChange={(e) => handleApprovalCommentChange('approvalCommnetDoorNumber', e.target.value)}
                placeholder="D.No.6-84"
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>


            <div>
              <label htmlFor="form-appr-mandal" className="block text-xs font-semibold text-slate-700 mb-1">
                Mandal
              </label>
              <input
                id="form-appr-mandal"
                type="text"
                value={formData.approvalCommnet.approvalCommnetMandal}
                onChange={(e) => handleApprovalCommentChange('approvalCommnetMandal', e.target.value)}
                placeholder="Tadimalla, Mandal"
                className="w-full px-3 py-2 text-sm gov-input"
              />
            </div>


            <div>
              <label htmlFor="form-appr-ps" className="block text-xs font-semibold text-slate-700 mb-1">
                Training Centre
              </label>
              <input
                id="form-appr-ps"
                type="text"
                value={formData.approvalCommnet.approvalCommnetPoliceStation}
                onChange={(e) => handleApprovalCommentChange('approvalCommnetPoliceStation', e.target.value)}
                placeholder="Tadimalla PS"
                className="w-full px-3 py-2 text-sm gov-input font-medium"
              />
            </div>

          </div>
        </div>

        {/* SECTION 5: Dynamic Police Signature & Endorsement */}
        <div className="gov-section gov-section--signature">
          <div className="gov-section__head">
            <PenTool className="w-5 h-5 " />
            <div>
              <h3 className="text-sm font-bold text-slate-900">5. Dynamic Police Officer Signature</h3>
              <p className="text-xs text-slate-500">Configures the endorsement signature image, officer name, and designation</p>
            </div>
          </div>
          <div className="gov-section__body grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="form-sig-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Officer Name
              </label>
              <input
                id="form-sig-name"
                type="text"
                value={signature.signatureName}
                onChange={(e) => handleSignatureDataChange('signatureName', e.target.value)}
                placeholder="Demo Reviewer"
                className="gov-input  font-medium"
              />
            </div>

            <div>
              <label htmlFor="form-sig-desig" className="block text-xs font-semibold text-slate-700 mb-1">
                Officer Designation
              </label>
              <input
                id="form-sig-desig"
                type="text"
                value={signature.signatureDesignation}
                onChange={(e) => handleSignatureDataChange('signatureDesignation', e.target.value)}
                placeholder="Prototype Editor"
                className="gov-input "
              />
            </div>

            <div>
              <label htmlFor="form-sig-label" className="block text-xs font-semibold text-slate-700 mb-1">
                Endorsement Label
              </label>
              <input
                id="form-sig-label"
                type="text"
                value={signature.certifiedByLabel}
                onChange={(e) => handleSignatureDataChange('certifiedByLabel', e.target.value)}
                placeholder="Certified By"
                className="gov-input "
              />
            </div>

            <div>
              <label htmlFor="form-sig-name-prefix" className="block text-xs font-semibold text-slate-700 mb-1">
                Name line prefix
              </label>
              <input
                id="form-sig-name-prefix"
                type="text"
                value={signature.signatureNamePrefix || 'Name:'}
                onChange={(e) => handleSignatureDataChange('signatureNamePrefix', e.target.value)}
                className="gov-input"
              />
            </div>

            <div>
              <label htmlFor="form-sig-desig-prefix" className="block text-xs font-semibold text-slate-700 mb-1">
                Designation line prefix
              </label>
              <input
                id="form-sig-desig-prefix"
                type="text"
                value={signature.signatureDesignationPrefix || 'Designation:'}
                onChange={(e) => handleSignatureDataChange('signatureDesignationPrefix', e.target.value)}
                className="gov-input"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="form-sig-image" className="block text-xs font-semibold text-slate-700 mb-1">
                Signature Image (URL or Upload)
              </label>
              <div className="flex items-center gap-3">
                <div
                  className="w-20 h-10 border border-slate-200 rounded p-1 flex items-center justify-center flex-shrink-0"
                  style={{ backgroundImage: 'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)', backgroundSize: '12px 12px', backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0' }}
                >
                  <img
                    src={signature.signatureImage}
                    alt="Signature Preview"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <input
                  id="form-sig-image"
                  type="text"
                  value={signature.signatureImage}
                  onChange={(e) => handleSignatureUrlChange(e.target.value)}
                  placeholder="https://res.cloudinary.com/... or data:image/..."
                  className="gov-input flex-1 text-xs font-mono text-slate-700"
                />
                <input
                  type="file"
                  ref={sigFileRef}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    const input = e.currentTarget;
                    if (file) {
                      void handleSignatureUpload(file).finally(() => {
                        input.value = '';
                      });
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => sigFileRef.current?.click()}
                  className="px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg cursor-pointer flex items-center gap-1.5 flex-shrink-0"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-600" />
                  Upload
                </button>
              </div>
              {signaturePhotoSource && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">
                  <label className="block text-xs font-semibold text-slate-700" htmlFor="signature-cleanup-strength">
                    Cleanup strength: {signatureCleanupStrength}%
                    <input
                      id="signature-cleanup-strength"
                      type="range"
                      min="0"
                      max="100"
                      value={signatureCleanupStrength}
                      onChange={(e) => setSignatureCleanupStrength(Number(e.target.value))}
                      className="mt-2 w-full accent-blue-700"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700" htmlFor="signature-ink-color">
                    Ink color
                    <select
                      id="signature-ink-color"
                      value={signatureInkColor}
                      onChange={(e) => setSignatureInkColor(e.target.value as SignatureInkColor)}
                      className="gov-input mt-1 block w-full"
                    >
                      <option value="original">Keep original</option>
                      <option value="black">Black</option>
                      <option value="blue">Blue</option>
                    </select>
                  </label>
                </div>
              )}
              {signatureUploadStatus && (
                <p role={signatureUploadStatus.error ? 'alert' : 'status'} className={`mt-2 text-xs ${signatureUploadStatus.error ? 'text-red-700' : 'text-slate-600'}`}>
                  {signatureUploadStatus.message}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* PRIMARY FORM ACTIONS */}
        <div className="gov-form-action-bar">
          <div className="text-xs text-white/80 text-center sm:text-left flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[var(--gov-green)] shrink-0"></span>
            {isEditing ? (
              <span>Editing active record — auto-save every 30s</span>
            ) : (
              <span>Auto-save active — generate preview or save</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
            <button type="button" id="clear-form-btn" onClick={handleClearFormClick} className="gov-btn gov-btn--ghost-light">
              <RotateCcw className="w-4 h-4" /> Clear Form
            </button>
            <button type="submit" id="generate-preview-btn" className="gov-btn gov-btn--secondary">
              <Eye className="w-4 h-4" /> Generate Preview
            </button>
            <button type="button" id="save-certificate-btn" onClick={handleOfficialSave} className="gov-btn gov-btn--primary">
              <Save className="w-4 h-4" /> {isEditing ? 'Update Record' : 'Save Certificate'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
