import React, { useRef } from 'react';
import { CertificateView, CertificateViewProps } from './CertificateView';
import { useResponsiveScale } from '../hooks/useResponsiveScale';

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
  
  return (
    <div ref={containerRef} className="w-full overflow-visible flex justify-center py-2">
      <div 
        style={{ 
          transform: isPrintMode ? 'none' : `scale(${scale})`,
          transformOrigin: 'top center',
          width: '860px'
        }}
      >
        <CertificateView
          {...viewProps}
          isPrintPreview={isPrintMode}
        />
      </div>
    </div>
  );
};
