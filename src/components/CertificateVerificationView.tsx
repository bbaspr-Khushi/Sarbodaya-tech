import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  lookupPublicCertificate,
  PublicCertificateLookupResult,
} from '../lib/exam/workshopFirestore';
import { getCertificateLevelDisplayInfo } from '../lib/exam/masterExamEngine';
import { useLanguage } from '../contexts/LanguageContext';

interface CertificateVerificationViewProps {
  initialCertificateId?: string;
  onBackToHome: () => void;
  onOpenWorkshop: () => void;
}

export function CertificateVerificationView({
  initialCertificateId = '',
  onBackToHome,
  onOpenWorkshop,
}: CertificateVerificationViewProps) {
  const { t, isEnglish } = useLanguage();
  const [inputId, setInputId] = useState(initialCertificateId);
  const [searchedId, setSearchedId] = useState(initialCertificateId.trim());
  const [loading, setLoading] = useState(Boolean(initialCertificateId.trim()));
  const [result, setResult] = useState<PublicCertificateLookupResult | null>(null);

  const runLookup = useCallback(async (idToCheck: string) => {
    const trimmed = idToCheck.trim();
    setSearchedId(trimmed);
    if (!trimmed) {
      setResult(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await lookupPublicCertificate(trimmed);
    setResult(res);
    setLoading(false);
  }, []);

  useEffect(() => {
    setInputId(initialCertificateId);
    if (initialCertificateId.trim()) {
      void runLookup(initialCertificateId);
    } else {
      setSearchedId('');
      setResult(null);
      setLoading(false);
    }
  }, [initialCertificateId, runLookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputId.trim();
    if (typeof window !== 'undefined' && cleaned) {
      const nextHash = `#verify/${encodeURIComponent(cleaned)}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    }
    void runLookup(cleaned);
  };

  return (
    <div className="bg-[#F7F9FC] py-5 sm:py-10 px-4 sm:px-6 lg:px-8 text-[#172033]">
      <div className="max-w-3xl mx-auto space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>{t('nav.home')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenWorkshop}
            className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#2563EB] bg-white hover:bg-[#EFF6FF] border border-[#2563EB]/25 rounded-xl cursor-pointer transition-colors"
          >
            <Award className="w-4 h-4" aria-hidden="true" />
            <span>{t('nav.certificatePortal')}</span>
          </button>
        </div>

        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E5EAF2] p-4 sm:p-8 shadow-sm space-y-5 sm:space-y-6">
          <div className="flex items-start gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-[#E5EAF2]">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0EA5E9] text-white flex items-center justify-center shrink-0 shadow-xs">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#2563EB] mb-0.5">
                Sarbodaya Tech – Ai Sikau
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#172033]">
                {t('verify.heading')}
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] mt-1.5 leading-relaxed">
                {t('verify.desc')}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <label htmlFor="verify-cert-id" className="sr-only">
              {t('verify.inputLabel')}
            </label>
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3.5"
                aria-hidden="true"
              />
              <input
                id="verify-cert-id"
                type="text"
                value={inputId}
                onChange={(e) => setInputId(e.target.value)}
                placeholder={t('verify.placeholder')}
                className="w-full min-h-[44px] pl-10 pr-4 py-3 text-base sm:text-sm rounded-xl border border-[#CBD5E1] focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] focus:outline-none bg-[#F7F9FC] focus:bg-white font-mono tabular-nums"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-xs"
            >
              {loading ? t('verify.checking') : t('verify.button')}
            </button>
          </form>

          {loading && (
            <div className="p-6 rounded-2xl bg-[#F7F9FC] border border-[#E5EAF2] text-center text-sm text-[#475569]">
              {t('verify.checkingDb')}
            </div>
          )}

          {!loading && result && result.found && (
            <div
              className={`p-6 rounded-2xl border space-y-4 ${
                result.certificate.status === 'valid'
                  ? 'bg-[#F0FDF4] border-[#86EFAC]'
                  : 'bg-[#FEF2F2] border-[#FECACA]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {result.certificate.status === 'valid' ? (
                    <CheckCircle2 className="w-6 h-6 text-[#15803D]" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="w-6 h-6 text-[#B91C1C]" aria-hidden="true" />
                  )}
                  <span
                    className={`font-display text-lg font-bold ${
                      result.certificate.status === 'valid'
                        ? 'text-[#15803D]'
                        : 'text-[#B91C1C]'
                    }`}
                  >
                    {result.certificate.status === 'valid'
                      ? t('verify.validBanner')
                      : t('verify.revokedBanner')}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-[#172033] tabular-nums break-all">
                  {result.certificate.certificateId}
                </span>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white rounded-xl p-4 border border-[#E5EAF2] text-sm">
                <div>
                  <dt className="text-xs text-[#64748B]">{t('verify.holderLabel')}</dt>
                  <dd className="font-bold text-[#172033] mt-0.5">
                    {result.certificate.learnerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">{t('verify.levelLabel')}</dt>
                  <dd className="font-bold text-[#2563EB] mt-0.5">
                    {isEnglish
                      ? getCertificateLevelDisplayInfo(result.certificate.certificateLevel).englishLabel
                      : getCertificateLevelDisplayInfo(result.certificate.certificateLevel).nepaliLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">{t('verify.idLabel')}</dt>
                  <dd className="font-mono font-semibold text-[#172033] mt-0.5 tabular-nums break-all">
                    {result.certificate.certificateId}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">{t('verify.issuedLabel')}</dt>
                  <dd className="font-medium text-[#172033] mt-0.5 tabular-nums">
                    {result.certificate.issuedDateLabel}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#64748B]">{t('verify.typeLabel')}</dt>
                  <dd className="mt-0.5 font-bold text-[#0D1B3E]">
                    {result.certificate.certificateType === 'AISIKAU_LMS'
                      ? t('verify.typeRegularLms')
                      : t('verify.typeWardOfficial')}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#64748B]">{t('verify.statusLabel')}</dt>
                  <dd className="font-semibold text-[#172033] mt-0.5">
                    {result.certificate.status === 'valid'
                      ? t('verify.statusValid')
                      : t('verify.statusRevoked')}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {!loading && result && !result.found && (
            <div className="p-6 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-3">
              <div className="flex items-center gap-2 text-[#B45309] font-bold">
                {result.reason === 'rules_unavailable' ? (
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-5 h-5" aria-hidden="true" />
                )}
                <span>
                  {result.reason === 'invalid_id'
                    ? t('verify.errInvalidFormatTitle')
                    : result.reason === 'rules_unavailable'
                      ? t('verify.errRulesTitle')
                      : t('verify.errNotFoundTitle')}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#92400E] leading-relaxed">
                {result.reason === 'invalid_id'
                  ? t('verify.errInvalidFormatBody')
                  : result.reason === 'rules_unavailable'
                    ? t('verify.errRulesBody')
                    : t('verify.errNotFoundBody', { id: searchedId })}
              </p>
              {result.reason === 'not_found' && (
                <div>
                  <button
                    type="button"
                    onClick={onOpenWorkshop}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#92400E] bg-white hover:bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-xl cursor-pointer transition-colors"
                  >
                    <Award className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                    <span>{t('verify.checkPortalBtn')}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
