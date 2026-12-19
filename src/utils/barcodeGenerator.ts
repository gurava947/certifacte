import JsBarcode from 'jsbarcode';

export function generateBarcodeDataUrl(
  value: string,
  options?: { width?: number; height?: number }
): string {
  const cleaned = (value || '').replace(/\s+/g, '').trim();
  if (!cleaned) return '';

  const canvas = document.createElement('canvas');
  try {
    JsBarcode(canvas, cleaned, {
      format: 'CODE128',
      width: options?.width ?? 2,
      height: options?.height ?? 48,
      displayValue: false,
      margin: 4,
      background: '#ffffff',
      lineColor: '#111827'
    });
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

export function barcodePayloadFromApplication(
  applicationNoBarCode: string,
  applicationNo?: string
): string {
  const fromBar = (applicationNoBarCode || '').replace(/\s+/g, '').trim();
  if (fromBar) return fromBar;
  const fromApp = (applicationNo || '').replace(/[^\w-]/g, '').trim();
  return fromApp;
}