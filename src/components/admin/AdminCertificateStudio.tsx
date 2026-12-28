import { useState, useRef, ChangeEvent, useMemo } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  AlertTriangle,
  Upload,
  RotateCcw,
  CheckCircle2,
  Eye,
  FileCheck2,
  Building,
  PenTool,
  Stamp,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { LevelId } from '../../data/platformContent';
import {
  CertificateTemplateConfig,
  DEFAULT_CERTIFICATE_TEMPLATE_CONFIG,
  getCertificateTemplateConfig,
  saveCertificateTemplateConfig,
  resetCertificateTemplateConfig,
} from '../../lib/exam/certificateConfig';
import { CertificateDisplayData } from '../../lib/exam/certificateExporter';
import { RegularCertificateDisplayData } from '../../lib/exam/regularCertificateExporter';
import {
  DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
  RegularLmsSignatureSettings,
} from '../../lib/exam/regularSignatureConfig';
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
  const [uploadError, setUploadError] = useState<string | null>(null);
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

  // File upload refs
  const emblemRef = useRef<HTMLInputElement>(null);
  const partnerLogoRef = useRef<HTMLInputElement>(null);
  const leftSigRef = useRef<HTMLInputElement>(null);
  const rightSigRef = useRef<HTMLInputElement>(null);
  const sealRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (
    e: ChangeEvent<HTMLInputElement>,
    fieldKey: keyof CertificateTemplateConfig
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setUploadError('फाइल आकार २ MB भन्दा सानो हुनुपर्छ।');
      e.target.value = '';
      setTimeout(() => setUploadError(null), 5000);
      return;
    }

    setUploadError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setConfig((prev) => ({
          ...prev,
          [fieldKey]: result,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleTextChange = (fieldKey: keyof CertificateTemplateConfig, value: string) => {
    setConfig((prev) => ({
      ...prev,
      [fieldKey]: value,
    }));
  };

  const handleSave = () => {
    saveCertificateTemplateConfig(config);
    setUploadError(null);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3500);
  };

  const handleConfirmReset = () => {
    const def = resetCertificateTemplateConfig();
    setConfig(def);
    setConfirmResetOpen(false);
    setUploadError(null);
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
              भविष्यका कार्यशालाका लागि नगरपालिका कार्यालय, लोगो, वडा अध्यक्ष हस्ताक्षर र संयोजक हस्ताक्षर अपलोड गर्नुहोस्।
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
          <span>प्रमाणपत्र ढाँचा सफलतापूर्वक सुरक्षित भयो! अब नयाँ प्रमाणपत्रहरू यसै अनुसार प्रदर्शित हुनेछन्।</span>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2 text-xs sm:text-sm text-[#DC2626]"
        >
          <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Dedicated Regular LMS Signature Management (strictly separate from Ward Official) */}
      <AdminRegularSignatureSection
        isAdmin={isAdmin}
        adminUid={adminUid}
        onSettingsChange={setRegularSigSettings}
      />

      {/* Collapsible Ward Official Studio Body */}
      {isOpen && (
        <div className="pt-4 border-t border-[#E5EAF2] space-y-6">
          {/* Section 1: Signatures and Stamp */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold text-[#172033] flex items-center gap-2">
              <Stamp className="w-4 h-4 text-[#2563EB]" />
              <span>१. आधिकारिक हस्ताक्षर र छाप (Signatures & Stamp)</span>
            </h3>
            <p className="text-xs text-[#64748B]">
              पारदर्शी पृष्ठभूमि (Transparent PNG वा SVG) सिफारिस गरिन्छ ताकि प्रमाणपत्रमा सफा देखियोस्।
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Left Signatory: Ward Chairperson */}
              <div className="p-4 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#172033]">बाँया हस्ताक्षर (वडा अध्यक्ष)</span>
                  <span className="text-[11px] text-[#64748B]">Left Signature</span>
                </div>
                <div className="h-20 rounded-lg bg-white border border-[#CBD5E1] flex items-center justify-center p-2 relative overflow-hidden group">
                  <img
                    src={config.leftSignatureUrl}
                    alt="Ward Chairperson Signature"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <input
                  ref={leftSigRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={(e) => handleFileUpload(e, 'leftSignatureUrl')}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => leftSigRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#172033] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>अपलोड</span>
                  </button>
                  <button
                    type="button"
                    title="पूर्वनिर्धारितमा फर्काउनुहोस्"
                    onClick={() =>
                      handleTextChange(
                        'leftSignatureUrl',
                        DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.leftSignatureUrl
                      )
                    }
                    className="p-1.5 text-xs text-[#64748B] hover:text-[#172033] border border-[#CBD5E1] rounded-lg bg-white hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Center Seal / Stamp */}
              <div className="p-4 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#172033]">केन्द्रीय आधिकारिक छाप</span>
                  <span className="text-[11px] text-[#64748B]">Official Seal</span>
                </div>
                <div className="h-20 rounded-lg bg-white border border-[#CBD5E1] flex items-center justify-center p-2 relative overflow-hidden group">
                  <img
                    src={config.officialSealUrl}
                    alt="Official Municipal Seal"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <input
                  ref={sealRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={(e) => handleFileUpload(e, 'officialSealUrl')}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => sealRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#172033] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>अपलोड</span>
                  </button>
                  <button
                    type="button"
                    title="पूर्वनिर्धारितमा फर्काउनुहोस्"
                    onClick={() =>
                      handleTextChange(
                        'officialSealUrl',
                        DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.officialSealUrl
                      )
                    }
                    className="p-1.5 text-xs text-[#64748B] hover:text-[#172033] border border-[#CBD5E1] rounded-lg bg-white hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Right Signatory: Project Coordinator */}
              <div className="p-4 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#172033]">दायाँ हस्ताक्षर (संयोजक)</span>
                  <span className="text-[11px] text-[#64748B]">Right Signature</span>
                </div>
                <div className="h-20 rounded-lg bg-white border border-[#CBD5E1] flex items-center justify-center p-2 relative overflow-hidden group">
                  <img
                    src={config.rightSignatureUrl}
                    alt="Project Coordinator Signature"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <input
                  ref={rightSigRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={(e) => handleFileUpload(e, 'rightSignatureUrl')}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => rightSigRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#172033] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>अपलोड</span>
                  </button>
                  <button
                    type="button"
                    title="पूर्वनिर्धारितमा फर्काउनुहोस्"
                    onClick={() =>
                      handleTextChange(
                        'rightSignatureUrl',
                        DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.rightSignatureUrl
                      )
                    }
                    className="p-1.5 text-xs text-[#64748B] hover:text-[#172033] border border-[#CBD5E1] rounded-lg bg-white hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Header Logos */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold text-[#172033] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#2563EB]" />
              <span>२. शीर्ष लोगोहरू (Top Header Logos)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Logo: Nepal Emblem */}
              <div className="p-4 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#172033]">बाँया लोगो (नेपाल सरकार निसान छाप / आयोजक)</span>
                  <span className="text-[11px] text-[#64748B]">Left Logo</span>
                </div>
                <div className="h-20 rounded-lg bg-white border border-[#CBD5E1] flex items-center justify-center p-2">
                  <img
                    src={config.organizerLogoUrl}
                    alt="Nepal Emblem or Organizer Logo"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <input
                  ref={emblemRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={(e) => handleFileUpload(e, 'organizerLogoUrl')}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => emblemRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#172033] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>अपलोड</span>
                  </button>
                  <button
                    type="button"
                    title="पूर्वनिर्धारितमा फर्काउनुहोस्"
                    onClick={() =>
                      handleTextChange(
                        'organizerLogoUrl',
                        DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.organizerLogoUrl
                      )
                    }
                    className="p-1.5 text-xs text-[#64748B] hover:text-[#172033] border border-[#CBD5E1] rounded-lg bg-white hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Right Logo: Sarbodaya Tech / Partner Logo */}
              <div className="p-4 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#172033]">दायाँ लोगो (Sarbodaya Tech – Ai Sikau)</span>
                  <span className="text-[11px] text-[#64748B]">Right Logo</span>
                </div>
                <div className="h-20 rounded-lg bg-white border border-[#CBD5E1] flex items-center justify-center p-2">
                  <img
                    src={config.partnerLogoUrl}
                    alt="Sarbodaya Tech Logo"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <input
                  ref={partnerLogoRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  onChange={(e) => handleFileUpload(e, 'partnerLogoUrl')}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => partnerLogoRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#172033] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>अपलोड</span>
                  </button>
                  <button
                    type="button"
                    title="पूर्वनिर्धारितमा फर्काउनुहोस्"
                    onClick={() =>
                      handleTextChange(
                        'partnerLogoUrl',
                        DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.partnerLogoUrl
                      )
                    }
                    className="p-1.5 text-xs text-[#64748B] hover:text-[#172033] border border-[#CBD5E1] rounded-lg bg-white hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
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
