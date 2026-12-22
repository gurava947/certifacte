/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { CertificateRecord, PrintSettings, ViewType, UserProfile, ThemeSettings, BorderSettings, CertificateImages } from './types';
import { defaultPrintSettings, createInitialRecord, createBlankRecord, defaultUser } from './utils/defaultData';
import {
  saveCertificate,
  deleteCertificate,
  getLastCertificateId,
  initializeDatabase,
  getCertificateById,
  deleteDraft
} from './db/indexedDB';
import { Navigation } from './components/Navigation';
import { CertificateForm } from './components/CertificateForm';
import { CertificateDocument } from './components/CertificateDocument';
import { SavedRecords } from './components/SavedRecords';
import { PrintSettingsView } from './components/PrintSettings';
import { ThemeManager } from './components/ThemeManager';
import { ImageManager } from './components/ImageManager';
import { LayoutEditor } from './components/LayoutEditor';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import { PDFExportModal } from './components/PDFExportModal';
import { LoginView } from './components/LoginView';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { InfoPanel } from './components/InfoPanel';
import { QRCodeVerification } from './components/QRCodeVerification';
import { VerifyCertificatePanel } from './components/VerifyCertificatePanel';
import { UserProfileView } from './components/UserProfileView';
import { AadhaarOCRView } from './components/AadhaarOCRView';
import { OcrCards } from './components/OcrCards';
import { OcrDetails, deleteOcrDetails, saveOcrDetails } from './db/ocrDetails';
import { ToastContainer, ToastMessage } from './components/Toast';
import { Printer, Edit3, Save, Sliders, Palette, Clock, Sparkles, Download } from 'lucide-react';
import { exportDocumentToPDF, printCertificateNativeDOM } from './utils/pdfExport';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  deleteRemoteCertificate,
  getRemoteCertificates,
  saveRemoteCertificate
} from './lib/remoteCertificates';

const PRINT_SETTINGS_KEY = 'certificatePrintSettings';
const AUTH_USER_KEY = 'certificateAuthUser';

export default function App() {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'light');
  }, []);

  // Authentication State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const savedUser = localStorage.getItem(AUTH_USER_KEY);
      if (savedUser) {
        return JSON.parse(savedUser);
      }
    } catch (e) {
      console.error('Failed to parse user from localStorage', e);
    }
    // Keep the local demo user only when Supabase is not configured.
    return isSupabaseConfigured ? null : defaultUser;
  });

  const [currentView, setCurrentView] = useState<ViewType>('preview');
  const [records, setRecords] = useState<CertificateRecord[]>([]);
  const [currentRecord, setCurrentRecord] = useState<CertificateRecord>(() => createInitialRecord(currentUser?.id || defaultUser.id));
  const [lastOutputRecord, setLastOutputRecord] = useState<CertificateRecord | null>(null);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [showPrintPreview, setShowPrintPreview] = useState<boolean>(false);
  const [showExportPDFModal, setShowExportPDFModal] = useState<boolean>(false);
  const [recordToDelete, setRecordToDelete] = useState<CertificateRecord | null>(null);
  const [newCardId, setNewCardId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [savedSettingsIndicator, setSavedSettingsIndicator] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let mounted = true;
    const applySessionUser = (
      user: {
        id: string;
        email?: string;
        app_metadata?: Record<string, unknown>;
        user_metadata?: Record<string, unknown>;
      } | null
    ) => {
      if (!mounted) return;
      const provider = String(user?.app_metadata?.provider || user?.user_metadata?.provider || 'email');
      setCurrentUser(user ? {
        id: user.id,
        name: String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Authenticated user'),
        email: user.email || '',
        avatarUrl: typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : undefined,
        authProvider: provider === 'google' ? 'google' : provider === 'magic_link' ? 'magic_link' : 'email',
        role: 'user',
        accountStatus: 'active'
      } : null);
    };
    supabase.auth.getUser().then(({ data }) => applySessionUser(data.user));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => applySessionUser(session?.user || null));
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  // Print settings loaded from localStorage
  const [printSettings, setPrintSettings] = useState<PrintSettings>(() => {
    try {
      const saved = localStorage.getItem(PRINT_SETTINGS_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to parse print settings', e);
    }
    return defaultPrintSettings;
  });

  const addToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `t-${Date.now()}`;
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const persistRecord = useCallback(async (record: CertificateRecord): Promise<CertificateRecord> => {
    const localRecord = await saveCertificate(record);
    if (!isSupabaseConfigured || !supabase) return localRecord;
    return saveRemoteCertificate(localRecord);
  }, []);

  // Load the records when someone signs in. Supabase announces the same user again on every token
  // refresh and each time the tab or phone app comes back to the front; loading then would replace
  // what is being typed, so this follows the user's id only.
  const signedInId = currentUser?.id;
  useEffect(() => {
    if (!signedInId) return;

    async function loadData() {
      try {
        const { initialRecord: localInitialRecord, records: localRecords } = await initializeDatabase(signedInId!);
        let allRecords = localRecords;
        if (isSupabaseConfigured && supabase) {
          const remoteRecords = await getRemoteCertificates();
          allRecords = remoteRecords;
        }
        setRecords(allRecords);
        const firstRecord = allRecords[0] || localInitialRecord || createInitialRecord(signedInId!);
        setCurrentRecord(firstRecord);
        setLastOutputRecord(firstRecord);
      } catch (err) {
        console.error('Failed to initialize database:', err);
        addToast(err instanceof Error ? `Database connection failed: ${err.message}` : 'Database connection failed', 'error');
      }
    }
    loadData();
  }, [signedInId, addToast]);

  // Load last output when navigating to 'last-output'
  useEffect(() => {
    if (currentView === 'last-output') {
      const lastId = getLastCertificateId();
      if (lastId) {
        getCertificateById(lastId).then((rec) => {
          if (rec) setLastOutputRecord(rec);
        });
      }
    }
  }, [currentView]);

  // Handle Login
  const handleLogin = (user: UserProfile) => {
    try {
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    } catch (e) {
      console.error('Failed to save user session', e);
    }
    setCurrentUser(user);
    setCurrentView('preview');
    addToast(`Welcome back, ${user.name}`, 'success');
  };

  // Handle Logout
  const handleLogout = async () => {
    const userId = currentUser?.id;
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut({ scope: 'global' });
      } catch (error) {
        console.error('Remote logout failed:', error);
      }
    }
    try {
      localStorage.removeItem(AUTH_USER_KEY);
      localStorage.removeItem('supabase.auth.token');
      sessionStorage.clear();
      if (userId) await deleteDraft(userId);
    } catch (e) {
      console.error('Failed to clear local user session', e);
    }
    setCurrentUser(null);
    setRecords([]);
    setCurrentRecord(createInitialRecord(defaultUser.id));
    setLastOutputRecord(null);
    setCurrentView('preview');
    setIsEditing(false);
    setShowPrintPreview(false);
    setShowExportPDFModal(false);
    setRecordToDelete(null);
    addToast('Logged out of Certificate Portal', 'info');
  };

  // Save print settings to localStorage
  const handleSavePrintSettings = () => {
    try {
      localStorage.setItem(PRINT_SETTINGS_KEY, JSON.stringify(printSettings));
      setSavedSettingsIndicator(true);
      addToast('Print calibration settings saved successfully', 'success');
      setTimeout(() => setSavedSettingsIndicator(false), 2000);
    } catch (e) {
      console.error('Failed to save print settings', e);
      addToast('Failed to save print settings', 'error');
    }
  };

  // Trigger Native Print Dialog
  const handlePrint = useCallback(() => {
    setShowPrintPreview(true);
  }, []);

  const handlePrintConfirm = async () => {
    const now = new Date().toISOString();
    const updatedRecord = {
      ...currentRecord,
      printStatus: true,
      lastPrinted: {
        timestamp: now,
        userId: currentUser?.id || defaultUser.id
      }
    };
    setCurrentRecord(updatedRecord);
    
    try {
      const saved = await persistRecord(updatedRecord);
      setRecords((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
    } catch (err) {
      console.error('Failed to update print status:', err);
      addToast('Failed to update print status', 'error');
    }

    try {
      addToast('Preparing high-quality print…', 'info');
      await printCertificateNativeDOM(updatedRecord);
    } catch (e) {
      console.error('High-fidelity print failed', e);
      addToast('Print failed. Allow popups or use Download PDF.', 'error');
    }
  };

  // PDF Export with Single Source of Truth & High-DPI support
  const handleExportPDF = async (scaleInput?: unknown) => {
    // If scaleInput is a number, run high-resolution direct export
    if (typeof scaleInput === 'number' && !isNaN(scaleInput) && scaleInput > 0) {
      try {
        addToast('Generating high-resolution 300 DPI PDF...', 'info');
        await exportDocumentToPDF(currentRecord, {
          scale: scaleInput,
          quality: scaleInput >= 4 ? 'master' : 'maximum',
          printSettings
        });
        addToast('PDF exported successfully', 'success');
      } catch (e) {
        console.error('PDF export failed', e);
        addToast('PDF export failed. Please check network/memory.', 'error');
      }
      return;
    }

    // Otherwise, open the interactive quality & pre-validation PDF export modal
    setShowExportPDFModal(true);
  };

  // Handle Form Generate Preview
  const handleGeneratePreview = (formRecord: CertificateRecord) => {
    setCurrentRecord(formRecord);
    setCurrentView('preview');
    addToast('Certificate preview updated', 'info');
  };

  // Handle Form / Preview Save
  const handleSaveRecord = async (recordToSave: CertificateRecord) => {
    try {
      const activeUserId = currentUser?.id || defaultUser.id;
      const recordWithUser = {
        ...recordToSave,
        userId: activeUserId
      };
      const saved = await persistRecord(recordWithUser);
      setRecords((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
      setCurrentRecord(saved);
      setLastOutputRecord(saved);
      setIsEditing(false);
      addToast(isEditing ? 'Certificate record updated' : 'Certificate saved to IndexedDB', 'success');
    } catch (err) {
      console.error('Save failed:', err);
      addToast(err instanceof Error ? `Certificate not saved: ${err.message}` : 'Error saving certificate record', 'error');
    }
  };

  // Save a scanned card: its certificate, plus the details kept only on this device
  const handleSaveOcrCard = async (record: CertificateRecord, details: OcrDetails) => {
    const activeUserId = currentUser?.id || defaultUser.id;
    try {
      const saved = await persistRecord({ ...record, userId: activeUserId, source: 'ocr' });
      await saveOcrDetails(saved.id, activeUserId, details).catch((err) => {
        console.warn('Date of birth, gender, panchayati and PIN code were not saved on this device', err);
      });
      setRecords((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
      setCurrentRecord(saved);
      setLastOutputRecord(saved);
      setNewCardId(saved.id);
      setCurrentView('ocr-cards');
      window.scrollTo(0, 0);
      addToast('Card saved', 'success');
    } catch (err) {
      console.error('Saving the card failed:', err);
      addToast(err instanceof Error ? `Card not saved: ${err.message}` : 'Card not saved', 'error');
    }
  };

  // Handle Clear Form
  const handleClearForm = () => {
    const blank = createBlankRecord(currentUser?.id || defaultUser.id);
    setCurrentRecord(blank);
    setIsEditing(false);
    addToast('Form cleared for new certificate', 'info');
  };

  // Handle View Record from Saved List
  const handleViewRecord = (record: CertificateRecord) => {
    setCurrentRecord(record);
    setCurrentView('preview');
  };

  // Handle Edit Record from Saved List
  const handleEditRecord = (record: CertificateRecord) => {
    setCurrentRecord(record);
    setIsEditing(true);
    setCurrentView('new');
  };

  // Handle Print Record from Saved List
  const handlePrintRecord = async (record: CertificateRecord) => {
    const now = new Date().toISOString();
    const updatedRecord = {
      ...record,
      printStatus: true,
      lastPrinted: {
        timestamp: now,
        userId: currentUser?.id || defaultUser.id
      }
    };
    setCurrentRecord(updatedRecord);
    
    try {
      const saved = await persistRecord(updatedRecord);
      setRecords((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
    } catch (err) {
      console.error('Failed to update print status:', err);
      addToast('Failed to update print status', 'error');
    }

    try {
      addToast('Preparing high-quality print…', 'info');
      await printCertificateNativeDOM(updatedRecord);
    } catch (e) {
      console.error('High-fidelity print failed', e);
      addToast('Print failed. Allow popups or use Download PDF.', 'error');
    }
  };

  // Handle Delete Confirmation
  const handleConfirmDelete = async () => {
    if (!recordToDelete) return;
    try {
      const activeUserId = currentUser?.id || defaultUser.id;
      await deleteCertificate(recordToDelete.id, activeUserId);
      if (isSupabaseConfigured && supabase) {
        await deleteRemoteCertificate(recordToDelete);
      }
      await deleteOcrDetails(recordToDelete.id).catch((err) => console.warn('Card details were not removed', err));
      // Take it off the list in place: the local store misses records saved on other devices.
      const updatedList = records.filter((r) => r.id !== recordToDelete.id);
      setRecords(updatedList);

      // If deleted current viewed record, pick first available or blank
      if (currentRecord.id === recordToDelete.id) {
        if (updatedList.length > 0) {
          setCurrentRecord(updatedList[0]);
        } else {
          setCurrentRecord(createInitialRecord(activeUserId));
        }
      }

      // If deleted last output record, pick new last output
      if (lastOutputRecord?.id === recordToDelete.id) {
        setLastOutputRecord(updatedList.length > 0 ? updatedList[0] : null);
      }

      addToast('Certificate deleted successfully', 'success');
    } catch (err) {
      console.error('Failed to delete:', err);
      addToast('Error deleting record', 'error');
    } finally {
      setRecordToDelete(null);
    }
  };

  // Update Theme Handler
  const handleUpdateTheme = (newTheme: ThemeSettings) => {
    setCurrentRecord((prev) => ({
      ...prev,
      theme: newTheme
    }));
  };

  // Update Border Handler
  const handleUpdateBorder = (newBorder: BorderSettings) => {
    setCurrentRecord((prev) => ({
      ...prev,
      border: newBorder
    }));
  };

  // Update Images Handler
  const handleUpdateImages = (newImages: CertificateImages) => {
    setCurrentRecord((prev) => ({
      ...prev,
      images: newImages
    }));
  };

  // Public verification links must work without an admin session.
  if (new URLSearchParams(window.location.search).has('verify')) {
    return <VerifyCertificatePanel />;
  }

  // If not logged in, render the secure login portal (or local demo fallback).
  if (!currentUser) {
    return <LoginView onLogin={handleLogin} />;
  }

  return (
    <div id="app-root" className="gov-portal min-h-screen flex flex-col">
      {/* 1. Global Navigation Bar */}
      <Navigation
        currentView={currentView}
        onViewChange={(view) => {
          setCurrentView(view);
          window.scrollTo(0, 0);
        }}
        savedCount={records.length}
        cardCount={records.filter((r) => r.source === 'ocr').length}
        onQuickPrint={handlePrint}
        onExportPDF={handleExportPDF}
        hasRecord={!!currentRecord}
        user={currentUser}
        onLogout={handleLogout}
      />

      {/* 2. Main Content View Area (Management UI) */}
      <main id="app-main-content" className="management-ui flex-1 pb-16 scroll-mt-2 min-h-0">
        {/* VIEW 1: New Certificate (Data Entry Form) */}
        {currentView === 'new' && (
          <CertificateForm
            currentRecord={currentRecord}
            userId={currentUser?.id}
            onChange={setCurrentRecord}
            onGeneratePreview={handleGeneratePreview}
            onSave={handleSaveRecord}
            onClear={handleClearForm}
            isEditing={isEditing}
          />
        )}

        {/* VIEW 2: Certificate Preview */}
        {currentView === 'preview' && (
          <div className="gov-page-shell space-y-5">
            <div className="gov-page-title-block">
              <h2>Certificate Preview Output</h2>
              <p className="gov-subtitle">
                Application: {currentRecord.userApllicationData?.applicationNoBarCode || '—'}
              </p>
            </div>
            <div className="gov-toolbar">
              <span className="text-xs font-semibold text-[var(--gov-muted)]">Actions</span>
              <div className="flex flex-wrap gap-2 justify-end sm:ml-auto">
                <button type="button" id="preview-layout-btn" onClick={() => setCurrentView('layout')} className="gov-btn gov-btn--secondary">
                  <Sliders className="w-3.5 h-3.5" /> Layout Editor
                </button>
                <button
                  type="button"
                  id="preview-edit-btn"
                  onClick={() => {
                    setIsEditing(true);
                    setCurrentView('new');
                  }}
                  className="gov-btn gov-btn--secondary"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit in Form
                </button>
                <button type="button" id="preview-save-btn" onClick={() => handleSaveRecord(currentRecord)} className="gov-btn gov-btn--secondary">
                  <Save className="w-3.5 h-3.5" /> Save Record
                </button>
                <button type="button" id="preview-themes-btn" onClick={() => setCurrentView('themes')} className="gov-btn gov-btn--secondary">
                  <Palette className="w-3.5 h-3.5" /> Themes & Borders
                </button>
                <button type="button" id="preview-calibrate-btn" onClick={() => setCurrentView('print-settings')} className="gov-btn gov-btn--secondary">
                  <Printer className="w-3.5 h-3.5" /> Print Settings
                </button>
                <button type="button" id="preview-pdf-btn" onClick={() => setShowExportPDFModal(true)} className="gov-btn gov-btn--navy" title="Download PDF">
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </button>
                <button type="button" id="preview-print-btn" onClick={handlePrint} className="gov-btn gov-btn--primary">
                  <Printer className="w-3.5 h-3.5" /> Print A4
                </button>
              </div>
            </div>

            <CertificateDocument renderMode="Preview" record={currentRecord} />
            <QRCodeVerification record={currentRecord} onToast={addToast} />
          </div>
        )}

        {/* VIEW 2.5: Interactive Visual Layout Editor */}
        {currentView === 'layout' && (
          <div className="h-[calc(100dvh-10.5rem)] min-h-[420px]">
            <LayoutEditor
              record={currentRecord}
              onUpdateRecord={(updated) => setCurrentRecord(updated)}
              onSaveRecord={handleSaveRecord}
              onPrint={handlePrint}
              onExportPDF={handleExportPDF}
            />
          </div>
        )}

        {/* VIEW 3: Saved Records */}
        {currentView === 'records' && (
          <SavedRecords
            records={records}
            onViewRecord={handleViewRecord}
            onEditRecord={handleEditRecord}
            onPrintRecord={handlePrintRecord}
            onExportPDFRecord={(rec) => {
              setCurrentRecord(rec);
              setShowExportPDFModal(true);
            }}
            onDeleteRecord={(rec) => setRecordToDelete(rec)}
            onNewCertificate={() => {
              handleClearForm();
              setCurrentView('new');
            }}
          />
        )}

        {/* VIEW 4: Last Output */}
        {currentView === 'last-output' && (
          <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 space-y-5">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 gov-icon-application" />
                <h2 className="text-base font-bold text-slate-800">
                  Last Generated / Saved Certificate
                </h2>
              </div>

              {lastOutputRecord && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentRecord(lastOutputRecord);
                      setIsEditing(true);
                      setCurrentView('new');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit in Form</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCurrentRecord(lastOutputRecord);
                      setCurrentView('print-settings');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Print Settings</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCurrentRecord(lastOutputRecord);
                      setShowExportPDFModal(true);
                    }}
                    className="gov-btn gov-btn--secondary cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      setCurrentRecord(lastOutputRecord);
                      try {
                        addToast('Preparing high-quality print…', 'info');
                        await printCertificateNativeDOM(lastOutputRecord);
                      } catch (e) {
                        console.error('High-fidelity print failed', e);
                        addToast('Print failed. Allow popups or use Download PDF.', 'error');
                      }
                    }}
                    className="gov-btn gov-btn--primary cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                </div>
              )}
            </div>

            {lastOutputRecord ? (
              <div className="flex justify-center overflow-x-auto py-2">
                <CertificateDocument renderMode="Preview" record={lastOutputRecord} />
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
                  <Clock className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-800">No certificate has been saved yet</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-5">
                  Generate and save a certificate to see your most recent output preserved here.
                </p>
                <button
                  onClick={() => {
                    handleClearForm();
                    setCurrentView('new');
                  }}
                  className="gov-btn gov-btn--primary cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Create Certificate
                </button>
              </div>
            )}
          </div>
        )}

        {/* VIEW 5: Themes & Borders */}
        {currentView === 'themes' && (
          <ThemeManager
            currentRecord={currentRecord}
            onUpdateTheme={handleUpdateTheme}
            onUpdateBorder={handleUpdateBorder}
            onSaveRecord={handleSaveRecord}
          />
        )}

        {/* VIEW 6: Dynamic Image Manager */}
        {currentView === 'images' && (
          <ImageManager
            currentRecord={currentRecord}
            onUpdateImages={handleUpdateImages}
            onSaveRecord={handleSaveRecord}
          />
        )}

        {/* VIEW 7: Print Settings & Calibration */}
        {currentView === 'print-settings' && (
          <PrintSettingsView
            settings={printSettings}
            onSettingsChange={(newSettings) => setPrintSettings(newSettings)}
            onSaveSettings={handleSavePrintSettings}
            onPrint={handlePrint}
            currentRecord={currentRecord}
            savedIndicator={savedSettingsIndicator}
          />
        )}

        {currentView === 'verify' && <VerifyCertificatePanel />}
        {currentView === 'profile' && <UserProfileView user={currentUser} onLogout={handleLogout} />}
        {currentView === 'info' && <InfoPanel />}
        {currentView === 'aadhaar-ocr' && (
          <AadhaarOCRView
            baseRecord={currentRecord}
            onChange={setCurrentRecord}
            onOpenForm={(fieldId?: string) => {
              setCurrentView('new');
              if (fieldId) {
                // wait for the form to mount, then bring the matching input into view
                let tries = 0;
                const focus = () => {
                  const el = document.getElementById(fieldId) as HTMLElement | null;
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    el.focus({ preventScroll: true });
                    el.classList.add('ocr-jump');
                    setTimeout(() => el.classList.remove('ocr-jump'), 2000);
                  } else if (tries++ < 20) setTimeout(focus, 50);
                };
                setTimeout(focus, 0);
              }
            }}
            onOpenPreview={() => setCurrentView('preview')}
            baseIsSaved={records.some((r) => r.id === currentRecord.id)}
            onSaveCard={handleSaveOcrCard}
          />
        )}
        {currentView === 'ocr-cards' && (
          <OcrCards
            records={records}
            userId={currentUser.id}
            newCardId={newCardId}
            onScan={() => setCurrentView('aadhaar-ocr')}
            onView={handleViewRecord}
            onEdit={handleEditRecord}
            onDownload={(rec) => {
              setCurrentRecord(rec);
              setShowExportPDFModal(true);
            }}
            onDelete={(rec) => setRecordToDelete(rec)}
            onToast={addToast}
          />
        )}
      </main>

      <footer className="gov-footer">
        Certificate Management System — Demo Prototype · Local browser storage only · Not affiliated with any government department
      </footer>

      {/* 3. Dedicated Print Only Wrapper (Targeted by @media print) */}
      <div className="print-only-container hidden">
        {currentRecord && (
          <CertificateDocument
            renderMode="Print"
            record={currentRecord} 
            containerId="printable-certificate-container"
            printSettings={printSettings}
          />
        )}
      </div>

      {/* 4. Delete Confirmation Modal */}
      <DeleteConfirmModal
        record={recordToDelete}
        isOpen={!!recordToDelete}
        onConfirm={handleConfirmDelete}
        onCancel={() => setRecordToDelete(null)}
      />

      {/* 5. Feedback Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* 6. Print Preview Modal */}
      <PrintPreviewModal
        isOpen={showPrintPreview}
        onClose={() => setShowPrintPreview(false)}
        record={currentRecord}
        printSettings={printSettings}
        onExportPDF={handleExportPDF}
        onPrint={handlePrintConfirm}
      />

      {/* 7. High-Fidelity PDF Export Modal */}
      <PDFExportModal
        isOpen={showExportPDFModal}
        onClose={() => setShowExportPDFModal(false)}
        record={currentRecord}
        printSettings={printSettings}
        onUpdateRecord={(updated) => setCurrentRecord(updated)}
        onPrint={handlePrint}
        addToast={addToast}
      />
    </div>
  );
}
