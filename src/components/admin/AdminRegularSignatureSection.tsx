import { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  PenTool,
  Save,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
  DEFAULT_REGULAR_SIGNATURE_DESIGNATION,
  DEFAULT_REGULAR_SIGNATURE_ORGANIZATION,
  RegularLmsSignatureSettings,
  RegularSignatureError,
  RegularSignatureStorageProvider,
  removeRegularSignatureWithAuth,
  unconfiguredRegularSignatureStorageProvider,
  uploadRegularSignatureWithAuth,
  validateSignatureFile,
} from '../../lib/exam/regularSignatureConfig';
import {
  loadRegularSignatureConfig,
  saveRegularSignatureMetadata,
} from '../../lib/exam/regularSignatureFirestore';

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
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err' | 'warn'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!isAdmin || !adminUid) {
      setNotice({
        type: 'err',
        text: 'हस्ताक्षर अपलोड गर्न प्रशासक अनुमति आवश्यक छ। (Admin authorization required.)',
      });
      return;
    }

    // Validate header magic bytes before touching any storage provider
    let headerBytes: Uint8Array | undefined;
    try {
      headerBytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    } catch {
      headerBytes = undefined;
    }

    const validation = validateSignatureFile({
      name: file.name,
      type: file.type,
      size: file.size,
      bytes: headerBytes,
    });

    if (!validation.valid) {
      setNotice({
        type: 'err',
        text: `${validation.messageNe ?? 'अमान्य फाइल।'} (${validation.messageEn ?? 'Invalid file.'})`,
      });
      return;
    }

    if (!settings.authorizedConfirmed) {
      setNotice({
        type: 'warn',
        text: 'अपलोड गर्नुअघि तलको "म पुष्टि गर्छु कि यो हस्ताक्षर अधिकृत हो" बाकस चिन्ह लगाउनुहोस्। (Please confirm authorization first.)',
      });
      return;
    }

    if (!storageProvider.isConfigured) {
      setNotice({
        type: 'warn',
        text: 'फाइल प्रमाणीकरण सफल भयो (PNG/JPEG, ≤२ MB), तर सुरक्षित छवि भण्डारण (Storage Provider) कन्फिगर नगरिएकाले अपलोड सुरक्षित रूपमा रोकिएको छ। Firestore मा base64 छवि राखिँदैन र अघिल्लो सेटिङ यथावत छ।',
      });
      return;
    }

    setBusy(true);
    setUploadProgress(0);
    setNotice(null);
    const previousSettings = settings;
    try {
      const updated = await uploadRegularSignatureWithAuth({
        auth: { isAdmin, uid: adminUid },
        file,
        authorizedConfirmed: settings.authorizedConfirmed,
        previousSettings,
        storageProvider,
        onProgress: (pct) => setUploadProgress(pct),
      });
      const persisted = await saveRegularSignatureMetadata({
        isAdmin,
        uid: adminUid,
        settings: updated,
      });
      setSettings(persisted);
      onSettingsChange?.(persisted);
      setNotice({
        type: 'ok',
        text: 'नियमित LMS हस्ताक्षर सफलतापूर्वक अपलोड र सुरक्षित गरियो।',
      });
    } catch (err) {
      setSettings(previousSettings);
      if (err instanceof RegularSignatureError) {
        setNotice({ type: 'err', text: `${err.messageNe} (${err.messageEn})` });
      } else {
        setNotice({
          type: 'err',
          text: 'हस्ताक्षर अपलोड असफल भयो। अघिल्लो सेटिङ सुरक्षित राखिएको छ।',
        });
      }
    } finally {
      setBusy(false);
      setUploadProgress(null);
    }
  };

  const handleRemoveSignature = async () => {
    if (!isAdmin || !adminUid) {
      setNotice({
        type: 'err',
        text: 'हस्ताक्षर हटाउन प्रशासक अनुमति आवश्यक छ।',
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    const previousSettings = settings;
    try {
      const cleared = await removeRegularSignatureWithAuth({
        auth: { isAdmin, uid: adminUid },
        previousSettings,
        storageProvider,
      });
      const persisted = await saveRegularSignatureMetadata({
        isAdmin,
        uid: adminUid,
        settings: cleared,
      });
      setSettings(persisted);
      onSettingsChange?.(persisted);
      setNotice({
        type: 'ok',
        text: 'नियमित LMS हस्ताक्षर हटाइयो। अब प्रमाणपत्रमा सफा खाली हस्ताक्षर स्थान देखिनेछ।',
      });
    } catch (err) {
      setSettings(previousSettings);
      if (err instanceof RegularSignatureError) {
        setNotice({ type: 'err', text: `${err.messageNe} (${err.messageEn})` });
      } else {
        setNotice({
          type: 'err',
          text: 'हस्ताक्षर हटाउन सकिएन। अघिल्लो सेटिङ सुरक्षित राखिएको छ।',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMetadata = async () => {
    if (!isAdmin || !adminUid) {
      setNotice({
        type: 'err',
        text: 'हस्ताक्षरकर्ता विवरण सुरक्षित गर्न प्रशासक अनुमति आवश्यक छ।',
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
      setSettings(saved);
      onSettingsChange?.(saved);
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

  const hasSavedImage = Boolean(settings.signatureImageUrl);

  return (
    <div className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0D1B3E] flex items-center justify-center text-[#FDE68A] shrink-0">
            <PenTool className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-[#0D1B3E]">
              Ai Sikau नियमित LMS प्रमाणपत्र हस्ताक्षर व्यवस्थापन
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">
              Regular LMS प्रमाणपत्रका लागि मात्र। वडा आधिकारिक प्रमाणपत्रका हस्ताक्षर वा छापमा कुनै असर गर्दैन।
            </p>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
            hasSavedImage
              ? 'bg-[#DCFCE7] text-[#15803D]'
              : 'bg-[#E2E8F0] text-[#475569]'
          }`}
        >
          {hasSavedImage ? 'Signature Configured' : 'No Signature Uploaded'}
        </span>
      </div>

      {/* Storage Availability Notice (Honest & Non-Blaze) */}
      {!storageProvider.isConfigured && (
        <div className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-xs flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">
              सुरक्षित छवि भण्डारण कन्फिगर हुन बाँकी (Storage Provider: NOT VERIFIED)
            </p>
            <p className="leading-relaxed">
              यो प्रोजेक्ट Spark/निःशुल्क योजनामा छ र Blaze बिलिङ सक्रिय गरिएको छैन। Firestore मा base64 छवि भण्डारण सुरक्षित हुँदैन, त्यसैले स्वीकृत छवि भण्डारण प्रदायक जडान नभएसम्म क्लाउड अपलोड सुरक्षित रूपमा रोकिएको छ। PNG/JPG प्रमाणीकरण र हस्ताक्षरकर्ता विवरण यहाँबाट व्यवस्थापन गर्न सकिन्छ।
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-xs text-[#64748B] py-4 text-center">हस्ताक्षर सेटिङ लोड हुँदैछ...</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Upload & Current Signature Preview */}
          <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#172033]">
                हस्ताक्षर छवि (PNG / JPG, Max 2 MB)
              </span>
              <span className="text-[11px] text-[#64748B]">Transparent PNG सिफारिस</span>
            </div>

            <div className="h-24 rounded-lg bg-[#F8FAFC] border border-dashed border-[#CBD5E1] flex items-center justify-center p-2 overflow-hidden">
              {hasSavedImage ? (
                <img
                  src={settings.signatureImageUrl}
                  alt={settings.signerName || settings.signerDesignation}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <span className="text-xs font-semibold text-[#94A3B8]">
                  कुनै हस्ताक्षर छवि अपलोड गरिएको छैन (Clean Placeholder)
                </span>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,.png,.jpg,.jpeg"
              onChange={(e) => void handleFileSelect(e)}
              className="hidden"
            />

            {uploadProgress !== null && (
              <div className="space-y-1">
                <div className="h-2 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                  <div
                    className="h-full bg-[#0D1B3E] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#475569] tabular-nums">
                  अपलोड हुँदैछ: {uploadProgress}%
                </p>
              </div>
            )}

            <label className="flex items-start gap-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.authorizedConfirmed}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, authorizedConfirmed: e.target.checked }))
                }
                className="w-4 h-4 accent-[#0D1B3E] mt-0.5 shrink-0"
              />
              <span>
                म पुष्टि गर्छु कि अपलोड गरिने हस्ताक्षर Sarbodaya Tech – Ai Sikau प्रमाणपत्र जारी गर्न पूर्ण रूपमा अधिकृत छ।
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || !isAdmin}
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 text-xs font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-lg cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{hasSavedImage ? 'हस्ताक्षर बदल्नुहोस् (Replace)' : 'हस्ताक्षर अपलोड / जाँच'}</span>
              </button>

              {hasSavedImage && (
                <button
                  type="button"
                  disabled={busy || !isAdmin}
                  onClick={() => void handleRemoveSignature()}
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
                onChange={(e) => {
                  const next = { ...settings, signerName: e.target.value };
                  setSettings(next);
                  onSettingsChange?.(next);
                }}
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
                onChange={(e) => {
                  const next = { ...settings, signerDesignation: e.target.value };
                  setSettings(next);
                  onSettingsChange?.(next);
                }}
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
                onChange={(e) => {
                  const next = { ...settings, organizationLabel: e.target.value };
                  setSettings(next);
                  onSettingsChange?.(next);
                }}
                placeholder={DEFAULT_REGULAR_SIGNATURE_ORGANIZATION}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[#CBD5E1] bg-white"
              />
            </label>

            <button
              type="button"
              disabled={busy || !isAdmin}
              onClick={() => void handleSaveMetadata()}
              className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>हस्ताक्षरकर्ता विवरण सुरक्षित गर्नुहोस्</span>
            </button>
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
