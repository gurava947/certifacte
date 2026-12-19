import React, { useRef } from 'react';
import { CertificateImages, CertificateRecord } from '../types';
import { initialImages } from '../utils/defaultData';
import { Image as ImageIcon, Upload, RotateCcw, Link as LinkIcon, Check, Eye } from 'lucide-react';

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
  {
    key: 'governmentLogo',
    label: 'Government of Andhra Pradesh Emblem',
    description: 'Rendered at top left and top right of certificate header',
    fallback: initialImages.governmentLogo
  },
  {
    key: 'policeLogo',
    label: 'Andhra Pradesh Police Emblem',
    description: 'Rendered at top center of certificate header',
    fallback: initialImages.policeLogo
  },
  {
    key: 'watermarkLogo',
    label: 'Central Watermark Emblem',
    description: 'Large semi-transparent seal in background center (#waterMark-logo)',
    fallback: initialImages.watermarkLogo
  },
  {
    key: 'emblemLogo',
    label: 'Embedded Inner Emblem',
    description: 'Small secondary emblem inside certificate background (.embled-image-logo)',
    fallback: initialImages.emblemLogo
  },
  {
    key: 'barcode',
    label: 'Scannable Barcode Image',
    description: 'Application tracking barcode rendered in application container (#applicationImage)',
    fallback: initialImages.barcode
  },
  {
    key: 'signature',
    label: 'Police Officer Signature',
    description: 'Official endorsement signature image rendered in signature container (.sing)',
    fallback: initialImages.signature
  },
  {
    key: 'symbolBadge',
    label: 'Top Symbol Badge',
    description: 'Emblem rendered next to APESD serial number header',
    fallback: initialImages.symbolBadge
  },
  {
    key: 'esdLogo',
    label: 'ESD Department Logo',
    description: 'Electronic Service Delivery logo at bottom left footer',
    fallback: initialImages.esdLogo
  },
  {
    key: 'footerBadge',
    label: 'Footer Security Badge',
    description: 'Verification security seal badge at bottom footer',
    fallback: initialImages.footerBadge
  }
];

export const ImageManager: React.FC<ImageManagerProps> = ({
  currentRecord,
  onUpdateImages,
  onSaveRecord
}) => {
  const images = currentRecord.images || initialImages;
  const fileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  const handleImageChange = (key: keyof CertificateImages, value: string) => {
    const updatedImages = {
      ...images,
      [key]: value
    };
    onUpdateImages(updatedImages);
  };

  const handleFileUpload = (key: keyof CertificateImages, file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        handleImageChange(key, result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetSingle = (key: keyof CertificateImages) => {
    handleImageChange(key, initialImages[key]);
  };

  const handleResetAll = () => {
    onUpdateImages({ ...initialImages });
  };

  return (
    <div className="management-ui max-w-5xl mx-auto py-6 px-4 sm:px-6 space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-emerald-600" />
              <h2 className="text-xl font-bold text-slate-900">Dynamic Certificate Image Manager</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Every image element across the official certificate is dynamic. Replace with custom image URLs or upload local files.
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow transition-colors cursor-pointer"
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
          const currentSrc = images[item.key] || item.fallback;
          const isModified = images[item.key] && images[item.key] !== item.fallback;

          return (
            <div
              key={item.key}
              id={`image-card-${item.key}`}
              className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col justify-between"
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
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = item.fallback;
                    }}
                  />
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRefs.current[item.key]?.click()}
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
                        onChange={(e) => handleImageChange(item.key, e.target.value)}
                        placeholder={item.fallback}
                        className="w-full pl-8 pr-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition text-slate-700 bg-slate-50/50 focus:bg-white"
                      />
                    </div>

                    <input
                      type="file"
                      ref={(el) => {
                        fileInputRefs.current[item.key] = el;
                      }}
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(item.key, file);
                      }}
                    />

                    <button
                      type="button"
                      id={`upload-btn-${item.key}`}
                      onClick={() => fileInputRefs.current[item.key]?.click()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer flex-shrink-0"
                      title="Upload local image file"
                    >
                      <Upload className="w-3.5 h-3.5 text-slate-600" />
                      <span>Upload</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 px-5 py-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span className="truncate max-w-[280px]">Key: <code className="font-mono text-emerald-700">{item.key}</code></span>
                {isModified ? (
                  <button
                    onClick={() => handleResetSingle(item.key)}
                    className="text-rose-600 hover:text-rose-800 font-medium cursor-pointer"
                  >
                    Restore Default
                  </button>
                ) : (
                  <span className="text-slate-400">Using Official Default</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
