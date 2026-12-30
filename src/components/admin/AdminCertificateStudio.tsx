import { useEffect, useMemo, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  AlertTriangle,
  Building,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileCheck2,
  FolderOpen,
  Image as ImageIcon,
  PenTool,
  RotateCcw,
  ShieldAlert,
  Stamp,
} from 'lucide-react';
import { LevelId } from '../../data/platformContent';
import {
  CertificateTemplateConfig,
  DEFAULT_CERTIFICATE_TEMPLATE_CONFIG,
  getCertificateTemplateConfig,
  resetCertificateTemplateConfig,
  saveCertificateTemplateConfig,
  validateCertificateTemplateAssets,
} from '../../lib/exam/certificateConfig';
import { CertificateDisplayData } from '../../lib/exam/certificateExporter';
import { RegularCertificateDisplayData } from '../../lib/exam/regularCertificateExporter';
import {
  DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
  RegularLmsSignatureSettings,
} from '../../lib/exam/regularSignatureConfig';
import { validateStaticCertificateAssetPath } from '../../lib/exam/staticCertificateAssets';
import { MunicipalCertificateCard } from '../exam/MunicipalCertificateCard';
import { RegularLmsCertificateCard } from '../exam/RegularLmsCertificateCard';
import { AdminRegularSignatureSection } from './AdminRegularSignatureSection';

const PREVIEW_SAMPLE_IDS: Record<LevelId, string> = {
  basic: 'ASB-SAMPLE-2026',
  intermediate: 'ASI-SAMPLE-2026',
  advanced: 'ASW-SAMPLE-2026',
};

const REGULAR_PREVIEW_SAMPLE_IDS: Record<LevelId, string> = {
  basic: 'ALRB-SAMPLE-PREVIEW',
  intermediate: 'ALRI-SAMPLE-PREVIEW',
  advanced: 'ALRA-SAMPLE-PREVIEW',
};

const PREVIEW_LEVEL_OPTIONS: Array<{ id: LevelId; label: string }> = [
  { id: 'basic', label: 'Basic (आधारभूत)' },
  { id: 'intermediate', label: 'Intermediate (मध्यम)' },
  { id: 'advanced', label: 'Advanced (उच्च)' },
];

interface StaticAssetPathFieldProps {
  titleNe: string;
  subtitleEn: string;
  value: string;
  defaultPath: string;
  alt: string;
  allowSvg?: boolean;
  onChange: (nextValue: string) => void;
}

function StaticAssetPathField({
  titleNe,
  subtitleEn,
  value,
  defaultPath,
  alt,
  allowSvg = false,
  onChange,
}: StaticAssetPathFieldProps) {
  const [imgState, setImgState] = useState<'empty' | 'loading' | 'loaded' | 'missing'>('empty');
  const trimmed = value.trim();
  const check = validateStaticCertificateAssetPath(trimmed, 'institution', {
    allowEmpty: true,
    allowSvg,
  });

  useEffect(() => {
    if (!trimmed) {
      setImgState('empty');
      return;
    }
    if (!check.valid) {
      setImgState('missing');
      return;
    }
    setImgState('loading');
  }, [trimmed, check.valid]);

  const showImg = Boolean(trimmed) && check.valid && imgState !== 'missing';

  return (
    <div className="p-4 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#172033]">{titleNe}</span>
        <span className="text-[11px] text-[#64748B] shrink-0">{subtitleEn}</span>
      </div>

      <div className="h-20 rounded-lg bg-white border border-[#CBD5E1] flex items-center justify-center p-2 relative overflow-hidden">
        {showImg ? (
          <img
            key={trimmed}
            src={trimmed}
            alt={alt}
            onLoad={() => setImgState('loaded')}
            onError={() => setImgState('missing')}
            className="max-h-full max-w-full object-contain"
          />
        ) : trimmed && imgState === 'missing' ? (
          <div className="flex flex-col items-center gap-1 text-center px-2">
            <ShieldAlert className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
            <span className="text-[11px] font-bold text-[#92400E]">
              {check.valid ? 'Missing Asset (404)' : 'Invalid Path'}
            </span>
          </div>
        ) : (
          <span className="text-[11px] font-semibold text-[#94A3B8]">Empty (No Image)</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={defaultPath}
          className={`flex-1 min-w-0 px-2.5 py-1.5 font-mono text-[11px] rounded-lg border bg-white ${
            !check.valid
              ? 'border-[#DC2626] text-[#991B1B]'
              : trimmed && imgState === 'missing'
                ? 'border-[#D97706]'
                : 'border-[#CBD5E1]'
          }`}
        />
        <button
          type="button"
          title="पूर्वनिर्धारितमा फर्काउनुहोस्"
          onClick={() => onChange(defaultPath)}
          className="p-1.5 text-xs text-[#64748B] hover:text-[#172033] border border-[#CBD5E1] rounded-lg bg-white hover:bg-[#F1F5F9] cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {!check.valid && (
        <p className="text-[11px] font-medium text-[#DC2626] leading-snug">
          {check.reasonNe} ({check.reasonEn})
        </p>
      )}
      {check.valid && trimmed && imgState === 'missing' && (
        <p className="text-[11px] font-medium text-[#B45309] leading-snug">
          चेतावनी: <code className="font-mono">public{trimmed}</code> फेला परेन।
        </p>
      )}
    </div>
  );
}

interface AdminCertificateStudioProps {
  isAdmin?: boolean;
  adminUid?: string | null;
}

export function AdminCertificateStudio({
  isAdmin = true,
  adminUid = null,
}: AdminCertificateStudioProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [config, setConfig] = useState<CertificateTemplateConfig>(() =>
    getCertificateTemplateConfig()
  );
  const [regularSigSettings, setRegularSigSettings] = useState<RegularLmsSignatureSettings>(
    DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS
  );
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<'regular' | 'ward'>('regular');
  const [previewLevel, setPreviewLevel] = useState<LevelId>('basic');

  const previewCertificate = useMemo<CertificateDisplayData>(
    () => ({
      certificateId: PREVIEW_SAMPLE_IDS[previewLevel],
      learnerName: 'नमुना सहभागीको नाम',
      certificateLevel: previewLevel,
      issuedAt: Timestamp.now(),
    }),
    [previewLevel]
  );

  const regularPreviewCertificate = useMemo<RegularCertificateDisplayData>(
    () => ({
      certificateId: REGULAR_PREVIEW_SAMPLE_IDS[previewLevel],
      learnerName: 'Sample Learner Name',
      certificateLevel: previewLevel,
      certificateType: 'AISIKAU_LMS',
      issuedAt: Timestamp.now(),
    }),
    [previewLevel]
  );

  const handleTextChange = (fieldKey: keyof CertificateTemplateConfig, value: string) => {
    setConfig((prev) => ({
      ...prev,
      [fieldKey]: value,
    }));
  };

  const handleSave = () => {
    const assetCheck = validateCertificateTemplateAssets(config);
    if (!assetCheck.valid) {
      const firstErr = Object.values(assetCheck.errors)[0];
      setValidationError(
        `${firstErr?.ne ?? 'अमान्य स्थिर छवि पथ।'} (${firstErr?.en ?? 'Invalid static asset path.'})`
      );
      return;
    }
    const saved = saveCertificateTemplateConfig(config);
    setConfig(saved);
    setValidationError(null);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3500);
  };

  const handleConfirmReset = () => {
    const def = resetCertificateTemplateConfig();
    setConfig(def);
    setConfirmResetOpen(false);
    setValidationError(null);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3500);
  };

  return (
    <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 shadow-xs space-y-4">
      {/* Accordion / Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB] shrink-0">
            <PenTool className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#172033] flex items-center gap-2">
              <span>प्रमाणपत्र ढाँचा, हस्ताक्षर तथा छाप व्यवस्थापन</span>
              <span className="hidden sm:inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB]">
                Certificate Studio
              </span>
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Regular LMS र Official Institution प्रमाणपत्रका स्थिर छवि पथ (Static Assets) अलग-अलग व्यवस्थापन गर्नुहोस्।
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-xl cursor-pointer transition-colors"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>पूर्वावलोकन (Preview)</span>
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer transition-colors"
          >
            <span>{isOpen ? 'फारम लुकाउनुहोस्' : 'ढाँचा सम्पादन गर्नुहोस्'}</span>
            {isOpen ? (
              <ChevronUp className="w-4 h-4 text-[#64748B]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#64748B]" />
            )}
          </button>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] flex items-center gap-2 text-xs sm:text-sm text-[#15803D]">
          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          <span>प्रमाणपत्र स्थिर पथ सेटिङ सुरक्षित भयो! (कुनै Base64 वा Firestore write प्रयोग गरिएको छैन।)</span>
        </div>
      )}

      {validationError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2 text-xs sm:text-sm text-[#DC2626]"
        >
          <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Dedicated Regular LMS Signature Management (strictly separate from Ward Official) */}
      <AdminRegularSignatureSection
        isAdmin={isAdmin}
        adminUid={adminUid}
        onSettingsChange={setRegularSigSettings}
      />

      {/* Collapsible Official Institution Studio Body */}
      {isOpen && (
        <div className="pt-4 border-t border-[#E5EAF2] space-y-6">
          <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] text-xs flex items-start gap-2.5">
            <FolderOpen className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              Official Institution ब्रान्डिङका लागि <code className="font-mono bg-white/80 px-1 rounded">/assets/certificate/</code> वा{' '}
              <code className="font-mono bg-white/80 px-1 rounded">/assets/certificate/institutions/&lt;slug&gt;/</code> भित्रका स्थिर फाइल पथ प्रयोग गर्नुहोस्। Base64 अपलोड हटाइएको छ।
            </p>
          </div>

          {/* Section 1: Signatures and Stamp */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold text-[#172033] flex items-center gap-2">
              <Stamp className="w-4 h-4 text-[#2563EB]" />
              <span>१. आधिकारिक हस्ताक्षर र छाप (Static Asset Paths)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StaticAssetPathField
                titleNe="बाँया हस्ताक्षर (वडा अध्यक्ष)"
                subtitleEn="Left Signature"
                value={config.leftSignatureUrl}
                defaultPath={DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.leftSignatureUrl}
                alt="Ward Chairperson Signature"
                allowSvg={false}
                onChange={(val) => handleTextChange('leftSignatureUrl', val)}
              />

              <StaticAssetPathField
                titleNe="केन्द्रीय आधिकारिक छाप"
                subtitleEn="Official Seal"
                value={config.officialSealUrl}
                defaultPath={DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.officialSealUrl}
                alt="Official Municipal Seal"
                allowSvg={true}
                onChange={(val) => handleTextChange('officialSealUrl', val)}
              />

              <StaticAssetPathField
                titleNe="दायाँ हस्ताक्षर (संयोजक)"
                subtitleEn="Right Signature"
                value={config.rightSignatureUrl}
                defaultPath={DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.rightSignatureUrl}
                alt="Project Coordinator Signature"
                allowSvg={false}
                onChange={(val) => handleTextChange('rightSignatureUrl', val)}
              />
            </div>
          </div>

          {/* Section 2: Header Logos */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold text-[#172033] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#2563EB]" />
              <span>२. शीर्ष लोगोहरू (Top Header Logo Asset Paths)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <StaticAssetPathField
                titleNe="बाँया लोगो (आयोजक / निसान छाप)"
                subtitleEn="Organizer Logo"
                value={config.organizerLogoUrl}
                defaultPath={DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.organizerLogoUrl}
                alt="Organizer Logo or Emblem"
                allowSvg={true}
                onChange={(val) => handleTextChange('organizerLogoUrl', val)}
              />

              <StaticAssetPathField
                titleNe="दायाँ लोगो (Sarbodaya Tech – Ai Sikau)"
                subtitleEn="Partner Logo"
                value={config.partnerLogoUrl}
                defaultPath={DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.partnerLogoUrl}
                alt="Sarbodaya Tech Logo"
                allowSvg={true}
                onChange={(val) => handleTextChange('partnerLogoUrl', val)}
              />
            </div>
          </div>

          {/* Section 3: Text Customization */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold text-[#172033] flex items-center gap-2">
              <Building className="w-4 h-4 text-[#2563EB]" />
              <span>३. कार्यालय र हस्ताक्षरकर्ता पद विवरण (Text Details)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  आयोजक कार्यालय (Organizer Office)
                </label>
                <input
                  type="text"
                  value={config.organizerOffice}
                  onChange={(e) => handleTextChange('organizerOffice', e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#CBD5E1] bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  वडा / शाखा (Ward / Branch Office)
                </label>
                <input
                  type="text"
                  value={config.organizerWard}
                  onChange={(e) => handleTextChange('organizerWard', e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#CBD5E1] bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  प्राविधिक साझेदार ब्यानर (Technical Partner Subtitle)
                </label>
                <input
                  type="text"
                  value={config.technicalPartnerText}
                  onChange={(e) => handleTextChange('technicalPartnerText', e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#CBD5E1] bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  बाँया हस्ताक्षर पद (Left Signatory Title)
                </label>
                <input
                  type="text"
                  value={config.leftSignatoryTitle}
                  onChange={(e) => handleTextChange('leftSignatoryTitle', e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#CBD5E1] bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  बाँया कार्यालय नाम (Left Signatory Office)
                </label>
                <input
                  type="text"
                  value={config.leftSignatoryOffice}
                  onChange={(e) => handleTextChange('leftSignatoryOffice', e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#CBD5E1] bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  दायाँ हस्ताक्षर पद (Right Signatory Title)
                </label>
                <input
                  type="text"
                  value={config.rightSignatoryTitle}
                  onChange={(e) => handleTextChange('rightSignatoryTitle', e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#CBD5E1] bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  दायाँ कार्यालय नाम (Right Signatory Office)
                </label>
                <input
                  type="text"
                  value={config.rightSignatoryOffice}
                  onChange={(e) => handleTextChange('rightSignatoryOffice', e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#CBD5E1] bg-white"
                />
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E5EAF2]">
            {confirmResetOpen ? (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA]">
                <span className="text-xs font-medium text-[#991B1B]">
                  पूर्वनिर्धारित बागलुङ वडा नं. १० ढाँचामा फर्काउने हो?
                </span>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg cursor-pointer"
                >
                  हो, फर्काउनुहोस्
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-[#334155] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg cursor-pointer"
                >
                  रद्द
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded-xl cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>पूर्वनिर्धारित नमुनामा फर्काउनुहोस्</span>
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#172033] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-xl cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>नमुना हेर्नुहोस्</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl shadow-xs cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4" />
                <span>ढाँचा सुरक्षित गर्नुहोस् (Save Template)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Preview Modal supporting BOTH Regular LMS and Ward Official templates */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Certificate Live Preview"
        >
          <div className="bg-white rounded-3xl max-w-6xl w-full p-4 sm:p-6 shadow-2xl space-y-4 my-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] pb-3">
              <div>
                <h3 className="font-display font-bold text-base text-[#172033] flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#2563EB]" />
                  <span>प्रमाणपत्र प्रत्यक्ष पूर्वावलोकन (Certificate Live Preview)</span>
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  दुवै प्रणालीका नमुना पूर्वावलोकनहरू (SAMPLE — NO QR, वास्तविक ID वा अभिलेख सिर्जना हुँदैन)। शिक्षार्थी टगल OFF भए पनि प्रशासकले दुवै हेर्न सक्छन्।
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex rounded-xl bg-[#E2E8F0] p-1 gap-1"
                  role="tablist"
                  aria-label="Select certificate template"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewTemplate === 'regular'}
                    onClick={() => setPreviewTemplate('regular')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                      previewTemplate === 'regular'
                        ? 'bg-[#0D1B3E] text-[#FDE68A] shadow-xs'
                        : 'text-[#334155] hover:bg-white'
                    }`}
                  >
                    Regular LMS (AISIKAU_LMS)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewTemplate === 'ward'}
                    onClick={() => setPreviewTemplate('ward')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                      previewTemplate === 'ward'
                        ? 'bg-[#1E3A8A] text-white shadow-xs'
                        : 'text-[#334155] hover:bg-white'
                    }`}
                  >
                    Ward Official (ward_official)
                  </button>
                </div>

                <div
                  className="inline-flex rounded-xl bg-[#F1F5F9] p-1 gap-1"
                  role="group"
                  aria-label="Select sample certificate level"
                >
                  {PREVIEW_LEVEL_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPreviewLevel(opt.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                        previewLevel === opt.id
                          ? 'bg-[#1E3A8A] text-white shadow-xs'
                          : 'text-[#334155] hover:bg-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#334155] hover:text-[#172033] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-xl cursor-pointer"
                >
                  बन्द गर्नुहोस् (Close)
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F8FAFC] border border-[#E5EAF2] p-2 sm:p-4">
              {previewTemplate === 'regular' ? (
                <RegularLmsCertificateCard
                  id="admin-studio-regular-preview"
                  certificate={regularPreviewCertificate}
                  signatureConfig={regularSigSettings}
                  isSamplePreview={true}
                />
              ) : (
                <MunicipalCertificateCard
                  id="admin-studio-ward-preview"
                  certificate={previewCertificate}
                  template={config}
                  isSamplePreview={true}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
