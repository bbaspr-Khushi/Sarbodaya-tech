import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Download, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import {
  adminSetCertificateStatus,
  loadAdminWorkshopOverview,
  MasterExamAttemptRecord,
  WorkshopCertificateRecord,
} from '../../lib/exam/workshopFirestore';
import { getCertificateLevelDisplayInfo } from '../../lib/exam/masterExamEngine';
import {
  AdminCertificateTypeFilter,
  buildAdminCertificatesCsv,
  computeCertificateMetricsByType,
  filterAdminCertificates,
  getAdminCertificateTypeMeta,
} from '../../lib/exam/adminCertificateUtils';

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
  const [typeFilter, setTypeFilter] = useState<AdminCertificateTypeFilter>('all');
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

  const certMetrics = useMemo(
    () => computeCertificateMetricsByType(certificates),
    [certificates]
  );

  const filteredCerts = useMemo(
    () => filterAdminCertificates(certificates, { search, typeFilter }),
    [certificates, search, typeFilter]
  );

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
    const csvContent = buildAdminCertificatesCsv(filteredCerts);
    const blob = new Blob([csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-sikau-certificates-${typeFilter}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Consolidated Certificate Systems Notice */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-4 sm:p-5 flex items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB] shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#0D1B3E]">
              एकीकृत २-प्रणाली प्रमाणपत्र संरचना (Unified 2-Architecture Certificate System)
            </p>
            <p className="text-xs text-[#64748B] mt-0.5">
              प्रमाणपत्र ढाँचा तथा संस्थागत सेटिङहरू अब <strong>Regular LMS Certificate</strong> र <strong>Institutional Certificates</strong> ट्याबहरूबाट मात्र आधिकारिक रूपमा व्यवस्थापन हुन्छन्। यहाँ मास्टर परीक्षा अभिलेख र इतिहास सुरक्षित छ।
            </p>
          </div>
        </div>
      </div>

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
              disabled={filteredCerts.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>CSV निर्यात (Certificates)</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics (Separated by Certificate Type) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]">
            <p className="text-xs font-semibold text-[#64748B]">कुल परीक्षा प्रयास</p>
            <p className="text-2xl font-bold text-[#172033] tabular-nums mt-1">
              {attempts.length}
            </p>
            <p className="text-[11px] text-[#15803D] font-medium mt-1">
              उत्तीर्ण (≥६०%): {attempts.filter((a) => a.passed).length} ({filteredAttempts.length} filtered)
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#0D1B3E]/5 border border-[#0D1B3E]/20">
            <p className="text-xs font-semibold text-[#0D1B3E]">Regular LMS (AISIKAU_LMS)</p>
            <p className="text-2xl font-bold text-[#0D1B3E] tabular-nums mt-1">
              {certMetrics.regular.total}
            </p>
            <p className="text-[11px] text-[#334155] mt-1 tabular-nums">
              मान्य: <strong className="text-[#15803D]">{certMetrics.regular.valid}</strong> · रद्द:{' '}
              <strong className="text-[#B91C1C]">{certMetrics.regular.revoked}</strong>
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
            <p className="text-xs font-semibold text-[#1E3A8A]">Ward Official (ward_official)</p>
            <p className="text-2xl font-bold text-[#1E3A8A] tabular-nums mt-1">
              {certMetrics.ward.total}
            </p>
            <p className="text-[11px] text-[#334155] mt-1 tabular-nums">
              मान्य: <strong className="text-[#15803D]">{certMetrics.ward.valid}</strong> · रद्द:{' '}
              <strong className="text-[#B91C1C]">{certMetrics.ward.revoked}</strong>
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
            <p className="text-xs font-semibold text-[#15803D]">कुल प्रमाणपत्र (All Types)</p>
            <p className="text-2xl font-bold text-[#172033] tabular-nums mt-1">
              {certMetrics.total}
            </p>
            <p className="text-[11px] text-[#334155] mt-1 tabular-nums">
              मान्य: <strong className="text-[#15803D]">{certMetrics.valid}</strong> · रद्द:{' '}
              <strong className="text-[#B91C1C]">{certMetrics.revoked}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="नाम, Certificate ID, फोन नम्बर वा प्रकार (AISIKAU_LMS / ward_official) खोज्नुहोस्..."
              className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </div>
          <select
            aria-label="Filter certificates by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as AdminCertificateTypeFilter)}
            className="min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-[#E5EAF2] text-[#172033]"
          >
            <option value="all">सबै प्रकार (All Types)</option>
            <option value="AISIKAU_LMS">Regular LMS (AISIKAU_LMS)</option>
            <option value="ward_official">Ward Official (ward_official)</option>
          </select>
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
                  <th className="p-3">प्रमाणपत्र प्रकार (Type)</th>
                  <th className="p-3">तह</th>
                  <th className="p-3">Certificate ID</th>
                  <th className="p-3">स्थिति / कार्य</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {filteredCerts.map((cert) => {
                  const lvlInfo = getCertificateLevelDisplayInfo(cert.certificateLevel);
                  const typeMeta = getAdminCertificateTypeMeta(
                    cert.certificateType,
                    cert.rawCertificateType
                  );
                  return (
                    <tr key={cert.certificateId} className="hover:bg-[#F7F9FC]/70">
                      <td className="p-3 font-medium text-[#172033]">{cert.learnerName}</td>
                      <td className="p-3 font-mono text-xs text-[#64748B] tabular-nums">
                        {cert.phoneNumber || '—'}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                            typeMeta.normalizedType === 'AISIKAU_LMS'
                              ? 'bg-[#0D1B3E] text-[#FDE68A]'
                              : 'bg-[#DBEAFE] text-[#1E3A8A]'
                          }`}
                        >
                          {typeMeta.normalizedType}
                        </span>
                        {typeMeta.isLegacyAlias && (
                          <span className="block text-[10px] font-mono text-[#64748B] mt-0.5">
                            legacy: lms_regular
                          </span>
                        )}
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
