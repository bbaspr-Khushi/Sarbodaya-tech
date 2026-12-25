import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useLanguage } from '../../contexts/LanguageContext';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
  onAction?: () => void;
}

export function PWAInstallButton({
  compact = false,
  fullWidth = false,
  onAction,
}: PWAInstallButtonProps) {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const baseButtonClasses = `inline-flex items-center justify-center gap-2 font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#2563EB]/25 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
    fullWidth ? 'w-full px-4 py-3 text-sm min-h-[44px]' : compact ? 'px-3 py-2 text-xs min-h-[44px]' : 'px-4 py-2.5 text-sm min-h-[44px]'
  }`;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          onAction?.();
          void install();
        }}
        className={baseButtonClasses}
        title={t('pwa.installFull')}
      >
        <Download className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
        <span>{t('pwa.install')}</span>
      </button>
    );
  }

  if (isIOS) {
    const closeGuide = () => {
      setShowIOSGuide(false);
      onAction?.();
    };
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={baseButtonClasses}
        >
          <Smartphone className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
          <span>{t('pwa.install')}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#080E1C]/65 backdrop-blur-sm p-3 sm:p-4 safe-pb safe-px"
            onClick={closeGuide}
          >
            <div
              className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="ios-install-title"
                  className="font-display text-lg font-bold text-[#172033]"
                >
                  {t('pwa.iosTitle')}
                </h3>
                <button
                  type="button"
                  onClick={closeGuide}
                  aria-label={t('common.close')}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl text-[#64748B] hover:text-[#172033] hover:bg-[#F7F9FC] border border-transparent hover:border-[#E5EAF2] cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <ol className="space-y-2.5 text-sm text-[#334155] list-decimal list-inside leading-relaxed">
                <li>
                  {t('pwa.iosStep1Pre')}{' '}
                  <strong className="font-semibold text-[#172033]">Share</strong>{' '}
                  {t('pwa.iosStep1Post')}
                </li>
                <li>
                  {t('pwa.iosStep2Pre')}{' '}
                  <strong className="font-semibold text-[#172033]">Add to Home Screen</strong>
                  {t('pwa.iosStep2Post')}
                </li>
              </ol>
              <button
                type="button"
                onClick={closeGuide}
                className="w-full py-3 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {t('common.understood')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
