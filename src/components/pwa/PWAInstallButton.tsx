import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 font-medium text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#0F766E]/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
          compact ? 'px-3 py-1.5 text-xs min-h-[38px]' : 'px-3.5 py-2 text-xs sm:text-sm min-h-[42px]'
        }`}
        title="Ai Sikau एप उपकरणमा इन्स्टल गर्नुहोस्"
      >
        <Download className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
        <span>एप इन्स्टल</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 font-medium text-[#0F766E] bg-[#F0FDFA] hover:bg-[#CCFBF1] border border-[#0F766E]/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
            compact ? 'px-3 py-1.5 text-xs min-h-[38px]' : 'px-3.5 py-2 text-xs sm:text-sm min-h-[42px]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
          <span>एप थप्नुहोस्</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/60 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white border border-[#E2E8F0] p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h3 id="ios-install-title" className="font-display text-lg font-semibold text-[#142B4A]">
                  iPhone / iPad मा Ai Sikau थप्नुहोस्
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="बन्द गर्नुहोस्"
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#142B4A] hover:bg-[#F7F9FC] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-[#1E293B] list-decimal list-inside leading-relaxed">
                <li>
                  Safari को तल वा माथि रहेको <strong className="font-semibold text-[#142B4A]">Share</strong> बटन थिच्नुहोस्।
                </li>
                <li>
                  तल स्क्रोल गरी <strong className="font-semibold text-[#142B4A]">Add to Home Screen</strong> छान्नुहोस्।
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 min-h-[44px] rounded-xl bg-[#142B4A] hover:bg-[#0F223B] text-white text-sm font-semibold cursor-pointer"
              >
                बुझियो
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
