import React, { useRef } from 'react';
import { CertificateRecord, ThemeSettings, BorderSettings, ThemeStyle, BorderStyleType, InnerFrameStyle } from '../types';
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
    if (id === 'emblem') name = 'National Emblem Watermark';
    if (id === 'tricolor') name = 'Tricolor Official';
    if (id === 'revenue') name = 'Revenue Department Parchment';
    if (id === 'khadi') name = 'Khadi Weave Texture';
    if (id === 'legal') name = 'Legal / Judicial Ruled Paper';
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
    <div className="management-ui certificate-data-form gov-page-shell space-y-6">
      {/* Top Header Card */}
      <div className="gov-section gov-section--approver p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Palette className="w-5 h-5 gov-icon-application" />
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
              className="gov-btn gov-btn--secondary"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
            <button
              type="button"
              id="save-theming-btn"
              onClick={() => onSaveRecord(currentRecord)}
              className="gov-btn gov-btn--primary"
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
          <div className="gov-section gov-section--application gov-section__body space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 gov-icon-application" />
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
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'default', label: 'Default AP', desc: 'Security Paper' },
                { id: 'classic', label: 'Classic', desc: 'Parchment' },
                { id: 'modern', label: 'Modern', desc: 'Clean White' },
                { id: 'emblem', label: 'National Emblem', desc: 'Seal Watermark' },
                { id: 'tricolor', label: 'Tricolor Official', desc: 'Saffron-White-Green' },
                { id: 'revenue', label: 'Revenue Dept', desc: 'Land Record Parchment' },
                { id: 'khadi', label: 'Khadi Weave', desc: 'Handloom Texture' },
                { id: 'legal', label: 'Legal / Judicial', desc: 'Ruled Affidavit Paper' },
                { id: 'custom', label: 'Custom', desc: 'Upload' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  id={`theme-btn-${t.id}`}
                  onClick={() => handleThemeStyleChange(t.id as ThemeStyle)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    theme.id === t.id
                      ? 'gov-tile-option is-selected'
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
                    className="gov-input flex-1 text-xs font-mono"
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
                <span className="font-mono gov-icon-application">{Math.round((theme.bgOpacity ?? 1) * 100)}%</span>
              </div>
              <input
                id="grain-opacity-input"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={theme.bgOpacity ?? 1}
                onChange={(e) => onUpdateTheme({ ...theme, bgOpacity: Number(e.target.value) })}
                className="w-full cursor-pointer"
              />
            </div>
          </div>

          {/* 2. Custom Border Card */}
          <div className="gov-section gov-section--application gov-section__body space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Frame className="w-4 h-4 gov-icon-application" />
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
                        ? 'gov-tile-option is-selected'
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
                    className="w-full cursor-pointer"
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
                    className="w-full cursor-pointer"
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
                    className="w-full cursor-pointer"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={border.showCornerOrnaments !== false}
                    onChange={(e) => onUpdateBorder({ ...border, showCornerOrnaments: e.target.checked })}
                    className="rounded border-slate-300 gov-icon-application"
                  />
                  Show corner seal ornaments
                </label>
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                    <label htmlFor="preset-radius-input">Frame corner radius</label>
                    <span className="font-mono">{border.radius ?? 0}px</span>
                  </div>
                  <input
                    id="preset-radius-input"
                    type="range"
                    min="0"
                    max="40"
                    step="2"
                    value={border.radius ?? 0}
                    onChange={(e) => onUpdateBorder({ ...border, radius: Number(e.target.value) })}
                    className="w-full cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                    <label htmlFor="preset-opacity-input">Overall frame opacity</label>
                    <span className="font-mono">{Math.round((border.opacity ?? 1) * 100)}%</span>
                  </div>
                  <input
                    id="preset-opacity-input"
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={border.opacity ?? 1}
                    onChange={(e) => onUpdateBorder({ ...border, opacity: Number(e.target.value) })}
                    className="w-full cursor-pointer"
                  />
                </div>
              </div>
            )}

            <p className="text-xs font-semibold text-slate-700">Simple border overrides (CSS)</p>
            {/* Border Style Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {[
                { id: 'default', label: 'Default AP' },
                { id: 'double', label: 'Double Border' },
                { id: 'classic', label: 'Classic Inset' },
                { id: 'minimal', label: 'Minimal Solid' },
                { id: 'decorative', label: 'Dashed' },
                { id: 'dotted', label: 'Dotted' },
                { id: 'ridge', label: 'Ridge' },
                { id: 'triple', label: 'Triple Line' },
                { id: 'stamp', label: 'Stamp Frame' },
                { id: 'custom', label: 'Custom Solid' }
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  id={`border-btn-${b.id}`}
                  onClick={() => handleBorderStyleChange(b.id as BorderStyleType)}
                  className={`p-2.5 rounded-lg border text-center text-xs transition-all cursor-pointer ${
                    border.style === b.id
                      ? 'gov-tile-option is-selected'
                      : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Decorative / ornamental borders <span className="font-normal text-slate-400">(fully custom color)</span>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {[
                  { id: 'zigzag', label: 'Police-Paper Double Edge', desc: 'Straight outer line with an irregular inner security-paper zigzag' },
                  { id: 'scalloped', label: 'Scalloped Lace', desc: 'Rounded lace-edge scallops' },
                  { id: 'floral', label: 'Floral Garland', desc: 'Small flower clusters along edges' },
                  { id: 'beaded', label: 'Beaded Trim', desc: 'Evenly spaced bead dots' },
                  { id: 'rope', label: 'Twisted Rope', desc: 'Two-tone diagonal rope twist' },
                  { id: 'corner-bloom', label: 'Corner Bloom', desc: 'Flower medallions at corners only' }
                ].map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    id={`border-btn-${b.id}`}
                    onClick={() => handleBorderStyleChange(b.id as BorderStyleType)}
                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                      border.style === b.id
                        ? 'gov-tile-option is-selected'
                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    <div className="text-xs font-semibold">{b.label}</div>
                    <div className="text-[10px] font-normal text-slate-500 mt-0.5">{b.desc}</div>
                  </button>
                ))}
              </div>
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
                    className="w-full cursor-pointer"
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
                      className="gov-input flex-1 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Radius Control — now applies to every CSS border style, not only "custom" */}
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                    <label htmlFor="border-radius-input">Corner Radius</label>
                    <span className="font-mono text-slate-800">{border.radius ?? 0} px</span>
                  </div>
                  <input
                    id="border-radius-input"
                    type="range"
                    min="0"
                    max="40"
                    step="2"
                    value={border.radius ?? 0}
                    onChange={(e) => onUpdateBorder({ ...border, radius: Number(e.target.value) })}
                    className="w-full cursor-pointer"
                  />
                </div>

                {/* Opacity Control */}
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                    <label htmlFor="border-opacity-input">Border Opacity</label>
                    <span className="font-mono text-slate-800">{Math.round((border.opacity ?? 1) * 100)}%</span>
                  </div>
                  <input
                    id="border-opacity-input"
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={border.opacity ?? 1}
                    onChange={(e) => onUpdateBorder({ ...border, opacity: Number(e.target.value) })}
                    className="w-full cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Inner Decorative Frame: an independently customizable second border nested inside the main one */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={border.innerFrame?.enabled ?? false}
                  onChange={(e) =>
                    onUpdateBorder({
                      ...border,
                      innerFrame: {
                        enabled: e.target.checked,
                        style: border.innerFrame?.style ?? 'solid',
                        width: border.innerFrame?.width ?? 1,
                        color: border.innerFrame?.color ?? '#138808',
                        opacity: border.innerFrame?.opacity ?? 0.6,
                        offset: border.innerFrame?.offset ?? 10
                      }
                    })
                  }
                  className="rounded border-slate-300 gov-icon-application"
                />
                Add inner decorative frame (nested inside the main border)
              </label>

              {border.innerFrame?.enabled && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div>
                    <label htmlFor="inner-frame-style-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Inner Frame Line Style
                    </label>
                    <select
                      id="inner-frame-style-select"
                      value={border.innerFrame.style}
                      onChange={(e) =>
                        onUpdateBorder({
                          ...border,
                          innerFrame: { ...border.innerFrame!, style: e.target.value as InnerFrameStyle }
                        })
                      }
                      className="gov-input w-full text-xs"
                    >
                      <option value="solid">Solid</option>
                      <option value="double">Double</option>
                      <option value="dashed">Dashed</option>
                      <option value="dotted">Dotted</option>
                      <option value="groove">Groove</option>
                      <option value="ridge">Ridge</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                      <label htmlFor="inner-frame-width-input">Inner Frame Width</label>
                      <span className="font-mono text-slate-800">{border.innerFrame.width} px</span>
                    </div>
                    <input
                      id="inner-frame-width-input"
                      type="range"
                      min="1"
                      max="8"
                      step="1"
                      value={border.innerFrame.width}
                      onChange={(e) =>
                        onUpdateBorder({ ...border, innerFrame: { ...border.innerFrame!, width: Number(e.target.value) } })
                      }
                      className="w-full cursor-pointer"
                    />
                  </div>

                  <div>
                    <label htmlFor="inner-frame-color-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Inner Frame Color
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        id="inner-frame-color-input"
                        type="color"
                        value={border.innerFrame.color.startsWith('#') ? border.innerFrame.color : '#138808'}
                        onChange={(e) =>
                          onUpdateBorder({ ...border, innerFrame: { ...border.innerFrame!, color: e.target.value } })
                        }
                        className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer p-0.5"
                      />
                      <input
                        type="text"
                        value={border.innerFrame.color}
                        onChange={(e) =>
                          onUpdateBorder({ ...border, innerFrame: { ...border.innerFrame!, color: e.target.value } })
                        }
                        placeholder="#138808 or rgba(...)"
                        className="gov-input flex-1 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                      <label htmlFor="inner-frame-offset-input">Gap from outer frame</label>
                      <span className="font-mono text-slate-800">{border.innerFrame.offset} px</span>
                    </div>
                    <input
                      id="inner-frame-offset-input"
                      type="range"
                      min="2"
                      max="30"
                      step="1"
                      value={border.innerFrame.offset}
                      onChange={(e) =>
                        onUpdateBorder({ ...border, innerFrame: { ...border.innerFrame!, offset: Number(e.target.value) } })
                      }
                      className="w-full cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                      <label htmlFor="inner-frame-opacity-input">Inner Frame Opacity</label>
                      <span className="font-mono text-slate-800">{Math.round(border.innerFrame.opacity * 100)}%</span>
                    </div>
                    <input
                      id="inner-frame-opacity-input"
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={border.innerFrame.opacity}
                      onChange={(e) =>
                        onUpdateBorder({ ...border, innerFrame: { ...border.innerFrame!, opacity: Number(e.target.value) } })
                      }
                      className="w-full cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>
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
