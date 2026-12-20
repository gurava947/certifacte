import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CertificateRecord, PrintSettings, ElementLayout } from '../types';
import { defaultBorder, initialDefaultData, initialImages, initialSignatureData } from '../utils/defaultData';
import { CURATED_FONTS, EDITABLE_ELEMENTS } from '../utils/layoutConstants';
import { barcodePayloadFromApplication, generateBarcodeDataUrl } from '../utils/barcodeGenerator';
import { borderVarsFromSettings } from '../utils/borderPresets';
import { resolveKinshipPhrase } from '../utils/kinshipPhrase';

function displayFieldValue(raw?: string): string {
  return (raw || '').replace(/^\s*:?\s*/, '').trim();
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

  // Safe DOM text & node updates matching the exact original structure
  useEffect(() => {
    if (!containerRef.current || !record) return;

    const root = containerRef.current;

    // 1. Update Government Headings
    const governmentHeadingElement = root.querySelector('#governamentHeading');
    const governmentDepartmentElement = root.querySelector('#governamentDepartment');
    const policeVerificationHeadingElement = root.querySelector('#policeVereficationheading');
    const certificateHeadingElement = root.querySelector('#certifacteHeading');
    const issuedByHeadingElement = root.querySelector('#issuedByHeading');

    if (governmentHeadingElement) {
      governmentHeadingElement.textContent = record.defaultData?.governamentHeading || '';
    }
    if (governmentDepartmentElement) {
      governmentDepartmentElement.textContent = record.defaultData?.governamentDepartment || '';
    }
    if (policeVerificationHeadingElement) {
      policeVerificationHeadingElement.textContent = record.defaultData?.policeVereficationheading || '';
    }
    if (certificateHeadingElement) {
      certificateHeadingElement.textContent = record.defaultData?.certifacteHeading || '';
    }
    if (issuedByHeadingElement) {
      issuedByHeadingElement.textContent = record.defaultData?.issuedByHeading || '';
    }

    // 2. Update Application Details
    const applicationNoElement = root.querySelector('#applicationNo');
    const applicationDateElement = root.querySelector('#applicationDate');
    const applicationImageElement = root.querySelector('#applicationImage') as HTMLImageElement | null;
    const applicationNumberElement = root.querySelector('#applicationNumber');
    const applicationdateElement = root.querySelector('#applicationdate');

    if (applicationdateElement) {
      applicationdateElement.textContent = record.userApllicationData?.applicationIssuedDateOfMonthYear || '';
    }
    if (applicationNoElement) {
      applicationNoElement.textContent = displayFieldValue(record.userApllicationData?.applicationNo);
    }
    if (applicationDateElement) {
      applicationDateElement.textContent = displayFieldValue(
        record.userApllicationData?.applicationDateOfMonthYear
      );
    }
    if (applicationImageElement) {
      const manual = record.userApllicationData?.useManualBarcodeImage;
      const payload = barcodePayloadFromApplication(
        record.userApllicationData?.applicationNoBarCode || '',
        record.userApllicationData?.applicationNo
      );
      const generated = payload ? generateBarcodeDataUrl(payload) : '';
      const barcodeSrc = manual
        ? record.userApllicationData?.barCodeImage || record.images?.barcode || initialImages.barcode
        : generated || record.userApllicationData?.barCodeImage || record.images?.barcode || initialImages.barcode;
      applicationImageElement.src = barcodeSrc;
      applicationImageElement.alt = 'Barcode';
    }
    if (applicationNumberElement) {
      applicationNumberElement.textContent = record.userApllicationData?.applicationNoBarCode || '';
      applicationNumberElement.classList.add('applicationNumber');
    }

    // 3. Render Certificate Description safely using DocumentFragment
    const certificateDescriptionElement = root.querySelector('#certificateDescription');
    if (certificateDescriptionElement && record.approvalCommentSubject) {
      const data = record.approvalCommentSubject;
      const fragment = document.createDocumentFragment();

      const addText = (text: unknown) => {
        if (text !== undefined && text !== null && String(text).trim() !== '') {
          fragment.appendChild(document.createTextNode(String(text)));
        }
      };

      const addStrong = (text: unknown) => {
        if (text !== undefined && text !== null && String(text).trim() !== '') {
          const strongElement = document.createElement('strong');
          strongElement.textContent = String(text);
          fragment.appendChild(strongElement);
        }
      };

      // Sri.
      addText('Sri. ');
      // Applicant Name
      addStrong(data.name);
      // Separator
      addText(', ');
      // Age
      if (data.age !== undefined && data.age !== null && String(data.age).trim() !== '') {
        addStrong(`Age:${data.age}`);
      }
      // Occupation
      if (data.occupation) {
        addText(`, Occupation: ${data.occupation}`);
      }
      // Location
      const location = [data.village, data.district, data.state]
        .filter(value => value !== undefined && value !== null && String(value).trim() !== '')
        .join(', ');

      if (location) {
        addText(', ');
        addStrong(location);
      }
      // Reason
      if (data.reason) {
        addText(`, ${data.reason}.`);
      }

      certificateDescriptionElement.replaceChildren(fragment);
    }

    // 4. Render Approval Comment safely using DocumentFragment
    const approvalCommnetTextElement = root.querySelector('#approvalCommnetText');
    if (approvalCommnetTextElement && record.approvalCommnet) {
      const data = record.approvalCommnet;
      const fragment = document.createDocumentFragment();

      const addText = (text: unknown) => {
        if (text === undefined || text === null || String(text).trim() === '') return;
        fragment.appendChild(document.createTextNode(String(text)));
      };

      const addHighlighted = (value: unknown) => {
        if (value === undefined || value === null || String(value).trim() === '') return;
        const strongElement = document.createElement('strong');
        strongElement.textContent = String(value);
        fragment.appendChild(strongElement);
      };

      addText('This is to certify that Sri ');
      addHighlighted(data.approvalCommnetName);
      addText(', ');
      addHighlighted(data.approvalCommnetAge);
      addText(` yrs, ${resolveKinshipPhrase(record.defaultData)}`);
      addHighlighted(data.approvalCommnetFatherName);
      addText(', ');
      addHighlighted(data.approvalCommnetDoorNumber);
      addText(', ');
      addHighlighted(data.approvalCommnetVilage);
      addText(', ');
      addHighlighted(data.approvalCommnetMandal);
      addText(', ');
      addHighlighted(data.approvalCommnetDistic);
      addText(', is residing within the limits of ');
      addHighlighted(data.approvalCommnetPoliceStation);
      addText(' and he has not involved in any criminal cases and no cases pending against him, as per records available in ');
      addHighlighted(data.approvalCommnetPoliceStation);
      addText(' as on ');
      addHighlighted(data.approvalCommnetDate);
      addText('.');

      approvalCommnetTextElement.replaceChildren(fragment);
    }

    // 5. Update Dynamic Signature & Designation
    const sigImgElement = root.querySelector('.sing') as HTMLImageElement | null;
    const certLabelElement = root.querySelector('.sing-conatiner > p:first-child');
    const sigNameElement = root.querySelector('.sing-conatiner .text:not(.possion)');
    const sigDesigElement = root.querySelector('.sing-conatiner .text.possion');

    if (sigImgElement) {
      sigImgElement.src =
        record.signatureData?.signatureImage ||
        record.images?.signature ||
        initialSignatureData.signatureImage;
      sigImgElement.alt = 'Signature';
    }
    if (certLabelElement) {
      certLabelElement.textContent = record.signatureData?.certifiedByLabel || initialSignatureData.certifiedByLabel;
    }
    const namePrefix =
      record.signatureData?.signatureNamePrefix || initialSignatureData.signatureNamePrefix || 'Name:';
    const desigPrefix =
      record.signatureData?.signatureDesignationPrefix ||
      initialSignatureData.signatureDesignationPrefix ||
      'Designation:';
    if (sigNameElement) {
      sigNameElement.textContent = `${namePrefix} ${record.signatureData?.signatureName || initialSignatureData.signatureName}`;
    }
    if (sigDesigElement) {
      sigDesigElement.textContent = `${desigPrefix} ${record.signatureData?.signatureDesignation || initialSignatureData.signatureDesignation}`;
    }

    const approverHeading = root.querySelector('.Approver-text');
    if (approverHeading) {
      approverHeading.textContent =
        record.defaultData?.approverCommentsHeading || 'Approver comments';
    }

    // 6. Update Dynamic Telugu Headings & Serial Number
    const teluguH1 = root.querySelector('.heading-telugu.telugu-green');
    const teluguH2 = root.querySelector('.heading-telugu.telugu-black');
    const serialEl = root.querySelector('#seralNumber');

    if (teluguH1) {
      teluguH1.textContent = record.defaultData?.teluguHeading1 || initialDefaultData.teluguHeading1 || '';
    }
    if (teluguH2) {
      teluguH2.textContent = record.defaultData?.teluguHeading2 || initialDefaultData.teluguHeading2 || '';
    }
    if (serialEl) {
      const prefix = record.defaultData?.serialNumberPrefix || 'APESD AE : ';
      const serial = record.defaultData?.serialNumber || '0740323';
      const label = document.createElement('label');
      label.className = 'APESD-text';
      label.textContent = prefix;
      serialEl.replaceChildren(label, document.createTextNode(serial));
    }

    // 7. Update Note
    const noteP = root.querySelector('.note-background p');
    if (noteP) {
      const noteLabel = document.createElement('label');
      noteLabel.textContent = record.defaultData?.noteLabel || 'Note';
      const noteText = record.defaultData?.noteText || 'Demo only. This document is not digitally signed, cannot be officially verified, and must not be used as a government record.';
      noteP.replaceChildren(noteLabel, document.createTextNode(` : ${noteText}`));
    }
  }, [record]);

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
    }
  }

  // Compute custom border styles if customized
  const customBorderStyle: React.CSSProperties = {};
  const isCustomBorder = border && border.style !== 'default';

  if (isCustomBorder) {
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
      customBorderStyle.borderRadius = `${border.radius}px`;
      customBorderStyle.opacity = border.opacity;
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
    }
  }

  const govtLogo = record.images?.governmentLogo || initialImages.governmentLogo;
  const policeLogo = record.images?.policeLogo || initialImages.policeLogo;
  const watermarkLogo = record.images?.watermarkLogo || initialImages.watermarkLogo;
  const emblemLogo = record.images?.emblemLogo || initialImages.emblemLogo;
  const barcodeImg = barcodeSrc;
  const symbolBadge = record.images?.symbolBadge || initialImages.symbolBadge;
  const signatureImg = record.signatureData?.signatureImage || record.images?.signature || initialSignatureData.signatureImage;
  const esdLogo = record.images?.esdLogo || initialImages.esdLogo;
  const footerBadge = record.images?.footerBadge || initialImages.footerBadge;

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

        {/* Border / Security Frame Layer (Attached to Certificate Canvas) */}
        <div
          className={`security-frame ${isCustomBorder ? 'custom-border-applied' : ''} ${hideCornerOrnaments ? 'no-corner-ornaments' : ''}`}
          aria-hidden="true"
          style={isCustomBorder ? customBorderStyle : securityFrameVars}
        ></div>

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
          </div>

          <img
            {...getInteractiveProps('govtLogoLeft')}
            src={govtLogo}
            className={`andhraPradesh-logo ${getInteractiveProps('govtLogoLeft').className || ''}`}
            alt="Emblem of Andhra Pradesh"
            style={getElementStyle('govtLogoLeft')}
          />
          <img
            {...getInteractiveProps('policeLogo')}
            src={policeLogo}
            className={`andhraPradesh-police-logo ${getInteractiveProps('policeLogo').className || ''}`}
            alt="Andhra Pradesh Police"
            style={getElementStyle('policeLogo')}
          />
          <img
            {...getInteractiveProps('govtLogoRight')}
            src={govtLogo}
            className={`andhraPradesh-logo ${getInteractiveProps('govtLogoRight').className || ''}`}
            alt="Emblem of Andhra Pradesh"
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
              {record.defaultData?.serialNumberPrefix || 'APESD AE : '}
            </label>
            {record.defaultData?.serialNumber || '0740323'}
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
                {record.defaultData?.governamentHeading}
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
                {record.defaultData?.policeVereficationheading}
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
              <p id="certificateDescription"></p>
            </div>

            {/* Approver Comments */}
            <div className="approvalCommnetText-conatiner">
              <h1
                {...getInteractiveProps('approverTextHeading')}
                className={`Approver-text ${getInteractiveProps('approverTextHeading').className || ''}`}
                style={getElementStyle('approverTextHeading')}
              >
                {record.defaultData?.approverCommentsHeading || 'Approver comments'}
              </h1>
              <p
                {...getInteractiveProps('approvalCommnetText')}
                id="approvalCommnetText"
                className={getInteractiveProps('approvalCommnetText').className}
                style={getElementStyle('approvalCommnetText')}
              ></p>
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
                <img
                  {...getInteractiveProps('signatureImage')}
                  className={`sing ${getInteractiveProps('signatureImage').className || ''}`}
                  src={signatureImg}
                  alt="Signature"
                  style={getElementStyle('signatureImage')}
                />
                <p
                  {...getInteractiveProps('signatureName')}
                  className={`text ${getInteractiveProps('signatureName').className || ''}`}
                  style={getElementStyle('signatureName')}
                >
                  {record.signatureData?.signatureNamePrefix || 'Name:'}{' '}
                  {record.signatureData?.signatureName || 'Sunil Kumar Reddy'}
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
            alt="ESD Badge"
            className={getInteractiveProps('footerBadge').className}
            style={getElementStyle('footerBadge')}
          />

          <div
            {...getInteractiveProps('bottomNote')}
            className={`note-background ${getInteractiveProps('bottomNote').className || ''}`}
            style={getElementStyle('bottomNote')}
          >
            <p>
              <label>{record.defaultData?.noteLabel || 'Note'}</label> :{' '}
              {record.defaultData?.noteText ||
                'Demo only. This document is not digitally signed, cannot be officially verified, and must not be used as a government record.'}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
