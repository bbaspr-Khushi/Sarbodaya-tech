import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Download, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import {
  adminSetCertificateStatus,
  loadAdminWorkshopOverview,
  MasterExamAttemptRecord,
  WorkshopCertificateRecord,
} from '../../lib/exam/workshopFirestore';
import { getCertificateLevelDisplayInfo } from '../../lib/exam/masterExamEngine';

import { AdminCertificateStudio } from './AdminCertificateStudio';

interface AdminExamCertificatesTabProps {
  adminEmail: string | null;
  adminUid: string;
  onOpenVerify: (certificateId: string) => void;
}

export function AdminExamCertificatesTab({
  adminEmail,
  adminUid,
  onOpenVerify,
}: AdminExamCertificatesTabProps) {
  const [attempts, setAttempts] = useState<MasterExamAttemptRecord[]>([]);
  const [certificates, setCertificates] = useState<WorkshopCertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [busyCertId, setBusyCertId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await loadAdminWorkshopOverview();
      setAttempts(overview.attempts);
      setCertificates(overview.certificates);
    } catch {
      setError('परीक्षा तथा प्रमाणपत्र अभिलेख लोड गर्न समस्या भयो।');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredCerts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return certificates;
    return certificates.filter(
      (c) =>
        c.learnerName.toLowerCase().includes(q) ||
        c.certificateId.toLowerCase().includes(q) ||
        (c.phoneNumber ?? '').toLowerCase().includes(q)
    );
  }, [certificates, search]);

  const filteredAttempts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return attempts;
    return attempts.filter(
      (a) =>
        a.learnerName.toLowerCase().includes(q) ||
        a.assessmentLevel.toLowerCase().includes(q)
    );
  }, [attempts, search]);

  const handleToggleStatus = async (cert: WorkshopCertificateRecord) => {
    const nextStatus = cert.status === 'valid' ? 'revoked' : 'valid';
    setBusyCertId(cert.certificateId);
    try {
      await adminSetCertificateStatus(cert.certificateId, nextStatus);
      setCertificates((prev) =>
        prev.map((c) =>
          c.certificateId === cert.certificateId ? { ...c, status: nextStatus } : c
        )
      );
    } catch {
      setError('प्रमाणपत्र स्थिति अद्यावधिक गर्न सकिएन।');
    } finally {
      setBusyCertId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Learner Name',
      'Level',
      'Total Questions',
      'Total Correct',
      'Score %',
      'Passed',
      'Submitted At',
    ].join(',');
    const esc = (v: string | number | boolean) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = filteredAttempts.map((a) =>
      [
        esc(a.learnerName),
        esc(a.assessmentLevel),
        a.totalQuestions,
        a.totalCorrect,
        a.scorePercent,
        a.passed ? 'PASS' : 'NEEDS_REVIEW',
        esc(a.submittedAt?.toDate?.()?.toISOString?.() ?? ''),
      ].join(',')
    );
    const blob = new Blob([`${header}\n${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-sikau-exams-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Certificate Template & Signature Studio */}
      <AdminCertificateStudio />

      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#172033] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
              <span>परीक्षा प्रयास, प्रमाणपत्र र प्रशासक पहुँच</span>
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              सहभागी प्रमाणपत्र प्रमाणित वा रद्द गर्नुहोस् तथा परीक्षा नतिजा CSV मा डाउनलोड गर्नुहोस्।
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>ताजा पार्नुहोस्</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredAttempts.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>CSV निर्यात</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]">
            <p className="text-xs font-semibold text-[#64748B]">कुल परीक्षा प्रयास</p>
            <p className="text-2xl font-bold text-[#172033] tabular-nums mt-1">
              {attempts.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
            <p className="text-xs font-semibold text-[#15803D]">उत्तीर्ण प्रयास (≥६०%)</p>
            <p className="text-2xl font-bold text-[#17203D] tabular-nums mt-1">
              {attempts.filter((a) => a.passed).length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
            <p className="text-xs font-semibold text-[#2563EB]">मान्य प्रमाणपत्र</p>
            <p className="text-2xl font-bold text-[#172033] tabular-nums mt-1">
              {certificates.filter((c) => c.status === 'valid').length}
            </p>
          </div>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="नाम, Certificate ID वा फोन नम्बरबाट खोज्नुहोस्..."
            className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs sm:text-sm text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] p-3.5 rounded-xl">
            {error}
          </p>
        )}

        {loading ? (
          <p className="py-8 text-center text-sm text-[#64748B]">अभिलेख लोड हुँदैछ...</p>
        ) : filteredCerts.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#64748B] rounded-xl border border-dashed border-[#CBD5E1]">
            कुनै प्रमाणपत्र अभिलेख भेटिएन।
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E5EAF2]">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#F7F9FC] border-b border-[#E5EAF2] text-[#475569] font-semibold">
                  <th className="p-3">सहभागी</th>
                  <th className="p-3">फोन नं</th>
                  <th className="p-3">तह</th>
                  <th className="p-3">Certificate ID</th>
                  <th className="p-3">स्थिति / कार्य</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {filteredCerts.map((cert) => {
                  const lvlInfo = getCertificateLevelDisplayInfo(cert.certificateLevel);
                  return (
                    <tr key={cert.certificateId} className="hover:bg-[#F7F9FC]/70">
                      <td className="p-3 font-medium text-[#172033]">{cert.learnerName}</td>
                      <td className="p-3 font-mono text-xs text-[#64748B] tabular-nums">
                        {cert.phoneNumber || '—'}
                      </td>
                      <td className="p-3 text-xs font-semibold text-[#2563EB]">
                        {lvlInfo.badgeText}
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => onOpenVerify(cert.certificateId)}
                          className="font-mono text-xs text-[#2563EB] underline cursor-pointer"
                        >
                          {cert.certificateId}
                        </button>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                              cert.status === 'valid'
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {cert.status === 'valid' ? 'मान्य' : 'रद्द'}
                          </span>
                          <button
                            type="button"
                            disabled={busyCertId === cert.certificateId}
                            onClick={() => void handleToggleStatus(cert)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E5EAF2] bg-white hover:bg-[#F7F9FC] text-xs font-semibold text-[#172033] cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            {cert.status === 'valid' ? 'रद्द गर्नुहोस्' : 'पुनः मान्य'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Staff Admin Access Reference */}
      <div className="rounded-2xl bg-[#F7F9FC] border border-[#E5EAF2] p-5 space-y-2">
        <h3 className="font-display text-sm font-bold text-[#172033] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
          <span>प्रशासकीय पहुँच विवरण (Admin Access)</span>
        </h3>
        <p className="text-xs text-[#475569] leading-relaxed">
          तपाईँ हाल प्रमाणित प्रशासक खाता (<strong className="text-[#172033]">{adminEmail || adminUid}</strong>) बाट लगइन हुनुहुन्छ।
          थप प्रशिक्षक थप्न Firebase Console मा <code className="text-xs">/admins/{'<user_uid>'}</code> डकुमेन्ट सिर्जना गर्न सकिन्छ।
        </p>
        <p className="text-xs font-mono text-[#64748B]">तपाईँको UID: {adminUid}</p>
      </div>
    </div>
  );
}
