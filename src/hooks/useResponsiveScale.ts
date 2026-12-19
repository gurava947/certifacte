import { useState, useEffect, RefObject } from 'react';

export const useResponsiveScale = (containerRef: RefObject<HTMLElement>): number => {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        const availableWidth = containerRef.current.clientWidth;
        // 794px is the A4 width at 96dpi
        const newScale = Math.min(1, availableWidth / 794);
        setScale(newScale);
      }
    };

    const resizeObserver = new ResizeObserver(handleResize);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    handleResize(); // Initial call

    return () => {
      resizeObserver.disconnect();
    };
  }, [containerRef]);

  return scale;
};
