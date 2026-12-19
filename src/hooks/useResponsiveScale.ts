import { useState, useEffect, RefObject } from 'react';
import { CERTIFICATE_WIDTH_PX, CERTIFICATE_HEIGHT_PX } from '../utils/certificateDimensions';

const H_GUTTER = 32;

export const useResponsiveScale = (containerRef: RefObject<HTMLElement>): number => {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const measure = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const next = Math.min(1, Math.max(0.3, (w - H_GUTTER) / CERTIFICATE_WIDTH_PX));
      setScale(Number(next.toFixed(4)));
    };

    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    measure();
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [containerRef]);

  return scale;
};

export function scaledCertificateBox(scale: number) {
  return {
    width: CERTIFICATE_WIDTH_PX * scale,
    height: CERTIFICATE_HEIGHT_PX * scale
  };
}