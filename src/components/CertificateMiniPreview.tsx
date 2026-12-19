import React, { useEffect, useRef, useState } from 'react';
import { CertificateRecord, PrintSettings } from '../types';
import { CertificateView } from './CertificateView';
import { CERTIFICATE_HEIGHT_PX, CERTIFICATE_WIDTH_PX } from '../utils/certificateDimensions';

interface CertificateMiniPreviewProps {
  record: CertificateRecord;
  printSettings?: PrintSettings;
  offsetX?: number;
  offsetY?: number;
  calibrationScale?: number;
}

export const CertificateMiniPreview: React.FC<CertificateMiniPreviewProps> = ({
  record,
  printSettings,
  offsetX = 0,
  offsetY = 0,
  calibrationScale = 1
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.45);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const fit = () => {
      const rect = host.getBoundingClientRect();
      const bleed = 24;
      const sx = (rect.width - bleed) / CERTIFICATE_WIDTH_PX;
      const sy = (rect.height - bleed) / CERTIFICATE_HEIGHT_PX;
      setScale(Math.min(sx, sy, 1) * 0.97 * calibrationScale);
    };

    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(host);
    window.addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [calibrationScale]);

  const cal = printSettings
    ? {
        x: printSettings.x * scale * 0.85,
        y: printSettings.y * scale * 0.85,
        s: (printSettings.scale / 100) * calibrationScale
      }
    : { x: offsetX, y: offsetY, s: calibrationScale };

  return (
    <div ref={hostRef} className="certificate-mini-preview-host">
      <div
        className="certificate-scale-wrapper"
        style={{
          transform: `translate(${cal.x}px, ${cal.y}px) scale(${scale * cal.s})`
        }}
      >
        <CertificateView record={record} isPrintPreview={false} printSettings={printSettings} />
      </div>
    </div>
  );
};