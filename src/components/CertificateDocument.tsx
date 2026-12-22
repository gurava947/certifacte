import React, { useRef } from 'react';
import { CertificateView, CertificateViewProps } from './CertificateView';
import { useResponsiveScale, scaledCertificateBox } from '../hooks/useResponsiveScale';
import { CERTIFICATE_WIDTH_PX, CERTIFICATE_HEIGHT_PX } from '../utils/certificateDimensions';

export type RenderMode = 'Preview' | 'Print' | 'PDF';

interface CertificateDocumentProps extends CertificateViewProps {
  renderMode: RenderMode;
}

export const CertificateDocument: React.FC<CertificateDocumentProps> = ({
  renderMode,
  ...viewProps
}) => {
  const isPrintMode = renderMode === 'Print' || renderMode === 'PDF';
  const containerRef = useRef<HTMLDivElement>(null);
  const scale = useResponsiveScale(containerRef);
  const box = scaledCertificateBox(isPrintMode ? 1 : scale);

  return (
    <div
      ref={containerRef}
      data-reveal={renderMode === 'Preview' ? '' : undefined}
      className="w-full max-w-full overflow-x-auto flex justify-center px-2 sm:px-4 md:px-6 py-2"
    >
      <div
        style={{
          width: isPrintMode ? CERTIFICATE_WIDTH_PX : box.width,
          height: isPrintMode ? CERTIFICATE_HEIGHT_PX : box.height
        }}
      >
        <div
          style={{
            transform: isPrintMode ? 'none' : `scale(${scale})`,
            transformOrigin: 'top left',
            width: CERTIFICATE_WIDTH_PX,
            height: CERTIFICATE_HEIGHT_PX
          }}
        >
          <CertificateView {...viewProps} isPrintPreview={isPrintMode} />
        </div>
      </div>
    </div>
  );
};