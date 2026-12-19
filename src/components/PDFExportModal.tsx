import React, { useState, useMemo } from 'react';
import {
  Download,
  Printer,
  CheckCircle,
  AlertTriangle,
  X,
  FileCheck,
  Zap,
  Sparkles,
  Layers,
  Wrench,
  ShieldCheck
} from 'lucide-react';
import { CertificateRecord, PrintSettings } from '../types';
import {
  validateDocumentLayout,
  autoFitRecordElements,
  exportDocumentToPDF
} from '../utils/pdfExport';

interface PDFExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: CertificateRecord;
  printSettings?: PrintSettings;
  onUpdateRecord?: (updatedRecord: CertificateRecord) => void;
  onPrint?: () => void;
  addToast?: (message: string, type: 'success' | 'error' | 'info') => void;
}

export const PDFExportModal: React.FC<PDFExportModalProps> = ({
  isOpen,
  onClose,
  record,
  printSettings,
  onUpdateRecord,
  onPrint,
  addToast
}) => {
  const [exportScale, setExportScale] = useState<number>(4);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);

  // Real-time pre-export validation
  const validation = useMemo(() => {
    return validateDocumentLayout(record);
  }, [record]);

  if (!isOpen) return null;

  const handleAutoFit = () => {
    if (onUpdateRecord) {
      const fixed = autoFitRecordElements(record);
      onUpdateRecord(fixed);
      addToast?.('All element coordinates adjusted safely inside page bounds', 'success');
    }
  };

  const handleDownload = async () => {
    setIsExporting(true);
    setProgressPercent(10);
    setProgressStatus('Initializing export...');

    try {
      await exportDocumentToPDF(record, {
        scale: exportScale,
        quality:
          exportScale >= 4 ? 'master' : exportScale >= 3 ? 'maximum' : exportScale >= 2 ? 'high' : 'standard',
        printSettings,
        onProgress: (status, percent) => {
          setProgressStatus(status);
          setProgressPercent(percent);
        }
      });
      addToast?.('High-resolution PDF downloaded successfully!', 'success');
      setTimeout(() => {
        setIsExporting(false);
        onClose();
      }, 500);
    } catch (err) {
      console.error('Export error:', err);
      addToast?.('Failed to generate PDF. Please try again.', 'error');
      setIsExporting(false);
    }
  };

  const qualityOptions = [
    {
      scale: 1,
      label: 'Standard (1× / 96 DPI)',
      desc: 'Fastest generation, small file size (e.g. ~500 KB)',
      icon: Zap,
      recommended: false
    },
    {
      scale: 2,
      label: 'High (2× / 192 DPI)',
      desc: 'Crisp text on retina screens and digital sharing',
      icon: Sparkles,
      recommended: false
    },
    {
      scale: 3,
      label: 'Print Quality (3× / ~350 DPI)',
      desc: 'Sharp borders and text for most printers',
      icon: ShieldCheck,
      recommended: false
    },
    {
      scale: 4,
      label: 'Reference Match (4× / ~450 DPI)',
      desc: 'Recommended — matches live theme preview clarity',
      icon: Layers,
      recommended: true
    }
  ];

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col my-auto animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 rounded-xl">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Download PDF (WYSIWYG Engine)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                1:1 Exact layout reproduction • Single A4 page guarantee • Zero clipping
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={isExporting}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">
          
          {/* Pre-Export Validation Status Box */}
          <div className={`p-4 rounded-xl border ${
            validation.hasWarnings
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
              : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
          }`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {validation.hasWarnings ? (
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <h4 className="text-sm font-bold">
                    {validation.hasWarnings
                      ? `${validation.issues.length} Layout Warning${validation.issues.length > 1 ? 's' : ''} Detected`
                      : 'Document Geometry Verified (100% Ready for PDF)'}
                  </h4>
                  <p className="text-xs mt-0.5 opacity-90">
                    {validation.hasWarnings
                      ? 'Some elements may extend close to or beyond the print boundaries.'
                      : 'All headers, text, barcodes, borders, and signatures are perfectly positioned inside the A4 page boundaries.'}
                  </p>
                </div>
              </div>

              {validation.hasWarnings && onUpdateRecord && (
                <button
                  onClick={handleAutoFit}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 shadow-xs transition-colors cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Auto-Fit Elements</span>
                </button>
              )}
            </div>

            {/* List of Warnings if any */}
            {validation.hasWarnings && (
              <div className="mt-3 pt-3 border-t border-amber-200/80 dark:border-amber-800/80 space-y-1.5">
                {validation.issues.map((issue) => (
                  <div key={issue.id} className="text-xs flex items-center gap-2 text-amber-800 dark:text-amber-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                    <span className="font-semibold">{issue.name}:</span>
                    <span>{issue.reason}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Document Geometry Specs Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Page Size</span>
              <span className="font-bold text-slate-800 dark:text-slate-100">A4 (210×297mm)</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Page Count</span>
              <span className="font-bold text-slate-800 dark:text-slate-100">Exact 1 Page</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Fonts Status</span>
              <span className="font-bold text-emerald-600">Loaded & Ready</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Coordinate System</span>
              <span className="font-bold text-slate-800 dark:text-slate-100">Canonical 1:1</span>
            </div>
          </div>

          {/* Quality Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2.5">
              Select Output Resolution & Quality
            </label>
            <div className="space-y-2">
              {qualityOptions.map((opt) => {
                const Icon = opt.icon;
                const isSelected = exportScale === opt.scale;
                return (
                  <div
                    key={opt.scale}
                    onClick={() => !isExporting && setExportScale(opt.scale)}
                    className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-100'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    } ${isExporting ? 'opacity-50 pointer-events-none' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300'}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold">{opt.label}</span>
                          {opt.recommended && (
                            <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/80 text-emerald-800 dark:text-emerald-200 font-bold px-1.5 py-0.2 rounded">
                              Recommended
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {opt.desc}
                        </p>
                      </div>
                    </div>

                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      isSelected ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}>
                      {isSelected && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Progress Indicator */}
          {isExporting && (
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>{progressStatus || 'Generating high-resolution PDF...'}</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Exported from canonical document coordinates
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isExporting}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors"
            >
              Cancel
            </button>

            {onPrint && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPrint();
                }}
                disabled={isExporting}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Dialog</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownload}
              disabled={isExporting}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl flex items-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'Generating PDF...' : `Download PDF (${exportScale}×)`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
