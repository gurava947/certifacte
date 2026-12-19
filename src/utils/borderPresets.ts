import { BorderSettings } from '../types';

export interface BorderPresetDefinition {
  id: string;
  label: string;
  description: string;
  settings: Partial<BorderSettings>;
  bandStops: string;
}

export const BORDER_PRESETS: BorderPresetDefinition[] = [
  {
    id: 'ap-official',
    label: 'AP Official Security',
    description: 'Blue banded frame with corner seals (default)',
    settings: { style: 'default', presetId: 'ap-official', width: 2, color: 'rgba(49, 151, 190, 0.78)', showCornerOrnaments: true },
    bandStops: '#59b4d0 0 15px, #afd7de 15px 21px, #3198bd 21px 28px, #e2e1c9 28px 33px'
  },
  {
    id: 'ap-gold',
    label: 'Government Gold Filigree',
    description: 'Warm gold double-line with parchment band',
    settings: { style: 'default', presetId: 'ap-gold', width: 2, color: '#b8860b', showCornerOrnaments: true },
    bandStops: '#d4a84b 0 12px, #f3e5b8 12px 18px, #c9a227 18px 26px, #efe3c8 26px 32px'
  },
  {
    id: 'india-green',
    label: 'India Green Official',
    description: 'Forest green administrative border',
    settings: { style: 'default', presetId: 'india-green', width: 3, color: '#08704e', showCornerOrnaments: true },
    bandStops: '#2c8965 0 14px, #a8d5c4 14px 20px, #08704e 20px 28px, #e8f5ef 28px 34px'
  },
  {
    id: 'minimal-royal',
    label: 'Minimal Royal Blue',
    description: 'Clean double inset without corner gems',
    settings: { style: 'default', presetId: 'minimal-royal', width: 2, color: '#1e40af', showCornerOrnaments: false, bandOpacity: 0, cornerOpacity: 0 },
    bandStops: 'transparent 0 100%'
  },
  {
    id: 'ornate-maroon',
    label: 'Ornate Maroon',
    description: 'Dense patterned band for ceremonial docs',
    settings: { style: 'default', presetId: 'ornate-maroon', width: 2, color: '#7f1d1d', showCornerOrnaments: true },
    bandStops: '#b91c1c 0 10px, #fecaca 10px 16px, #7f1d1d 16px 24px, #fde8e8 24px 30px'
  }
];

export function getBorderPreset(id?: string): BorderPresetDefinition | undefined {
  return BORDER_PRESETS.find((p) => p.id === id);
}

const CORNER_BY_PRESET: Record<string, string> = {
  'ap-official': 'rgba(34, 142, 183, 0.8)',
  'ap-gold': 'rgba(139, 105, 20, 0.75)',
  'india-green': 'rgba(8, 112, 78, 0.72)',
  'minimal-royal': 'transparent',
  'ornate-maroon': 'rgba(127, 29, 29, 0.75)'
};

export function borderVarsFromSettings(border: BorderSettings): Record<string, string> {
  const preset = getBorderPreset(border.presetId) ?? BORDER_PRESETS[0];
  const bandStops = preset.bandStops;
  const presetId = border.presetId || preset.id;

  const bandOpacity =
    border.bandOpacity ?? (presetId === 'minimal-royal' ? 0 : presetId === 'ap-gold' ? 0.9 : 0.82);
  const cornerOpacity =
    border.cornerOpacity ?? (presetId === 'minimal-royal' ? 0 : presetId === 'ap-gold' ? 0.65 : 0.72);

  return {
    '--sf-inset': `${border.frameInset ?? 20}px`,
    '--sf-inner-color': border.color || '#3197be',
    '--sf-inner-width': `${border.width ?? 2}px`,
    '--sf-band-opacity': String(bandOpacity),
    '--sf-corner-opacity': String(cornerOpacity),
    '--sf-corner-color': CORNER_BY_PRESET[presetId] || CORNER_BY_PRESET['ap-official'],
    '--sf-band-image-h': `repeating-linear-gradient(90deg, ${bandStops})`,
    '--sf-band-image-v': `repeating-linear-gradient(180deg, ${bandStops})`
  };
}