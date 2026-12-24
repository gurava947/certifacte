import React, { useMemo, useRef, useState } from 'react';
import { CertificateRecord, PrintSettings, ElementLayout, ApprovalCommentSubject, ApprovalComment, DefaultData } from '../types';
import { ownHeadings } from '../utils/ownHeading';
import { defaultBorder, initialDefaultData, initialImages, initialSignatureData, logoSrc } from '../utils/defaultData';
import { CURATED_FONTS, EDITABLE_ELEMENTS } from '../utils/layoutConstants';
import { barcodePayloadFromApplication, generateBarcodeDataUrl } from '../utils/barcodeGenerator';
import { borderVarsFromSettings } from '../utils/borderPresets';
import { resolveKinshipPhrase } from '../utils/kinshipPhrase';
import { resolveApprovalCommentText } from '../utils/approvalCommentText';

function displayFieldValue(raw?: string): string {
  return (raw || '').replace(/^\s*:?\s*/, '').trim();
}

/** Builds the seamlessly-tileable "AP Police security-paper" edge: a thin
 * straight pen-stroke line sitting right at the true page edge, plus a
 * second, slightly irregular hand-sketched spiky zigzag line running a few
 * pixels further inward, both baked into one inline SVG data-URI tile so the
 * pair can be tinted to any user-chosen color and tiled via plain CSS
 * background-image — no gradients/clip-path involved, safe for canvas export.
 * `orientation` picks whether the pair runs along the x-axis (top/bottom
 * edges) or the y-axis (left/right edges). `mirror` flips which side of the
 * strip the outer line sits on, so background layers anchored to the
 * opposite corner (bottom/right edges) still land the outer line flush with
 * the true page edge instead of flush with the content side. The tile
 * starts and ends each path on the shared baseline so it repeats without a
 * visible seam. */
function buildWaveTileDataUri(orientation: 'h' | 'v', color: string, bandSize: number, mirror = false): string {
  const thickness = bandSize;
  const strokeWidth = Math.max(1, Math.min(1.8, thickness / 10));
  const reflect = (value: number) => (mirror ? thickness - value : value);
  // The outer line sits close to the true edge (tile offset 0, or flipped to
  // the opposite side when mirrored); the jagged line's baseline sits
  // further inward, toward the certificate content.
  const outerOffset = reflect(Math.max(1.5, thickness * 0.16));
  const baseline = reflect(thickness * 0.66);
  const amp = thickness * 0.3 * (mirror ? -1 : 1);
  // Irregular (non-perfectly-periodic) peak heights, mimicking a hand-drawn
  // pen stroke rather than a mechanical, uniform sawtooth.
  const peakFactors = [0.5, 1, 0.3, 0.85, 0.4, 1, 0.3, 0.75];
  const toothWidth = Math.max(5, Math.round(thickness * 0.55));
  const unitCount = peakFactors.length;
  const tileLength = toothWidth * unitCount * 2;

  const zigzagPoints: string[] = [];
  for (let i = 0; i < unitCount; i++) {
    const troughPos = i * toothWidth * 2;
    const peakPos = troughPos + toothWidth;
    const peakLevel = baseline - amp * peakFactors[i];
    if (orientation === 'h') {
      zigzagPoints.push(`${troughPos},${baseline.toFixed(1)}`, `${peakPos},${peakLevel.toFixed(1)}`);
    } else {
      zigzagPoints.push(`${baseline.toFixed(1)},${troughPos}`, `${peakLevel.toFixed(1)},${peakPos}`);
    }
  }
  zigzagPoints.push(orientation === 'h' ? `${tileLength},${baseline.toFixed(1)}` : `${baseline.toFixed(1)},${tileLength}`);
  const zigzagPath = `M${zigzagPoints.join(' L')}`;
  const outerPath =
    orientation === 'h'
      ? `M0,${outerOffset} L${tileLength},${outerOffset}`
      : `M${outerOffset},0 L${outerOffset},${tileLength}`;

  const width = orientation === 'h' ? tileLength : thickness;
  const height = orientation === 'h' ? thickness : tileLength;
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}' viewBox='0 0 ${width} ${height}'>` +
    `<path d='${outerPath}' fill='none' stroke='${color}' stroke-width='${strokeWidth}' stroke-linecap='round'/>` +
    `<path d='${zigzagPath}' fill='none' stroke='${color}' stroke-width='${strokeWidth}' stroke-linecap='round' stroke-linejoin='round'/>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const hasValue = (value: unknown): boolean =>
  value !== undefined && value !== null && String(value).trim() !== '';

/** Builds the "Sri. <Name>, Age:<x>, Occupation: ..." description as plain JSX,
 * mirroring exactly what the user typed in the form — no dual DOM-mutation copy. */
function renderCertificateDescription(data?: ApprovalCommentSubject): React.ReactNode[] {
  if (!data) return [];
  const nodes: React.ReactNode[] = ['Sri. '];
  if (hasValue(data.name)) nodes.push(<strong key="name">{data.name}</strong>);
  nodes.push(', ');
  if (hasValue(data.age)) nodes.push(<strong key="age">{`Age:${data.age}`}</strong>);
  if (hasValue(data.occupation)) nodes.push(`, Occupation: ${data.occupation}`);
  const location = [data.village, data.district, data.state].filter(hasValue).join(', ');
  if (location) {
    nodes.push(', ');
    nodes.push(<strong key="location">{location}</strong>);
  }
  if (hasValue(data.reason)) nodes.push(`, ${data.reason}.`);
  return nodes;
}

/** Builds the police "Approver comments" paragraph as plain JSX,
 * mirroring exactly what the user typed in the form — no dual DOM-mutation copy. */
function renderApprovalCommentText(data?: ApprovalComment, defaultData?: DefaultData): React.ReactNode[] {
  if (!data) return [];
  const addHighlighted = (value: unknown, key: string): React.ReactNode =>
    hasValue(value) ? <strong key={key}>{String(value)}</strong> : null;
  const text = resolveApprovalCommentText(defaultData);

  return [
    `${text.intro} `,
    addHighlighted(data.approvalCommnetName, 'name'),
    ', ',
    addHighlighted(data.approvalCommnetAge, 'age'),
    ` ${text.ageSuffix} ${resolveKinshipPhrase(defaultData)}`,
    addHighlighted(data.approvalCommnetFatherName, 'father'),
    ', ',
    addHighlighted(data.approvalCommnetDoorNumber, 'door'),
    ', ',
    addHighlighted(data.approvalCommnetVilage, 'village'),
    ', ',
    addHighlighted(data.approvalCommnetMandal, 'mandal'),
    ', ',
    addHighlighted(data.approvalCommnetDistic, 'district'),
    `, ${text.residence} `,
    addHighlighted(data.approvalCommnetPoliceStation, 'centre'),
    ` ${text.criminalCases} `,
    addHighlighted(data.approvalCommnetPoliceStation, 'records-centre'),
    ` ${text.datePrefix} `,
    addHighlighted(data.approvalCommnetDate, 'date'),
    '.'
  ];
}

export interface CertificateViewProps {
  record: CertificateRecord;
  printSettings?: PrintSettings;
  isPrintPreview?: boolean;
  containerId?: string;
  isInteractive?: boolean;
  selectedElementId?: string | null;
  onSelectElement?: (elementId: string) => void;
  onUpdateElementPosition?: (elementId: string, x: number, y: number) => void;
  /** Removes drop shadow and uses print-safe clipping for PDF/export. */
  exportMode?: boolean;
}

export const CertificateView: React.FC<CertificateViewProps> = ({
  record,
  printSettings,
  isPrintPreview = false,
  containerId = 'certificate-container',
  isInteractive = false,
  selectedElementId = null,
  onSelectElement,
  onUpdateElementPosition,
  exportMode = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const headings = ownHeadings(record);
  const serialPrefix = record.defaultData?.serialNumberPrefix || '';
  const serialColonIndex = serialPrefix.lastIndexOf(':');
  const serialPrefixBeforeColon =
    serialColonIndex >= 0 ? serialPrefix.slice(0, serialColonIndex) : serialPrefix;
  const serialPrefixAfterColon =
    serialColonIndex >= 0 ? serialPrefix.slice(serialColonIndex) : '';
  const dragRef = useRef<{
    isDragging: boolean;
    elementId: string;
    startX: number;
    startY: number;
    initialX: number;
    initialY: number;
    currentX: number;
    currentY: number;
  }>({
    isDragging: false,
    elementId: '',
    startX: 0,
    startY: 0,
    initialX: 0,
    initialY: 0,
    currentX: 0,
    currentY: 0
  });

  const [dragTooltip, setDragTooltip] = useState<{
    visible: boolean;
    x: number;
    y: number;
    coordX: number;
    coordY: number;
  }>({ visible: false, x: 0, y: 0, coordX: 0, coordY: 0 });

  const [dragLive, setDragLive] = useState<{ elementId: string; x: number; y: number } | null>(null);
  const dragRafRef = useRef<number | null>(null);

  // Helper to resolve font CSS stack
  const getFontFamilyStack = (fontFamily?: string) => {
    if (!fontFamily) return undefined;
    const found = CURATED_FONTS.find(f => f.value.toLowerCase() === fontFamily.toLowerCase());
    return found ? found.cssStack : fontFamily;
  };

  // Helper to get element layout style
  const getElementStyle = (elementId: string, baseStyle?: React.CSSProperties): React.CSSProperties => {
    const layout: ElementLayout | undefined = record.layout?.elements?.[elementId];
    if (!layout) return baseStyle || {};

    const style: React.CSSProperties = { ...baseStyle };

    // Transforms: Translation (X, Y) + Rotation + Scale + ScaleX/Y
    let tx = layout.x || 0;
    let ty = layout.y || 0;
    if (dragLive?.elementId === elementId) {
      tx = dragLive.x;
      ty = dragLive.y;
    }
    const rotation = layout.rotation || 0;
    const scale = layout.scale !== undefined ? layout.scale : 1;
    const scaleX = layout.scaleX !== undefined ? layout.scaleX : 1;
    const scaleY = layout.scaleY !== undefined ? layout.scaleY : 1;

    const transforms: string[] = [];
    if (tx !== 0 || ty !== 0) transforms.push(`translate(${tx}px, ${ty}px)`);
    if (rotation !== 0) transforms.push(`rotate(${rotation}deg)`);
    if (scale !== 1) transforms.push(`scale(${scale})`);
    if (scaleX !== 1 || scaleY !== 1) transforms.push(`scale(${scaleX}, ${scaleY})`);

    if (transforms.length > 0) {
      style.transform = transforms.join(' ');
      style.transformOrigin = layout.textAlign === 'left' ? 'left center' : layout.textAlign === 'right' ? 'right center' : 'center center';
    }

    if (layout.fontFamily) {
      style.fontFamily = getFontFamilyStack(layout.fontFamily);
    }
    if (layout.fontSize !== undefined) {
      style.fontSize = `${layout.fontSize}px`;
    }
    if (layout.fontWeight !== undefined) {
      style.fontWeight = layout.fontWeight;
    }
    if (layout.fontStyle) {
      style.fontStyle = layout.fontStyle;
    }
    if (layout.letterSpacing !== undefined) {
      style.letterSpacing = `${layout.letterSpacing}px`;
    }
    if (layout.lineHeight !== undefined) {
      style.lineHeight = layout.lineHeight;
    }
    if (layout.color) {
      style.color = layout.color;
    }
    if (layout.textAlign) {
      style.textAlign = layout.textAlign;
    }
    if (layout.width !== undefined) {
      style.width = typeof layout.width === 'number' ? `${layout.width}px` : layout.width;
    }
    if (layout.height !== undefined) {
      style.height = typeof layout.height === 'number' ? `${layout.height}px` : layout.height;
    }
    if (layout.opacity !== undefined) {
      style.opacity = layout.opacity;
    }
    if (layout.visible === false) {
      style.display = 'none';
    }

    return style;
  };

  const barcodeSrc = useMemo(() => {
    const app = record.userApllicationData;
    if (app?.useManualBarcodeImage && app.barCodeImage) return app.barCodeImage;
    const payload = barcodePayloadFromApplication(app?.applicationNoBarCode || '', app?.applicationNo);
    if (payload && typeof document !== 'undefined') {
      const generated = generateBarcodeDataUrl(payload);
      if (generated) return generated;
    }
    return app?.barCodeImage || record.images?.barcode || initialImages.barcode;
  }, [record.userApllicationData, record.images?.barcode]);

  // Interactive Drag & Select Handlers
  const handleElementMouseDown = (e: React.MouseEvent, elementId: string) => {
    if (!isInteractive) return;

    e.stopPropagation();
    const layout = record.layout?.elements?.[elementId];
    if (layout?.locked) {
      if (onSelectElement) onSelectElement(elementId);
      return;
    }

    if (onSelectElement) {
      onSelectElement(elementId);
    }

    // Determine current visual scale factor of the certificate canvas for 100% zoom-independent dragging
    const canvasElement = (containerRef.current?.querySelector('.certificate') as HTMLElement | null) || containerRef.current;
    let canvasZoomScale = 1;
    if (canvasElement) {
      const rect = canvasElement.getBoundingClientRect();
      const naturalWidth = record.layout?.canvas?.width || 860;
      if (rect.width > 0 && naturalWidth > 0) {
        canvasZoomScale = rect.width / naturalWidth;
      }
    }
    if (!canvasZoomScale || canvasZoomScale <= 0) canvasZoomScale = 1;

    dragRef.current = {
      isDragging: true,
      elementId,
      startX: e.clientX,
      startY: e.clientY,
      initialX: layout?.x || 0,
      initialY: layout?.y || 0,
      currentX: layout?.x || 0,
      currentY: layout?.y || 0
    };

    setDragTooltip({
      visible: true,
      x: e.clientX + 15,
      y: e.clientY + 15,
      coordX: layout?.x || 0,
      coordY: layout?.y || 0
    });

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!dragRef.current.isDragging) return;

      const rawDeltaX = (moveEvent.clientX - dragRef.current.startX) / canvasZoomScale;
      const rawDeltaY = (moveEvent.clientY - dragRef.current.startY) / canvasZoomScale;

      let newX = Number((dragRef.current.initialX + rawDeltaX).toFixed(2));
      let newY = Number((dragRef.current.initialY + rawDeltaY).toFixed(2));

      // Snap to Grid if active in layout configuration
      if (record.layout?.snapToGrid && record.layout?.gridSize) {
        const grid = record.layout.gridSize;
        newX = Math.round(newX / grid) * grid;
        newY = Math.round(newY / grid) * grid;
      }

      dragRef.current.currentX = newX;
      dragRef.current.currentY = newY;

      if (dragRafRef.current === null) {
        dragRafRef.current = window.requestAnimationFrame(() => {
          dragRafRef.current = null;
          const { elementId: eid, currentX: cx, currentY: cy } = dragRef.current;
          setDragLive({ elementId: eid, x: cx, y: cy });
          setDragTooltip({
            visible: true,
            x: moveEvent.clientX + 15,
            y: moveEvent.clientY + 15,
            coordX: cx,
            coordY: cy
          });
        });
      }
    };

    const handleMouseUp = () => {
      const { elementId: id, currentX, currentY, isDragging } = dragRef.current;
      dragRef.current.isDragging = false;
      setDragTooltip(prev => ({ ...prev, visible: false }));
      setDragLive(null);
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      if (isDragging && onUpdateElementPosition) {
        onUpdateElementPosition(id, currentX, currentY);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Calibration transform style for print/preview
  const transformStyle: React.CSSProperties = isPrintPreview && printSettings
    ? {
        transform: `translate(${printSettings.x}mm, ${printSettings.y}mm) scale(${printSettings.scale / 100})`,
        transformOrigin: 'top center',
        transition: 'transform 0.15s ease-out'
      }
    : {};

  // Compute theme background custom styles if applied
  const theme = record.theme;
  const border = record.border || defaultBorder;
  const securityFrameVars = borderVarsFromSettings(border) as React.CSSProperties;
  const hideCornerOrnaments = border.showCornerOrnaments === false;

  const customBgStyle: React.CSSProperties = {};
  if (theme && theme.id !== 'default') {
    if (theme.customBgUrl) {
      customBgStyle.backgroundImage = `url(${theme.customBgUrl})`;
      customBgStyle.backgroundSize = theme.bgSize || 'cover';
      customBgStyle.backgroundPosition = theme.bgPosition || 'center';
    } else if (theme.id === 'classic') {
      customBgStyle.background = 'radial-gradient(ellipse at center, #fffdf8 0%, #f7f3e8 100%)';
    } else if (theme.id === 'modern') {
      customBgStyle.background = '#ffffff';
    } else if (theme.id === 'emblem') {
      // National Emblem style: faint central seal watermark on cream paper
      customBgStyle.background =
        'radial-gradient(circle at 50% 42%, rgba(19, 136, 8, 0.08) 0 17%, rgba(15, 76, 129, 0.05) 17% 18.5%, transparent 19%), ' +
        'linear-gradient(180deg, #fffdf6 0%, #fbf6e8 100%)';
    } else if (theme.id === 'tricolor') {
      // Indian tricolor accent strips along the top and bottom edges
      customBgStyle.background =
        'linear-gradient(180deg, #ff9933 0 5px, #ffffff 5px calc(100% - 5px), #138808 calc(100% - 5px) 100%)';
    } else if (theme.id === 'revenue') {
      // Revenue / land-records department green-tinted parchment
      customBgStyle.background = 'radial-gradient(ellipse at center, #f6f8f1 0%, #e8efdd 100%)';
    } else if (theme.id === 'khadi') {
      // Khadi handloom cloth weave texture
      customBgStyle.background =
        'repeating-linear-gradient(45deg, rgba(120, 100, 70, 0.05) 0 2px, transparent 2px 6px), ' +
        'repeating-linear-gradient(-45deg, rgba(120, 100, 70, 0.05) 0 2px, transparent 2px 6px), ' +
        '#f8f4ea';
    } else if (theme.id === 'legal') {
      // Judicial / legal affidavit ruled paper with a red margin rule
      customBgStyle.background =
        'repeating-linear-gradient(0deg, transparent 0 34px, rgba(30, 64, 128, 0.08) 34px 35px), ' +
        'linear-gradient(90deg, rgba(220, 38, 38, 0.12) 0 2px, transparent 2px 3px), ' +
        '#fdfdfb';
    }
  }

  // Compute custom border styles if customized
  const customBorderStyle: React.CSSProperties = {};
  const isCustomBorder = border && border.style !== 'default';
  const DECORATIVE_BORDER_STYLES = ['floral', 'scalloped', 'beaded', 'rope', 'zigzag', 'corner-bloom'];
  const isDecorativeBorder = DECORATIVE_BORDER_STYLES.includes(border.style);

  if (isCustomBorder) {
    // Radius & opacity are manually adjustable regardless of which border style is active.
    customBorderStyle.borderRadius = `${border.radius ?? 0}px`;
    customBorderStyle.opacity = border.opacity ?? 1;

    if (border.style === 'double') {
      customBorderStyle.border = `${border.width * 2}px double ${border.color}`;
    } else if (border.style === 'classic') {
      customBorderStyle.border = `${border.width}px solid ${border.color}`;
      customBorderStyle.boxShadow = `inset 0 0 0 4px #ffffff, inset 0 0 0 6px ${border.color}`;
    } else if (border.style === 'minimal') {
      customBorderStyle.border = `${border.width}px solid ${border.color}`;
    } else if (border.style === 'decorative') {
      customBorderStyle.border = `${border.width}px dashed ${border.color}`;
    } else if (border.style === 'custom') {
      customBorderStyle.border = `${border.width}px solid ${border.color}`;
    } else if (border.style === 'triple') {
      customBorderStyle.border = `${border.width}px solid ${border.color}`;
      customBorderStyle.boxShadow = `inset 0 0 0 3px #fff, inset 0 0 0 5px ${border.color}, inset 0 0 0 8px #fff, inset 0 0 0 10px ${border.color}`;
    } else if (border.style === 'dotted') {
      customBorderStyle.border = `${Math.max(border.width, 2)}px dotted ${border.color}`;
    } else if (border.style === 'ridge') {
      customBorderStyle.border = `${Math.max(border.width, 3)}px ridge ${border.color}`;
    } else if (border.style === 'stamp') {
      customBorderStyle.border = `${border.width + 2}px dashed ${border.color}`;
      customBorderStyle.padding = '2px';
      customBorderStyle.outline = `1px solid ${border.color}`;
      customBorderStyle.outlineOffset = '4px';
    } else if (isDecorativeBorder) {
      // Ornamental styles: a thin solid inner line plus a patterned band/medallion
      // drawn in CSS via ::before/::after (see .decorative-border--* in index.css),
      // all tinted from the single user-chosen border color.
      const bandSize = Math.max(border.width * 4, 14);
      (customBorderStyle as Record<string, string>)['--deco-color'] = border.color;
      (customBorderStyle as Record<string, string>)['--deco-band'] = `${bandSize}px`;
      (customBorderStyle as Record<string, string>)['--sf-radius'] = `${border.radius ?? 0}px`;
      if (border.style === 'zigzag') {
        // Exact match for the AP Police-style security-paper border: a thin
        // straight pen-stroke line right at the page edge plus a second,
        // irregular hand-sketched spiky zigzag line just inside it. Both
        // lines are baked into the one tileable SVG strip below, so the
        // element's own CSS border is left off to avoid a third stray line.
        // The background layers for the bottom/right edges are anchored to
        // the opposite corner, so they need a mirrored tile to keep the
        // outer line flush with the true page edge on every side.
        customBorderStyle.border = 'none';
        (customBorderStyle as Record<string, string>)['--deco-wave-h'] =
          `url("${buildWaveTileDataUri('h', border.color, bandSize, false)}")`;
        (customBorderStyle as Record<string, string>)['--deco-wave-h-rev'] =
          `url("${buildWaveTileDataUri('h', border.color, bandSize, true)}")`;
        (customBorderStyle as Record<string, string>)['--deco-wave-v'] =
          `url("${buildWaveTileDataUri('v', border.color, bandSize, false)}")`;
        (customBorderStyle as Record<string, string>)['--deco-wave-v-rev'] =
          `url("${buildWaveTileDataUri('v', border.color, bandSize, true)}")`;
      } else {
        customBorderStyle.border = `${Math.max(border.width, 1)}px solid ${border.color}`;
      }
    }
  }

  // Optional secondary frame drawn inside the main border, independently customizable
  const innerFrame = border.innerFrame;
  const outerFrameInset = border.style === 'default' ? (border.frameInset ?? 20) : 20;
  const innerFrameStyle: React.CSSProperties | null =
    innerFrame && innerFrame.enabled
      ? {
          position: 'absolute',
          inset: `${outerFrameInset + (border.width ?? 2) + (innerFrame.offset ?? 10)}px`,
          border: `${innerFrame.width}px ${innerFrame.style} ${innerFrame.color}`,
          opacity: innerFrame.opacity,
          pointerEvents: 'none',
          zIndex: 2,
          boxSizing: 'border-box'
        }
      : null;

  const barcodeImg = barcodeSrc;
  // Own image for that position, else the shared ornament, else the built-in one.
  const ornament = (key: 'symbolBadge' | 'footerBadge') => {
    const own = record.images?.[key];
    return (own && own !== initialImages[key] ? own : record.images?.commonOrnament) || initialImages[key];
  };
  const symbolBadge = ornament('symbolBadge');
  const footerBadge = ornament('footerBadge');
  const watermarkLogo = record.images?.watermarkLogo || initialImages.watermarkLogo;
  const esdLogo = record.images?.esdLogo || initialImages.esdLogo;
  const emblemLogo = record.images?.emblemLogo || initialImages.emblemLogo;

  // Helper for rendering interactive classes and attributes
  const getInteractiveProps = (elementId: string) => {
    if (!isInteractive) return {};
    const elDef = EDITABLE_ELEMENTS.find(e => e.id === elementId);
    const layout = record.layout?.elements?.[elementId];
    const isSelected = selectedElementId === elementId;
    const isLocked = layout?.locked || false;

    return {
      'data-editable-id': elementId,
      'data-element-name': elDef?.name || elementId,
      className: `${isSelected ? 'is-selected' : ''} ${isLocked ? 'is-locked' : ''}`,
      onMouseDown: (e: React.MouseEvent) => handleElementMouseDown(e, elementId)
    };
  };

  return (
    <div
      id={containerId}
      ref={containerRef}
      className={`certificate-wrapper-layer ${isInteractive ? 'layout-editor-interactive' : ''}`}
      style={transformStyle}
      onClick={() => {
        if (isInteractive && onSelectElement) {
          onSelectElement('');
        }
      }}
    >
      {/* Floating Drag Coordinate Pill */}
      {dragTooltip.visible && (
        <div
          className="drag-coordinates-pill"
          style={{
            position: 'fixed',
            left: `${dragTooltip.x}px`,
            top: `${dragTooltip.y}px`
          }}
        >
          X: {dragTooltip.coordX}px | Y: {dragTooltip.coordY}px
        </div>
      )}

      <main
        className={`certificate ${exportMode ? 'certificate--export' : ''}`}
        aria-label="Decorative certificate background"
        style={customBgStyle}
      >
        {/* Alignment & Layout Guides (Only active in Interactive Layout Editor) */}
        {isInteractive && record.layout?.showGrid && (
          <div
            className="canvas-grid-overlay pointer-events-none absolute inset-0 z-[2]"
            style={{
              backgroundImage: `linear-gradient(to right, rgba(16, 185, 129, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(16, 185, 129, 0.12) 1px, transparent 1px)`,
              backgroundSize: `${record.layout.gridSize || 20}px ${record.layout.gridSize || 20}px`
            }}
          />
        )}
        {isInteractive && record.layout?.showCenterAxis && (
          <div
            className="canvas-center-axis-guide pointer-events-none absolute inset-y-0 left-1/2 w-0 border-l border-dashed border-[var(--gov-green)]/40 z-[3]"
          />
        )}
        {isInteractive && record.layout?.showSafeArea && (
          <div
            className="canvas-safe-area-guide pointer-events-none absolute inset-6 border border-dashed border-amber-500/40 rounded-sm z-[3]"
          >
            <span className="absolute top-1 left-1.5 text-[9px] font-mono font-bold text-amber-600/70 uppercase">
              Print Safe Area (5mm)
            </span>
          </div>
        )}

        {/* Border: the uploaded frame image, or the built-in security frame */}
        {record.images?.borderImage ? (
          <img
            src={record.images.borderImage}
            alt=""
            aria-hidden="true"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 4 }}
          />
        ) : (
          <div
            className={`security-frame ${isCustomBorder ? 'custom-border-applied' : ''} ${hideCornerOrnaments ? 'no-corner-ornaments' : ''} ${isDecorativeBorder ? `decorative-border decorative-border--${border.style}` : ''}`}
            aria-hidden="true"
            style={isCustomBorder ? customBorderStyle : securityFrameVars}
          ></div>
        )}

        {/* Optional inner decorative frame, nested inside the main border */}
        {innerFrameStyle && <div className="security-frame-inner" aria-hidden="true" style={innerFrameStyle}></div>}

        {/* Paper Grain Background */}
        <div
          className="paper-grain"
          aria-hidden="true"
          style={{ opacity: theme?.bgOpacity ?? 1 }}
        ></div>

        {/* Top Telugu Titles & Header Logos */}
        <div className="logos-conatiner telugu-name-posstions">
          <div className="heading-names-telugu">
            <h1
              {...getInteractiveProps('teluguHeading1')}
              className={`heading-telugu telugu-green ${getInteractiveProps('teluguHeading1').className || ''}`}
              style={getElementStyle('teluguHeading1')}
            >
              {record.defaultData?.teluguHeading1 || initialDefaultData.teluguHeading1}
            </h1>
            <h1
              {...getInteractiveProps('teluguHeading2')}
              className={`heading-telugu telugu-black ${getInteractiveProps('teluguHeading2').className || ''}`}
              style={getElementStyle('teluguHeading2')}
            >
              {record.defaultData?.teluguHeading2 || initialDefaultData.teluguHeading2}
            </h1>
            <img
              {...getInteractiveProps('policeLogo')}
              src={logoSrc(record.images?.policeLogo)}
              className={`andhraPradesh-police-logo ${getInteractiveProps('policeLogo').className || ''}`}
              alt="Centre logo"
              style={getElementStyle('policeLogo')}
            />
          </div>

          <img
            {...getInteractiveProps('govtLogoLeft')}
            src={logoSrc(record.images?.governmentLogo)}
            className={`andhraPradesh-logo ${getInteractiveProps('govtLogoLeft').className || ''}`}
            alt="Demo logo"
            style={getElementStyle('govtLogoLeft')}
          />
          <img
            {...getInteractiveProps('govtLogoRight')}
            src={logoSrc(record.images?.governmentLogoRight)}
            className={`andhraPradesh-logo ${getInteractiveProps('govtLogoRight').className || ''}`}
            alt="Demo logo"
            style={getElementStyle('govtLogoRight')}
          />
        </div>

        {/* APESD Serial Number Bar & Centered Top Decorative Badge (ISSUE #1 FIX) */}
        <div className="logos-conatiner-symboles">
          <h1
            {...getInteractiveProps('serialNumber')}
            id="seralNumber"
            className={getInteractiveProps('serialNumber').className}
            style={getElementStyle('serialNumber')}
          >
            <label className="APESD-text">
              {serialPrefixBeforeColon}
            </label>
            {serialPrefixAfterColon && (
              <span style={{ color: '#d11a1a' }}>{serialPrefixAfterColon}</span>
            )}
            <span style={{ color: '#d11a1a' }}>{record.defaultData?.serialNumber || ''}</span>
          </h1>

          <img
            {...getInteractiveProps('symbolBadge')}
            src={symbolBadge}
            alt="Top Decorative Symbol"
            className={getInteractiveProps('symbolBadge').className}
            style={getElementStyle('symbolBadge')}
          />
        </div>

        {/* Central Certificate Body */}
        <div id="certificate-root" className="background-root">
          <div id="main-conatiner" className="waterMark-logo-possion">
            {/* Watermark Logo */}
            <img
              {...getInteractiveProps('watermarkLogo')}
              src={watermarkLogo}
              id="waterMark-logo"
              alt="Watermark"
              className={getInteractiveProps('watermarkLogo').className}
              style={getElementStyle('watermarkLogo')}
            />

            {/* Embled Logo - Centered Axis (ISSUE #1 & #2 FIX) */}
            <img
              {...getInteractiveProps('emblemLogo')}
              src={emblemLogo}
              className={`embled-image-logo ${getInteractiveProps('emblemLogo').className || ''}`}
              alt="Emblem"
              style={getElementStyle('emblemLogo')}
            />

            {/* Government Headings */}
            <div className="default-governament-Heading-conatiner">
              <h1
                {...getInteractiveProps('governamentHeading')}
                className={`gover-heading ${getInteractiveProps('governamentHeading').className || ''}`}
                id="governamentHeading"
                style={getElementStyle('governamentHeading')}
              >
                {headings.institute}
              </h1>
              <h1
                {...getInteractiveProps('governamentDepartment')}
                className={`gover-heading ${getInteractiveProps('governamentDepartment').className || ''}`}
                id="governamentDepartment"
                style={getElementStyle('governamentDepartment')}
              >
                {record.defaultData?.governamentDepartment}
              </h1>
              <h3
                {...getInteractiveProps('policeVereficationheading')}
                className={`police-heading ${getInteractiveProps('policeVereficationheading').className || ''}`}
                id="policeVereficationheading"
                style={getElementStyle('policeVereficationheading')}
              >
                {headings.title}
              </h3>
              <h3
                {...getInteractiveProps('certifacteHeading')}
                className={`police-heading ${getInteractiveProps('certifacteHeading').className || ''}`}
                id="certifacteHeading"
                style={getElementStyle('certifacteHeading')}
              >
                {record.defaultData?.certifacteHeading}
              </h3>
              <h3
                {...getInteractiveProps('issuedByHeading')}
                className={`police-heading ${getInteractiveProps('issuedByHeading').className || ''}`}
                id="issuedByHeading"
                style={getElementStyle('issuedByHeading')}
              >
                {record.defaultData?.issuedByHeading}
              </h3>
            </div>

            {/* Application & Barcode Details */}
            <div className="governament-application-conatiner">
              <div
                {...getInteractiveProps('applicationDetailsLeft')}
                className={getInteractiveProps('applicationDetailsLeft').className}
                style={getElementStyle('applicationDetailsLeft')}
              >
                <div className="application-details-table">
                  <span className="application-details-label">
                    {record.defaultData?.applicationNoLabel || 'Application No'}
                  </span>
                  <span className="application-details-colon">:</span>
                  <span className="application-details-value" id="applicationNo">
                    {displayFieldValue(record.userApllicationData?.applicationNo)}
                  </span>
                  <span className="application-details-label">
                    {record.defaultData?.applicationDateLabel || 'Application Date'}
                  </span>
                  <span className="application-details-colon">:</span>
                  <span className="application-details-value" id="applicationDate">
                    {displayFieldValue(record.userApllicationData?.applicationDateOfMonthYear)}
                  </span>
                </div>
              </div>

              <div
                {...getInteractiveProps('barcodeContainer')}
                className={getInteractiveProps('barcodeContainer').className}
                style={getElementStyle('barcodeContainer')}
              >
                <div className="application-sub-conatiner">
                  <label className="application-text">
                    {record.defaultData?.barcodeBlockLabel || 'Application No'}
                  </label>
                  <img
                    {...getInteractiveProps('barcodeImage')}
                    id="applicationImage"
                    src={barcodeImg}
                    alt="Barcode"
                    className={getInteractiveProps('barcodeImage').className}
                    style={getElementStyle('barcodeImage')}
                  />
                  <p
                    {...getInteractiveProps('barcodeNumber')}
                    id="applicationNumber"
                    className={`applicationNumber ${getInteractiveProps('barcodeNumber').className || ''}`}
                    style={getElementStyle('barcodeNumber')}
                  >
                    {record.userApllicationData?.applicationNoBarCode}
                  </p>
                  <p id="applicationdate" className="applicationNumber">
                    {displayFieldValue(record.userApllicationData?.applicationIssuedDateOfMonthYear)}
                  </p>
                </div>
              </div>
            </div>

            {/* Certificate Subject Description */}
            <div
              {...getInteractiveProps('certificateDescription')}
              className={`certificateDescription-conatiner ${getInteractiveProps('certificateDescription').className || ''}`}
              style={getElementStyle('certificateDescription')}
            >
              <p id="certificateDescription">{renderCertificateDescription(record.approvalCommentSubject)}</p>
            </div>

            {/* Approver Comments */}
            <div className="approvalCommnetText-conatiner">
              <h1
                {...getInteractiveProps('approverTextHeading')}
                className={`Approver-text ${getInteractiveProps('approverTextHeading').className || ''}`}
                style={getElementStyle('approverTextHeading')}
              >
                {record.defaultData?.approverCommentsHeading || 'Completion Details'}
              </h1>
              <p
                {...getInteractiveProps('approvalCommnetText')}
                id="approvalCommnetText"
                className={getInteractiveProps('approvalCommnetText').className}
                style={getElementStyle('approvalCommnetText')}
              >
                {renderApprovalCommentText(record.approvalCommnet, record.defaultData)}
              </p>
            </div>

            {/* Police Officer Signature & Designation */}
            <div className="inspetor-sing-conatiner">
              <div
                {...getInteractiveProps('signatureContainer')}
                className={`sing-conatiner ${getInteractiveProps('signatureContainer').className || ''}`}
                style={getElementStyle('signatureContainer')}
              >
                <p
                  {...getInteractiveProps('certifiedByLabel')}
                  className={getInteractiveProps('certifiedByLabel').className}
                  style={getElementStyle('certifiedByLabel')}
                >
                  {record.signatureData?.certifiedByLabel || 'Certified By'}
                </p>
                {record.signatureData?.signatureImage ? (
                  <img
                    {...getInteractiveProps('signatureImage')}
                    src={record.signatureData.signatureImage}
                    alt="Authorized signature"
                    className={`sing ${getInteractiveProps('signatureImage').className || ''}`}
                    style={getElementStyle('signatureImage')}
                  />
                ) : (
                  <p
                    {...getInteractiveProps('signatureImage')}
                    className={`text ${getInteractiveProps('signatureImage').className || ''}`}
                    style={getElementStyle('signatureImage')}
                  >
                    Unsigned
                  </p>
                )}
                <p
                  {...getInteractiveProps('signatureName')}
                  className={`text ${getInteractiveProps('signatureName').className || ''}`}
                  style={getElementStyle('signatureName')}
                >
                  {record.signatureData?.signatureNamePrefix || 'Name:'}{' '}
                  {record.signatureData?.signatureName}
                </p>
                <p
                  {...getInteractiveProps('signatureDesignation')}
                  className={`text possion ${getInteractiveProps('signatureDesignation').className || ''}`}
                  style={getElementStyle('signatureDesignation')}
                >
                  {record.signatureData?.signatureDesignationPrefix || 'Designation:'}{' '}
                  {record.signatureData?.signatureDesignation || 'Prototype Editor'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Logos and Legal Note (ISSUE #3 FIX: Anchored safely near bottom frame) */}
        <div className="logos-conatiner-symboles esd-posstion">
          <img
            {...getInteractiveProps('esdLogo')}
            src={esdLogo}
            className={`esd-logo ${getInteractiveProps('esdLogo').className || ''}`}
            alt="ESD Logo"
            style={getElementStyle('esdLogo')}
          />
          <img
            {...getInteractiveProps('footerBadge')}
            src={footerBadge}
            alt="Footer Badge"
            className={getInteractiveProps('footerBadge').className}
            style={getElementStyle('footerBadge')}
          />

          <div
            {...getInteractiveProps('bottomNote')}
            className={`note-background ${getInteractiveProps('bottomNote').className || ''}`}
            style={getElementStyle('bottomNote')}
          >
            <p>
              <label>{record.defaultData?.noteLabel || 'Note'}</label> : {record.defaultData?.noteText || 'Demo only. This document is not digitally signed, cannot be officially verified, and must not be used as a government record.'}
            </p>
          </div>
        </div>
        {/* Hidden during editing and excluded from print/PDF output. */}
        <div
          aria-hidden="true"
          className={`sample-mark ${isPrintPreview || exportMode ? 'sample-mark--output' : ''}`}
          style={{
            position: 'absolute', inset: 0, zIndex: 50, pointerEvents: 'none',
            display: exportMode ? 'none' : 'flex',
            alignItems: 'center', justifyContent: 'center', overflow: 'hidden'
          }}
        >
          <span style={{ transform: 'rotate(-35deg)', fontSize: 210, fontWeight: 900, letterSpacing: 12, color: 'rgba(220, 38, 38, 0.22)' }}>
            SAMPLE
          </span>
        </div>
      </main>
    </div>
  );
};
