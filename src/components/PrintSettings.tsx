import React from 'react';
import { PrintSettings, CertificateRecord } from '../types';
import { CertificateMiniPreview } from './CertificateMiniPreview';
import { Sliders, RotateCcw, Printer, Save, Check, Move, ZoomIn } from 'lucide-react';

interface PrintSettingsProps {
  settings: PrintSettings;
  onSettingsChange: (newSettings: PrintSettings) => void;
  onSaveSettings: () => void;
  onPrint: () => void;
  currentRecord: CertificateRecord | null;
  savedIndicator: boolean;
}

export const PrintSettingsView: React.FC<PrintSettingsProps> = ({
  settings,
  onSettingsChange,
  onSaveSettings,
  onPrint,
  currentRecord,
  savedIndicator
}) => {
  const updateX = (val: number) => {
    const clamped = Math.max(-20, Math.min(20, val));
    onSettingsChange({ ...settings, x: clamped });
  };

  const updateY = (val: number) => {
    const clamped = Math.max(-20, Math.min(20, val));
    onSettingsChange({ ...settings, y: clamped });
  };

  const updateScale = (val: number) => {
    const clamped = Math.max(80, Math.min(120, val));
    onSettingsChange({ ...settings, scale: clamped });
  };

  const handleReset = () => {
    onSettingsChange({ x: 0, y: 0, scale: 100 });
  };

  return (
    <div className="management-ui max-w-6xl mx-auto py-6 px-4 sm:px-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Side Controls Panel */}
        <div className="lg:col-span-5 space-y-5">
          {/* Header */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
            <div className="flex items-center gap-2 mb-1">
              <Sliders className="w-5 h-5 text-emerald-600" />
              <h2 className="text-lg font-bold text-slate-900">Print Calibration Settings</h2>
            </div>
            <p className="text-xs text-slate-500">
              Calibrate physical A4 (210mm × 297mm) print margins, horizontal/vertical offsets, and scale.
            </p>
          </div>

          {/* Sliders Card */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-6">
            {/* X Position Control */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="input-x-pos" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-slate-500" />
                  X Position (Horizontal Offset)
                </label>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                  {settings.x > 0 ? `+${settings.x}` : settings.x} mm
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  id="btn-x-minus"
                  onClick={() => updateX(settings.x - 1)}
                  disabled={settings.x <= -20}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold flex items-center justify-center cursor-pointer text-sm"
                >
                  -
                </button>
                <input
                  id="input-x-pos"
                  type="range"
                  min="-20"
                  max="20"
                  step="1"
                  value={settings.x}
                  onChange={(e) => updateX(Number(e.target.value))}
                  className="flex-1 accent-emerald-600 cursor-pointer"
                />
                <button
                  type="button"
                  id="btn-x-plus"
                  onClick={() => updateX(settings.x + 1)}
                  disabled={settings.x >= 20}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold flex items-center justify-center cursor-pointer text-sm"
                >
                  +
                </button>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>-20 mm (Left)</span>
                <span>0 mm</span>
                <span>+20 mm (Right)</span>
              </div>
            </div>

            {/* Y Position Control */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="input-y-pos" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-slate-500 rotate-90" />
                  Y Position (Vertical Offset)
                </label>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                  {settings.y > 0 ? `+${settings.y}` : settings.y} mm
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  id="btn-y-minus"
                  onClick={() => updateY(settings.y - 1)}
                  disabled={settings.y <= -20}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold flex items-center justify-center cursor-pointer text-sm"
                >
                  -
                </button>
                <input
                  id="input-y-pos"
                  type="range"
                  min="-20"
                  max="20"
                  step="1"
                  value={settings.y}
                  onChange={(e) => updateY(Number(e.target.value))}
                  className="flex-1 accent-emerald-600 cursor-pointer"
                />
                <button
                  type="button"
                  id="btn-y-plus"
                  onClick={() => updateY(settings.y + 1)}
                  disabled={settings.y >= 20}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold flex items-center justify-center cursor-pointer text-sm"
                >
                  +
                </button>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>-20 mm (Top)</span>
                <span>0 mm</span>
                <span>+20 mm (Bottom)</span>
              </div>
            </div>

            {/* Scale Control */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="input-scale" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5 text-slate-500" />
                  Print Scale Factor
                </label>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                  {settings.scale}%
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  id="btn-scale-minus"
                  onClick={() => updateScale(settings.scale - 1)}
                  disabled={settings.scale <= 80}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold flex items-center justify-center cursor-pointer text-sm"
                >
                  -
                </button>
                <input
                  id="input-scale"
                  type="range"
                  min="80"
                  max="120"
                  step="1"
                  value={settings.scale}
                  onChange={(e) => updateScale(Number(e.target.value))}
                  className="flex-1 accent-emerald-600 cursor-pointer"
                />
                <button
                  type="button"
                  id="btn-scale-plus"
                  onClick={() => updateScale(settings.scale + 1)}
                  disabled={settings.scale >= 120}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold flex items-center justify-center cursor-pointer text-sm"
                >
                  +
                </button>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>80% (Compact)</span>
                <span>100% (Default)</span>
                <span>120% (Expanded)</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="btn-reset-print-settings"
                  onClick={handleReset}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>

                <button
                  type="button"
                  id="btn-save-print-settings"
                  onClick={onSaveSettings}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                >
                  {savedIndicator ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Saved!</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Save Settings</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                id="btn-print-calibrated"
                onClick={onPrint}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print with These Settings</span>
              </button>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-1.5">
            <p className="font-semibold text-slate-800">Print Calibration Tips:</p>
            <ul className="list-disc list-inside space-y-1 text-slate-500">
              <li>In your browser's Print Dialog, set <strong>Margins: None</strong> and <strong>Paper Size: A4</strong>.</li>
              <li>Enable <strong>Background graphics</strong> to preserve the official logos, watermark and green seal styling.</li>
              <li>Use X/Y offsets to compensate for physical printer feed inaccuracies.</li>
            </ul>
          </div>
        </div>

        {/* Right Side A4 Sheet Simulator Preview */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              A4 Sheet Print Preview Simulator (210mm × 297mm)
            </span>
            <span className="text-xs font-mono text-slate-400">
              X:{settings.x}mm Y:{settings.y}mm S:{settings.scale}%
            </span>
          </div>

          {/* Scaled A4 Simulated Sheet Container */}
          <div className="w-full max-w-[480px] bg-slate-200 p-4 rounded-xl border border-slate-300 flex items-center justify-center overflow-visible">
            <div
              className="a4-sheet-preview relative bg-white shadow-2xl rounded-sm"
              style={{ width: '100%', height: 'auto', aspectRatio: '210 / 297', minHeight: '360px' }}
            >
              <div className="absolute inset-2 border border-dashed border-slate-300 pointer-events-none z-20 opacity-60" />
              {currentRecord ? (
                <CertificateMiniPreview record={currentRecord} printSettings={settings} calibrationScale={1} />
              ) : (
                <div className="flex items-center justify-center h-full text-xs text-slate-400">
                  No certificate selected
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
