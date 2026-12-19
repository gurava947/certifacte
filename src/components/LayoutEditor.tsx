import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Move,
  Type,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Printer,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Sliders,
  Sparkles,
  Layers,
  HelpCircle,
  ZoomIn,
  ZoomOut,
  Grid,
  Check,
  RotateCw,
  Link,
  Unlink,
  Undo2,
  Redo2,
  Download,
  Square,
  Compass,
  FileText,
  AlertTriangle,
  CheckCircle,
  Wrench
} from 'lucide-react';
import { CertificateRecord, ElementLayout, CanvasPresetType } from '../types';
import { CertificateView } from './CertificateView';
import { PDFExportModal } from './PDFExportModal';
import { validateDocumentLayout, autoFitRecordElements } from '../utils/pdfExport';
import {
  CURATED_FONTS,
  EDITABLE_ELEMENTS,
  EditableElementDef,
  getDefaultLayoutConfig,
  CANVAS_PRESETS
} from '../utils/layoutConstants';

interface LayoutEditorProps {
  record: CertificateRecord;
  onUpdateRecord: (updatedRecord: CertificateRecord) => void;
  onSaveRecord: (recordToSave: CertificateRecord) => void;
  onPrint: () => void;
  onExportPDF?: (scale?: number) => void;
}

export const LayoutEditor: React.FC<LayoutEditorProps> = ({
  record,
  onUpdateRecord,
  onSaveRecord,
  onPrint,
  onExportPDF
}) => {
  const [selectedElementId, setSelectedElementId] = useState<string>('governamentHeading');
  const [activeTab, setActiveTab] = useState<'all' | 'position' | 'typography' | 'canvas'>('all');
  const [zoom, setZoom] = useState<number>(0.85);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [exportScale, setExportScale] = useState<number>(3);
  const containerViewportRef = useRef<HTMLDivElement>(null);

  // History stack for Undo / Redo
  const [history, setHistory] = useState<CertificateRecord[]>([record]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const isUndoRedoingRef = useRef<boolean>(false);

  // Ensure record has a layout config initialized
  const currentLayout = useMemo(() => {
    return record.layout || getDefaultLayoutConfig();
  }, [record.layout]);

  // Real-time boundary and overflow validation
  const validation = useMemo(() => {
    return validateDocumentLayout(record);
  }, [record]);

  // Auto-fit coordinates handler
  const handleAutoFitBounds = () => {
    const adjusted = autoFitRecordElements(record);
    pushUpdate(adjusted);
  };

  // Selected element definition
  const selectedDef = useMemo<EditableElementDef | undefined>(() => {
    return EDITABLE_ELEMENTS.find((e) => e.id === selectedElementId) || EDITABLE_ELEMENTS[0];
  }, [selectedElementId]);

  // Selected element layout values (merged with defaults)
  const selectedElementLayout = useMemo<ElementLayout>(() => {
    const layout = currentLayout.elements?.[selectedElementId];
    if (layout) return layout;
    return selectedDef?.defaultValues || { x: 0, y: 0, scale: 1, visible: true, locked: false };
  }, [currentLayout, selectedElementId, selectedDef]);

  // Auto-fit zoom on mount or resize
  useEffect(() => {
    const calculateFitZoom = () => {
      if (!containerViewportRef.current) return;
      // Use more padding to be safe on small screens
      const padding = 32; 
      const width = containerViewportRef.current.clientWidth - padding;
      const naturalWidth = currentLayout.canvas?.width || 860;
      
      if (width < naturalWidth) {
        // Ensure the scaled width is slightly less than the available viewport width to avoid rounding issues
        const scale = (width / naturalWidth) * 0.95;
        setZoom(Math.max(0.25, Number(scale.toFixed(2))));
      } else {
        setZoom(0.85);
      }
    };

    calculateFitZoom();
    window.addEventListener('resize', calculateFitZoom);
    return () => window.removeEventListener('resize', calculateFitZoom);
  }, [currentLayout.canvas?.width]);

  // Update layout and manage history
  const pushUpdate = useCallback((updatedRecord: CertificateRecord) => {
    onUpdateRecord(updatedRecord);

    if (!isUndoRedoingRef.current) {
      setHistory((prev) => {
        const next = prev.slice(0, historyIndex + 1);
        next.push(updatedRecord);
        if (next.length > 30) next.shift();
        return next;
      });
      setHistoryIndex((prev) => Math.min(prev + 1, 29));
    }
  }, [historyIndex, onUpdateRecord]);

  // Undo / Redo handlers
  const handleUndo = () => {
    if (historyIndex > 0) {
      isUndoRedoingRef.current = true;
      const prevRecord = history[historyIndex - 1];
      setHistoryIndex(historyIndex - 1);
      onUpdateRecord(prevRecord);
      setTimeout(() => { isUndoRedoingRef.current = false; }, 50);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      isUndoRedoingRef.current = true;
      const nextRecord = history[historyIndex + 1];
      setHistoryIndex(historyIndex + 1);
      onUpdateRecord(nextRecord);
      setTimeout(() => { isUndoRedoingRef.current = false; }, 50);
    }
  };

  // Keyboard shortcuts for Undo/Redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Update specific property on selected element
  const updateElementLayout = (elementId: string, updates: Partial<ElementLayout>) => {
    const existingLayout = currentLayout.elements?.[elementId] ||
      EDITABLE_ELEMENTS.find(e => e.id === elementId)?.defaultValues ||
      {};

    const updatedElements = {
      ...currentLayout.elements,
      [elementId]: {
        ...existingLayout,
        ...updates
      }
    };

    const updatedRecord: CertificateRecord = {
      ...record,
      layout: {
        ...currentLayout,
        elements: updatedElements
      },
      updatedAt: new Date().toISOString()
    };

    pushUpdate(updatedRecord);
  };

  // Update layout-level configuration (Canvas dimensions, Grid, Guides)
  const updateLayoutConfig = (updates: Partial<typeof currentLayout>) => {
    const updatedRecord: CertificateRecord = {
      ...record,
      layout: {
        ...currentLayout,
        ...updates
      },
      updatedAt: new Date().toISOString()
    };
    pushUpdate(updatedRecord);
  };

  // Aspect ratio locked resizing helper
  const handleWidthChange = (newWidth: number) => {
    const currentHeight = typeof selectedElementLayout.height === 'number'
      ? selectedElementLayout.height
      : (typeof selectedDef?.defaultValues?.height === 'number' ? selectedDef.defaultValues.height : 50);

    const ratio = selectedElementLayout.aspectRatio || (newWidth / (currentHeight || 1));

    if (selectedElementLayout.lockAspectRatio) {
      const calculatedHeight = Math.round(newWidth / ratio);
      updateElementLayout(selectedElementId, {
        width: newWidth,
        height: calculatedHeight,
        aspectRatio: ratio
      });
    } else {
      updateElementLayout(selectedElementId, { width: newWidth });
    }
  };

  const handleHeightChange = (newHeight: number) => {
    const currentWidth = typeof selectedElementLayout.width === 'number'
      ? selectedElementLayout.width
      : (typeof selectedDef?.defaultValues?.width === 'number' ? selectedDef.defaultValues.width : 100);

    const ratio = selectedElementLayout.aspectRatio || ((currentWidth || 1) / newHeight);

    if (selectedElementLayout.lockAspectRatio) {
      const calculatedWidth = Math.round(newHeight * ratio);
      updateElementLayout(selectedElementId, {
        height: newHeight,
        width: calculatedWidth,
        aspectRatio: ratio
      });
    } else {
      updateElementLayout(selectedElementId, { height: newHeight });
    }
  };

  // Drag position updater
  const handleUpdatePosition = (elementId: string, x: number, y: number) => {
    updateElementLayout(elementId, { x, y });
  };

  // Step position by delta (with decimal support)
  const stepPosition = (dx: number, dy: number) => {
    const currentX = selectedElementLayout.x || 0;
    const currentY = selectedElementLayout.y || 0;
    updateElementLayout(selectedElementId, {
      x: Number((currentX + dx).toFixed(2)),
      y: Number((currentY + dy).toFixed(2))
    });
  };

  // Alignment Helpers
  const alignElement = (alignment: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom') => {
    switch (alignment) {
      case 'left':
        updateElementLayout(selectedElementId, { x: -160 });
        break;
      case 'center-h':
        updateElementLayout(selectedElementId, { x: 0 });
        break;
      case 'right':
        updateElementLayout(selectedElementId, { x: 160 });
        break;
      case 'top':
        updateElementLayout(selectedElementId, { y: -100 });
        break;
      case 'center-v':
        updateElementLayout(selectedElementId, { y: 0 });
        break;
      case 'bottom':
        updateElementLayout(selectedElementId, { y: 100 });
        break;
    }
  };

  // Reset helpers
  const resetSelectedPosition = () => {
    updateElementLayout(selectedElementId, { x: 0, y: 0, rotation: 0 });
  };

  const resetSelectedSize = () => {
    updateElementLayout(selectedElementId, {
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      width: selectedDef?.defaultValues.width,
      height: selectedDef?.defaultValues.height
    });
  };

  const resetSelectedElement = () => {
    if (!selectedDef) return;
    updateElementLayout(selectedElementId, { ...selectedDef.defaultValues });
  };

  const resetEntireLayout = () => {
    if (window.confirm('Reset all elements, fonts, canvas settings, and positions back to default layout?')) {
      const defaultLayout = getDefaultLayoutConfig();
      const updatedRecord: CertificateRecord = {
        ...record,
        layout: defaultLayout,
        updatedAt: new Date().toISOString()
      };
      pushUpdate(updatedRecord);
    }
  };

  // Save changes
  const handleSave = () => {
    onSaveRecord(record);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  // Next / Previous element navigation
  const currentIndex = EDITABLE_ELEMENTS.findIndex((e) => e.id === selectedElementId);
  const handlePrevElement = () => {
    const prevIdx = (currentIndex - 1 + EDITABLE_ELEMENTS.length) % EDITABLE_ELEMENTS.length;
    setSelectedElementId(EDITABLE_ELEMENTS[prevIdx].id);
  };
  const handleNextElement = () => {
    const nextIdx = (currentIndex + 1) % EDITABLE_ELEMENTS.length;
    setSelectedElementId(EDITABLE_ELEMENTS[nextIdx].id);
  };

  // Group elements by category for clean dropdown
  const groupedElements: Record<string, EditableElementDef[]> = useMemo(() => {
    const groups: Record<string, EditableElementDef[]> = {
      header: [],
      details: [],
      content: [],
      signature: [],
      footer: [],
      image: []
    };
    EDITABLE_ELEMENTS.forEach((el) => {
      if (groups[el.category]) {
        groups[el.category].push(el);
      }
    });
    return groups;
  }, []);

  const categoryLabels: { [key: string]: string } = {
    header: '🏛️ Header & Official Logos',
    details: '📋 Application Details & Barcode',
    content: '📄 Certificate Text & Comments',
    signature: '✍️ Signature & Designation',
    footer: '🛡️ Footer Badges & Bottom Note',
    image: '🖼️ Background & Watermarks'
  };

  return (
    <div className="flex flex-col h-full bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 overflow-hidden">
      {/* Top Main Toolbar */}
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-xs z-20 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 rounded-lg">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Visual Certificate Layout Editor
              <span className="text-xs bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 px-2 py-0.5 rounded-full font-medium">
                Live Precision Engine
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
              Single coordinate system • Drag-and-drop • Sub-pixel decimals • WYSIWYG Export & Print
            </p>
          </div>
        </div>

        {/* Viewport Controls, Undo/Redo & Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Undo / Redo */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-700/60 rounded-lg p-0.5 border border-slate-200 dark:border-slate-600">
            <button
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-600 disabled:opacity-30 rounded text-slate-600 dark:text-slate-300 transition-colors"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-600 disabled:opacity-30 rounded text-slate-600 dark:text-slate-300 transition-colors"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-700/60 rounded-lg p-0.5 border border-slate-200 dark:border-slate-600">
            <button
              onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-600 rounded text-slate-600 dark:text-slate-300"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold px-2 min-w-12 text-center text-slate-700 dark:text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-600 rounded text-slate-600 dark:text-slate-300"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom(0.85)}
              className="px-2 py-1 text-xs hover:bg-white dark:hover:bg-slate-600 rounded text-slate-600 dark:text-slate-300 font-medium"
              title="Fit to view"
            >
              Fit
            </button>
          </div>

          {/* Center Guide & Grid Toggles */}
          <button
            onClick={() => updateLayoutConfig({ showCenterAxis: !currentLayout.showCenterAxis })}
            className={`p-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
              currentLayout.showCenterAxis
                ? 'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-950/50 dark:border-blue-700 dark:text-blue-300'
                : 'bg-white border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
            }`}
            title="Toggle Center Axis Guide Line"
          >
            <Compass className="w-4 h-4" />
            <span className="hidden md:inline">Center Guide</span>
          </button>

          <button
            onClick={() => updateLayoutConfig({ showGrid: !currentLayout.showGrid })}
            className={`p-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
              currentLayout.showGrid
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-300'
                : 'bg-white border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
            }`}
            title="Toggle Canvas Grid Overlay"
          >
            <Grid className="w-4 h-4" />
            <span className="hidden md:inline">Grid</span>
          </button>

          {/* Real-Time Overflow & Boundary Validation Badge */}
          <div className="hidden xl:flex items-center gap-1.5">
            {validation.hasWarnings ? (
              <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 px-2 py-1 rounded-lg text-[11px] font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>{validation.issues.length} Boundary Warning{validation.issues.length > 1 ? 's' : ''}</span>
                <button
                  onClick={handleAutoFitBounds}
                  className="ml-1 px-1.5 py-0.5 bg-amber-600 hover:bg-amber-700 text-white rounded text-[10px] flex items-center gap-1 transition-colors"
                  title="Auto-Fit Elements to Safe Area"
                >
                  <Wrench className="w-2.5 h-2.5" />
                  <span>Auto-Fit</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 px-2 py-1 rounded-lg text-[11px] font-semibold">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>Page Bounds OK</span>
              </div>
            )}
          </div>

          {/* Reset All */}
          <button
            onClick={resetEntireLayout}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-slate-600"
            title="Reset All Layout Elements"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset All</span>
          </button>

          {/* Save Button */}
          <button
            onClick={handleSave}
            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
          >
            {savedSuccess ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{savedSuccess ? 'Saved!' : 'Save Layout'}</span>
          </button>

          {/* Export PDF Button */}
          <button
            onClick={() => setExportModalOpen(true)}
            className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
            title="Download High-Resolution WYSIWYG PDF"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download PDF</span>
          </button>

          {/* Print Button */}
          <button
            onClick={onPrint}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white dark:bg-slate-700 dark:hover:bg-slate-600 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
            title="Print Certificate"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Print</span>
          </button>
        </div>
      </header>

      {/* Main Workspace: Left Inspector Panel + Center Canvas */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative min-w-0">
        {/* Left Precision Inspector Sidebar */}
        <aside className="w-full lg:w-96 bg-white dark:bg-slate-800 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-700 flex flex-col shrink-0 z-10 shadow-lg max-h-72 lg:max-h-full overflow-y-auto min-w-0">
          {/* Element Selection Header */}
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 sticky top-0 z-10">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Target Element to Edit
            </label>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handlePrevElement}
                className="p-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md hover:bg-slate-100 text-slate-600 dark:text-slate-200"
                title="Previous Element"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={selectedElementId}
                onChange={(e) => setSelectedElementId(e.target.value)}
                className="flex-1 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden truncate"
              >
                {Object.entries(groupedElements).map(([categoryKey, elements]) => (
                  <optgroup key={categoryKey} label={categoryLabels[categoryKey] || categoryKey}>
                    {elements.map((el) => (
                      <option key={el.id} value={el.id}>
                        {el.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              <button
                onClick={handleNextElement}
                className="p-1.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-md hover:bg-slate-100 text-slate-600 dark:text-slate-200"
                title="Next Element"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Action Badges: Lock, Visible, Reset */}
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-xs">
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    updateElementLayout(selectedElementId, {
                      locked: !selectedElementLayout.locked
                    })
                  }
                  className={`px-2 py-1 rounded flex items-center gap-1 font-medium transition-colors ${
                    selectedElementLayout.locked
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                  title={selectedElementLayout.locked ? 'Unlock element' : 'Lock element position'}
                >
                  {selectedElementLayout.locked ? (
                    <>
                      <Lock className="w-3 h-3" /> Locked
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3 h-3" /> Unlocked
                    </>
                  )}
                </button>

                <button
                  onClick={() =>
                    updateElementLayout(selectedElementId, {
                      visible: selectedElementLayout.visible === false ? true : false
                    })
                  }
                  className={`px-2 py-1 rounded flex items-center gap-1 font-medium transition-colors ${
                    selectedElementLayout.visible === false
                      ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                  title={selectedElementLayout.visible === false ? 'Show element' : 'Hide element'}
                >
                  {selectedElementLayout.visible === false ? (
                    <>
                      <EyeOff className="w-3 h-3" /> Hidden
                    </>
                  ) : (
                    <>
                      <Eye className="w-3 h-3" /> Visible
                    </>
                  )}
                </button>
              </div>

              <button
                onClick={resetSelectedElement}
                className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-1 font-medium"
                title="Reset this element to default"
              >
                <RotateCcw className="w-3 h-3" /> Reset Element
              </button>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('all')}
              className={`flex-1 py-2 px-2 text-center border-b-2 transition-colors ${
                activeTab === 'all'
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-800'
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              All Controls
            </button>
            <button
              onClick={() => setActiveTab('position')}
              className={`flex-1 py-2 px-2 text-center border-b-2 transition-colors ${
                activeTab === 'position'
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-800'
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              Position & Size
            </button>
            {selectedDef?.type === 'text' && (
              <button
                onClick={() => setActiveTab('typography')}
                className={`flex-1 py-2 px-2 text-center border-b-2 transition-colors ${
                  activeTab === 'typography'
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-800'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                Typography
              </button>
            )}
            <button
              onClick={() => setActiveTab('canvas')}
              className={`flex-1 py-2 px-2 text-center border-b-2 transition-colors ${
                activeTab === 'canvas'
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-800'
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              Canvas & Guides
            </button>
          </div>

          {/* Inspector Form Body */}
          <div className="p-4 space-y-5 flex-1">
            {/* 1. POSITION, SIZE & ALIGNMENT SECTION */}
            {(activeTab === 'all' || activeTab === 'position') && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Move className="w-3.5 h-3.5" /> Coordinates & Offsets (px)
                  </h3>
                  <span className="text-[11px] font-mono bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded font-bold">
                    X: {selectedElementLayout.x || 0} | Y: {selectedElementLayout.y || 0}
                  </span>
                </div>

                {/* X Coordinate Slider & Decimal Steppers */}
                <div className="bg-slate-50 dark:bg-slate-700/40 p-3 rounded-lg border border-slate-200 dark:border-slate-600 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-semibold text-slate-700 dark:text-slate-200">
                      Horizontal Offset (X)
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.5"
                        value={selectedElementLayout.x || 0}
                        onChange={(e) =>
                          updateElementLayout(selectedElementId, {
                            x: parseFloat(e.target.value) || 0
                          })
                        }
                        className="w-20 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-1.5 py-0.5 text-right text-xs font-mono font-bold"
                      />
                      <span className="text-slate-400 text-xs">px</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="-400"
                    max="400"
                    step="0.5"
                    value={selectedElementLayout.x || 0}
                    onChange={(e) =>
                      updateElementLayout(selectedElementId, {
                        x: parseFloat(e.target.value) || 0
                      })
                    }
                    className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 dark:bg-slate-600 rounded-lg"
                  />
                  <div className="flex items-center justify-between gap-1 pt-1">
                    <button
                      onClick={() => stepPosition(-10, 0)}
                      className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      -10
                    </button>
                    <button
                      onClick={() => stepPosition(-1, 0)}
                      className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      -1
                    </button>
                    <button
                      onClick={() => stepPosition(-0.5, 0)}
                      className="px-1 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      -0.5
                    </button>
                    <button
                      onClick={() => updateElementLayout(selectedElementId, { x: 0 })}
                      className="px-2 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-500 hover:bg-slate-100"
                    >
                      0
                    </button>
                    <button
                      onClick={() => stepPosition(0.5, 0)}
                      className="px-1 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      +0.5
                    </button>
                    <button
                      onClick={() => stepPosition(1, 0)}
                      className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      +1
                    </button>
                    <button
                      onClick={() => stepPosition(10, 0)}
                      className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      +10
                    </button>
                  </div>
                </div>

                {/* Y Coordinate Slider & Decimal Steppers */}
                <div className="bg-slate-50 dark:bg-slate-700/40 p-3 rounded-lg border border-slate-200 dark:border-slate-600 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-semibold text-slate-700 dark:text-slate-200">
                      Vertical Offset (Y)
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.5"
                        value={selectedElementLayout.y || 0}
                        onChange={(e) =>
                          updateElementLayout(selectedElementId, {
                            y: parseFloat(e.target.value) || 0
                          })
                        }
                        className="w-20 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-1.5 py-0.5 text-right text-xs font-mono font-bold"
                      />
                      <span className="text-slate-400 text-xs">px</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="-500"
                    max="500"
                    step="0.5"
                    value={selectedElementLayout.y || 0}
                    onChange={(e) =>
                      updateElementLayout(selectedElementId, {
                        y: parseFloat(e.target.value) || 0
                      })
                    }
                    className="w-full accent-emerald-600 cursor-pointer h-1.5 bg-slate-200 dark:bg-slate-600 rounded-lg"
                  />
                  <div className="flex items-center justify-between gap-1 pt-1">
                    <button
                      onClick={() => stepPosition(0, -10)}
                      className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      -10
                    </button>
                    <button
                      onClick={() => stepPosition(0, -1)}
                      className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      -1
                    </button>
                    <button
                      onClick={() => stepPosition(0, -0.5)}
                      className="px-1 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      -0.5
                    </button>
                    <button
                      onClick={() => updateElementLayout(selectedElementId, { y: 0 })}
                      className="px-2 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-500 hover:bg-slate-100"
                    >
                      0
                    </button>
                    <button
                      onClick={() => stepPosition(0, 0.5)}
                      className="px-1 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      +0.5
                    </button>
                    <button
                      onClick={() => stepPosition(0, 1)}
                      className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      +1
                    </button>
                    <button
                      onClick={() => stepPosition(0, 10)}
                      className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                    >
                      +10
                    </button>
                  </div>
                </div>

                {/* Precision Alignment Toolbar */}
                <div className="bg-slate-50 dark:bg-slate-700/40 p-2.5 rounded-lg border border-slate-200 dark:border-slate-600 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span>Quick Align & Snap</span>
                    <button
                      onClick={resetSelectedPosition}
                      className="text-[10px] text-slate-500 hover:text-slate-800 font-bold"
                    >
                      Reset Pos (0,0)
                    </button>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    <button
                      onClick={() => alignElement('left')}
                      className="p-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex flex-col items-center"
                      title="Align Left"
                    >
                      <AlignLeft className="w-3.5 h-3.5" />
                      <span>Left</span>
                    </button>
                    <button
                      onClick={() => alignElement('center-h')}
                      className="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded text-[10px] font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 flex flex-col items-center"
                      title="Center Horizontally (X=0)"
                    >
                      <AlignCenter className="w-3.5 h-3.5" />
                      <span>Center</span>
                    </button>
                    <button
                      onClick={() => alignElement('right')}
                      className="p-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex flex-col items-center"
                      title="Align Right"
                    >
                      <AlignRight className="w-3.5 h-3.5" />
                      <span>Right</span>
                    </button>
                    <button
                      onClick={() => alignElement('top')}
                      className="p-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex flex-col items-center"
                      title="Align Top"
                    >
                      <span>Top</span>
                    </button>
                    <button
                      onClick={() => alignElement('center-v')}
                      className="p-1.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-700 rounded text-[10px] font-bold text-blue-800 dark:text-blue-300 hover:bg-blue-100 flex flex-col items-center"
                      title="Center Vertically (Y=0)"
                    >
                      <span>Middle</span>
                    </button>
                    <button
                      onClick={() => alignElement('bottom')}
                      className="p-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex flex-col items-center"
                      title="Align Bottom"
                    >
                      <span>Bottom</span>
                    </button>
                  </div>
                </div>

                {/* Width & Height + Lock Aspect Ratio */}
                <div className="bg-slate-50 dark:bg-slate-700/40 p-3 rounded-lg border border-slate-200 dark:border-slate-600 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <Square className="w-3.5 h-3.5" /> Dimensions & Sizing
                    </span>
                    <button
                      onClick={() =>
                        updateElementLayout(selectedElementId, {
                          lockAspectRatio: !selectedElementLayout.lockAspectRatio,
                          aspectRatio: selectedElementLayout.aspectRatio || (
                            (typeof selectedElementLayout.width === 'number' ? selectedElementLayout.width : 100) /
                            (typeof selectedElementLayout.height === 'number' ? selectedElementLayout.height : 50)
                          )
                        })
                      }
                      className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 border transition-colors ${
                        selectedElementLayout.lockAspectRatio
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-800 text-slate-600 border-slate-300'
                      }`}
                    >
                      {selectedElementLayout.lockAspectRatio ? (
                        <>
                          <Link className="w-3 h-3" /> Ratio Locked
                        </>
                      ) : (
                        <>
                          <Unlink className="w-3 h-3" /> Ratio Free
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                        Width (px)
                      </label>
                      <input
                        type="number"
                        min="20"
                        max="860"
                        value={typeof selectedElementLayout.width === 'number' ? selectedElementLayout.width : ''}
                        placeholder="Auto"
                        onChange={(e) => handleWidthChange(parseInt(e.target.value, 10) || 0)}
                        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                        Height (px)
                      </label>
                      <input
                        type="number"
                        min="20"
                        max="1200"
                        value={typeof selectedElementLayout.height === 'number' ? selectedElementLayout.height : ''}
                        placeholder="Auto"
                        onChange={(e) => handleHeightChange(parseInt(e.target.value, 10) || 0)}
                        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 text-xs font-mono font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* Scale, Stretch (ScaleX/ScaleY) & Rotation */}
                <div className="bg-slate-50 dark:bg-slate-700/40 p-3 rounded-lg border border-slate-200 dark:border-slate-600 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span>Scale & Rotation</span>
                    <button
                      onClick={resetSelectedSize}
                      className="text-[10px] text-slate-500 hover:text-slate-800 font-bold"
                    >
                      Reset Scale
                    </button>
                  </div>

                  {/* Overall Scale */}
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600 dark:text-slate-300">Overall Scale</span>
                      <span className="font-mono font-bold text-emerald-600">
                        {Math.round((selectedElementLayout.scale || 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.2"
                      max="3.0"
                      step="0.05"
                      value={selectedElementLayout.scale || 1}
                      onChange={(e) =>
                        updateElementLayout(selectedElementId, {
                          scale: parseFloat(e.target.value) || 1
                        })
                      }
                      className="w-full accent-emerald-600"
                    />
                  </div>

                  {/* ScaleX & ScaleY Grid */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-600 dark:text-slate-300 mb-1 font-medium">
                        Width Stretch (ScaleX: {Math.round((selectedElementLayout.scaleX || 1) * 100)}%)
                      </label>
                      <input
                        type="range"
                        min="0.5"
                        max="2.5"
                        step="0.05"
                        value={selectedElementLayout.scaleX || 1}
                        onChange={(e) =>
                          updateElementLayout(selectedElementId, {
                            scaleX: parseFloat(e.target.value) || 1
                          })
                        }
                        className="w-full accent-emerald-600"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-600 dark:text-slate-300 mb-1 font-medium">
                        Height Stretch (ScaleY: {Math.round((selectedElementLayout.scaleY || 1) * 100)}%)
                      </label>
                      <input
                        type="range"
                        min="0.5"
                        max="2.5"
                        step="0.05"
                        value={selectedElementLayout.scaleY || 1}
                        onChange={(e) =>
                          updateElementLayout(selectedElementId, {
                            scaleY: parseFloat(e.target.value) || 1
                          })
                        }
                        className="w-full accent-emerald-600"
                      />
                    </div>
                  </div>

                  {/* Rotation */}
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600 dark:text-slate-300">Rotation Angle</span>
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                        {selectedElementLayout.rotation || 0}°
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        step="1"
                        value={selectedElementLayout.rotation || 0}
                        onChange={(e) =>
                          updateElementLayout(selectedElementId, {
                            rotation: parseInt(e.target.value, 10) || 0
                          })
                        }
                        className="flex-1 accent-emerald-600"
                      />
                      <input
                        type="number"
                        min="-180"
                        max="360"
                        value={selectedElementLayout.rotation || 0}
                        onChange={(e) =>
                          updateElementLayout(selectedElementId, {
                            rotation: parseInt(e.target.value, 10) || 0
                          })
                        }
                        className="w-14 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-1 text-center font-mono font-bold text-xs"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1 pt-1.5">
                      {[-90, 0, 90, 180].map((deg) => (
                        <button
                          key={deg}
                          onClick={() => updateElementLayout(selectedElementId, { rotation: deg })}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                            (selectedElementLayout.rotation || 0) === deg
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Opacity for images */}
                  {selectedDef?.type === 'image' && (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-600 dark:text-slate-300">Image Opacity</span>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                          {Math.round((selectedElementLayout.opacity ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.05"
                        max="1"
                        step="0.05"
                        value={selectedElementLayout.opacity ?? 1}
                        onChange={(e) =>
                          updateElementLayout(selectedElementId, {
                            opacity: parseFloat(e.target.value)
                          })
                        }
                        className="w-full accent-emerald-600"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. TYPOGRAPHY & FONT CUSTOMIZATION SECTION */}
            {(activeTab === 'all' || activeTab === 'typography') && selectedDef?.type === 'text' && (
              <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5" /> Curated Typography (20 Regional Fonts)
                  </h3>
                </div>

                {/* 20 Curated Font Dropdown */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Font Family Selection
                  </label>
                  <select
                    value={selectedElementLayout.fontFamily || selectedDef.defaultValues.fontFamily || 'Georgia'}
                    onChange={(e) =>
                      updateElementLayout(selectedElementId, { fontFamily: e.target.value })
                    }
                    className="w-full bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  >
                    <optgroup label="🌟 Curated Regional & Official Fonts">
                      {CURATED_FONTS.map((font) => (
                        <option key={font.value} value={font.value}>
                          {font.label} ({font.category})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                {/* Font Size & Weight */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Font Size ({selectedElementLayout.fontSize || selectedDef.defaultValues.fontSize || 14}px)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min="8"
                        max="48"
                        value={selectedElementLayout.fontSize || selectedDef.defaultValues.fontSize || 14}
                        onChange={(e) =>
                          updateElementLayout(selectedElementId, {
                            fontSize: parseInt(e.target.value, 10) || 14
                          })
                        }
                        className="flex-1 accent-emerald-600"
                      />
                      <input
                        type="number"
                        min="8"
                        max="72"
                        value={selectedElementLayout.fontSize || selectedDef.defaultValues.fontSize || 14}
                        onChange={(e) =>
                          updateElementLayout(selectedElementId, {
                            fontSize: parseInt(e.target.value, 10) || 14
                          })
                        }
                        className="w-12 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded px-1 text-center font-mono font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Font Weight
                    </label>
                    <select
                      value={selectedElementLayout.fontWeight || selectedDef.defaultValues.fontWeight || 400}
                      onChange={(e) =>
                        updateElementLayout(selectedElementId, {
                          fontWeight: parseInt(e.target.value, 10) || e.target.value
                        })
                      }
                      className="w-full bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 text-xs font-medium"
                    >
                      <option value="400">Regular (400)</option>
                      <option value="600">Semi-Bold (600)</option>
                      <option value="700">Bold (700)</option>
                      <option value="900">Black / Ultra (900)</option>
                    </select>
                  </div>
                </div>

                {/* Font Style & Alignment */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Font Style
                    </label>
                    <div className="flex rounded-md border border-slate-300 dark:border-slate-600 overflow-hidden">
                      <button
                        onClick={() => updateElementLayout(selectedElementId, { fontStyle: 'normal' })}
                        className={`flex-1 py-1 text-xs font-semibold ${
                          (selectedElementLayout.fontStyle || 'normal') === 'normal'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Normal
                      </button>
                      <button
                        onClick={() => updateElementLayout(selectedElementId, { fontStyle: 'italic' })}
                        className={`flex-1 py-1 text-xs font-semibold italic ${
                          selectedElementLayout.fontStyle === 'italic'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Italic
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Text Alignment
                    </label>
                    <div className="flex rounded-md border border-slate-300 dark:border-slate-600 overflow-hidden">
                      <button
                        onClick={() => updateElementLayout(selectedElementId, { textAlign: 'left' })}
                        className={`flex-1 py-1 flex items-center justify-center ${
                          (selectedElementLayout.textAlign || selectedDef.defaultValues.textAlign) === 'left'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200'
                        }`}
                        title="Align Left"
                      >
                        <AlignLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => updateElementLayout(selectedElementId, { textAlign: 'center' })}
                        className={`flex-1 py-1 flex items-center justify-center ${
                          (selectedElementLayout.textAlign || selectedDef.defaultValues.textAlign) === 'center'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200'
                        }`}
                        title="Align Center"
                      >
                        <AlignCenter className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => updateElementLayout(selectedElementId, { textAlign: 'right' })}
                        className={`flex-1 py-1 flex items-center justify-center ${
                          (selectedElementLayout.textAlign || selectedDef.defaultValues.textAlign) === 'right'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200'
                        }`}
                        title="Align Right"
                      >
                        <AlignRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => updateElementLayout(selectedElementId, { textAlign: 'justify' })}
                        className={`flex-1 py-1 flex items-center justify-center ${
                          (selectedElementLayout.textAlign || selectedDef.defaultValues.textAlign) === 'justify'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-200'
                        }`}
                        title="Justify"
                      >
                        <AlignJustify className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Letter Spacing & Line Height */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                      Letter Spacing ({selectedElementLayout.letterSpacing || 0}px)
                    </label>
                    <input
                      type="range"
                      min="-2"
                      max="10"
                      value={selectedElementLayout.letterSpacing || 0}
                      onChange={(e) =>
                        updateElementLayout(selectedElementId, {
                          letterSpacing: parseInt(e.target.value, 10) || 0
                        })
                      }
                      className="w-full accent-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                      Line Height ({selectedElementLayout.lineHeight || 1.6})
                    </label>
                    <input
                      type="range"
                      min="1.0"
                      max="2.4"
                      step="0.1"
                      value={selectedElementLayout.lineHeight || 1.6}
                      onChange={(e) =>
                        updateElementLayout(selectedElementId, {
                          lineHeight: parseFloat(e.target.value) || 1.6
                        })
                      }
                      className="w-full accent-emerald-600"
                    />
                  </div>
                </div>

                {/* Text Color Picker & Presets */}
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 text-xs mb-1.5">
                    Text Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={selectedElementLayout.color || selectedDef.defaultValues.color || '#1f2937'}
                      onChange={(e) =>
                        updateElementLayout(selectedElementId, { color: e.target.value })
                      }
                      className="w-8 h-8 rounded border border-slate-300 cursor-pointer p-0.5"
                    />
                    <input
                      type="text"
                      value={selectedElementLayout.color || selectedDef.defaultValues.color || '#1f2937'}
                      onChange={(e) =>
                        updateElementLayout(selectedElementId, { color: e.target.value })
                      }
                      className="flex-1 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded px-2.5 py-1 text-xs font-mono"
                    />
                  </div>

                  {/* Preset Official Colors */}
                  <div className="flex items-center gap-1.5 mt-2">
                    {[
                      { name: 'Dark Slate', hex: '#1a202c' },
                      { name: 'AP Green', hex: '#0d7a36' },
                      { name: 'Red Alert', hex: '#dc2626' },
                      { name: 'Charcoal', hex: '#1f2937' },
                      { name: 'Note Green', hex: '#2b452b' },
                      { name: 'Pure Black', hex: '#000000' }
                    ].map((preset) => (
                      <button
                        key={preset.hex}
                        onClick={() =>
                          updateElementLayout(selectedElementId, { color: preset.hex })
                        }
                        className="w-6 h-6 rounded-full border-2 border-white dark:border-slate-700 shadow-xs hover:scale-110 transition-transform"
                        style={{ backgroundColor: preset.hex }}
                        title={`${preset.name} (${preset.hex})`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. CANVAS DIMENSIONS & ALIGNMENT GUIDES */}
            {(activeTab === 'all' || activeTab === 'canvas') && (
              <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Grid className="w-3.5 h-3.5" /> Canvas Presets & Alignment Guides
                  </h3>
                </div>

                {/* Canvas Preset Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Canvas Resolution Preset
                  </label>
                  <select
                    value={currentLayout.canvas?.preset || 'a4-standard'}
                    onChange={(e) => {
                      const presetId = e.target.value as CanvasPresetType;
                      const def = CANVAS_PRESETS.find((p) => p.id === presetId);
                      if (def) {
                        updateLayoutConfig({
                          canvas: {
                            preset: presetId,
                            width: def.width,
                            height: def.height,
                            dpi: def.dpi
                          }
                        });
                      }
                    }}
                    className="w-full bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded px-2 py-1.5 text-xs font-medium"
                  >
                    {CANVAS_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Custom Width & Height */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                      Canvas Width (px)
                    </label>
                    <input
                      type="number"
                      value={currentLayout.canvas?.width || 860}
                      onChange={(e) =>
                        updateLayoutConfig({
                          canvas: {
                            ...currentLayout.canvas,
                            preset: 'custom',
                            width: parseInt(e.target.value, 10) || 860,
                            height: currentLayout.canvas?.height || 1215
                          }
                        })
                      }
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
                      Canvas Height (px)
                    </label>
                    <input
                      type="number"
                      value={currentLayout.canvas?.height || 1215}
                      onChange={(e) =>
                        updateLayoutConfig({
                          canvas: {
                            ...currentLayout.canvas,
                            preset: 'custom',
                            height: parseInt(e.target.value, 10) || 1215,
                            width: currentLayout.canvas?.width || 860
                          }
                        })
                      }
                      className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 font-mono font-bold"
                    />
                  </div>
                </div>

                {/* Guides Toggles */}
                <div className="bg-slate-50 dark:bg-slate-700/40 p-3 rounded-lg border border-slate-200 dark:border-slate-600 space-y-2.5 text-xs">
                  <div className="font-semibold text-slate-700 dark:text-slate-200">
                    Alignment Guides & Snapping
                  </div>

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-600 dark:text-slate-300">Show Grid Overlay</span>
                    <input
                      type="checkbox"
                      checked={!!currentLayout.showGrid}
                      onChange={(e) => updateLayoutConfig({ showGrid: e.target.checked })}
                      className="accent-emerald-600 rounded"
                    />
                  </label>

                  {currentLayout.showGrid && (
                    <div className="flex items-center justify-between pl-4">
                      <span className="text-[11px] text-slate-500">Grid Spacing</span>
                      <select
                        value={currentLayout.gridSize || 20}
                        onChange={(e) => updateLayoutConfig({ gridSize: parseInt(e.target.value, 10) || 20 })}
                        className="bg-white dark:bg-slate-800 border border-slate-300 rounded px-2 py-0.5 text-xs"
                      >
                        <option value="10">10px Fine</option>
                        <option value="20">20px Standard</option>
                        <option value="50">50px Wide</option>
                      </select>
                    </div>
                  )}

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-600 dark:text-slate-300">Snap to Grid during Drag</span>
                    <input
                      type="checkbox"
                      checked={!!currentLayout.snapToGrid}
                      onChange={(e) => updateLayoutConfig({ snapToGrid: e.target.checked })}
                      className="accent-emerald-600 rounded"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-600 dark:text-slate-300">Center Axis Guide</span>
                    <input
                      type="checkbox"
                      checked={!!currentLayout.showCenterAxis}
                      onChange={(e) => updateLayoutConfig({ showCenterAxis: e.target.checked })}
                      className="accent-emerald-600 rounded"
                    />
                  </label>

                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-slate-600 dark:text-slate-300">Print Safe Area Guide (5mm)</span>
                    <input
                      type="checkbox"
                      checked={!!currentLayout.showSafeArea}
                      onChange={(e) => updateLayoutConfig({ showSafeArea: e.target.checked })}
                      className="accent-emerald-600 rounded"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center Live Interactive Canvas Workspace */}
        <main
          ref={containerViewportRef}
          className="flex-1 bg-slate-200/80 dark:bg-slate-950 p-4 sm:p-8 overflow-x-hidden overflow-y-auto flex items-start justify-center relative select-none"
        >
          {/* Alignment Center Guide Line */}
          {currentLayout.showCenterAxis && (
            <div
              className="absolute top-0 bottom-0 pointer-events-none z-30 border-l border-blue-400/50 dark:border-blue-500/40"
              style={{ left: '50%' }}
            >
              <div className="sticky top-2 -translate-x-1/2 bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-sm">
                Center Axis
              </div>
            </div>
          )}

          {/* Scaled Certificate Outer Wrapper */}
          <div
            className="certificate-scale-outer transition-transform duration-75 origin-top"
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top center',
              width: `${currentLayout.canvas?.width || 860}px`,
              minHeight: `${currentLayout.canvas?.height || 1215}px`
            }}
          >
            <CertificateView
              record={record}
              containerId="layout-editor-certificate"
              isInteractive={true}
              selectedElementId={selectedElementId}
              onSelectElement={(id) => {
                if (id) setSelectedElementId(id);
              }}
              onUpdateElementPosition={handleUpdatePosition}
            />
          </div>
        </main>
      </div>

      {/* High-Fidelity PDF Export Modal */}
      <PDFExportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        record={record}
        onUpdateRecord={onUpdateRecord}
        onPrint={onPrint}
      />
    </div>
  );
};
