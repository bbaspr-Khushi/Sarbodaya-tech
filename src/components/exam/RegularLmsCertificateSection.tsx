import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  Loader2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { LevelId } from '../../data/platformContent';
import { useLanguage } from '../../contexts/LanguageContext';
import { SiteSettingsAvailabilityStatus } from '../../lib/exam/certificateEligibility';
import {
  evaluateRegularCertificateDownload,
  RegularCertificateEligibilityResult,
} from '../../lib/exam/regularCertificateEligibility';
import {
  exportRegularCertificateAsPdf,
  exportRegularCertificateAsPng,
  safePrintRegularCertificate,
} from '../../lib/exam/regularCertificateExporter';
import {
  getBestAttemptForLevel,
  getCertificateLevelDisplayInfo,
  normalizeAndValidateNepalPhone,
} from '../../lib/exam/masterExamEngine';
import {
  buildCertificateVerificationUrl,
  issueRegularLmsCertificate,
  MasterExamAttemptRecord,
  WorkshopCertificateRecord,
} from '../../lib/exam/workshopFirestore';
import { CmsSiteSettings } from '../../lib/cms/cmsTypes';
import {
  DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
  RegularLmsSignatureSettings,
} from '../../lib/exam/regularSignatureConfig';
import { loadRegularSignatureConfig } from '../../lib/exam/regularSignatureFirestore';
import {
  DEFAULT_REGULAR_TEMPLATE_BRANDING,
  getRegularStaticAssetConfig,
  REGULAR_STATIC_ASSET_EVENT,
  ResolvedRegularTemplateConfig,
  resolveRegularTemplateConfig,
} from '../../lib/exam/staticCertificateAssets';
import { mapRegularIssuanceError } from '../../lib/exam/regularIssuanceErrors';
import { RegularLmsCertificateCard } from './RegularLmsCertificateCard';

interface RegularLmsCertificateSectionProps {
  userUid: string;
  isVerifiedUser: boolean;
  confirmedName: string;
  phoneInput: string;
  fallbackLearnerName?: string;
  attempts: MasterExamAttemptRecord[];
  regularCertificates: WorkshopCertificateRecord[];
  cloudSyncedCertificateIds: Set<string>;
  siteSettings: CmsSiteSettings;
  siteSettingsStatus: SiteSettingsAvailabilityStatus;
  isWardCertificateVisible?: boolean;
  onCertificateIssued: (cert: WorkshopCertificateRecord) => void;
  onOpenVerify: (certificateId?: string) => void;
}

const LEVELS: LevelId[] = ['basic', 'intermediate', 'advanced'];

export function RegularLmsCertificateSection({
  userUid,
  isVerifiedUser,
  confirmedName,
  phoneInput,
  fallbackLearnerName,
  attempts,
  regularCertificates,
  cloudSyncedCertificateIds,
  siteSettings,
  siteSettingsStatus,
  isWardCertificateVisible = false,
  onCertificateIssued,
  onOpenVerify,
}: RegularLmsCertificateSectionProps) {
  const { isEnglish } = useLanguage();
  const [selectedLevel, setSelectedLevel] = useState<LevelId>('basic');
  const [issuing, setIssuing] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<'png' | 'pdf' | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [signatureConfig, setSignatureConfig] = useState<RegularLmsSignatureSettings>(
    DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS
  );
  const [templateConfig, setTemplateConfig] = useState<ResolvedRegularTemplateConfig>(
    DEFAULT_REGULAR_TEMPLATE_BRANDING
  );

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void loadRegularSignatureConfig().then((cfg) => {
        if (active) setSignatureConfig(cfg);
      });
      const localAssets = getRegularStaticAssetConfig();
      if (active) {
        setTemplateConfig(resolveRegularTemplateConfig(localAssets));
      }
    };
    refresh();
    window.addEventListener(REGULAR_STATIC_ASSET_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      active = false;
      window.removeEventListener(REGULAR_STATIC_ASSET_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const regularByLevel = useMemo(() => {
    const map: Partial<Record<LevelId, WorkshopCertificateRecord>> = {};
    for (const lvl of LEVELS) {
      map[lvl] =
        regularCertificates.find((c) => c.certificateLevel === lvl && c.status === 'valid') ??
        regularCertificates.find((c) => c.certificateLevel === lvl);
    }
    return map;
  }, [regularCertificates]);

  const passingAttemptByLevel = useMemo(() => {
    const map: Partial<Record<LevelId, MasterExamAttemptRecord>> = {};
    for (const lvl of LEVELS) {
      const best = getBestAttemptForLevel(attempts, lvl);
      if (best && best.passed) {
        map[lvl] = best;
      }
    }
    return map;
  }, [attempts]);

  const availableLevels = useMemo(
    () => LEVELS.filter((lvl) => Boolean(passingAttemptByLevel[lvl] || regularByLevel[lvl])),
    [passingAttemptByLevel, regularByLevel]
  );

  // Pick the highest earned/passed level automatically if current selection isn't available
  useEffect(() => {
    if (availableLevels.length === 0) return;
    if (!availableLevels.includes(selectedLevel)) {
      setSelectedLevel(availableLevels[availableLevels.length - 1]);
    }
  }, [availableLevels, selectedLevel]);

  const activeCert = regularByLevel[selectedLevel] ?? null;
  const activePassingAttempt = passingAttemptByLevel[selectedLevel] ?? null;

  const isRegularToggleEnabled =
    siteSettingsStatus === 'unavailable' || siteSettingsStatus === 'loading'
      ? false
      : siteSettingsStatus === 'loaded'
        ? siteSettings.regularCertificateEnabled !== false
        : true;

  const getEligibility = useCallback(
    (cert?: WorkshopCertificateRecord | null): RegularCertificateEligibilityResult => {
      const isIssued = Boolean(cert && cloudSyncedCertificateIds.has(cert.certificateId));
      // Previously issued valid Regular LMS certificates remain downloadable & verifiable
      // even when new issuance is turned OFF by the administrator.
      return evaluateRegularCertificateDownload({
        isVerifiedUser,
        isIssued,
        certificate: cert ?? null,
      });
    },
    [isVerifiedUser, cloudSyncedCertificateIds]
  );

  const activeEligibility = useMemo(
    () => getEligibility(activeCert),
    [getEligibility, activeCert]
  );

  const handleIssueRegular = async () => {
    if (!isVerifiedUser) return;
    if (!isRegularToggleEnabled) {
      setNotice({
        type: 'error',
        text: isEnglish
          ? 'The Ai Sikau Regular LMS Certificate is currently turned OFF by the administrator.'
          : 'प्रशासकद्वारा Ai Sikau नियमित LMS प्रमाणपत्र हाल बन्द (OFF) गरिएको छ।',
      });
      return;
    }
    if (!activePassingAttempt) {
      setNotice({
        type: 'error',
        text: isEnglish
          ? 'Please pass the LMS assessment (≥60%) for this level first.'
          : 'कृपया पहिले यस तहको LMS मूल्याङ्कन (≥६०%) उत्तीर्ण गर्नुहोस्।',
      });
      return;
    }

    const nameCandidate = (
      confirmedName.trim() ||
      activePassingAttempt.learnerName ||
      fallbackLearnerName ||
      ''
    ).trim();
    if (nameCandidate.length < 2) {
      setNotice({
        type: 'error',
        text: isEnglish
          ? 'Please enter and save your full name above before issuing your certificate.'
          : 'प्रमाणपत्र जारी गर्नुअघि माथि आफ्नो पूरा नाम प्रविष्ट गरी सुरक्षित गर्नुहोस्।',
      });
      return;
    }

    const phoneCandidate =
      phoneInput.trim() || regularCertificates.find((c) => c.phoneNumber)?.phoneNumber || '';
    const phoneCheck = normalizeAndValidateNepalPhone(phoneCandidate);
    if (!phoneCheck.valid) {
      setNotice({
        type: 'error',
        text: isEnglish
          ? 'Please enter and save a valid Nepal mobile number above before issuing your certificate.'
          : 'प्रमाणपत्र जारी गर्नुअघि माथि मान्य नेपाल मोबाइल नम्बर प्रविष्ट गरी सुरक्षित गर्नुहोस्।',
      });
      return;
    }

    setIssuing(true);
    setNotice(null);
    try {
      const res = await issueRegularLmsCertificate({
        uid: userUid,
        attempt: activePassingAttempt,
        learnerName: nameCandidate,
        phoneNumber: phoneCheck.normalized,
        existingRegularCertificates: regularCertificates,
        regularCertificateEnabled: isRegularToggleEnabled,
        availabilityStatus: siteSettingsStatus,
      });
      onCertificateIssued(res.certificate);
      setNotice({
        type: 'success',
        text: isEnglish
          ? `Regular LMS Certificate (${res.certificate.certificateId}) is ready with live QR verification!`
          : `Ai Sikau नियमित LMS प्रमाणपत्र (${res.certificate.certificateId}) QR प्रमाणीकरण सहित तयार भयो!`,
      });
    } catch (err) {
      const mapped = mapRegularIssuanceError(err);
      setNotice({
        type: 'error',
        text: isEnglish ? mapped.messageEn : mapped.messageNe,
      });
    } finally {
      setIssuing(false);
    }
  };

  const handleDownloadPng = async (cert: WorkshopCertificateRecord) => {
    const eligibility = getEligibility(cert);
    if (!eligibility.allowed) {
      setNotice({ type: 'error', text: isEnglish ? eligibility.reasonEn : eligibility.reasonNe });
      return;
    }
    setDownloadingFormat('png');
    setNotice(null);
    try {
      const ok = await exportRegularCertificateAsPng(
        cert,
        undefined,
        eligibility,
        signatureConfig,
        undefined,
        templateConfig
      );
      setNotice(
        ok
          ? {
              type: 'success',
              text: isEnglish
                ? 'Regular LMS Certificate PNG downloaded!'
                : 'नियमित LMS प्रमाणपत्र PNG डाउनलोड भयो!',
            }
          : {
              type: 'error',
              text: isEnglish
                ? 'Could not export PNG. Please try again.'
                : 'PNG डाउनलोड गर्न समस्या भयो। कृपया पुनः प्रयास गर्नुहोस्।',
            }
      );
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleDownloadPdf = async (cert: WorkshopCertificateRecord) => {
    const eligibility = getEligibility(cert);
    if (!eligibility.allowed) {
      setNotice({ type: 'error', text: isEnglish ? eligibility.reasonEn : eligibility.reasonNe });
      return;
    }
    setDownloadingFormat('pdf');
    setNotice(null);
    try {
      const ok = await exportRegularCertificateAsPdf(
        cert,
        undefined,
        eligibility,
        signatureConfig,
        undefined,
        templateConfig
      );
      setNotice(
        ok
          ? {
              type: 'success',
              text: isEnglish
                ? 'Regular LMS Certificate A4 PDF downloaded!'
                : 'नियमित LMS प्रमाणपत्र A4 PDF डाउनलोड भयो!',
            }
          : {
              type: 'error',
              text: isEnglish
                ? 'Could not export PDF. Please try again.'
                : 'PDF तयार गर्न समस्या भयो। कृपया पुनः प्रयास गर्नुहोस्।',
            }
      );
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handlePrint = (cert: WorkshopCertificateRecord) => {
    const eligibility = getEligibility(cert);
    if (!eligibility.allowed) {
      setNotice({ type: 'error', text: isEnglish ? eligibility.reasonEn : eligibility.reasonNe });
      return;
    }
    const res = safePrintRegularCertificate(eligibility);
    if (res.blocked) {
      setNotice({
        type: 'error',
        text: res.reason || (isEnglish ? eligibility.reasonEn : eligibility.reasonNe),
      });
      return;
    }
    if (res.fallbackNeeded) {
      void handleDownloadPng(cert);
    }
  };

  const handleCopyVerifyLink = async (certificateId: string) => {
    const url = buildCertificateVerificationUrl(certificateId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(certificateId);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      // Ignore clipboard failures in restricted browsers
    }
  };

  const activeMeta = getCertificateLevelDisplayInfo(selectedLevel);
  const isBusy = issuing || downloadingFormat !== null;

  // Hide the entire Regular LMS issuance interface when turned OFF and learner has no existing record
  if (!isRegularToggleEnabled && regularCertificates.length === 0) {
    return null;
  }

  return (
    <section
      id="regular-lms-certificate-section"
      className="bg-white rounded-2xl border border-[#CBD5E1] p-6 sm:p-8 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5EAF2] print:hidden">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0D1B3E] flex items-center justify-center text-[#FDE68A] shrink-0">
            <Award className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0D1B3E]">
              Ai Sikau Regular LMS Certificate
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              {isWardCertificateVisible
                ? isEnglish
                  ? 'Official Sarbodaya Tech – Ai Sikau completion credential with dynamic QR verification. Independent of the Offline Workshop schedule and Ward Official Certificate.'
                  : 'Sarbodaya Tech – Ai Sikau को गतिशील QR प्रमाणीकरण सहितको नियमित LMS प्रमाणपत्र। यो अफलाइन कार्यशाला वा वडा आधिकारिक प्रमाणपत्रबाट पूर्ण रूपमा स्वतन्त्र छ।'
                : isEnglish
                  ? 'Official Sarbodaya Tech – Ai Sikau completion credential with dynamic QR verification. Independent of the Offline Workshop schedule.'
                  : 'Sarbodaya Tech – Ai Sikau को गतिशील QR प्रमाणीकरण सहितको नियमित LMS प्रमाणपत्र। यो अफलाइन कार्यशाला तालिकाबाट पूर्ण रूपमा स्वतन्त्र छ।'}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
            isRegularToggleEnabled
              ? 'bg-[#DCFCE7] text-[#15803D]'
              : 'bg-[#FEF3C7] text-[#92400E]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {isRegularToggleEnabled
              ? isEnglish
                ? 'Active'
                : 'सक्रिय (ON)'
              : isEnglish
                ? 'Disabled by Admin'
                : 'प्रशासकद्वारा बन्द (OFF)'}
          </span>
        </span>
      </div>

      {!isRegularToggleEnabled && (
        <div className="p-4 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-xs sm:text-sm font-medium flex items-start gap-2.5 print:hidden">
          <AlertTriangle className="w-5 h-5 shrink-0 text-[#D97706]" aria-hidden="true" />
          <p>
            {isWardCertificateVisible
              ? isEnglish
                ? 'New Ai Sikau Regular LMS Certificate issuance is currently turned OFF by the administrator. Previously issued certificates remain downloadable and verifiable. Existing Ward Official Certificate settings are unaffected.'
                : 'प्रशासकद्वारा नयाँ Ai Sikau नियमित LMS प्रमाणपत्र जारी हाल बन्द (OFF) गरिएको छ। पहिले जारी भएका प्रमाणपत्रहरू यथावत डाउनलोड र प्रमाणीकरण गर्न सकिन्छ। वडा आधिकारिक प्रमाणपत्रका सेटिङहरू यथावत छन्।'
              : isEnglish
                ? 'New Ai Sikau Regular LMS Certificate issuance is currently turned OFF by the administrator. Previously issued certificates remain downloadable and verifiable.'
                : 'प्रशासकद्वारा नयाँ Ai Sikau नियमित LMS प्रमाणपत्र जारी हाल बन्द (OFF) गरिएको छ। पहिले जारी भएका प्रमाणपत्रहरू यथावत डाउनलोड र प्रमाणीकरण गर्न सकिन्छ।'}
          </p>
        </div>
      )}

      {availableLevels.length === 0 ? (
        <div className="space-y-4">
          <div className="p-5 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-xs sm:text-sm text-[#475569] print:hidden">
            {isEnglish
              ? 'Pass any LMS assessment level (≥60%) above to issue and download your Ai Sikau Regular LMS Certificate with dynamic QR verification. Sample preview shown below:'
              : 'माथिको कुनै पनि LMS मूल्याङ्कन (≥६०%) उत्तीर्ण गरेपछि QR प्रमाणीकरण सहितको नियमित Ai Sikau LMS प्रमाणपत्र तुरुन्त जारी र डाउनलोड गर्न सक्नुहुन्छ। नमुना (Sample) प्रिभ्यू तल हेर्नुहोस्:'}
          </div>
          <RegularLmsCertificateCard
            id="regular-certificate-sample-preview"
            certificate={{
              certificateId: 'ALRB-SAMPLE-PREVIEW',
              learnerName: confirmedName.trim() || fallbackLearnerName?.trim() || 'Sample Learner',
              certificateLevel: 'basic',
              certificateType: 'AISIKAU_LMS',
            }}
            signatureConfig={signatureConfig}
            templateConfig={templateConfig}
            isSamplePreview={true}
          />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Level Selector */}
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {availableLevels.map((lvl) => {
              const lvlMeta = getCertificateLevelDisplayInfo(lvl);
              const isSelected = lvl === selectedLevel;
              const certForLvl = regularByLevel[lvl];
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setSelectedLevel(lvl);
                    setNotice(null);
                  }}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
                      : 'bg-[#F8FAFC] text-[#172033] border-[#CBD5E1] hover:bg-[#EFF6FF]'
                  }`}
                >
                  {lvlMeta.englishLabel.split(' ')[0]}
                  {certForLvl?.status === 'valid' ? ' ✓' : certForLvl?.status === 'revoked' ? ' (Revoked)' : ''}
                </button>
              );
            })}
          </div>

          {notice && (
            <div
              role={notice.type === 'error' ? 'alert' : 'status'}
              className={`p-3.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-2 print:hidden ${
                notice.type === 'error'
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  : 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
              }`}
            >
              {notice.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{notice.text}</span>
            </div>
          )}

          {!activeCert ? (
            isRegularToggleEnabled ? (
              <div className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] flex flex-wrap items-center justify-between gap-4 print:hidden">
                <div className="space-y-1">
                  <h3 className="font-bold text-[#0D1B3E] text-base">
                    {activeMeta.englishLabel} — {isEnglish ? 'Eligible for Regular LMS Certificate' : 'नियमित LMS प्रमाणपत्रका लागि योग्य'}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    {isEnglish
                      ? 'Issue your official Ai Sikau certificate with a unique Certificate ID and dynamic verification QR code.'
                      : 'अद्वितीय Certificate ID र गतिशील QR प्रमाणीकरण सहित आफ्नो नियमित Ai Sikau प्रमाणपत्र जारी गर्नुहोस्।'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleIssueRegular()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {issuing ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Award className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
                  )}
                  <span>
                    {issuing
                      ? isEnglish
                        ? 'Issuing...'
                        : 'जारी हुँदैछ...'
                      : isEnglish
                        ? 'Issue Regular LMS Certificate'
                        : 'नियमित LMS प्रमाणपत्र जारी गर्नुहोस्'}
                  </span>
                </button>
              </div>
            ) : null
          ) : (
            <div className="space-y-4">
              <div
                className={`p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 print:hidden ${
                  activeEligibility.allowed
                    ? 'bg-[#F0FDF4] border-[#15803D]/30'
                    : 'bg-[#FEF3C7]/60 border-[#F59E0B]/40'
                }`}
              >
                <div>
                  <span
                    className={`inline-block text-xs font-bold px-3 py-1 rounded-full ${
                      activeEligibility.allowed
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : activeCert.status === 'revoked'
                          ? 'bg-[#FEE2E2] text-[#B91C1C]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    Ai Sikau Regular LMS · {activeCert.certificateId} ·{' '}
                    {activeCert.status === 'revoked'
                      ? 'रद्द (Revoked)'
                      : activeEligibility.allowed
                        ? 'मान्य (Valid)'
                        : isEnglish
                          ? 'Export Disabled'
                          : 'निर्यात बन्द'}
                  </span>
                  <h3 className="font-bold text-[#172033] text-base mt-1">
                    {activeMeta.englishLabel}
                  </h3>
                  {!activeEligibility.allowed && (
                    <p className="text-xs text-[#92400E] mt-1">
                      {isEnglish ? activeEligibility.reasonEn : activeEligibility.reasonNe}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyVerifyLink(activeCert.certificateId)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl cursor-pointer"
                  >
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {copiedId === activeCert.certificateId
                        ? isEnglish
                          ? 'Link Copied!'
                          : 'लिङ्क कपी भयो!'
                        : isEnglish
                          ? 'Copy Verify Link'
                          : 'प्रमाणीकरण लिङ्क कपी'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenVerify(activeCert.certificateId)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#2563EB] bg-white hover:bg-[#EFF6FF] border border-[#2563EB]/40 rounded-xl cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>{isEnglish ? 'Verify Online' : 'अनलाइन जाँच'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || !activeEligibility.allowed}
                    onClick={() => void handleDownloadPdf(activeCert)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {downloadingFormat === 'pdf' ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <FileDown className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{downloadingFormat === 'pdf' ? 'PDF...' : 'Download PDF'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || !activeEligibility.allowed}
                    onClick={() => void handleDownloadPng(activeCert)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {downloadingFormat === 'png' ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{downloadingFormat === 'png' ? 'PNG...' : 'Download PNG'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || !activeEligibility.allowed}
                    onClick={() => handlePrint(activeCert)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>{isEnglish ? 'Print A4' : 'प्रिन्ट (A4)'}</span>
                  </button>
                </div>
              </div>

              <RegularLmsCertificateCard
                id="printable-regular-certificate"
                certificate={activeCert}
                signatureConfig={signatureConfig}
                templateConfig={templateConfig}
                isSamplePreview={!activeEligibility.allowed}
                verificationUrl={buildCertificateVerificationUrl(activeCert.certificateId)}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
