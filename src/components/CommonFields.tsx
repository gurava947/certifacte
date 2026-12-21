import React from 'react';
import { ApprovalComment, ApprovalCommentSubject, CertificateRecord } from '../types';
import { User } from 'lucide-react';

/** One input per value that the certificate prints in more than one place. */
const COMMON_FIELDS: {
  key: 'name' | 'age' | 'village' | 'district' | 'state';
  label: string;
  approvalKey: keyof ApprovalComment;
  format?: (value: string) => string;
}[] = [
  { key: 'name', label: 'Applicant Name *', approvalKey: 'approvalCommnetName' },
  { key: 'age', label: 'Age', approvalKey: 'approvalCommnetAge', format: (v) => (v ? `Age-${v}` : '') },
  { key: 'village', label: 'Village / Town', approvalKey: 'approvalCommnetVilage' },
  { key: 'district', label: 'District', approvalKey: 'approvalCommnetDistic' },
  { key: 'state', label: 'State', approvalKey: 'approvalCommnetState' }
];

export const applyCommonField = (
  record: CertificateRecord,
  key: keyof ApprovalCommentSubject,
  value: string
): CertificateRecord => {
  const field = COMMON_FIELDS.find((f) => f.key === key)!;
  return {
    ...record,
    approvalCommentSubject: { ...record.approvalCommentSubject, [key]: value },
    approvalCommnet: { ...record.approvalCommnet, [field.approvalKey]: field.format ? field.format(value) : value },
    userApllicationData:
      key === 'name' ? { ...record.userApllicationData, applicationName: value } : record.userApllicationData
  };
};

/** The completion date is printed under the barcode and in the completion paragraph. */
export const applyCommonDate = (record: CertificateRecord, value: string): CertificateRecord => ({
  ...record,
  approvalCommnet: { ...record.approvalCommnet, approvalCommnetDate: value },
  userApllicationData: { ...record.userApllicationData, applicationIssuedDateOfMonthYear: value }
});

export const CommonFields: React.FC<{
  record: CertificateRecord;
  onChange: (key: keyof ApprovalCommentSubject, value: string) => void;
  onDateChange: (value: string) => void;
}> = ({ record, onChange, onDateChange }) => (
  <div className="gov-section gov-section--applicant">
    <div className="gov-section__head">
      <User className="w-5 h-5 " />
      <div>
        <h3 className="text-sm font-bold text-slate-900">Common Details</h3>
        <p className="text-xs text-slate-500">Type once. Each value fills every place on the certificate.</p>
      </div>
    </div>
    <div className="gov-section__body grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {COMMON_FIELDS.map((f) => (
        <div key={f.key}>
          <label htmlFor={`form-common-${f.key}`} className="block text-xs font-semibold text-slate-700 mb-1">
            {f.label}
          </label>
          <input
            id={`form-common-${f.key}`}
            type="text"
            required={f.key === 'name'}
            value={record.approvalCommentSubject[f.key]}
            onChange={(e) => onChange(f.key, e.target.value)}
            className="w-full px-3 py-2 text-sm gov-input"
          />
        </div>
      ))}
      <div>
        <label htmlFor="form-common-date" className="block text-xs font-semibold text-slate-700 mb-1">
          Completion Date
        </label>
        <input
          id="form-common-date"
          type="text"
          placeholder="DD/MM/YYYY"
          value={record.approvalCommnet.approvalCommnetDate}
          onChange={(e) => onDateChange(e.target.value)}
          className="w-full px-3 py-2 text-sm gov-input"
        />
      </div>
    </div>
  </div>
);
