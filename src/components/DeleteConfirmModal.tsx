import React from 'react';
import { CertificateRecord } from '../types';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface DeleteConfirmModalProps {
  record: CertificateRecord | null;
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  record,
  isOpen,
  onConfirm,
  onCancel
}) => {
  if (!isOpen || !record) return null;

  const appNo = record.userApllicationData?.applicationNo?.replace(/^[\s:]+/, '') || record.userApllicationData?.applicationNoBarCode || 'N/A';
  const applicantName = record.approvalCommentSubject?.name || record.approvalCommnet?.approvalCommnetName || 'Applicant';

  return (
    <div className="management-ui fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="gov-section gov-section--signature max-w-md w-full overflow-hidden">
        <div className="gov-section__body space-y-4">
          <div className="flex items-start justify-between gap-3">
            <AlertTriangle className="w-8 h-8 text-[var(--accent-signature)] shrink-0" />
            <button type="button" onClick={onCancel} className="gov-btn gov-btn--secondary !p-2" aria-label="Close modal">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--gov-navy-dark)]">Delete Certificate Record?</h3>
            <p className="text-sm text-[var(--gov-muted)] mt-1">Permanently delete this record from local storage:</p>
            <div className="mt-3 gov-inset-card !border-l-[var(--accent-meta)] text-xs space-y-1">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--gov-muted)] font-medium">Applicant:</span>
                <span className="font-bold">{applicantName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--gov-muted)] font-medium">Application No:</span>
                <span className="font-mono font-bold">{appNo}</span>
              </div>
            </div>
            <p className="text-xs text-red-700 font-medium mt-2">This action cannot be undone.</p>
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" id="cancel-delete-btn" onClick={onCancel} className="gov-btn gov-btn--secondary">
              Cancel
            </button>
            <button type="button" id="confirm-delete-btn" onClick={onConfirm} className="gov-btn gov-btn--primary !bg-red-700 !border-red-800">
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};