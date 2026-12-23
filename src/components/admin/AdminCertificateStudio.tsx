import { useState, useRef, ChangeEvent } from 'react';
import {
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
import {
  CertificateTemplateConfig,
  DEFAULT_CERTIFICATE_TEMPLATE_CONFIG,
  getCertificateTemplateConfig,
  saveCertificateTemplateConfig,
  resetCertificateTemplateConfig,
} from '../../lib/exam/certificateConfig';

export function AdminCertificateStudio() {
  const [isOpen, setIsOpen] = useState(false);
  const [config, setConfig] = useState<CertificateTemplateConfig>(() =>
    getCertificateTemplateConfig()
  );
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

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
      alert('फाइल आकार २ MB भन्दा सानो हुनुपर्छ।');
      return;
    }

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
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3500);
  };

  const handleReset = () => {
    if (confirm('के तपाईं प्रमाणपत्रको सबै सेटिङ पूर्वनिर्धारित बागलुङ वडा नं. १० नमुना ढाँचामा फर्काउन चाहनुहुन्छ?')) {
      const def = resetCertificateTemplateConfig();
      setConfig(def);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    }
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

      {/* Collapsible Studio Body */}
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
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded-xl cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>पूर्वनिर्धारित नमुनामा फर्काउनुहोस्</span>
            </button>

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

      {/* Live Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-[#E5EAF2] pb-3">
              <h3 className="font-display font-bold text-base text-[#172033] flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#2563EB]" />
                <span>प्रमाणपत्र प्रत्यक्ष पूर्वावलोकन (Certificate Live Preview)</span>
              </h3>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="px-3 py-1 text-xs font-semibold text-[#64748B] hover:text-[#172033] bg-[#F1F5F9] rounded-lg cursor-pointer"
              >
                बन्द गर्नुहोस् (Close)
              </button>
            </div>

            {/* Certificate Preview Card */}
            <div className="relative overflow-hidden rounded-2xl bg-white border-[3px] border-[#1E3A8A] shadow-lg p-4 sm:p-8 text-center">
              {/* Corner Accents */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -left-12 h-32 w-32 rotate-45 bg-gradient-to-br from-[#2563EB] to-[#0EA5E9] opacity-90"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rotate-45 bg-gradient-to-bl from-[#F59E0B] to-[#FBBF24] opacity-85"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-12 -right-12 h-32 w-32 rotate-45 bg-gradient-to-tl from-[#1E3A8A] to-[#2563EB] opacity-90"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 -left-10 h-28 w-28 rotate-45 bg-gradient-to-tr from-[#0EA5E9] to-[#2563EB] opacity-25"
              />

              <div className="relative z-10 space-y-4">
                {/* 3-Zone Header with Vertical Gold Dividers */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center justify-start w-28 shrink-0">
                    <img
                      src={config.organizerLogoUrl}
                      alt="Organizer Emblem"
                      className="max-h-16 w-auto object-contain"
                    />
                  </div>
                  <div className="w-[1.5px] h-12 bg-[#D97706]/70 shrink-0" />
                  <div className="space-y-0.5 text-center flex-1 px-2">
                    <h4 className="font-display text-base sm:text-xl font-black text-[#1E3A8A]">
                      {config.organizerOffice}
                    </h4>
                    <p className="font-display text-xs sm:text-sm font-bold text-[#172033]">
                      {config.organizerWard}
                    </p>
                  </div>
                  <div className="w-[1.5px] h-12 bg-[#D97706]/70 shrink-0" />
                  <div className="flex items-center justify-end w-32 shrink-0">
                    <img
                      src={config.partnerLogoUrl}
                      alt="Partner Logo"
                      className="max-h-16 w-auto object-contain"
                    />
                  </div>
                </div>

                {/* Dark Blue Ribbon Banner */}
                <div className="flex justify-center">
                  <div className="px-6 py-1 rounded-sm bg-[#1E3A8A] border border-[#D97706] text-white text-[11px] font-bold">
                    {config.technicalPartnerText}
                  </div>
                </div>

                {/* Main Titles */}
                <div className="pt-1 space-y-0.5 text-center">
                  <h3 className="font-display text-base sm:text-xl font-extrabold text-[#1E3A8A]">
                    AI आधारभूत तह (Basic Level) सफलता प्रमाणपत्र
                  </h3>
                  <p className="text-xs sm:text-sm font-medium italic text-[#475569]">
                    Certificate of Basic AI Literacy & Practical Completion
                  </p>
                </div>

                {/* Learner Info & Star Accent */}
                <div className="py-1.5 space-y-2 text-center">
                  <p className="text-xs text-[#64748B]">यो प्रमाणित गरिन्छ कि</p>
                  <div>
                    <span className="font-display text-xl sm:text-3xl font-black text-[#1D4ED8]">
                      नमुना सहभागीको नाम
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <div className="h-[1px] w-24 bg-[#D97706]/70" />
                    <span className="text-[#D97706] text-xs">★</span>
                    <div className="h-[1px] w-24 bg-[#D97706]/70" />
                  </div>
                  <p className="text-xs sm:text-sm text-[#334155] max-w-xl mx-auto leading-relaxed pt-1">
                    {config.organizerOffice}, {config.organizerWard} द्वारा आयोजित AI साक्षरता तथा व्यावहारिक प्रयोगसम्बन्धी कार्यक्रममा {config.rightSignatoryOffice} को प्राविधिक तथा शैक्षिक सहयोगमा सफलतापूर्वक सम्पन्न गर्नुभएको छ ।
                  </p>
                </div>

                {/* 3-Column Footer Signatures & Stamp */}
                <div className="grid grid-cols-3 items-end gap-3 pt-3 border-t border-[#E5EAF2]">
                  {/* Left Signatory */}
                  <div className="space-y-1 text-center">
                    <div className="h-12 flex items-center justify-center">
                      <img
                        src={config.leftSignatureUrl}
                        alt="Left Signature"
                        className="max-h-full w-auto object-contain mx-auto"
                      />
                    </div>
                    <div className="w-28 mx-auto border-t border-[#CBD5E1]" />
                    <p className="font-bold text-xs sm:text-sm text-[#172033]">{config.leftSignatoryTitle}</p>
                    <p className="text-xs font-medium text-[#475569]">{config.leftSignatoryOffice}</p>
                  </div>

                  {/* Center Column: Grouped Seal & QR Code */}
                  <div className="space-y-1 text-center flex flex-col items-center justify-center">
                    <div className="flex items-center justify-center gap-2">
                      <div className="h-16 w-16 shrink-0 flex items-center justify-center">
                        <img
                          src={config.officialSealUrl}
                          alt="Official Seal"
                          className="max-h-full w-auto object-contain mx-auto"
                        />
                      </div>
                      <div className="w-14 h-14 bg-white border border-[#CBD5E1] rounded p-0.5 flex items-center justify-center">
                        <span className="font-mono text-[9px] text-[#2563EB] font-bold">QR CODE</span>
                      </div>
                    </div>
                    <p className="font-mono text-xs text-[#1E3A8A] font-bold">
                      ID: ASB-CIY0CP-MXZQ
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      Verify at: www.sarbodaya.com.np
                    </p>
                  </div>

                  {/* Right Signatory */}
                  <div className="space-y-1 text-center">
                    <div className="h-12 flex items-center justify-center">
                      <img
                        src={config.rightSignatureUrl}
                        alt="Right Signature"
                        className="max-h-full w-auto object-contain mx-auto"
                      />
                    </div>
                    <div className="w-28 mx-auto border-t border-[#CBD5E1]" />
                    <p className="font-bold text-xs sm:text-sm text-[#172033]">{config.rightSignatoryTitle}</p>
                    <p className="text-xs font-medium text-[#475569]">{config.rightSignatoryOffice}</p>
                  </div>
                </div>

                {/* Base Ribbon */}
                <div className="pt-2 flex justify-center">
                  <div className="px-6 py-1 rounded-full bg-[#1E3A8A] border border-[#D97706] text-white text-xs font-serif italic">
                    — Smart Learning... Brighter Future... —
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
