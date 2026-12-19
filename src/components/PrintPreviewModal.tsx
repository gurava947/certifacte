import React, { useState, useEffect, useRef } from 'react';
import { CertificateRecord, PrintSettings } from '../types';
import { CertificateDocument, RenderMode } from './CertificateDocument';
import { Printer, X, Download, ZoomIn, ZoomOut } from 'lucide-react';

interface PrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: CertificateRecord;
  printSettings?: PrintSettings;
  onExportPDF: () => void;
  onPrint: () => void;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  isOpen,
  onClose,
  record,
  printSettings,
  onExportPDF,
  onPrint
}) => {
  const [zoom, setZoom] = useState(0.8);
  const [autoScale, setAutoScale] = useState(1);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const a4PaperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      const workspace = entries[0].contentRect;
      const paper = a4PaperRef.current?.getBoundingClientRect();
      if (workspace && paper) {
        const scaleX = workspace.width / paper.width;
        const scaleY = workspace.height / paper.height;
        // Keep a little padding (e.g., 0.95 factor)
        setAutoScale(Math.min(scaleX, scaleY, 1) * 0.95);
      }
    });
    if (workspaceRef.current) {
      observer.observe(workspaceRef.current);
    }
    return () => observer.disconnect();
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 sm:p-8">
      <div className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-xl shadow-2xl flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <Printer className="w-4 h-4" /> Print Preview
          </h3>
          
          {/* Zoom Controls */}
          <div className="flex items-center gap-2">
            <ZoomOut className="w-4 h-4 text-slate-500" />
            <input 
              type="range" 
              min="0.5" 
              max="1.5" 
              step="0.1" 
              value={zoom} 
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="w-24 sm:w-32 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
            />
            <ZoomIn className="w-4 h-4 text-slate-500" />
            <span className="text-xs font-medium text-slate-600 w-10 text-right">{Math.round(zoom * 100)}%</span>
          </div>

          <button onClick={onClose} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content - The Preview Area */}
        <div className="preview-workspace" ref={workspaceRef}>
            <div className="preview-stage">
                <div className="a4-paper-responsive-wrapper" ref={a4PaperRef}>
                  <div 
                    className="origin-center shadow-none transition-transform duration-75"
                    style={{ 
                      transform: `scale(${zoom * autoScale})`,
                      width: '210mm',
                      height: '297mm'
                    }}
                  >
                      <CertificateDocument
                          renderMode="Preview"
                          record={record}
                          printSettings={printSettings!}
                      />
                  </div>
                </div>
            </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
          <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors">
            Close
          </button>
          <button 
            onClick={() => onExportPDF()}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Download as PDF
          </button>
          <button 
            onClick={onPrint}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" /> Print Now
          </button>
        </div>
      </div>
    </div>
  );
};
