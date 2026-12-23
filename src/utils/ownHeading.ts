import { CertificateRecord } from '../types';

/**
 * The institute name (line 1) and certificate title (line 3) always show the user's own
 * text, exactly as typed. The demo text below is only a placeholder/fallback shown when
 * the record has never had its own value (a field the user has emptied on purpose shows
 * an empty line instead of snapping back to the demo text).
 */
export const DEMO_INSTITUTE = 'DEMO DEPARTMENT';
export const DEMO_TITLE = 'TRAINING COMPLETION CERTIFICATE';

/** The two lines as printed, falling back to the demo placeholder only when unset. */
export function ownHeadings(record: CertificateRecord): { institute: string; title: string } {
  const own = (text: string | undefined, demo: string) => text?.trim() ?? demo;
  return {
    institute: own(record.defaultData?.governamentHeading, DEMO_INSTITUTE),
    title: own(record.defaultData?.policeVereficationheading, DEMO_TITLE)
  };
}
