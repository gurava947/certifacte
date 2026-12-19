import React, { useState, useMemo } from 'react';
import { CertificateRecord } from '../types';
import { Search, Eye, Edit3, Trash2, Printer, Plus, Calendar, User, MapPin, Hash, Sparkles, Download, CheckCircle } from 'lucide-react';

interface SavedRecordsProps {
  records: CertificateRecord[];
  onViewRecord: (record: CertificateRecord) => void;
  onEditRecord: (record: CertificateRecord) => void;
  onPrintRecord: (record: CertificateRecord) => void;
  onExportPDFRecord?: (record: CertificateRecord) => void;
  onDeleteRecord: (record: CertificateRecord) => void;
  onNewCertificate: () => void;
}

export const SavedRecords: React.FC<SavedRecordsProps> = ({
  records,
  onViewRecord,
  onEditRecord,
  onPrintRecord,
  onExportPDFRecord,
  onDeleteRecord,
  onNewCertificate
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  // Filter records based on user's search query
  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return records;

    return records.filter((r) => {
      const appNo = (r.userApllicationData?.applicationNo || '').toLowerCase();
      const barcodeNo = (r.userApllicationData?.applicationNoBarCode || '').toLowerCase();
      const applicantName = (r.approvalCommentSubject?.name || '').toLowerCase();
      const approverName = (r.approvalCommnet?.approvalCommnetName || '').toLowerCase();
      const village = (r.approvalCommentSubject?.village || '').toLowerCase();
      const district = (r.approvalCommentSubject?.district || '').toLowerCase();
      const date = (r.userApllicationData?.applicationIssuedDateOfMonthYear || '').toLowerCase();
      const ps = (r.approvalCommnet?.approvalCommnetPoliceStation || '').toLowerCase();

      return (
        appNo.includes(query) ||
        barcodeNo.includes(query) ||
        applicantName.includes(query) ||
        approverName.includes(query) ||
        village.includes(query) ||
        district.includes(query) ||
        date.includes(query) ||
        ps.includes(query)
      );
    });
  }, [records, searchQuery]);

  const formatDate = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="management-ui max-w-6xl mx-auto py-6 px-4 sm:px-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">Saved Certificates</h2>
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-300">
                {records.length} {records.length === 1 ? 'Record' : 'Records'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Locally stored and offline-accessible police verification certificate records in IndexedDB
            </p>
          </div>

          <button
            type="button"
            id="create-new-cert-btn"
            onClick={onNewCertificate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>New Certificate</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="mt-5 relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            id="saved-records-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Application No, Applicant Name, Date, Village, District..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs text-slate-400 hover:text-slate-600 font-medium"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Records List / Table */}
      {records.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800">No certificates stored yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5">
            Create your first verification certificate or load the sample template to see it saved in IndexedDB.
          </p>
          <button
            onClick={onNewCertificate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Certificate
          </button>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">No matching certificates found</p>
          <p className="text-xs text-slate-400 mt-1">
            No records matched your search query "{searchQuery}". Try a different keyword or application number.
          </p>
          <button
            onClick={() => setSearchQuery('')}
            className="mt-4 px-3 py-1.5 text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md font-medium"
          >
            Reset Search
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecords.map((record) => {
            const appNo = record.userApllicationData?.applicationNo?.replace(/^[\s:]+/, '') || record.userApllicationData?.applicationNoBarCode || 'N/A';
            const applicant = record.approvalCommentSubject?.name || record.approvalCommnet?.approvalCommnetName || 'Unknown';
            const date = record.userApllicationData?.applicationIssuedDateOfMonthYear || record.approvalCommnet?.approvalCommnetDate || 'N/A';
            const location = [record.approvalCommentSubject?.village, record.approvalCommentSubject?.district]
              .filter(Boolean)
              .join(', ') || 'N/A';
            const policeStation = record.approvalCommnet?.approvalCommnetPoliceStation || '';

            return (
              <div
                key={record.id}
                id={`record-card-${record.id}`}
                className="bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-md transition-all p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                      <Hash className="w-3 h-3 text-emerald-600" />
                      {appNo}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Calendar className="w-3 h-3" />
                      Issued: {date}
                    </span>
                    {policeStation && (
                      <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {policeStation}
                      </span>
                    )}
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      record.status === 'Draft'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    }`}>
                      {record.status || 'Saved'}
                    </span>
                    {record.lastPrinted && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        <CheckCircle className="w-3 h-3" />
                        Printed
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <h3 className="text-base font-bold text-slate-900 truncate">
                      {applicant}
                    </h3>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {location}
                    </span>
                    {record.approvalCommentSubject?.occupation && (
                      <span>Occupation: {record.approvalCommentSubject.occupation}</span>
                    )}
                    <span className="text-[11px] text-slate-400">
                      Saved: {formatDate(record.updatedAt || record.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Actions Toolbar */}
                <div className="flex items-center gap-2 self-end md:self-center flex-wrap pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 w-full md:w-auto justify-end">
                  <button
                    type="button"
                    id={`btn-view-${record.id}`}
                    onClick={() => onViewRecord(record)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    title="View Certificate"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-600" />
                    <span>View</span>
                  </button>

                  <button
                    type="button"
                    id={`btn-edit-${record.id}`}
                    onClick={() => onEditRecord(record)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                    title="Edit in Form"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Edit</span>
                  </button>

                  {onExportPDFRecord && (
                    <button
                      type="button"
                      id={`btn-pdf-${record.id}`}
                      onClick={() => onExportPDFRecord(record)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-lg transition-colors cursor-pointer"
                      title="Download PDF (WYSIWYG)"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                  )}

                  <button
                    type="button"
                    id={`btn-print-${record.id}`}
                    onClick={() => onPrintRecord(record)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    title="Print A4"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-600" />
                    <span>Print</span>
                  </button>

                  <button
                    type="button"
                    id={`btn-delete-${record.id}`}
                    onClick={() => onDeleteRecord(record)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-200 hover:border-rose-600 rounded-lg transition-colors cursor-pointer"
                    title="Delete Record"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="sr-only">Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
