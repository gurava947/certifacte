import Tesseract from 'tesseract.js';

// Self-hosted worker/core/language assets (see public/tesseract) so OCR keeps
// working even when the default jsdelivr CDN is blocked or unreachable.
const TESSERACT_ASSET_OPTIONS = {
  workerPath: `${window.location.origin}/tesseract/worker.min.js`,
  workerBlobURL: false, // a blob: worker is blocked by the site's Content-Security-Policy
  corePath: `${window.location.origin}/tesseract`, // a folder: the fastest supported build is picked
  langPath: `${window.location.origin}/tesseract/lang`
};

/**
 * Extract text from an image file using Tesseract.js OCR
 * @param file - The image file to process
 * @param language - Tesseract language (default: 'eng')
 * @returns Extracted text and confidence data
 */
export async function extractTextFromImage(
  file: File,
  language: 'eng' | 'tel' | 'eng+tel' = 'eng'
): Promise<{
  text: string;
  data: any;
  confidence: number;
}> {
  const worker = await Tesseract.createWorker(language, 1, TESSERACT_ASSET_OPTIONS);
  
  try {
    // For File objects, we need to convert to a path/URL first
    // Tesseract works best with image URLs or canvas elements
    const result = await worker.recognize(file);
    
    const text = result.data.text.trim();
    const confidence = result.data.confidence / 100.0; // Convert to 0-1 scale
    
    return {
      text,
      data: result.data,
      confidence
    };
  } catch (error) {
    console.error('OCR extraction failed:', error);
    throw new Error('Failed to extract text from image');
  } finally {
    await worker.terminate();
  }
}

/**
 * Extract text from an image URL using Tesseract.js
 * @param imageUrl - The URL of the image to process
 * @param language - Tesseract language (default: 'eng')
 * @returns Extracted text and confidence data
 */
export async function extractTextFromImageUrl(
  imageUrl: string,
  language: 'eng' | 'tel' | 'eng+tel' = 'eng'
): Promise<{
  text: string;
  data: any;
  confidence: number;
}> {
  const worker = await Tesseract.createWorker(language, 1, TESSERACT_ASSET_OPTIONS);
  
  try {
    const result = await worker.recognize(imageUrl);
    
    const text = result.data.text.trim();
    const confidence = result.data.confidence / 100.0;
    
    return {
      text,
      data: result.data,
      confidence
    };
  } catch (error) {
    console.error('OCR extraction from URL failed:', error);
    throw new Error('Failed to extract text from image URL');
  } finally {
    await worker.terminate();
  }
}

/**
 * Preprocess image for better OCR results
 * Converts file to data URL for optimal Tesseract processing
 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string || '');
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Supported languages for Tesseract
 */
export const OCR_LANGUAGES = {
  ENGLISH: 'eng',
  TELUGU: 'tel',
  ENGLISH_TELUGU: 'eng+tel'
} as const;

/**
 * Get supported language codes
 */
export function getSupportedLanguages(): Array<keyof typeof OCR_LANGUAGES> {
  return Object.keys(OCR_LANGUAGES) as Array<keyof typeof OCR_LANGUAGES>;
}