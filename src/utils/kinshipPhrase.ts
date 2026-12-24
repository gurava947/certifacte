import { DefaultData, KinshipPhraseKey } from '../types';

export type { KinshipPhraseKey };

/** Certificate prints shorthand (S/o, D/o, …); dropdown labels show shortcut + full meaning. */
export const KINSHIP_PHRASE_OPTIONS: {
  id: KinshipPhraseKey;
  label: string;
  phrase: string;
  abbr: string;
}[] = [
  { id: 'son_of', abbr: 'S/o', label: 'S/o — Son of', phrase: 'S/o. ' },
  { id: 'daughter_of', abbr: 'D/o', label: 'D/o — Daughter of', phrase: 'D/o. ' },
  { id: 'wife_of', abbr: 'W/o', label: 'W/o — Wife of', phrase: 'W/o. ' },
  { id: 'husband_of', abbr: 'H/o', label: 'H/o — Husband of', phrase: 'H/o. ' },
  { id: 'custom', abbr: '…', label: 'Custom abbreviation…', phrase: '' }
];

export function resolveKinshipPhrase(defaultData?: DefaultData): string {
  const key = defaultData?.kinshipPhraseKey || 'son_of';
  if (key === 'custom') {
    const custom = (defaultData?.kinshipPhraseCustom || '').trim();
    if (!custom) return 'S/o. ';
    return custom.endsWith(' ') ? custom : `${custom} `;
  }
  return KINSHIP_PHRASE_OPTIONS.find((o) => o.id === key)?.phrase ?? 'S/o. ';
}

export function resolveCompletionPhrase(defaultData?: DefaultData): string {
  const custom = defaultData?.completionPhrase?.trim();
  return custom || 'has completed the demonstration training programme at';
}