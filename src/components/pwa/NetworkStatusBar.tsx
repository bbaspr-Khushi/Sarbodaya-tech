import { CheckCircle2, RefreshCw, Wifi, WifiOff, X } from 'lucide-react';
import { OnlineStatusState } from '../../hooks/useOnlineStatus';
import { PwaLifecycleState } from '../../hooks/usePwaLifecycle';

interface NetworkStatusBadgeProps {
  onlineState: OnlineStatusState;
  onDarkSurface?: boolean;
}

export function NetworkStatusBadge({
  onlineState,
  onDarkSurface = false,
}: NetworkStatusBadgeProps) {
  if (!onlineState.isOnline) {
    return (
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
          onDarkSurface ? 'text-[#FDE68A]' : 'text-[#B45309]'
        }`}
      >
        <WifiOff
          className={`w-3.5 h-3.5 shrink-0 ${onDarkSurface ? 'text-[#FBBF24]' : 'text-[#D97706]'}`}
          aria-hidden="true"
        />
        <span>Offline – Using available local resources</span>
      </span>
    );
  }

  if (onlineState.justReconnected) {
    return (
      <span
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
          onDarkSurface ? 'text-emerald-300' : 'text-[#15803D]'
        }`}
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Reconnected – Internet restored</span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 text-xs ${
        onDarkSurface ? 'text-slate-200' : 'text-[#64748B]'
      }`}
    >
      <Wifi
        className={`w-3.5 h-3.5 shrink-0 ${onDarkSurface ? 'text-[#38BDF8]' : 'text-[#0284C7]'}`}
        aria-hidden="true"
      />
      <span>Online – Internet connected</span>
    </span>
  );
}

interface NetworkStatusBarProps {
  onlineState: OnlineStatusState;
  pwaState: PwaLifecycleState;
}

export function NetworkStatusBar({ onlineState, pwaState }: NetworkStatusBarProps) {
  const showOffline = !onlineState.isOnline;
  const showReconnected = onlineState.isOnline && onlineState.justReconnected;
  const showUpdate = pwaState.updateAvailable;
  const showOfflineReady = pwaState.offlineReady && !showOffline && !showUpdate;

  if (!showOffline && !showReconnected && !showUpdate && !showOfflineReady) {
    return null;
  }

  return (
    <div className="border-b border-[#E5EAF2] bg-[#FFFFFF] safe-px print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 space-y-2">
        {showOffline && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs sm:text-sm text-[#92400E]"
          >
            <div className="flex items-start gap-2">
              <WifiOff className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-snug">
                <strong className="font-semibold text-[#92400E]">
                  Offline – Using available local resources.
                </strong>{' '}
                अफलाइनमा कोर्स संरचना र IndexedDB अभ्यास चल्छ; Google लगइन र क्लाउड सिंकका लागि इन्टरनेट चाहिन्छ।
              </span>
            </div>
          </div>
        )}

        {showReconnected && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-2 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] pl-3.5 pr-1 py-1 text-xs sm:text-sm text-[#15803D]"
          >
            <div className="flex items-start gap-2 py-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-snug">
                <strong className="font-semibold">
                  Reconnected – Internet restored.
                </strong>{' '}
                तपाईँको डेटा समक्रमण स्थिति तल Sync सूचकमा देखिनेछ।
              </span>
            </div>
            <button
              type="button"
              onClick={onlineState.dismissReconnected}
              aria-label="सूचना बन्द गर्नुहोस्"
              className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#15803D] hover:text-[#172033] hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {showOfflineReady && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-2 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] pl-3.5 pr-1 py-1 text-xs sm:text-sm text-[#1E40AF]"
          >
            <span className="py-1.5 leading-snug">
              Ai Sikau आवश्यक स्थानीय प्रयोगका लागि तयार भयो (अभ्यास डेटा यस उपकरणमा सुरक्षित रहन्छ)।
            </span>
            <button
              type="button"
              onClick={pwaState.dismissOfflineReady}
              aria-label="सूचना बन्द गर्नुहोस्"
              className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#2563EB] hover:text-[#172033] hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {showUpdate && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 text-xs sm:text-sm text-[#1E3A8A]"
          >
            <div className="flex items-start gap-2">
              <RefreshCw className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-snug">
                Ai Sikau को नयाँ संस्करण तयार छ। तपाईँको हालको काम सुरक्षित राख्दै सुरक्षित रूपमा अद्यावधिक गर्न सक्नुहुन्छ।
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void pwaState.applyUpdate()}
                disabled={pwaState.applyingUpdate}
                className="flex-1 sm:flex-none px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60 transition-colors"
              >
                {pwaState.applyingUpdate ? 'अद्यावधिक हुँदै...' : 'अद्यावधिक लागू गर्नुहोस्'}
              </button>
              <button
                type="button"
                onClick={pwaState.dismissUpdate}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white border border-[#BFDBFE] text-[#172033] text-xs sm:text-sm font-medium hover:bg-[#F7F9FC] cursor-pointer transition-colors"
              >
                पछि
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
