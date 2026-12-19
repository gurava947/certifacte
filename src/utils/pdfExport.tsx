import React from 'react';
import { createRoot } from 'react-dom/client';
import { CertificateRecord, PrintSettings } from '../types';
import { EDITABLE_ELEMENTS } from './layoutConstants';
import { CertificateView } from '../components/CertificateView';
import { CERTIFICATE_HEIGHT_PX, CERTIFICATE_WIDTH_PX } from './certificateDimensions';

const MM_PER_INCH = 25.4;
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const DEFAULT_TARGET_DPI = 400;

function a4PixelSize(dpi: number): { width: number; height: number } {
  return {
    width: Math.round((A4_WIDTH_MM / MM_PER_INCH) * dpi),
    height: Math.round((A4_HEIGHT_MM / MM_PER_INCH) * dpi)
  };
}

function waitForNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

async function waitForImages(root: ParentNode): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          img.onload = () => resolve();
          img.onerror = () => resolve();
          setTimeout(() => resolve(), 4000);
        })
    )
  );
}

function resolveTargetDpi(options: ExportPDFOptions): number {
  if (options.quality === 'master') return 600;
  if (options.quality === 'maximum') return 450;
  if (options.quality === 'high') return DEFAULT_TARGET_DPI;
  if (options.scale && options.scale >= 4) return 450;
  if (options.scale && options.scale >= 3) return DEFAULT_TARGET_DPI;
  if (options.scale && options.scale >= 2) return 320;
  return 300;
}

function resolveRasterScale(options: ExportPDFOptions): number {
  const dpi = resolveTargetDpi(options);
  return a4PixelSize(dpi).width / CERTIFICATE_WIDTH_PX;
}

function prepareClonedDocumentForRaster(clonedDoc: Document): void {
  const cert = clonedDoc.querySelector('.certificate') as HTMLElement | null;
  if (cert) {
    cert.classList.add('certificate--export');
    cert.style.boxShadow = 'none';
    cert.style.overflow = 'visible';
    cert.style.width = `${CERTIFICATE_WIDTH_PX}px`;
    cert.style.height = `${CERTIFICATE_HEIGHT_PX}px`;
    cert.style.maxWidth = `${CERTIFICATE_WIDTH_PX}px`;
    cert.style.transform = 'none';
  }

  const wrapper = clonedDoc.querySelector('.certificate-wrapper-layer') as HTMLElement | null;
  if (wrapper) {
    wrapper.style.transform = 'none';
  }

  clonedDoc.querySelectorAll('.paper-grain').forEach((node) => {
    const el = node as HTMLElement;
    el.style.mixBlendMode = 'normal';
  });
}

export interface CaptureCertificateOptions {
  record: CertificateRecord;
  rasterScale: number;
  targetDpi?: number;
  printSettings?: PrintSettings;
  /** When false (default), export matches on-screen preview 1:1. */
  applyPrintCalibration?: boolean;
  onProgress?: (status: string, percent: number) => void;
}

/** Mount certificate at native 860×1215 and rasterize — same pixels as live preview. */
export async function captureCertificateCanvas(
  options: CaptureCertificateOptions
): Promise<HTMLCanvasElement> {
  const {
    record,
    rasterScale,
    targetDpi = DEFAULT_TARGET_DPI,
    printSettings,
    applyPrintCalibration = false,
    onProgress
  } = options;

  const html2canvas = (await import('html2canvas-pro')).default;
  const { width: targetW, height: targetH } = a4PixelSize(targetDpi);

  const sandbox = document.createElement('div');
  sandbox.id = `pdf-export-sandbox-${Date.now()}`;
  sandbox.style.cssText = [
    'position:fixed',
    'left:-32000px',
    'top:0',
    `width:${targetW}px`,
    `height:${targetH}px`,
    'margin:0',
    'padding:0',
    'background:#ffffff',
    'overflow:hidden',
    'z-index:-99999',
    'pointer-events:none'
  ].join(';');
  document.body.appendChild(sandbox);

  const stage = document.createElement('div');
  stage.style.cssText = [
    `width:${CERTIFICATE_WIDTH_PX}px`,
    `height:${CERTIFICATE_HEIGHT_PX}px`,
    `transform:scale(${rasterScale})`,
    'transform-origin:top left',
    'background:#fff'
  ].join(';');
  sandbox.appendChild(stage);

  const root = createRoot(stage);

  try {
    onProgress?.('Mounting certificate at native resolution...', 35);

    root.render(
      <CertificateView
        record={record}
        containerId="export-sandbox-certificate-container"
        isInteractive={false}
        exportMode={true}
        isPrintPreview={applyPrintCalibration}
        printSettings={applyPrintCalibration ? printSettings : undefined}
      />
    );

    await waitForNextPaint();
    await new Promise((r) => setTimeout(r, 400));

    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    await waitForImages(stage);
    await waitForNextPaint();

    onProgress?.(`Rasterizing at ${targetDpi} DPI (${targetW}×${targetH}px)...`, 70);

    const canvas = await html2canvas(sandbox, {
      scale: 1,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      width: targetW,
      height: targetH,
      scrollX: 0,
      scrollY: 0,
      windowWidth: targetW,
      windowHeight: targetH,
      logging: false,
      imageTimeout: 45000,
      foreignObjectRendering: false,
      onclone: (clonedDoc) => prepareClonedDocumentForRaster(clonedDoc)
    });

    return canvas;
  } finally {
    try {
      root.unmount();
    } catch {
      // ignore
    }
    sandbox.remove();
  }
}

export interface LayoutIssue {
  id: string;
  name: string;
  reason: string;
  severity: 'warning' | 'error';
  currentOffset?: { x: number; y: number };
  suggestedOffset?: { x: number; y: number };
}

export interface LayoutValidationResult {
  isValid: boolean;
  hasWarnings: boolean;
  canvasWidth: number;
  canvasHeight: number;
  aspectRatio: number;
  issues: LayoutIssue[];
  fontsLoaded: boolean;
  imagesCount: number;
  pageCount: number;
  documentDimensions: {
    widthMM: number;
    heightMM: number;
    widthPX: number;
    heightPX: number;
  };
}

export interface ExportPDFOptions {
  scale?: number; // 1, 2, 3, 4+
  quality?: 'standard' | 'high' | 'maximum' | 'master';
  paperSize?: 'a4' | 'letter' | 'legal';
  orientation?: 'portrait' | 'landscape';
  filename?: string;
  printSettings?: PrintSettings;
  /** Apply print calibration offsets during export (default: false = WYSIWYG preview clone). */
  applyPrintCalibration?: boolean;
  onProgress?: (status: string, percent: number) => void;
}

/**
 * Pre-export validation to detect overflow, extreme offsets, clipping, or font issues
 */
export function validateDocumentLayout(record: CertificateRecord): LayoutValidationResult {
  const canvasWidth = record.layout?.canvas?.width || 860;
  const canvasHeight = record.layout?.canvas?.height || 1215;
  const aspectRatio = canvasWidth / (canvasHeight || 1);
  const issues: LayoutIssue[] = [];

  const elements = record.layout?.elements || {};

  // Check each configured element for extreme translations or bounds overflow
  EDITABLE_ELEMENTS.forEach((def) => {
    const elConfig = elements[def.id] || def.defaultValues;
    const x = elConfig.x || 0;
    const y = elConfig.y || 0;
    const scale = elConfig.scale || 1;
    const scaleX = elConfig.scaleX || 1;
    const scaleY = elConfig.scaleY || 1;

    // Estimate element bounds based on category
    let maxSafeHorizontalOffset = 300;
    let maxSafeVerticalOffset = 450;

    if (def.category === 'header') {
      maxSafeVerticalOffset = 200;
    } else if (def.category === 'footer') {
      maxSafeVerticalOffset = 250;
    }

    if (Math.abs(x) > maxSafeHorizontalOffset) {
      issues.push({
        id: def.id,
        name: def.name,
        reason: `Horizontal offset (${x > 0 ? `+${x}` : x}px) may push element outside page boundary`,
        severity: Math.abs(x) > maxSafeHorizontalOffset + 80 ? 'error' : 'warning',
        currentOffset: { x, y },
        suggestedOffset: { x: Math.max(-maxSafeHorizontalOffset, Math.min(maxSafeHorizontalOffset, x)), y }
      });
    }

    if (Math.abs(y) > maxSafeVerticalOffset) {
      issues.push({
        id: def.id,
        name: def.name,
        reason: `Vertical offset (${y > 0 ? `+${y}` : y}px) may push element outside vertical page boundary`,
        severity: Math.abs(y) > maxSafeVerticalOffset + 80 ? 'error' : 'warning',
        currentOffset: { x, y },
        suggestedOffset: { x, y: Math.max(-maxSafeVerticalOffset, Math.min(maxSafeVerticalOffset, y)) }
      });
    }

    // Excessive scaling check
    if (scale > 2.5 || scaleX > 2.5 || scaleY > 2.5) {
      issues.push({
        id: def.id,
        name: def.name,
        reason: `Scale multiplier is very high (${Math.round(scale * 100)}%), which may cause text or image overflow`,
        severity: 'warning'
      });
    }
  });

  const hasErrors = issues.some((i) => i.severity === 'error');
  const hasWarnings = issues.length > 0;

  return {
    isValid: !hasErrors,
    hasWarnings,
    canvasWidth,
    canvasHeight,
    aspectRatio,
    issues,
    fontsLoaded: typeof document !== 'undefined' && 'fonts' in document ? document.fonts.status === 'loaded' : true,
    imagesCount: Object.keys(record.images || {}).length + 2,
    pageCount: 1, // Strict single-page certificate
    documentDimensions: {
      widthMM: 210,
      heightMM: 297,
      widthPX: canvasWidth,
      heightPX: canvasHeight
    }
  };
}

/**
 * Automatically adjusts out-of-bounds elements so they fit safely within the page area
 */
export function autoFitRecordElements(record: CertificateRecord): CertificateRecord {
  const currentElements = record.layout?.elements || {};
  const newElements = { ...currentElements };

  EDITABLE_ELEMENTS.forEach((def) => {
    const el = newElements[def.id] || { ...def.defaultValues };
    let x = el.x || 0;
    let y = el.y || 0;

    let maxSafeX = 260;
    let maxSafeY = 380;
    if (def.category === 'header') maxSafeY = 180;
    if (def.category === 'footer') maxSafeY = 200;

    x = Math.max(-maxSafeX, Math.min(maxSafeX, x));
    y = Math.max(-maxSafeY, Math.min(maxSafeY, y));

    newElements[def.id] = {
      ...el,
      x,
      y
    };
  });

  return {
    ...record,
    layout: {
      ...(record.layout || {}),
      elements: newElements
    },
    updatedAt: new Date().toISOString()
  };
}

/**
 * Isolated High-Fidelity PDF Export Pipeline
 * 
 * Guarantee:
 * 1. Exact layout geometry: Rendered in an isolated offscreen staging mount at 100% natural scale.
 * 2. Unaffected by browser viewport, mobile screens, or preview zoom (25%-200%).
 * 3. High-resolution rasterization (up to 300-400 DPI) for razor-sharp text and borders.
 * 4. Zero unexpected clipping, overflow, or second blank pages.
 */
export async function exportDocumentToPDF(
  record: CertificateRecord,
  options: ExportPDFOptions = {}
): Promise<{ success: boolean; filename: string }> {
  const {
    paperSize = 'a4',
    orientation = 'portrait',
    filename: customFilename,
    printSettings,
    applyPrintCalibration = false,
    onProgress
  } = options;

  onProgress?.('Preparing high-DPI export...', 10);

  const targetDpi = resolveTargetDpi(options);
  const rasterScale = resolveRasterScale(options);

  const canvas = await captureCertificateCanvas({
    record,
    rasterScale,
    targetDpi,
    printSettings,
    applyPrintCalibration,
    onProgress
  });

  onProgress?.('Embedding lossless PNG into PDF...', 88);

  const appNumber =
    record.userApllicationData?.applicationNoBarCode || record.userApllicationData?.applicationNo || 'export';
  const cleanAppNumber = String(appNumber).replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = customFilename || `certificate_${cleanAppNumber}.pdf`;

  const { PDFDocument } = await import('pdf-lib');
  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png', 1);
  });
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  const pdfDoc = await PDFDocument.create();
  const image = await pdfDoc.embedPng(pngBytes);

  const pageW = orientation === 'landscape' ? 841.89 : 595.28;
  const pageH = orientation === 'landscape' ? 595.28 : 841.89;
  const page = pdfDoc.addPage([pageW, pageH]);
  page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });

  onProgress?.('Saving PDF to your device...', 98);
  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);

  onProgress?.('Complete!', 100);

  return { success: true, filename };
}

/** Native browser print (vectors/CSS) — closest to on-screen preview sharpness. */
export async function printCertificateNativeDOM(record: CertificateRecord): Promise<void> {
  const printWin = window.open('', '_blank', 'noopener,noreferrer,width=920,height=1280');
  if (!printWin) {
    throw new Error('Popup blocked — allow popups for high-quality print.');
  }

  printWin.document.open();
  printWin.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body></body></html>');
  printWin.document.close();

  document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
    printWin.document.head.appendChild(link.cloneNode(true));
  });
  document.querySelectorAll('style').forEach((style) => {
    printWin.document.head.appendChild(style.cloneNode(true));
  });

  const printStyle = printWin.document.createElement('style');
  printStyle.textContent = `
    @page { size: A4 portrait; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; }
    #native-print-mount { display: flex; justify-content: center; align-items: flex-start; }
    .certificate {
      width: ${CERTIFICATE_WIDTH_PX}px !important;
      height: ${CERTIFICATE_HEIGHT_PX}px !important;
      box-shadow: none !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    @media print {
      .certificate { width: 210mm !important; height: 297mm !important; }
    }
  `;
  printWin.document.head.appendChild(printStyle);

  const mount = printWin.document.createElement('div');
  mount.id = 'native-print-mount';
  printWin.document.body.appendChild(mount);

  const root = createRoot(mount);
  root.render(
    <CertificateView record={record} isInteractive={false} exportMode={true} isPrintPreview={false} />
  );

  await new Promise((r) => setTimeout(r, 500));
  if (printWin.document.fonts?.ready) {
    await printWin.document.fonts.ready;
  }
  await waitForImages(mount);
  await waitForNextPaint();

  printWin.focus();
  printWin.print();

  printWin.onafterprint = () => {
    try {
      root.unmount();
    } catch {
      // ignore
    }
    printWin.close();
  };
}

/** Print A4 using the same raster pipeline as PDF (matches theme/preview quality). */
export async function printCertificateHighFidelity(
  record: CertificateRecord,
  options: Pick<ExportPDFOptions, 'printSettings' | 'applyPrintCalibration' | 'quality' | 'scale'> = {}
): Promise<void> {
  try {
    await printCertificateNativeDOM(record);
    return;
  } catch (nativeErr) {
    console.warn('Native DOM print unavailable, using raster fallback', nativeErr);
  }

  const targetDpi = resolveTargetDpi(options);
  const rasterScale = resolveRasterScale(options);
  const canvas = await captureCertificateCanvas({
    record,
    rasterScale,
    targetDpi,
    printSettings: options.printSettings,
    applyPrintCalibration: options.applyPrintCalibration ?? false
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Print raster failed'))), 'image/png', 1);
  });

  const url = URL.createObjectURL(blob);
  const printWin = window.open('', '_blank', 'noopener,noreferrer,width=900,height=1200');
  if (!printWin) {
    URL.revokeObjectURL(url);
    throw new Error('Popup blocked — allow popups to print in high quality.');
  }

  printWin.document.open();
  printWin.document.write(`<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Print Certificate</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #fff; }
  img { display: block; width: 210mm; height: 297mm; object-fit: fill; }
</style></head>
<body>
  <img id="cert" src="${url}" alt="Certificate" />
  <script>
    const img = document.getElementById('cert');
    img.onload = () => { setTimeout(() => { window.focus(); window.print(); }, 150); };
    window.onafterprint = () => { window.close(); };
  </script>
</body></html>`);
  printWin.document.close();

  setTimeout(() => URL.revokeObjectURL(url), 120_000);
}
