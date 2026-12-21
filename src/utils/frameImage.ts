/** Share of each side that is kept as border; everything inside is cleared. */
const BAND = 0.08;

/**
 * Turns an uploaded JPEG/PNG into a frame: near-white pixels become transparent and
 * only the outer band survives, so the upload can only ever act as a border.
 */
export function toFrameImage(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = pixels.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) d[i + 3] = 0;
      }
      ctx.putImageData(pixels, 0, 0);
      const band = Math.round(canvas.width * BAND);
      ctx.clearRect(band, band, canvas.width - 2 * band, canvas.height - 2 * band);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Could not read the image'));
    img.src = dataUrl;
  });
}
