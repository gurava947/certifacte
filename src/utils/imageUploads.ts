export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

const SUPPORTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export type SignatureInkColor = 'original' | 'black' | 'blue';

export function getImageUploadError(file: File): string | null {
  if (!SUPPORTED_IMAGE_TYPES.has(file.type)) {
    return 'Choose a JPG, PNG, or WebP image.';
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return 'Image must be 10 MB or smaller.';
  }
  return null;
}

export function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('The selected image could not be read.'));
    };
    reader.onerror = () => reject(reader.error || new Error('The selected image could not be read.'));
    reader.readAsDataURL(file);
  });
}

export async function removeImageBackground(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<string> {
  const { removeBackground } = await import('@imgly/background-removal');
  const result = await removeBackground(file, {
    output: { format: 'image/png' },
    progress: (_key, current, total) => onProgress?.(current, total)
  });
  return fileToDataUrl(result);
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The signature image could not be decoded.'));
    image.src = source;
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export async function cleanSignaturePhoto(
  source: string,
  strength: number,
  inkColor: SignatureInkColor
): Promise<string> {
  const image = await loadImage(source);
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (!width || !height) throw new Error('The signature image has invalid dimensions.');

  const originalCanvas = document.createElement('canvas');
  originalCanvas.width = width;
  originalCanvas.height = height;
  const originalContext = originalCanvas.getContext('2d', { willReadFrequently: true });
  if (!originalContext) throw new Error('Your browser could not process this signature image.');
  originalContext.drawImage(image, 0, 0);

  const paperCanvas = document.createElement('canvas');
  paperCanvas.width = width;
  paperCanvas.height = height;
  const paperContext = paperCanvas.getContext('2d', { willReadFrequently: true });
  if (!paperContext) throw new Error('Your browser could not process this signature image.');
  paperContext.filter = `blur(${Math.max(8, Math.round(Math.min(width, height) * 0.04))}px)`;
  paperContext.drawImage(image, 0, 0);

  const pixels = originalContext.getImageData(0, 0, width, height);
  const paper = paperContext.getImageData(0, 0, width, height);
  const threshold = 5 + (1 - clamp(strength, 0, 100) / 100) * 28;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let index = 0; index < pixels.data.length; index += 4) {
    const red = pixels.data[index];
    const green = pixels.data[index + 1];
    const blue = pixels.data[index + 2];
    const paperLuminance = 0.2126 * paper.data[index] + 0.7152 * paper.data[index + 1] + 0.0722 * paper.data[index + 2];
    const inkLuminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    const contrast = paperLuminance - inkLuminance;
    const alpha = clamp((contrast - threshold) / 18, 0, 1) * pixels.data[index + 3];
    pixels.data[index + 3] = Math.round(alpha);

    if (inkColor === 'black') {
      pixels.data[index] = 12;
      pixels.data[index + 1] = 12;
      pixels.data[index + 2] = 12;
    } else if (inkColor === 'blue') {
      pixels.data[index] = 28;
      pixels.data[index + 1] = 64;
      pixels.data[index + 2] = 150;
    }

    if (alpha > 16) {
      const pixel = index / 4;
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (maxX < minX || maxY < minY) {
    throw new Error('No signature ink found. Try a clearer photo with darker strokes.');
  }

  originalContext.putImageData(pixels, 0, 0);
  const margin = Math.max(6, Math.round(Math.min(width, height) * 0.015));
  const cropX = Math.max(0, minX - margin);
  const cropY = Math.max(0, minY - margin);
  const cropWidth = Math.min(width, maxX + margin + 1) - cropX;
  const cropHeight = Math.min(height, maxY + margin + 1) - cropY;
  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = cropWidth;
  outputCanvas.height = cropHeight;
  const outputContext = outputCanvas.getContext('2d');
  if (!outputContext) throw new Error('Your browser could not export the cleaned signature.');
  outputContext.drawImage(originalCanvas, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
  return outputCanvas.toDataURL('image/png');
}
