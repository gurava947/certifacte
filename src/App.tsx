/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { CertificateRecord, PrintSettings, ViewType, UserProfile, ThemeSettings, BorderSettings, CertificateImages } from './types';
import { defaultPrintSettings, createInitialRecord, createBlankRecord, defaultUser } from './utils/defaultData';
import {
  getAllCertificates,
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
import { ToastContainer, ToastMessage } from './components/Toast';
import { Printer, Edit3, Save, Sliders, Palette, Clock, Sparkles, Download } from 'lucide-react';
import { exportDocumentToPDF, printCertificateHighFidelity } from './utils/pdfExport';
import { isSupabaseConfigured, supabase } from './lib/supabase';

const PRINT_SETTINGS_KEY = 'certificatePrintSettings';
const AUTH_USER_KEY = 'certificateAuthUser';

export default function App() {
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
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [savedSettingsIndicator, setSavedSettingsIndicator] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let mounted = true;
    const applySessionUser = (user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null) => {
      if (!mounted) return;
      setCurrentUser(user ? {
        id: user.id,
        name: String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Authenticated user'),
        email: user.email || '',
        avatarUrl: typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : undefined,
        authProvider: 'google',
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

  // Initialize Database on user login or change
  useEffect(() => {
    if (!currentUser) return;

    async function loadData() {
      try {
        const { initialRecord, records: allRecords } = await initializeDatabase(currentUser!.id);
        setRecords(allRecords);
        setCurrentRecord(initialRecord);
        setLastOutputRecord(initialRecord);
      } catch (err) {
        console.error('Failed to initialize database:', err);
        addToast('Database notice: operating with fallback storage', 'info');
      }
    }
    loadData();
  }, [currentUser, addToast]);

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
      await saveCertificate(updatedRecord);
      const activeUserId = currentUser?.id || defaultUser.id;
      const updatedList = await getAllCertificates(activeUserId);
      setRecords(updatedList);
    } catch (err) {
      console.error('Failed to update print status:', err);
      addToast('Failed to update print status', 'error');
    }

    try {
      addToast('Preparing high-quality print…', 'info');
      await printCertificateHighFidelity(updatedRecord, { printSettings });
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
      const saved = await saveCertificate(recordWithUser);
      const updatedList = await getAllCertificates(activeUserId);
      setRecords(updatedList);
      setCurrentRecord(saved);
      setLastOutputRecord(saved);
      setIsEditing(false);
      addToast(isEditing ? 'Certificate record updated' : 'Certificate saved to IndexedDB', 'success');
    } catch (err) {
      console.error('Save failed:', err);
      addToast('Error saving certificate record', 'error');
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
      await saveCertificate(updatedRecord);
      const activeUserId = currentUser?.id || defaultUser.id;
      const updatedList = await getAllCertificates(activeUserId);
      setRecords(updatedList);
    } catch (err) {
      console.error('Failed to update print status:', err);
      addToast('Failed to update print status', 'error');
    }

    try {
      addToast('Preparing high-quality print…', 'info');
      await printCertificateHighFidelity(updatedRecord, { printSettings });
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
      const updatedList = await getAllCertificates(activeUserId);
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
    <div id="app-root" className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-900">
      {/* 1. Global Navigation Bar */}
      <Navigation
        currentView={currentView}
        onViewChange={(view) => setCurrentView(view)}
        savedCount={records.length}
        onQuickPrint={handlePrint}
        onExportPDF={handleExportPDF}
        hasRecord={!!currentRecord}
        user={currentUser}
        onLogout={handleLogout}
      />

      <div className="demo-safety-banner" role="status">
        <span><strong>DEMO / PROTOTYPE:</strong> This is not an official government website or certificate issuer.</span>
        <button type="button" onClick={() => setCurrentView('info')}>Read safety information</button>
      </div>

      {/* 2. Main Content View Area (Management UI) */}
      <main className="management-ui flex-1 pb-16">
        {/* VIEW 1: New Certificate (Data Entry Form) */}
        {currentView === 'new' && (
          <CertificateForm
            currentRecord={currentRecord}
            userId={currentUser?.id}
            onGeneratePreview={handleGeneratePreview}
            onSave={handleSaveRecord}
            onClear={handleClearForm}
            isEditing={isEditing}
          />
        )}

        {/* VIEW 2: Certificate Preview */}
        {currentView === 'preview' && (
          <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 space-y-5">
            {/* Action Bar */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <h2 className="text-base font-bold text-slate-800">
                  Certificate Preview Output
                </h2>
                <span className="text-xs font-mono text-slate-400">
                  ({currentRecord.userApllicationData?.applicationNoBarCode || 'Official Format'})
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-end">
                <button
                  type="button"
                  id="preview-layout-btn"
                  onClick={() => setCurrentView('layout')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Layout Editor</span>
                </button>

                <button
                  type="button"
                  id="preview-edit-btn"
                  onClick={() => {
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
                  id="preview-save-btn"
                  onClick={() => handleSaveRecord(currentRecord)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Save Record</span>
                </button>

                <button
                  type="button"
                  id="preview-themes-btn"
                  onClick={() => setCurrentView('themes')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Themes & Borders</span>
                </button>

                <button
                  type="button"
                  id="preview-calibrate-btn"
                  onClick={() => setCurrentView('print-settings')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Settings</span>
                </button>

                <button
                  type="button"
                  id="preview-pdf-btn"
                  onClick={() => setShowExportPDFModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-lg transition-colors cursor-pointer"
                  title="Download High-Resolution WYSIWYG PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>

                <button
                  type="button"
                  id="preview-print-btn"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print A4</span>
                </button>
              </div>
            </div>

            {/* Exact Certificate Canvas */}
            <div className="flex justify-center overflow-x-auto py-2">
              <CertificateDocument renderMode="Preview" record={currentRecord} />
            </div>
            <QRCodeVerification record={currentRecord} onToast={addToast} />
          </div>
        )}

        {/* VIEW 2.5: Interactive Visual Layout Editor */}
        {currentView === 'layout' && (
          <div className="h-[calc(100vh-4rem)]">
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
                <Clock className="w-4 h-4 text-emerald-600" />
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
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-lg transition-colors cursor-pointer"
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
                        await printCertificateHighFidelity(lastOutputRecord, { printSettings });
                      } catch (e) {
                        console.error('High-fidelity print failed', e);
                        addToast('Print failed. Allow popups or use Download PDF.', 'error');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow transition-colors cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow cursor-pointer"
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
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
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
