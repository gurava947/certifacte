import React, { useRef } from 'react';
import { CertificateRecord, ThemeSettings, BorderSettings, ThemeStyle, BorderStyleType } from '../types';
import { defaultTheme, defaultBorder } from '../utils/defaultData';
import { BORDER_PRESETS } from '../utils/borderPresets';
import { Palette, Frame, RotateCcw, Upload, Check, Sliders, Image as ImageIcon } from 'lucide-react';
import { CertificateMiniPreview } from './CertificateMiniPreview';

interface ThemeManagerProps {
  currentRecord: CertificateRecord;
  onUpdateTheme: (theme: ThemeSettings) => void;
  onUpdateBorder: (border: BorderSettings) => void;
  onSaveRecord: (record: CertificateRecord) => void;
}

export const ThemeManager: React.FC<ThemeManagerProps> = ({
  currentRecord,
  onUpdateTheme,
  onUpdateBorder,
  onSaveRecord
}) => {
  const theme = currentRecord.theme || defaultTheme;
  const border = currentRecord.border || defaultBorder;
  const bgFileInputRef = useRef<HTMLInputElement>(null);

  const handleThemeStyleChange = (id: ThemeStyle) => {
    let name = 'Official AP Security Paper';
    if (id === 'classic') name = 'Classic Parchment';
    if (id === 'modern') name = 'Modern Administrative';
    if (id === 'custom') name = 'Custom Background';

    onUpdateTheme({
      ...theme,
      id,
      name
    });
  };

  const handleCustomBgUpload = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        onUpdateTheme({
          ...theme,
          id: 'custom',
          customBgUrl: result
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleBorderStyleChange = (style: BorderStyleType) => {
    onUpdateBorder({
      ...border,
      style
    });
  };

  const handleResetTheme = () => {
    onUpdateTheme({ ...defaultTheme });
  };

  const handleResetBorder = () => {
    onUpdateBorder({ ...defaultBorder });
  };

  return (
    <div className="management-ui max-w-6xl mx-auto py-6 px-4 sm:px-6 space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-emerald-600" />
              <h2 className="text-xl font-bold text-slate-900">Certificate Themes & Custom Borders</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Customize paper textures, backgrounds, and security border styles. Preserved independently per certificate record.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="reset-all-theming-btn"
              onClick={() => {
                handleResetTheme();
                handleResetBorder();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
            <button
              type="button"
              id="save-theming-btn"
              onClick={() => onSaveRecord(currentRecord)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Theme to Certificate</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Theme & Border Controls */}
        <div className="lg:col-span-6 space-y-6">
          {/* 1. Theme Selection Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">Background & Texture Theme</h3>
              </div>
              <button
                type="button"
                onClick={handleResetTheme}
                className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Theme Selector Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'default', label: 'Default AP', desc: 'Security Paper' },
                { id: 'classic', label: 'Classic', desc: 'Parchment' },
                { id: 'modern', label: 'Modern', desc: 'Clean White' },
                { id: 'custom', label: 'Custom', desc: 'Upload' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  id={`theme-btn-${t.id}`}
                  onClick={() => handleThemeStyleChange(t.id as ThemeStyle)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    theme.id === t.id
                      ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20 text-emerald-950 font-bold'
                      : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold">{t.label}</div>
                  <div className="text-[10px] text-slate-400 font-normal">{t.desc}</div>
                </button>
              ))}
            </div>

            {/* Custom Background Upload / URL */}
            {theme.id === 'custom' && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 animate-in fade-in duration-150">
                <label className="block text-xs font-semibold text-slate-700">Custom Background Image</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={theme.customBgUrl || ''}
                    onChange={(e) => onUpdateTheme({ ...theme, customBgUrl: e.target.value })}
                    placeholder="https://example.com/background.jpg or data URL"
                    className="flex-1 px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <input
                    type="file"
                    ref={bgFileInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleCustomBgUpload(file);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => bgFileInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer flex items-center gap-1 flex-shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-600" />
                    Upload
                  </button>
                </div>
              </div>
            )}

            {/* Grain Texture Opacity Slider */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5 font-semibold text-slate-700">
                <label htmlFor="grain-opacity-input">Paper Grain & Watermark Texture Opacity</label>
                <span className="font-mono text-emerald-700">{Math.round((theme.bgOpacity ?? 1) * 100)}%</span>
              </div>
              <input
                id="grain-opacity-input"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={theme.bgOpacity ?? 1}
                onChange={(e) => onUpdateTheme({ ...theme, bgOpacity: Number(e.target.value) })}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>
          </div>

          {/* 2. Custom Border Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Frame className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">Border Style & Customization</h3>
              </div>
              <button
                type="button"
                onClick={handleResetBorder}
                className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Government / official border presets */}
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Official border themes</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BORDER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateBorder({
                        ...border,
                        style: 'default',
                        presetId: preset.id,
                        ...(preset.settings as BorderSettings)
                      })
                    }
                    className={`p-3 rounded-lg border text-left text-xs transition-all cursor-pointer ${
                      (border.presetId || 'ap-official') === preset.id
                        ? 'border-emerald-600 bg-emerald-50 font-bold text-emerald-900 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <div>{preset.label}</div>
                    <div className="text-[10px] font-normal text-slate-500 mt-0.5">{preset.description}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Fine-tune AP frame (when using preset default style) */}
            {border.style === 'default' && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                    <label htmlFor="frame-inset-input">Frame inset from edge</label>
                    <span className="font-mono">{border.frameInset ?? 20}px</span>
                  </div>
                  <input
                    id="frame-inset-input"
                    type="range"
                    min="14"
                    max="32"
                    step="1"
                    value={border.frameInset ?? 20}
                    onChange={(e) => onUpdateBorder({ ...border, frameInset: Number(e.target.value) })}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                    <label htmlFor="band-opacity-input">Pattern band opacity</label>
                    <span className="font-mono">{Math.round((border.bandOpacity ?? 0.82) * 100)}%</span>
                  </div>
                  <input
                    id="band-opacity-input"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={border.bandOpacity ?? 0.82}
                    onChange={(e) => onUpdateBorder({ ...border, bandOpacity: Number(e.target.value) })}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                    <label htmlFor="corner-opacity-input">Corner ornament opacity</label>
                    <span className="font-mono">{Math.round((border.cornerOpacity ?? 0.72) * 100)}%</span>
                  </div>
                  <input
                    id="corner-opacity-input"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={border.cornerOpacity ?? 0.72}
                    onChange={(e) => onUpdateBorder({ ...border, cornerOpacity: Number(e.target.value) })}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={border.showCornerOrnaments !== false}
                    onChange={(e) => onUpdateBorder({ ...border, showCornerOrnaments: e.target.checked })}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Show corner seal ornaments
                </label>
              </div>
            )}

            <p className="text-xs font-semibold text-slate-700">Simple border overrides (CSS)</p>
            {/* Border Style Pills */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'default', label: 'Default AP' },
                { id: 'double', label: 'Double Border' },
                { id: 'classic', label: 'Classic Inset' },
                { id: 'minimal', label: 'Minimal Solid' },
                { id: 'decorative', label: 'Dashed' },
                { id: 'custom', label: 'Custom Radius' }
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  id={`border-btn-${b.id}`}
                  onClick={() => handleBorderStyleChange(b.id as BorderStyleType)}
                  className={`p-2.5 rounded-lg border text-center text-xs transition-all cursor-pointer ${
                    border.style === b.id
                      ? 'border-emerald-600 bg-emerald-50 font-bold text-emerald-900 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {/* Border Customization Controls */}
            {border.style !== 'default' && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4 animate-in fade-in duration-150">
                {/* Width Control */}
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                    <label htmlFor="border-width-input">Border Width</label>
                    <span className="font-mono text-slate-800">{border.width} px</span>
                  </div>
                  <input
                    id="border-width-input"
                    type="range"
                    min="1"
                    max="10"
                    step="1"
                    value={border.width}
                    onChange={(e) => onUpdateBorder({ ...border, width: Number(e.target.value) })}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>

                {/* Color Control */}
                <div>
                  <label htmlFor="border-color-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Border Color
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="border-color-input"
                      type="color"
                      value={border.color.startsWith('#') ? border.color : '#3197be'}
                      onChange={(e) => onUpdateBorder({ ...border, color: e.target.value })}
                      className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer p-0.5"
                    />
                    <input
                      type="text"
                      value={border.color}
                      onChange={(e) => onUpdateBorder({ ...border, color: e.target.value })}
                      placeholder="#3197be or rgba(...)"
                      className="flex-1 px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                </div>

                {/* Radius Control */}
                {border.style === 'custom' && (
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                      <label htmlFor="border-radius-input">Corner Radius</label>
                      <span className="font-mono text-slate-800">{border.radius} px</span>
                    </div>
                    <input
                      id="border-radius-input"
                      type="range"
                      min="0"
                      max="24"
                      step="2"
                      value={border.radius}
                      onChange={(e) => onUpdateBorder({ ...border, radius: Number(e.target.value) })}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Mini Sheet Preview */}
        <div className="lg:col-span-6 flex flex-col items-center">
          <div className="w-full mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Live Theme Preview
            </span>
            <span className="text-xs font-mono text-slate-500">
              Theme: {theme.id} | Border: {border.style}
            </span>
          </div>

          <div className="w-full bg-slate-200 p-3 rounded-xl border border-slate-300 flex items-center justify-center overflow-visible">
            <div
              className="a4-sheet-preview relative bg-white shadow-xl rounded-sm"
              style={{ width: '100%', maxWidth: '440px', aspectRatio: '210 / 297', minHeight: '320px' }}
            >
              <CertificateMiniPreview record={currentRecord} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
