import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  FileDown,
  FolderOpen,
  ImageIcon,
  Loader2,
  PenTool,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { LevelId } from '../../data/platformContent';
import { useCmsContent } from '../../contexts/CmsContentContext';
import { mergeSiteSettingsWithCms } from '../../lib/cms/cmsTypes';
import { saveCmsSiteSettings } from '../../lib/cms/cmsFirestore';
import {
  DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
  DEFAULT_REGULAR_SIGNATURE_DESIGNATION,
  DEFAULT_REGULAR_SIGNATURE_ORGANIZATION,
  RegularLmsSignatureSettings,
} from '../../lib/exam/regularSignatureConfig';
import { loadRegularSignatureConfig } from '../../lib/exam/regularSignatureFirestore';
import {
  clearRegularStaticAssetConfig,
  DEFAULT_REGULAR_TEMPLATE_BRANDING,
  getRegularStaticAssetConfig,
  REGULAR_LOGO_ASSET_PRESETS,
  REGULAR_SIGNATURE_ASSET_PRESETS,
  RegularTemplateBrandingInput,
  resolveRegularTemplateConfig,
  saveRegularStaticAssetConfig,
  validateStaticCertificateAssetPath,
} from '../../lib/exam/staticCertificateAssets';
import {
  exportRegularSampleAsPdf,
  exportRegularSampleAsPng,
  safePrintRegularSample,
} from '../../lib/exam/regularCertificateExporter';
import { RegularLmsCertificateCard } from '../exam/RegularLmsCertificateCard';

interface AdminRegularCertificateTabProps {
  uid: string;
}

type AssetLoadState = 'empty' | 'loading' | 'loaded' | 'missing';

function sampleIdForLevel(level: LevelId): string {
  if (level === 'advanced') return 'ALRA-SAMPLE-PREVIEW';
  if (level === 'intermediate') return 'ALRI-SAMPLE-PREVIEW';
  return 'ALRB-SAMPLE-PREVIEW';
}

const SAMPLE_LEVELS: Array<{ id: LevelId; label: string }> = [
  { id: 'basic', label: 'Basic Level' },
  { id: 'intermediate', label: 'Intermediate Level' },
  { id: 'advanced', label: 'Advanced Level' },
];

export function AdminRegularCertificateTab({ uid }: AdminRegularCertificateTabProps) {
  const { snapshot, siteSettingsStatus, refreshCms, isAdmin } = useCmsContent();

  // Independent Regular LMS Issuance Toggle (Firestore write ONLY on explicit Save click)
  const mergedSite = mergeSiteSettingsWithCms(snapshot.siteSettings);
  const [toggleValue, setToggleValue] = useState<boolean>(
    mergedSite.regularCertificateEnabled !== false
  );
  const [requireLessonsValue, setRequireLessonsValue] = useState<boolean>(
    mergedSite.requireAllLessonsCompleted !== false
  );
  const [requireQuizValue, setRequireQuizValue] = useState<boolean>(
    mergedSite.requireQuizOrExamPass !== false
  );
  const [toggleSaving, setToggleSaving] = useState(false);
  const [retryingLoad, setRetryingLoad] = useState(false);
  const [toggleStatus, setToggleStatus] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const isToggleLoadBlocked =
    siteSettingsStatus === 'unavailable' || siteSettingsStatus === 'loading';

  useEffect(() => {
    const fresh = mergeSiteSettingsWithCms(snapshot.siteSettings);
    setToggleValue(fresh.regularCertificateEnabled !== false);
    setRequireLessonsValue(fresh.requireAllLessonsCompleted !== false);
    setRequireQuizValue(fresh.requireQuizOrExamPass !== false);
  }, [snapshot.siteSettings]);

  // Regular LMS Signature & Template Asset Settings (Base64-free static asset paths)
  const [sigSettings, setSigSettings] = useState<RegularLmsSignatureSettings>(
    DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS
  );
  const [templateForm, setTemplateForm] = useState<Required<RegularTemplateBrandingInput>>({
    logoImageUrl: DEFAULT_REGULAR_TEMPLATE_BRANDING.logoImageUrl,
    mountainBackdropUrl: DEFAULT_REGULAR_TEMPLATE_BRANDING.mountainBackdropUrl,
    circuitWatermarkUrl: DEFAULT_REGULAR_TEMPLATE_BRANDING.circuitWatermarkUrl,
    credentialRibbonText: DEFAULT_REGULAR_TEMPLATE_BRANDING.credentialRibbonText,
    subtitleText: DEFAULT_REGULAR_TEMPLATE_BRANDING.subtitleText,
    footerTagline: DEFAULT_REGULAR_TEMPLATE_BRANDING.footerTagline,
  });
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [assetSaveState, setAssetSaveState] = useState<'idle' | 'saved' | 'warn' | 'err'>('idle');
  const [assetSaveMessage, setAssetSaveMessage] = useState<string>('');

  // Live image load statuses for missing-file warnings
  const [logoStatus, setLogoStatus] = useState<AssetLoadState>('loading');
  const [mountainStatus, setMountainStatus] = useState<AssetLoadState>('loading');
  const [circuitStatus, setCircuitStatus] = useState<AssetLoadState>('loading');
  const [sigStatus, setSigStatus] = useState<AssetLoadState>('empty');

  // Dedicated Sample Preview Controls
  const [sampleLevel, setSampleLevel] = useState<LevelId>('basic');
  const [sampleLearnerName, setSampleLearnerName] = useState('Sample Learner Name');
  const [exportBusy, setExportBusy] = useState<'pdf' | 'png' | 'print' | null>(null);
  const [exportNotice, setExportNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingAssets(true);
    void loadRegularSignatureConfig()
      .then((loadedSig) => {
        if (!active) return;
        setSigSettings(loadedSig);
        const local = getRegularStaticAssetConfig();
        const resolved = resolveRegularTemplateConfig(local);
        setTemplateForm({
          logoImageUrl: resolved.logoImageUrl,
          mountainBackdropUrl: resolved.mountainBackdropUrl,
          circuitWatermarkUrl: resolved.circuitWatermarkUrl,
          credentialRibbonText: resolved.credentialRibbonText,
          subtitleText: resolved.subtitleText,
          footerTagline: resolved.footerTagline,
        });
      })
      .finally(() => {
        if (active) setLoadingAssets(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Validate asset paths strictly in 'regular' scope
  const logoValidation = validateStaticCertificateAssetPath(templateForm.logoImageUrl, 'regular', {
    allowEmpty: true,
    allowSvg: true,
  });
  const mountainValidation = validateStaticCertificateAssetPath(
    templateForm.mountainBackdropUrl,
    'regular',
    { allowEmpty: true, allowSvg: true }
  );
  const circuitValidation = validateStaticCertificateAssetPath(
    templateForm.circuitWatermarkUrl,
    'regular',
    { allowEmpty: true, allowSvg: true }
  );
  const sigPathTrimmed = sigSettings.signatureImageUrl.trim();
  const sigValidation = validateStaticCertificateAssetPath(sigPathTrimmed, 'regular', {
    allowEmpty: true,
    allowSvg: false,
  });

  useEffect(() => {
    if (!templateForm.logoImageUrl.trim()) setLogoStatus('empty');
    else if (!logoValidation.valid) setLogoStatus('missing');
    else setLogoStatus('loading');
  }, [templateForm.logoImageUrl, logoValidation.valid]);

  useEffect(() => {
    if (!templateForm.mountainBackdropUrl.trim()) setMountainStatus('empty');
    else if (!mountainValidation.valid) setMountainStatus('missing');
    else setMountainStatus('loading');
  }, [templateForm.mountainBackdropUrl, mountainValidation.valid]);

  useEffect(() => {
    if (!templateForm.circuitWatermarkUrl.trim()) setCircuitStatus('empty');
    else if (!circuitValidation.valid) setCircuitStatus('missing');
    else setCircuitStatus('loading');
  }, [templateForm.circuitWatermarkUrl, circuitValidation.valid]);

  useEffect(() => {
    if (!sigPathTrimmed) setSigStatus('empty');
    else if (!sigValidation.valid) setSigStatus('missing');
    else setSigStatus('loading');
  }, [sigPathTrimmed, sigValidation.valid]);

  const resolvedPreviewTemplate = resolveRegularTemplateConfig(templateForm);

  const missingAssetWarnings: string[] = [];
  if (templateForm.logoImageUrl.trim() && logoStatus === 'missing') {
    missingAssetWarnings.push(`Logo (${templateForm.logoImageUrl.trim()})`);
  }
  if (templateForm.mountainBackdropUrl.trim() && mountainStatus === 'missing') {
    missingAssetWarnings.push(`Backdrop (${templateForm.mountainBackdropUrl.trim()})`);
  }
  if (templateForm.circuitWatermarkUrl.trim() && circuitStatus === 'missing') {
    missingAssetWarnings.push(`Watermark (${templateForm.circuitWatermarkUrl.trim()})`);
  }
  if (sigPathTrimmed && sigStatus === 'missing') {
    missingAssetWarnings.push(`Signature (${sigPathTrimmed})`);
  }

  const handleRetryToggleLoad = async () => {
    setRetryingLoad(true);
    setToggleStatus(null);
    try {
      await refreshCms();
    } finally {
      setRetryingLoad(false);
    }
  };

  const handleSaveToggle = async () => {
    if (!isAdmin || !uid) {
      setToggleStatus({
        type: 'err',
        text: 'नियमित प्रमाणपत्र सेटिङ सुरक्षित गर्न अधिकृत प्रशासक अनुमति आवश्यक छ।',
      });
      return;
    }
    if (isToggleLoadBlocked) {
      setToggleStatus({
        type: 'err',
        text: 'लाइभ सेटिङ लोड नभएसम्म सुरक्षित गर्न रोकिएको छ। कृपया पहिले Retry गर्नुहोस्।',
      });
      return;
    }
    setToggleSaving(true);
    setToggleStatus(null);
    try {
      const nextSiteSettings = {
        ...mergeSiteSettingsWithCms(snapshot.siteSettings),
        regularCertificateEnabled: toggleValue,
        requireAllLessonsCompleted: requireLessonsValue,
        requireQuizOrExamPass: requireQuizValue,
      };
      await saveCmsSiteSettings(uid, nextSiteSettings);
      await refreshCms();
      setToggleStatus({
        type: 'ok',
        text: 'सुरक्षित गरियो (Saved): Regular LMS जारी र पाठ/क्विज आवश्यकताहरू अद्यावधिक गरिए।',
      });
    } catch (err) {
      setToggleStatus({
        type: 'err',
        text:
          err instanceof Error
            ? `सेटिङ सुरक्षित गर्न सकिएन: ${err.message}`
            : 'सेटिङ सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',
      });
    } finally {
      setToggleSaving(false);
    }
  };

  const handleSaveDesignAndAssets = () => {
    if (!isAdmin || !uid) {
      setAssetSaveState('err');
      setAssetSaveMessage('डिजाइन र स्थिर पथ सुरक्षित गर्न प्रशासक अनुमति आवश्यक छ।');
      return;
    }
    const res = saveRegularStaticAssetConfig({
      signatureImageUrl: sigSettings.signatureImageUrl,
      signerName: sigSettings.signerName,
      signerDesignation: sigSettings.signerDesignation,
      organizationLabel: sigSettings.organizationLabel,
      authorizedConfirmed: sigSettings.authorizedConfirmed,
      logoImageUrl: templateForm.logoImageUrl,
      mountainBackdropUrl: templateForm.mountainBackdropUrl,
      circuitWatermarkUrl: templateForm.circuitWatermarkUrl,
      credentialRibbonText: templateForm.credentialRibbonText,
      subtitleText: templateForm.subtitleText,
      footerTagline: templateForm.footerTagline,
      updatedBy: uid,
    });

    if (!res.ok) {
      setAssetSaveState('err');
      setAssetSaveMessage(`${res.reasonNe} (${res.reasonEn})`);
      return;
    }

    setSigSettings((prev) => ({
      ...prev,
      signatureImageUrl: res.config.signatureImageUrl,
      signerName: res.config.signerName,
      signerDesignation: res.config.signerDesignation,
      organizationLabel: res.config.organizationLabel,
      authorizedConfirmed: res.config.authorizedConfirmed,
      updatedBy: res.config.updatedBy,
      updatedAt: res.config.updatedAt,
    }));

    if (missingAssetWarnings.length > 0) {
      setAssetSaveState('warn');
      setAssetSaveMessage(
        `Saved locally, तर निम्न फाइलहरू हाल फेला परेनन्: ${missingAssetWarnings.join(', ')}। वास्तविक फाइल public/assets/certificate/regular/ मा राखेर पुनः बिल्ड नगरेसम्म सफा fallback मात्र देखिनेछ।`
      );
      return;
    }

    setAssetSaveState('saved');
    setAssetSaveMessage(
      'Saved (Browser Local): Sarbodaya Tech लोगो, हस्ताक्षर पथ र टेम्प्लेट सेटिङ सुरक्षित गरियो। Base64 वा Firestore write प्रयोग गरिएको छैन।'
    );
  };

  const handleResetDesignAndAssets = () => {
    if (!isAdmin || !uid) return;
    clearRegularStaticAssetConfig();
    setSigSettings({
      ...DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
      signerDesignation: DEFAULT_REGULAR_SIGNATURE_DESIGNATION,
      organizationLabel: DEFAULT_REGULAR_SIGNATURE_ORGANIZATION,
    });
    setTemplateForm({
      logoImageUrl: DEFAULT_REGULAR_TEMPLATE_BRANDING.logoImageUrl,
      mountainBackdropUrl: DEFAULT_REGULAR_TEMPLATE_BRANDING.mountainBackdropUrl,
      circuitWatermarkUrl: DEFAULT_REGULAR_TEMPLATE_BRANDING.circuitWatermarkUrl,
      credentialRibbonText: DEFAULT_REGULAR_TEMPLATE_BRANDING.credentialRibbonText,
      subtitleText: DEFAULT_REGULAR_TEMPLATE_BRANDING.subtitleText,
      footerTagline: DEFAULT_REGULAR_TEMPLATE_BRANDING.footerTagline,
    });
    setAssetSaveState('saved');
    setAssetSaveMessage('टेम्प्लेट र हस्ताक्षर सेटिङ पूर्वनिर्धारित (Sarbodaya Default) अवस्थामा फर्काइयो।');
  };

  const handleRemoveSignature = () => {
    setSigSettings((prev) => ({
      ...prev,
      signatureImageUrl: '',
      authorizedConfirmed: false,
    }));
    setAssetSaveState('idle');
    setAssetSaveMessage('');
  };

  const handleSampleExportPdf = async () => {
    setExportBusy('pdf');
    setExportNotice(null);
    try {
      const ok = await exportRegularSampleAsPdf({
        level: sampleLevel,
        learnerName: sampleLearnerName,
        signatureConfig: sigSettings,
        templateConfig: resolvedPreviewTemplate,
      });
      setExportNotice(
        ok
          ? { type: 'ok', text: 'Watermarked SAMPLE A4 PDF डाउनलोड भयो (NO QR, Not Official)।' }
          : { type: 'err', text: 'Sample PDF तयार गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।' }
      );
    } finally {
      setExportBusy(null);
    }
  };

  const handleSampleExportPng = async () => {
    setExportBusy('png');
    setExportNotice(null);
    try {
      const ok = await exportRegularSampleAsPng({
        level: sampleLevel,
        learnerName: sampleLearnerName,
        signatureConfig: sigSettings,
        templateConfig: resolvedPreviewTemplate,
      });
      setExportNotice(
        ok
          ? { type: 'ok', text: 'Watermarked SAMPLE PNG डाउनलोड भयो (NO QR, Not Official)।' }
          : { type: 'err', text: 'Sample PNG तयार गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।' }
      );
    } finally {
      setExportBusy(null);
    }
  };

  const handleSamplePrint = async () => {
    setExportBusy('print');
    setExportNotice(null);
    try {
      const res = await safePrintRegularSample({
        level: sampleLevel,
        learnerName: sampleLearnerName,
        signatureConfig: sigSettings,
        templateConfig: resolvedPreviewTemplate,
      });
      if (res.fallbackNeeded) {
        const ok = await exportRegularSampleAsPng({
          level: sampleLevel,
          learnerName: sampleLearnerName,
          signatureConfig: sigSettings,
          templateConfig: resolvedPreviewTemplate,
        });
        setExportNotice(
          ok
            ? {
                type: 'ok',
                text: 'प्रिन्ट संवाद सुरु गरियो; ब्राउजर प्रतिबन्धका लागि watermarked SAMPLE PNG पनि डाउनलोड गरियो।',
              }
            : { type: 'err', text: 'Sample प्रिन्ट वा डाउनलोड गर्न समस्या भयो।' }
        );
      } else if (res.success) {
        setExportNotice({
          type: 'ok',
          text: 'Watermarked SAMPLE (NO QR) प्रिन्ट पूर्वावलोकन खोलियो।',
        });
      } else {
        setExportNotice({ type: 'err', text: 'Sample प्रिन्ट गर्न सकिएन।' });
      }
    } finally {
      setExportBusy(null);
    }
  };

  const anyPathInvalid =
    !logoValidation.valid ||
    !mountainValidation.valid ||
    !circuitValidation.valid ||
    !sigValidation.valid;

  const hasSavedLiveSettings = siteSettingsStatus === 'loaded' || siteSettingsStatus === 'missing';

  return (
    <div className="space-y-6" data-testid="admin-regular-certificate-tab">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0D1B3E] flex items-center justify-center text-[#FDE68A] shrink-0">
            <Award className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0D1B3E]">
              Regular LMS Certificate Management
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5 leading-relaxed">
              Sarbodaya Tech – Ai Sikau (<code className="font-mono text-xs">AISIKAU_LMS</code>, legacy{' '}
              <code className="font-mono text-xs">lms_regular</code>) नियमित LMS प्रमाणपत्र नियन्त्रण,
              ब्रान्डिङ, स्थिर फाइल पथ र नमुना (Sample) प्रिभ्यू।
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${
            !hasSavedLiveSettings
              ? 'bg-[#FEF3C7] text-[#92400E]'
              : mergedSite.regularCertificateEnabled !== false
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : 'bg-[#FEE2E2] text-[#B91C1C]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {!hasSavedLiveSettings
              ? 'Settings Loading / Unavailable'
              : mergedSite.regularCertificateEnabled !== false
                ? 'Issuance Active (ON)'
                : 'New Issuance Disabled (OFF)'}
          </span>
        </span>
      </div>

      {/* 1. Independent Enable / Disable Control */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#0D1B3E]">
              १. जारी सक्रिय / बन्द नियन्त्रण (Enable / Disable Switch)
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Firestore मा सेटिङ सुरक्षित गर्न तलको Save बटनमा क्लिक गरेपछि मात्र लेखिन्छ।
            </p>
          </div>
          {isToggleLoadBlocked && (
            <button
              type="button"
              disabled={retryingLoad}
              onClick={() => void handleRetryToggleLoad()}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${retryingLoad ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Retry Load</span>
            </button>
          )}
        </div>

        {siteSettingsStatus === 'unavailable' && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              लाइभ सेटिङ लोड गर्न सकिएन। पुराना सेटिङ सुरक्षित राख्न Save अस्थायी रूपमा रोकिएको छ। कृपया Retry Load गर्नुहोस्।
            </span>
          </div>
        )}

        <label className="flex items-start justify-between gap-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] cursor-pointer">
          <div className="space-y-1">
            <span className="text-sm font-bold text-[#0D1B3E] block">
              Regular LMS Certificate Issuance ({toggleValue ? 'ON — सक्रिय' : 'OFF — बन्द'})
            </span>
            <p className="text-xs text-[#475569] leading-relaxed">
              {toggleValue
                ? 'ON हुँदा LMS मूल्याङ्कन (≥६०%) उत्तीर्ण सबै प्रमाणित शिक्षार्थीहरूले आफ्नो Regular LMS Certificate जारी र डाउनलोड गर्न सक्नेछन्।'
                : 'OFF हुँदा नयाँ प्रमाणपत्र जारी मात्र रोकिन्छ। पहिले जारी भげてका प्रमाणपत्रहरू यथावत सुरक्षित, डाउनलोडयोग्य र अनलाइन प्रमाणीकरणयोग्य रहनेछन्।'}
            </p>
          </div>
          <input
            type="checkbox"
            checked={toggleValue}
            disabled={isToggleLoadBlocked}
            onChange={(e) => {
              setToggleValue(e.target.checked);
              setToggleStatus(null);
            }}
            className="w-5 h-5 accent-[#0D1B3E] mt-1 shrink-0 cursor-pointer disabled:opacity-50"
          />
        </label>

        <label className="flex items-start justify-between gap-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] cursor-pointer">
          <div className="space-y-1">
            <span className="text-sm font-bold text-[#0D1B3E] block">
              Require All Lessons Completed ({requireLessonsValue ? 'ON — अनिवार्य' : 'OFF — ऐच्छिक'})
            </span>
            <p className="text-xs text-[#475569] leading-relaxed">
              ON हुँदा शिक्षार्थीले प्रमाणपत्र जारी गर्न कोर्सका सबै पाठहरू (Lessons) पूरा गरेको हुनुपर्छ।
            </p>
          </div>
          <input
            type="checkbox"
            checked={requireLessonsValue}
            disabled={isToggleLoadBlocked}
            onChange={(e) => {
              setRequireLessonsValue(e.target.checked);
              setToggleStatus(null);
            }}
            className="w-5 h-5 accent-[#0D1B3E] mt-1 shrink-0 cursor-pointer disabled:opacity-50"
          />
        </label>

        <label className="flex items-start justify-between gap-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] cursor-pointer">
          <div className="space-y-1">
            <span className="text-sm font-bold text-[#0D1B3E] block">
              Require Quiz or Master Exam Pass (≥60%) ({requireQuizValue ? 'ON — अनिवार्य' : 'OFF — ऐच्छिक'})
            </span>
            <p className="text-xs text-[#475569] leading-relaxed">
              ON हुँदा शिक्षार्थीले प्रमाणपत्र जारी गर्न तहको क्विज वा मास्टर परीक्षा कम्तीमा ६०% अङ्कले उत्तीर्ण गरेको हुनुपर्छ।
            </p>
          </div>
          <input
            type="checkbox"
            checked={requireQuizValue}
            disabled={isToggleLoadBlocked}
            onChange={(e) => {
              setRequireQuizValue(e.target.checked);
              setToggleStatus(null);
            }}
            className="w-5 h-5 accent-[#0D1B3E] mt-1 shrink-0 cursor-pointer disabled:opacity-50"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-h-[20px]">
            {toggleStatus && (
              <p
                role={toggleStatus.type === 'err' ? 'alert' : 'status'}
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  toggleStatus.type === 'ok' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {toggleStatus.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{toggleStatus.text}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={toggleSaving || isToggleLoadBlocked || !isAdmin}
            onClick={() => void handleSaveToggle()}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {toggleSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{toggleSaving ? 'Saving...' : 'Save Issuance Setting'}</span>
          </button>
        </div>
      </div>

      {/* Spark-Free Static Asset Clarification Notice */}
      <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] text-xs flex items-start gap-2.5">
        <FolderOpen className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-bold">
            Static Asset Mode (Firebase Spark Free · No Base64 · Browser-Local Path Override)
          </p>
          <p className="leading-relaxed">
            कुनै बाह्य image storage वा Base64 डेटा प्रयोग गरिएको छैन। तलका asset path र टेम्प्लेट सेटिङहरू यो ब्राउजरमा मात्र सुरक्षित हुन्छन् (कुनै Firestore write बिना)। सबै शिक्षार्थी उपकरणमा एउटै स्थायी लोगो वा हस्ताक्षर देखाउन वास्तविक PNG/JPG फाइल{' '}
            <code className="font-mono bg-white/80 px-1 rounded">public/assets/certificate/regular/</code>{' '}
            मा राखेर repo पूर्वनिर्धारित पथ अद्यावधिक गरी बिल्ड गर्नुहोस्।
          </p>
        </div>
      </div>

      {/* Missing File Warning Summary */}
      {!loadingAssets && missingAssetWarnings.length > 0 && (
        <div
          role="alert"
          data-testid="regular-admin-missing-assets-warning"
          className="p-4 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-xs flex items-start gap-2.5"
        >
          <ShieldAlert className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">Missing / Unreachable Asset Warning</p>
            <p className="leading-relaxed">
              निम्न फाइल पथहरू हाल लोड हुन सकेनन्: <strong>{missingAssetWarnings.join(', ')}</strong>।
              कृपया वास्तविक फाइल <code className="font-mono">public/assets/certificate/regular/</code> मा
              रहेको सुनिश्चित गर्नुहोस् वा मान्य पूर्वनिर्धारित पथ छान्नुहोस्।
            </p>
          </div>
        </div>
      )}

      {/* 2. Logo, Signature & Template Design Controls */}
      {loadingAssets ? (
        <div className="rounded-2xl bg-white border border-[#E5EAF2] p-8 text-center text-xs text-[#64748B]">
          Regular LMS लोगो, हस्ताक्षर र टेम्प्लेट सेटिङ लोड हुँदैछ...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Sarbodaya Logo & Visual Assets */}
          <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E5EAF2] pb-3">
              <ImageIcon className="w-4 h-4 text-[#0D1B3E]" aria-hidden="true" />
              <h3 className="font-display text-sm sm:text-base font-bold text-[#0D1B3E]">
                २. Sarbodaya लोगो र पृष्ठभूमि छवि (Logo & Assets)
              </h3>
            </div>

            {/* Live Logo Preview Box */}
            <div className="h-24 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] flex items-center justify-center p-2 overflow-hidden">
              {templateForm.logoImageUrl.trim() && logoValidation.valid && logoStatus !== 'missing' ? (
                <img
                  key={templateForm.logoImageUrl.trim()}
                  src={templateForm.logoImageUrl.trim()}
                  alt="Sarbodaya Tech – Ai Sikau Logo Preview"
                  onLoad={() => setLogoStatus('loaded')}
                  onError={() => setLogoStatus('missing')}
                  className="max-h-full max-w-full object-contain"
                />
              ) : logoStatus === 'missing' && templateForm.logoImageUrl.trim() ? (
                <span className="text-xs font-bold text-[#B45309] text-center px-3">
                  {logoValidation.valid
                    ? 'Logo फाइल फेला परेन (404)'
                    : logoValidation.reasonEn}
                </span>
              ) : (
                <span className="text-xs font-semibold text-[#94A3B8]">
                  Logo खाली छ (Clean Text Fallback)
                </span>
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Logo Preset</span>
              <select
                value={
                  REGULAR_LOGO_ASSET_PRESETS.some((p) => p.path === templateForm.logoImageUrl)
                    ? templateForm.logoImageUrl
                    : '__custom__'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__custom__') return;
                  setTemplateForm((p) => ({ ...p, logoImageUrl: val }));
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
              >
                {REGULAR_LOGO_ASSET_PRESETS.map((preset) => (
                  <option key={preset.path} value={preset.path}>
                    {preset.label}
                  </option>
                ))}
                <option value="__custom__">Custom /assets/certificate/... path</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Logo Asset Path</span>
              <input
                type="text"
                value={templateForm.logoImageUrl}
                onChange={(e) => setTemplateForm((p) => ({ ...p, logoImageUrl: e.target.value }))}
                placeholder="/assets/certificate/sarbodaya_logo.png"
                className={`w-full px-3 py-2 font-mono text-xs rounded-lg border bg-white ${
                  !logoValidation.valid ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
                }`}
              />
              {!logoValidation.valid && (
                <p className="text-[11px] text-[#DC2626] font-medium">{logoValidation.reasonEn}</p>
              )}
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">
                Mountain Backdrop Path (SVG / PNG)
              </span>
              <input
                type="text"
                value={templateForm.mountainBackdropUrl}
                onChange={(e) =>
                  setTemplateForm((p) => ({ ...p, mountainBackdropUrl: e.target.value }))
                }
                placeholder="/assets/certificate/himalayan_mountains_clean.svg"
                className={`w-full px-3 py-2 font-mono text-xs rounded-lg border bg-white ${
                  !mountainValidation.valid ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
                }`}
              />
              {templateForm.mountainBackdropUrl.trim() && mountainValidation.valid && (
                <img
                  src={templateForm.mountainBackdropUrl.trim()}
                  alt=""
                  aria-hidden="true"
                  onLoad={() => setMountainStatus('loaded')}
                  onError={() => setMountainStatus('missing')}
                  className="hidden"
                />
              )}
              {!mountainValidation.valid && (
                <p className="text-[11px] text-[#DC2626] font-medium">
                  {mountainValidation.reasonEn}
                </p>
              )}
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">
                Margin Circuit Watermark Path (SVG / PNG)
              </span>
              <input
                type="text"
                value={templateForm.circuitWatermarkUrl}
                onChange={(e) =>
                  setTemplateForm((p) => ({ ...p, circuitWatermarkUrl: e.target.value }))
                }
                placeholder="/assets/certificate/circuit_trace_watermark.svg"
                className={`w-full px-3 py-2 font-mono text-xs rounded-lg border bg-white ${
                  !circuitValidation.valid ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
                }`}
              />
              {templateForm.circuitWatermarkUrl.trim() && circuitValidation.valid && (
                <img
                  src={templateForm.circuitWatermarkUrl.trim()}
                  alt=""
                  aria-hidden="true"
                  onLoad={() => setCircuitStatus('loaded')}
                  onError={() => setCircuitStatus('missing')}
                  className="hidden"
                />
              )}
              {!circuitValidation.valid && (
                <p className="text-[11px] text-[#DC2626] font-medium">
                  {circuitValidation.reasonEn}
                </p>
              )}
            </label>
          </div>

          {/* Authorized Signature Configuration */}
          <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#E5EAF2] pb-3">
              <div className="flex items-center gap-2">
                <PenTool className="w-4 h-4 text-[#0D1B3E]" aria-hidden="true" />
                <h3 className="font-display text-sm sm:text-base font-bold text-[#0D1B3E]">
                  ३. अधिकृत हस्ताक्षर (Authorized Signature)
                </h3>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  !sigPathTrimmed
                    ? 'bg-[#E2E8F0] text-[#475569]'
                    : sigStatus === 'loaded'
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : sigStatus === 'missing'
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : 'bg-[#EFF6FF] text-[#1D4ED8]'
                }`}
              >
                {!sigPathTrimmed
                  ? 'Clean Placeholder'
                  : sigStatus === 'loaded'
                    ? 'Loaded'
                    : sigStatus === 'missing'
                      ? 'Missing'
                      : 'Checking'}
              </span>
            </div>

            <div className="h-24 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] flex items-center justify-center p-2 overflow-hidden">
              {sigPathTrimmed && sigValidation.valid && sigStatus !== 'missing' ? (
                <img
                  key={sigPathTrimmed}
                  src={sigPathTrimmed}
                  alt={sigSettings.signerName || sigSettings.signerDesignation}
                  onLoad={() => setSigStatus('loaded')}
                  onError={() => setSigStatus('missing')}
                  className="max-h-full max-w-full object-contain"
                />
              ) : sigStatus === 'missing' && sigPathTrimmed ? (
                <span className="text-xs font-bold text-[#B45309] text-center px-3">
                  {sigValidation.valid ? 'Signature फाइल फेला परेन (404)' : sigValidation.reasonEn}
                </span>
              ) : (
                <span className="text-xs font-semibold text-[#94A3B8]">
                  Authorized Signature — Clean Placeholder
                </span>
              )}
            </div>

            <div className="flex items-end gap-2">
              <label className="block flex-1 space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Signature Preset</span>
                <select
                  value={
                    REGULAR_SIGNATURE_ASSET_PRESETS.some(
                      (p) => p.path === sigSettings.signatureImageUrl
                    )
                      ? sigSettings.signatureImageUrl
                      : '__custom__'
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__custom__') return;
                    setSigSettings((p) => ({
                      ...p,
                      signatureImageUrl: val,
                      authorizedConfirmed: val ? p.authorizedConfirmed : false,
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
                >
                  {REGULAR_SIGNATURE_ASSET_PRESETS.map((preset) => (
                    <option key={preset.path || 'none'} value={preset.path}>
                      {preset.label}
                    </option>
                  ))}
                  <option value="__custom__">Custom /assets/certificate/... path</option>
                </select>
              </label>
              {sigPathTrimmed && (
                <button
                  type="button"
                  onClick={handleRemoveSignature}
                  className="inline-flex items-center gap-1 min-h-[34px] px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>हटाउनुहोस्</span>
                </button>
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">
                Signature Path (PNG / JPG / WEBP only)
              </span>
              <input
                type="text"
                value={sigSettings.signatureImageUrl}
                onChange={(e) =>
                  setSigSettings((p) => ({ ...p, signatureImageUrl: e.target.value }))
                }
                placeholder="/assets/certificate/regular/sarbodaya-signature.png"
                className={`w-full px-3 py-2 font-mono text-xs rounded-lg border bg-white ${
                  !sigValidation.valid ? 'border-[#DC2626]' : 'border-[#CBD5E1]'
                }`}
              />
              {!sigValidation.valid && (
                <p className="text-[11px] text-[#DC2626] font-medium">{sigValidation.reasonEn}</p>
              )}
            </label>

            <label className="flex items-start gap-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={sigSettings.authorizedConfirmed}
                onChange={(e) =>
                  setSigSettings((p) => ({ ...p, authorizedConfirmed: e.target.checked }))
                }
                className="w-4 h-4 accent-[#0D1B3E] mt-0.5 shrink-0"
              />
              <span>
                म पुष्टि गर्छु कि यो हस्ताक्षर छवि Sarbodaya Tech – Ai Sikau Regular LMS प्रमाणपत्रका लागि अधिकृत छ।
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Signer Name (Optional)</span>
                <input
                  type="text"
                  maxLength={80}
                  value={sigSettings.signerName}
                  onChange={(e) => setSigSettings((p) => ({ ...p, signerName: e.target.value }))}
                  placeholder="Authorized Signatory Name"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Designation / Title</span>
                <input
                  type="text"
                  maxLength={80}
                  value={sigSettings.signerDesignation}
                  onChange={(e) =>
                    setSigSettings((p) => ({ ...p, signerDesignation: e.target.value }))
                  }
                  placeholder={DEFAULT_REGULAR_SIGNATURE_DESIGNATION}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Organization Label</span>
              <input
                type="text"
                maxLength={100}
                value={sigSettings.organizationLabel}
                onChange={(e) =>
                  setSigSettings((p) => ({ ...p, organizationLabel: e.target.value }))
                }
                placeholder={DEFAULT_REGULAR_SIGNATURE_ORGANIZATION}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
              />
            </label>
          </div>
        </div>
      )}

      {/* 3. Certificate Design & Text Settings */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E5EAF2] pb-3">
          <Sparkles className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
          <h3 className="font-display text-sm sm:text-base font-bold text-[#0D1B3E]">
            ४. टेम्प्लेट र ब्रान्डिङ पाठ (Certificate Design & Template Settings)
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Credential Ribbon Text</span>
            <input
              type="text"
              maxLength={80}
              value={templateForm.credentialRibbonText}
              onChange={(e) =>
                setTemplateForm((p) => ({ ...p, credentialRibbonText: e.target.value }))
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Certificate Subtitle</span>
            <input
              type="text"
              maxLength={100}
              value={templateForm.subtitleText}
              onChange={(e) => setTemplateForm((p) => ({ ...p, subtitleText: e.target.value }))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#334155]">Footer Tagline</span>
            <input
              type="text"
              maxLength={100}
              value={templateForm.footerTagline}
              onChange={(e) => setTemplateForm((p) => ({ ...p, footerTagline: e.target.value }))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1] bg-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5EAF2]">
          <div className="flex-1 min-w-[200px]">
            {assetSaveState !== 'idle' && assetSaveMessage && (
              <p
                role={assetSaveState === 'err' ? 'alert' : 'status'}
                className={`text-xs font-semibold flex items-start gap-1.5 ${
                  assetSaveState === 'saved'
                    ? 'text-[#15803D]'
                    : assetSaveState === 'warn'
                      ? 'text-[#B45309]'
                      : 'text-[#B91C1C]'
                }`}
              >
                {assetSaveState === 'saved' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{assetSaveMessage}</span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetDesignAndAssets}
              disabled={!isAdmin}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-xl cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
            <button
              type="button"
              onClick={handleSaveDesignAndAssets}
              disabled={!isAdmin || anyPathInvalid}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>Save Design & Assets</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Dedicated Regular Sample Preview & Watermarked Export Actions */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5EAF2] pb-4">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#0D1B3E]">
              ५. Regular LMS Sample Preview (Always Available · No Real ID / No QR)
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              प्रिभ्यू, PDF, PNG र Print सबैमा एउटै Sarbodaya Tech लोगो, हस्ताक्षर र watermarked SAMPLE लेआउट देखिन्छ।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportBusy !== null}
              onClick={() => void handleSampleExportPdf()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-xl cursor-pointer disabled:opacity-50"
            >
              {exportBusy === 'pdf' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Sample PDF</span>
            </button>
            <button
              type="button"
              disabled={exportBusy !== null}
              onClick={() => void handleSampleExportPng()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer disabled:opacity-50"
            >
              {exportBusy === 'png' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Sample PNG</span>
            </button>
            <button
              type="button"
              disabled={exportBusy !== null}
              onClick={() => void handleSamplePrint()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#172033] bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#CBD5E1] rounded-xl cursor-pointer disabled:opacity-50"
            >
              {exportBusy === 'print' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Sample Print</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            {SAMPLE_LEVELS.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setSampleLevel(lvl.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  sampleLevel === lvl.id
                    ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
                    : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:bg-white'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            maxLength={80}
            value={sampleLearnerName}
            onChange={(e) => setSampleLearnerName(e.target.value)}
            placeholder="Sample Learner Name"
            aria-label="Sample Learner Name"
            className="flex-1 min-w-[200px] max-w-sm px-3 py-1.5 min-h-[36px] text-xs rounded-lg border border-[#CBD5E1] bg-white"
          />
        </div>

        {exportNotice && (
          <p
            role={exportNotice.type === 'err' ? 'alert' : 'status'}
            className={`text-xs font-semibold ${
              exportNotice.type === 'ok' ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {exportNotice.text}
          </p>
        )}

        <RegularLmsCertificateCard
          id="admin-regular-sample-preview"
          certificate={{
            certificateId: sampleIdForLevel(sampleLevel),
            learnerName: sampleLearnerName.trim() || 'Sample Learner Name',
            certificateLevel: sampleLevel,
            certificateType: 'AISIKAU_LMS',
          }}
          signatureConfig={sigSettings}
          templateConfig={resolvedPreviewTemplate}
          isSamplePreview={true}
        />
      </div>
    </div>
  );
}
