import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  PenTool,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
  DEFAULT_REGULAR_SIGNATURE_DESIGNATION,
  DEFAULT_REGULAR_SIGNATURE_ORGANIZATION,
  RegularLmsSignatureSettings,
  RegularSignatureStorageProvider,
  unconfiguredRegularSignatureStorageProvider,
} from '../../lib/exam/regularSignatureConfig';
import {
  loadRegularSignatureConfig,
  saveRegularSignatureMetadata,
} from '../../lib/exam/regularSignatureFirestore';
import {
  clearRegularStaticAssetConfig,
  REGULAR_SIGNATURE_ASSET_PRESETS,
  saveRegularStaticAssetConfig,
  validateStaticCertificateAssetPath,
} from '../../lib/exam/staticCertificateAssets';

interface AdminRegularSignatureSectionProps {
  isAdmin: boolean;
  adminUid: string | null;
  storageProvider?: RegularSignatureStorageProvider;
  onSettingsChange?: (settings: RegularLmsSignatureSettings) => void;
}

export function AdminRegularSignatureSection({
  isAdmin,
  adminUid,
  storageProvider = unconfiguredRegularSignatureStorageProvider,
  onSettingsChange,
}: AdminRegularSignatureSectionProps) {
  const [settings, setSettings] = useState<RegularLmsSignatureSettings>(
    DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [assetStatus, setAssetStatus] = useState<'empty' | 'loading' | 'loaded' | 'missing'>('empty');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err' | 'warn'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void loadRegularSignatureConfig()
      .then((loaded) => {
        if (!active) return;
        setSettings(loaded);
        onSettingsChange?.(loaded);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onSettingsChange]);

  const rawPath = settings.signatureImageUrl.trim();
  const isHttpsExternal = rawPath.toLowerCase().startsWith('https://');
  const pathValidation =
    rawPath && !isHttpsExternal
      ? validateStaticCertificateAssetPath(rawPath, 'regular', {
          allowEmpty: true,
          allowSvg: false,
        })
      : { valid: true, sanitizedPath: rawPath };

  useEffect(() => {
    if (!rawPath) {
      setAssetStatus('empty');
      return;
    }
    if (!pathValidation.valid) {
      setAssetStatus('missing');
      return;
    }
    setAssetStatus('loading');
  }, [rawPath, pathValidation.valid]);

  const pushUpdate = (next: RegularLmsSignatureSettings) => {
    setSettings(next);
    onSettingsChange?.(next);
  };

  const handleSaveStaticAsset = () => {
    if (!isAdmin || !adminUid) {
      setNotice({
        type: 'err',
        text: 'नियमित LMS हस्ताक्षर सेटिङ सुरक्षित गर्न प्रशासक अनुमति आवश्यक छ। (Admin authorization required.)',
      });
      return;
    }

    const res = saveRegularStaticAssetConfig({
      signatureImageUrl: settings.signatureImageUrl,
      signerName: settings.signerName,
      signerDesignation: settings.signerDesignation,
      organizationLabel: settings.organizationLabel,
      authorizedConfirmed: settings.authorizedConfirmed,
      updatedBy: adminUid,
    });

    if (!res.ok) {
      setNotice({
        type: 'err',
        text: `${res.reasonNe} (${res.reasonEn})`,
      });
      return;
    }

    const next: RegularLmsSignatureSettings = {
      ...settings,
      signatureImageUrl: res.config.signatureImageUrl,
      signerName: res.config.signerName,
      signerDesignation: res.config.signerDesignation,
      organizationLabel: res.config.organizationLabel,
      authorizedConfirmed: res.config.authorizedConfirmed,
      updatedBy: res.config.updatedBy,
      updatedAt: res.config.updatedAt,
    };
    pushUpdate(next);

    if (res.config.signatureImageUrl && assetStatus === 'missing') {
      setNotice({
        type: 'warn',
        text: `स्थिर पथ सुरक्षित गरियो (${res.config.signatureImageUrl}), तर फाइल अहिले फेला परेन। कृपया वास्तविक अधिकृत PNG फाइल public${res.config.signatureImageUrl} मा राखेर पुनः बिल्ड गर्नुहोस्।`,
      });
      return;
    }

    setNotice({
      type: 'ok',
      text: res.config.signatureImageUrl
        ? `नियमित LMS स्थिर हस्ताक्षर पथ (${res.config.signatureImageUrl}) सुरक्षित गरियो। Base64 वा Firestore write प्रयोग गरिएको छैन।`
        : 'नियमित LMS हस्ताक्षर विवरण सुरक्षित गरियो (Clean Placeholder मोड)।',
    });
  };

  const handleClearStaticAsset = () => {
    if (!isAdmin || !adminUid) {
      setNotice({
        type: 'err',
        text: 'हस्ताक्षर हटाउन प्रशासक अनुमति आवश्यक छ।',
      });
      return;
    }
    clearRegularStaticAssetConfig();
    const cleared: RegularLmsSignatureSettings = {
      ...DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
      signerName: settings.signerName,
      signerDesignation:
        settings.signerDesignation.trim() || DEFAULT_REGULAR_SIGNATURE_DESIGNATION,
      organizationLabel:
        settings.organizationLabel.trim() || DEFAULT_REGULAR_SIGNATURE_ORGANIZATION,
      signatureImageUrl: '',
      authorizedConfirmed: false,
    };
    pushUpdate(cleared);
    setNotice({
      type: 'ok',
      text: 'नियमित LMS स्थिर हस्ताक्षर हटाइयो। अब प्रमाणपत्रमा सफा खाली हस्ताक्षर स्थान देखिनेछ।',
    });
  };

  const handleSaveCloudMetadata = async () => {
    if (!isAdmin || !adminUid) {
      setNotice({
        type: 'err',
        text: 'हस्ताक्षरकर्ता विवरण सुरक्षित गर्न प्रशासक अनुमति आवश्यक छ।',
      });
      return;
    }
    if (rawPath && !isHttpsExternal) {
      setNotice({
        type: 'warn',
        text: 'स्थिर पथ (/assets/certificate/...) हालको Firestore सुरक्षा नियमले स्वीकृति दिँदैन। माथिको "स्थिर पथ सुरक्षित गर्नुहोस्" बटन प्रयोग गर्नुहोस् (Firestore write गरिँदैन)।',
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const saved = await saveRegularSignatureMetadata({
        isAdmin,
        uid: adminUid,
        settings: {
          ...settings,
          signerDesignation:
            settings.signerDesignation.trim() || DEFAULT_REGULAR_SIGNATURE_DESIGNATION,
          organizationLabel:
            settings.organizationLabel.trim() || DEFAULT_REGULAR_SIGNATURE_ORGANIZATION,
        },
      });
      pushUpdate(saved);
      setNotice({
        type: 'ok',
        text: 'नियमित LMS हस्ताक्षरकर्ता विवरण सुरक्षित गरियो।',
      });
    } catch {
      setNotice({
        type: 'err',
        text: 'विवरण Firestore मा सुरक्षित गर्न सकिएन। कृपया regularCertificateConfig सुरक्षा नियमहरू तैनात भएपछि पुनः प्रयास गर्नुहोस्।',
      });
    } finally {
      setBusy(false);
    }
  };

  const showPreviewImage = Boolean(rawPath) && pathValidation.valid && assetStatus !== 'missing';

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0D1B3E] flex items-center justify-center text-[#FDE68A] shrink-0">
            <PenTool className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-[#0D1B3E]">
              Ai Sikau नियमित LMS प्रमाणपत्र हस्ताक्षर व्यवस्थापन (Static Asset MVP)
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">
              Regular LMS (AISIKAU_LMS) का लागि मात्र। संस्थागत / वडा छाप र हस्ताक्षरबाट पूर्ण रूपमा अलग राखिएको छ।
            </p>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
            !rawPath
              ? 'bg-[#E2E8F0] text-[#475569]'
              : assetStatus === 'loaded'
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : assetStatus === 'missing'
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#EFF6FF] text-[#1D4ED8]'
          }`}
        >
          {!rawPath
            ? 'No Signature Set'
            : assetStatus === 'loaded'
              ? 'Static Asset Loaded'
              : assetStatus === 'missing'
                ? 'Asset Missing / Invalid'
                : 'Checking Asset...'}
        </span>
      </div>

      {/* Spark-Free Static Asset Info */}
      {!storageProvider.isConfigured && (
        <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] text-xs flex items-start gap-2.5">
          <FolderOpen className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">
              Spark Free Plan MVP — सार्वजनिक Static Asset पथ प्रयोग गर्नुहोस् (No Blaze / No Base64)
            </p>
            <p className="leading-relaxed">
              कुनै बाह्य storage वा Blaze बिलिङ सक्रिय छैन र Base64 छवि Firestore वा localStorage मा राखिँदैन।{' '}
              <code className="font-mono bg-white/80 px-1 rounded">/assets/certificate/...</code>{' '}
              पथ प्रयोग गर्नुहोस्। कृपया सार्वजनिक प्रदर्शनका लागि अधिकृत हस्ताक्षर छवि मात्र प्रयोग गर्नुहोस्।
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-xs text-[#64748B] py-4 text-center">हस्ताक्षर सेटिङ लोड हुँदैछ...</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Static Asset Path & Preview */}
          <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#172033]">
                स्थिर हस्ताक्षर छवि पथ (Static Signature Asset Path)
              </span>
              <span className="text-[11px] text-[#64748B]">PNG / JPG / WEBP</span>
            </div>

            {/* Preview Box with Real Load / Error Detection */}
            <div className="h-24 rounded-lg bg-[#F8FAFC] border border-dashed border-[#CBD5E1] flex items-center justify-center p-2 overflow-hidden">
              {showPreviewImage ? (
                <img
                  key={rawPath}
                  src={rawPath}
                  alt={settings.signerName || settings.signerDesignation}
                  onLoad={() => setAssetStatus('loaded')}
                  onError={() => setAssetStatus('missing')}
                  className="max-h-full max-w-full object-contain"
                />
              ) : assetStatus === 'missing' && rawPath ? (
                <div
                  data-testid="regular-signature-missing-warning"
                  className="flex flex-col items-center gap-1 text-center px-3"
                >
                  <ShieldAlert className="w-5 h-5 text-[#D97706]" aria-hidden="true" />
                  <span className="text-[11px] font-bold text-[#92400E]">
                    {pathValidation.valid
                      ? 'छवि फाइल फेला परेन (Asset Missing / 404)'
                      : pathValidation.reasonEn}
                  </span>
                </div>
              ) : (
                <span className="text-xs font-semibold text-[#94A3B8]">
                  कुनै हस्ताक्षर छवि छानिएको छैन (Clean Placeholder)
                </span>
              )}
            </div>

            {/* Quick Presets */}
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">
                उपलब्ध / प्रस्तावित विकल्प छान्नुहोस् (Preset)
              </span>
              <select
                value={
                  REGULAR_SIGNATURE_ASSET_PRESETS.some((p) => p.path === settings.signatureImageUrl)
                    ? settings.signatureImageUrl
                    : '__custom__'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__custom__') return;
                  pushUpdate({
                    ...settings,
                    signatureImageUrl: val,
                    authorizedConfirmed: val ? settings.authorizedConfirmed : false,
                  });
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

            {/* Direct Asset Path Input */}
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">
                Asset Path (e.g. /assets/certificate/regular/sarbodaya-signature.png)
              </span>
              <input
                type="text"
                value={settings.signatureImageUrl}
                onChange={(e) =>
                  pushUpdate({
                    ...settings,
                    signatureImageUrl: e.target.value,
                  })
                }
                placeholder="/assets/certificate/regular/sarbodaya-signature.png"
                className={`w-full px-3 py-2 font-mono text-xs rounded-lg border bg-white ${
                  !pathValidation.valid
                    ? 'border-[#DC2626] text-[#991B1B]'
                    : assetStatus === 'missing' && rawPath
                      ? 'border-[#D97706]'
                      : 'border-[#CBD5E1]'
                }`}
              />
              {!pathValidation.valid && (
                <p className="text-[11px] font-medium text-[#DC2626]">
                  {pathValidation.reasonNe} ({pathValidation.reasonEn})
                </p>
              )}
              {pathValidation.valid && rawPath && assetStatus === 'missing' && (
                <p className="text-[11px] font-medium text-[#B45309]">
                  चेतावनी: फाइल <code className="font-mono">public{rawPath}</code> फेला परेन। वास्तविक अधिकृत PNG राखेर पुनः बिल्ड नगरेसम्म प्रमाणपत्रमा खाली placeholder मात्र देखिनेछ।
                </p>
              )}
            </label>

            <label className="flex items-start gap-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.authorizedConfirmed}
                onChange={(e) =>
                  pushUpdate({ ...settings, authorizedConfirmed: e.target.checked })
                }
                className="w-4 h-4 accent-[#0D1B3E] mt-0.5 shrink-0"
              />
              <span>
                म पुष्टि गर्छु कि यो सार्वजनिक हस्ताक्षर छवि Sarbodaya Tech – Ai Sikau Regular LMS प्रमाणपत्र जारी गर्न अधिकृत छ।
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || !isAdmin || !pathValidation.valid}
                onClick={handleSaveStaticAsset}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>स्थिर पथ सुरक्षित गर्नुहोस्</span>
              </button>

              {rawPath && (
                <button
                  type="button"
                  disabled={busy || !isAdmin}
                  onClick={handleClearStaticAsset}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>हटाउनुहोस्</span>
                </button>
              )}
            </div>
          </div>

          {/* Signer Metadata */}
          <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">
                हस्ताक्षरकर्ताको नाम (Signer Name — Optional)
              </span>
              <input
                type="text"
                maxLength={80}
                value={settings.signerName}
                onChange={(e) => pushUpdate({ ...settings, signerName: e.target.value })}
                placeholder="जस्तै: अधिकृत हस्ताक्षरकर्ताको पूरा नाम"
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#CBD5E1] bg-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">
                पद / उपाधि (Designation / Title)
              </span>
              <input
                type="text"
                maxLength={80}
                value={settings.signerDesignation}
                onChange={(e) => pushUpdate({ ...settings, signerDesignation: e.target.value })}
                placeholder={DEFAULT_REGULAR_SIGNATURE_DESIGNATION}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#CBD5E1] bg-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">
                संस्थाको नाम (Organization Label)
              </span>
              <input
                type="text"
                maxLength={100}
                value={settings.organizationLabel}
                onChange={(e) => pushUpdate({ ...settings, organizationLabel: e.target.value })}
                placeholder={DEFAULT_REGULAR_SIGNATURE_ORGANIZATION}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#CBD5E1] bg-white"
              />
            </label>

            <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#475569] leading-relaxed">
              नोट: स्थिर पथ सेटिङ यो ब्राउजरमा सुरक्षित हुन्छ (कुनै Firestore write वा Base64 छैन)। सबै शिक्षार्थी उपकरणमा एउटै हस्ताक्षर देखाउन अधिकृत PNG फाइल repo मा राखेर पूर्वनिर्धारित पथ सेट गर्नुपर्छ।
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || !isAdmin}
                onClick={handleClearStaticAsset}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>रिसेट</span>
              </button>
              {isHttpsExternal && (
                <button
                  type="button"
                  disabled={busy || !isAdmin}
                  onClick={() => void handleSaveCloudMetadata()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cloud Metadata सुरक्षित गर्नुहोस्</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div
          role={notice.type === 'err' ? 'alert' : 'status'}
          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
            notice.type === 'ok'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
              : notice.type === 'warn'
                ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{notice.text}</span>
        </div>
      )}
    </div>
  );
}
