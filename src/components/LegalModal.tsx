import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface LegalModalProps {
  type: 'privacy' | 'terms' | null;
  onClose: () => void;
}

export function LegalModal({ type, onClose }: LegalModalProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!type) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [type, onClose]);

  if (!type) return null;

  const isPrivacy = type === 'privacy';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2563EB]/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-[#E5EAF2] p-6 sm:p-8 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#E5EAF2] pb-4">
          <h2 id="legal-modal-title" className="font-display text-xl font-semibold text-[#172033]">
            {isPrivacy ? t('legal.privacyTitle') : t('legal.termsTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="w-9 h-9 rounded-lg bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] text-[#172033] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {isPrivacy ? (
          <div className="space-y-3 text-sm text-[#172033] leading-relaxed">
            <p>{t('legal.privacyP1')}</p>
            <p>{t('legal.privacyP2')}</p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-[#172033] leading-relaxed">
            <p>{t('legal.termsP1')}</p>
            <p>{t('legal.termsP2')}</p>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
          >
            {t('common.understood')}
          </button>
        </div>
      </div>
    </div>
  );
}
