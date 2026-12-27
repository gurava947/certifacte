import React, { useRef, useState } from 'react';
import { CertificateImages, CertificateRecord } from '../types';
import { toFrameImage } from '../utils/frameImage';
import { DEMO_LOGO, initialImages, logoSrc } from '../utils/defaultData';
import { Image as ImageIcon, Upload, RotateCcw, Link as LinkIcon, Check, Eye } from 'lucide-react';
import { fileToDataUrl, getImageUploadError, removeImageBackground } from '../utils/imageUploads';

interface ImageManagerProps {
  currentRecord: CertificateRecord;
  onUpdateImages: (images: CertificateImages) => void;
  onSaveRecord: (record: CertificateRecord) => void;
}

interface ImageConfigItem {
  key: keyof CertificateImages;
  label: string;
  description: string;
  fallback: string;
}

const IMAGE_CONFIG: ImageConfigItem[] = [
  { key: 'governmentLogo', label: 'Left Logo', description: 'Top left of the certificate', fallback: DEMO_LOGO },
  { key: 'policeLogo', label: 'Centre Logo', description: 'Under the headings, centre', fallback: DEMO_LOGO },
  { key: 'governmentLogoRight', label: 'Right Logo', description: 'Top right of the certificate', fallback: DEMO_LOGO },
  { key: 'symbolBadge', label: 'Top Ornament', description: 'Divider under the top headings', fallback: initialImages.symbolBadge },
  { key: 'emblemLogo', label: 'Emblem', description: 'Small centred emblem above the headings', fallback: initialImages.emblemLogo },
  { key: 'esdLogo', label: 'ESD Logo', description: 'Left side, above the footer note', fallback: initialImages.esdLogo },
  { key: 'footerBadge', label: 'Bottom Ornament', description: 'Divider above the note', fallback: initialImages.footerBadge },
  { key: 'watermarkLogo', label: 'Background Watermark', description: 'Faint logo behind the certificate body', fallback: initialImages.watermarkLogo },
  { key: 'commonOrnament', label: 'Common Ornament', description: 'Used at top and bottom when they have no image of their own', fallback: '' },
  { key: 'borderImage', label: 'Custom Border', description: 'JPEG or PNG frame. White becomes transparent; the centre is cleared.', fallback: '' }
];

export const ImageManager: React.FC<ImageManagerProps> = ({
  currentRecord,
  onUpdateImages,
  onSaveRecord
}) => {
  const images = currentRecord.images || initialImages;
  const imagesRef = useRef(images);
  imagesRef.current = images;
  const fileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});
  const [uploadStates, setUploadStates] = useState<Record<string, { message: string; error?: boolean; busy?: boolean }>>({});
  const uploadIds = useRef<Record<string, number>>({});

  const handleImageChange = (key: keyof CertificateImages, value: string) => {
    const updatedImages = {
      ...imagesRef.current,
      [key]: value
    };
    imagesRef.current = updatedImages;
    onUpdateImages(updatedImages);
  };

  const handleFileUpload = async (key: keyof CertificateImages, file: File) => {
    if (!file) return;
    const uploadId = (uploadIds.current[key] || 0) + 1;
    uploadIds.current[key] = uploadId;
    const validationError = getImageUploadError(file);
    if (validationError) {
      setUploadStates((previous) => ({ ...previous, [key]: { message: validationError, error: true, busy: false } }));
      return;
    }

    const updateUploadState = (state: { message: string; error?: boolean; busy?: boolean }) => {
      if (uploadIds.current[key] === uploadId) {
        setUploadStates((previous) => ({ ...previous, [key]: state }));
      }
    };
    updateUploadState({ message: key === 'borderImage' ? 'Preparing border image…' : 'Loading AI model, first time takes longer', busy: true });
    try {
      const source = key === 'borderImage'
        ? await fileToDataUrl(file)
        : await removeImageBackground(file, (current, total) => {
            if (total > 0) updateUploadState({ message: `Removing background… ${Math.round((current / total) * 100)}%`, busy: true });
          });
      if (uploadIds.current[key] !== uploadId) return;
      const processed = key === 'borderImage' ? await toFrameImage(source) : source;
      if (uploadIds.current[key] !== uploadId) return;
      handleImageChange(key, processed);
      updateUploadState({
        message: key === 'borderImage' ? 'Border image prepared. Save changes to keep it.' : 'Background removed. Save changes to keep it.',
        busy: false
      });
    } catch (error) {
      updateUploadState({
        message: error instanceof Error ? `Image processing failed: ${error.message}` : 'Image processing failed. Please try another image.',
        error: true,
        busy: false
      });
    }
  };

  const handleResetSingle = (key: keyof CertificateImages) => {
    uploadIds.current[key] = (uploadIds.current[key] || 0) + 1;
    handleImageChange(key, initialImages[key]);
    setUploadStates((previous) => ({ ...previous, [key]: { message: 'Restored default image.' } }));
  };

  const handleResetAll = () => {
    for (const key of Object.keys(uploadIds.current)) {
      uploadIds.current[key] += 1;
    }
    imagesRef.current = { ...initialImages };
    onUpdateImages({ ...initialImages });
    setUploadStates({});
  };

  return (
    <div className="management-ui certificate-data-form gov-page-shell max-w-5xl space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 gov-icon-application" />
              <h2 className="text-xl font-bold text-slate-900">Certificate Logos</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Upload your own logos. Empty slots show a demo placeholder.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="reset-all-images-btn"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All to Defaults</span>
            </button>
            <button
              type="button"
              id="save-cert-images-btn"
              onClick={() => onSaveRecord(currentRecord)}
              className="gov-btn gov-btn--primary cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Changes</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid of Image Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {IMAGE_CONFIG.map((item) => {
          const currentSrc = item.key === 'borderImage' ? images.borderImage || DEMO_LOGO : /Ornament|Badge|esdLogo|watermarkLogo|emblemLogo/.test(item.key) ? images[item.key] || item.fallback || DEMO_LOGO : logoSrc(images[item.key]);
          const isModified = images[item.key] && images[item.key] !== item.fallback;

          return (
            <div
              key={item.key}
              id={`image-card-${item.key}`}
              className="gov-section gov-section--demo overflow-hidden flex flex-col justify-between"
            >
              <div className="p-5">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{item.label}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>
                  </div>
                  {isModified && (
                    <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 rounded-full">
                      Customized
                    </span>
                  )}
                </div>

                {/* Preview Box */}
                <div className="w-full h-32 bg-slate-50 border border-slate-200 rounded-lg p-2 flex items-center justify-center relative overflow-hidden mb-4 group">
                  <img
                    src={currentSrc}
                    alt={item.label}
                    className="max-h-full max-w-full object-contain filter drop-shadow-sm transition group-hover:scale-105"
                    style={{ backgroundImage: 'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)', backgroundSize: '12px 12px', backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0' }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = item.fallback;
                    }}
                  />
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRefs.current[item.key]?.click()}
                      disabled={uploadStates[item.key]?.busy}
                      className="px-2.5 py-1 text-xs font-semibold bg-white text-slate-900 rounded shadow cursor-pointer flex items-center gap-1 hover:bg-slate-100"
                    >
                      <Upload className="w-3 h-3" />
                      Replace
                    </button>
                    {isModified && (
                      <button
                        type="button"
                        onClick={() => handleResetSingle(item.key)}
                        className="px-2.5 py-1 text-xs font-semibold bg-rose-600 text-white rounded shadow cursor-pointer flex items-center gap-1 hover:bg-rose-500"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {/* URL Input & Upload Toolbar */}
                <div className="space-y-2">
                  <label htmlFor={`input-url-${item.key}`} className="block text-xs font-semibold text-slate-700">
                    Image Source URL
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                        <LinkIcon className="w-3.5 h-3.5" />
                      </div>
                      <input
                        id={`input-url-${item.key}`}
                        type="text"
                        value={images[item.key] || ''}
                        readOnly={item.key === 'borderImage'}
                        onChange={(e) => handleImageChange(item.key, e.target.value)}
                        placeholder={item.fallback}
                        className="gov-input w-full pl-8 pr-3 py-1.5 text-xs font-mono"
                      />
                    </div>

                    <input
                      type="file"
                      ref={(el) => {
                        fileInputRefs.current[item.key] = el;
                      }}
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        const input = e.currentTarget;
                        if (file) {
                          void handleFileUpload(item.key, file).finally(() => {
                            input.value = '';
                          });
                        }
                      }}
                    />

                    <button
                      type="button"
                      id={`upload-btn-${item.key}`}
                      onClick={() => fileInputRefs.current[item.key]?.click()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer flex-shrink-0"
                      title="Upload local image file"
                      disabled={uploadStates[item.key]?.busy}
                    >
                      <Upload className="w-3.5 h-3.5 text-slate-600" />
                      <span>Upload</span>
                    </button>
                  </div>
                  {uploadStates[item.key] && (
                    <p role={uploadStates[item.key].error ? 'alert' : 'status'} className={`text-xs ${uploadStates[item.key].error ? 'text-red-700' : 'text-slate-600'}`}>
                      {uploadStates[item.key].message}
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 px-5 py-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span className="truncate max-w-[280px]">Key: <code className="font-mono gov-icon-application">{item.key}</code></span>
                {isModified ? (
                  <button
                    onClick={() => handleResetSingle(item.key)}
                    className="text-rose-600 hover:text-rose-800 font-medium cursor-pointer"
                  >
                    Restore Default
                  </button>
                ) : (
                  <span className="text-slate-400">Using demo placeholder</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
