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
    <div className="management-ui fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <button
            onClick={onCancel}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <h3 className="text-lg font-bold text-slate-900">Delete Certificate Record?</h3>
          <p className="text-sm text-slate-600 mt-1">
            Are you sure you want to permanently delete the police verification certificate for:
          </p>
          <div className="mt-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Applicant:</span>
              <span className="text-slate-900 font-bold">{applicantName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Application No:</span>
              <span className="font-mono text-slate-800 font-bold">{appNo}</span>
            </div>
            {record.approvalCommentSubject?.district && (
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">District:</span>
                <span className="text-slate-700">{record.approvalCommentSubject.district}</span>
              </div>
            )}
          </div>
          <p className="text-xs text-rose-600 font-medium mt-2">
            This action cannot be undone and will remove the record from IndexedDB.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            id="cancel-delete-btn"
            onClick={onCancel}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            id="confirm-delete-btn"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete</span>
          </button>
        </div>
      </div>
    </div>
  );
};
