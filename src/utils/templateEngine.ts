import { ApprovalComment, ApprovalCommentSubject, DefaultData } from '../types';
import { resolveKinshipPhrase } from './kinshipPhrase';

/**
 * Safely sets the text content of a DOM element by selector within a container
 */
export function setElementText(
  container: HTMLElement,
  selector: string,
  text: string | number | undefined | null
): void {
  const element = container.querySelector(selector);
  if (element) {
    element.textContent = text !== undefined && text !== null ? String(text) : '';
  }
}

/**
 * Safely sets an image source and alt attribute
 */
export function setElementImage(
  container: HTMLElement,
  selector: string,
  src: string | undefined | null,
  alt?: string
): void {
  const img = container.querySelector(selector) as HTMLImageElement | null;
  if (img) {
    if (src) {
      img.src = src;
    }
    if (alt) {
      img.alt = alt;
    }
  }
}

/**
 * Generates formatted description text for certificate subject
 */
export function formatDescriptionText(subject: ApprovalCommentSubject): string {
  const parts: string[] = [];

  if (subject.name) {
    parts.push(`Sri. ${subject.name}`);
  }
  if (subject.age) {
    parts.push(`Age:${subject.age}`);
  }
  if (subject.occupation) {
    parts.push(`Occupation: ${subject.occupation}`);
  }

  const locationParts = [subject.village, subject.district, subject.state].filter(Boolean);
  if (locationParts.length > 0) {
    parts.push(locationParts.join(', '));
  }

  if (subject.reason) {
    parts.push(`${subject.reason}.`);
  }

  return parts.join(', ');
}

/**
 * Generates formatted text for police approval comment
 */
export function formatApprovalCommentText(comment: ApprovalComment, defaultData?: DefaultData): string {
  const name = comment.approvalCommnetName || '';
  const age = comment.approvalCommnetAge || '';
  const father = comment.approvalCommnetFatherName || '';
  const doorNo = comment.approvalCommnetDoorNumber || '';
  const village = comment.approvalCommnetVilage || '';
  const mandal = comment.approvalCommnetMandal || '';
  const district = comment.approvalCommnetDistic || '';
  const policeStation = comment.approvalCommnetPoliceStation || '';
  const date = comment.approvalCommnetDate || '';

  const kinship = resolveKinshipPhrase(defaultData);
  return `This is to certify that Sri ${name}, ${age}, ${kinship}${father}, ${doorNo}, ${village}, ${mandal}, ${district}, is residing within the limits of ${policeStation} and he has not involved in any criminal cases and no cases pending against him, as per records available in ${policeStation} as on ${date}.`;
}

/**
 * Renders subject description into a DOM element with strong tags matching exact certificate styles
 */
export function renderDescriptionToElement(
  targetElement: HTMLElement,
  subject: ApprovalCommentSubject
): void {
  const fragment = document.createDocumentFragment();

  const addText = (text: string) => {
    if (text) fragment.appendChild(document.createTextNode(text));
  };

  const addStrong = (text: string) => {
    if (text) {
      const strong = document.createElement('strong');
      strong.textContent = text;
      fragment.appendChild(strong);
    }
  };

  addText('Sri. ');
  addStrong(subject.name || '');
  addText(', ');
  if (subject.age) {
    addStrong(`Age:${subject.age}`);
    addText(', ');
  }
  if (subject.occupation) {
    addText(`Occupation: ${subject.occupation}, `);
  }

  const location = [subject.village, subject.district, subject.state].filter(Boolean).join(', ');
  if (location) {
    addStrong(location);
  }
  if (subject.reason) {
    addText(`, ${subject.reason}.`);
  }

  targetElement.replaceChildren(fragment);
}

/**
 * Renders approval comment into a DOM element with strong tags matching exact certificate styles
 */
export function renderApprovalCommentToElement(
  targetElement: HTMLElement,
  comment: ApprovalComment,
  defaultData?: DefaultData
): void {
  const fragment = document.createDocumentFragment();

  const addText = (text: string) => {
    if (text) fragment.appendChild(document.createTextNode(text));
  };

  const addStrong = (text: string) => {
    if (text) {
      const strong = document.createElement('strong');
      strong.textContent = text;
      fragment.appendChild(strong);
    }
  };

  addText('This is to certify that Sri ');
  addStrong(comment.approvalCommnetName || '');
  addText(', ');
  addStrong(comment.approvalCommnetAge || '');
  addText(`, ${resolveKinshipPhrase(defaultData)}`);
  addStrong(comment.approvalCommnetFatherName || '');
  addText(', ');
  addStrong(comment.approvalCommnetDoorNumber || '');
  addText(', ');
  addStrong(comment.approvalCommnetVilage || '');
  addText(', ');
  addStrong(comment.approvalCommnetMandal || '');
  addText(', ');
  addStrong(comment.approvalCommnetDistic || '');
  addText(', is residing within the limits of ');
  addStrong(comment.approvalCommnetPoliceStation || '');
  addText(' and he has not involved in any criminal cases and no cases pending against him, as per records available in ');
  addStrong(comment.approvalCommnetPoliceStation || '');
  addText(' as on ');
  addStrong(comment.approvalCommnetDate || '');
  addText('.');

  targetElement.replaceChildren(fragment);
}
