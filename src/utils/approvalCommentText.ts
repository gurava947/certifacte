import { DefaultData } from '../types';

export const DEFAULT_APPROVAL_COMMENT_TEXT = {
  intro: 'This is to certify that Sri',
  ageSuffix: 'yrs,',
  residence: 'is residing within the limits of',
  criminalCases: 'and he has not involved in any criminal cases and no cases pending against him, as per records available in',
  datePrefix: 'as on'
};

export function resolveApprovalCommentText(defaultData?: DefaultData) {
  return {
    intro: defaultData?.approvalIntroText ?? DEFAULT_APPROVAL_COMMENT_TEXT.intro,
    ageSuffix: defaultData?.approvalAgeSuffix ?? DEFAULT_APPROVAL_COMMENT_TEXT.ageSuffix,
    residence: defaultData?.approvalResidenceText ?? DEFAULT_APPROVAL_COMMENT_TEXT.residence,
    criminalCases: defaultData?.approvalCriminalCasesText ?? DEFAULT_APPROVAL_COMMENT_TEXT.criminalCases,
    datePrefix: defaultData?.approvalDatePrefix ?? DEFAULT_APPROVAL_COMMENT_TEXT.datePrefix
  };
}
