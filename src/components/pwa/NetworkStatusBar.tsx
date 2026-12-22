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
  hasBottomNav?: boolean;
}

export function NetworkStatusBar({
  onlineState,
  pwaState,
  hasBottomNav = false,
}: NetworkStatusBarProps) {
  const showOffline = !onlineState.isOnline;
  const showReconnected = onlineState.isOnline && onlineState.justReconnected;
  const showUpdate = pwaState.updateAvailable;
  const showOfflineReady = pwaState.offlineReady && !showOffline && !showUpdate;
  const showTopStrip = showOffline || showReconnected || showOfflineReady;

  if (!showTopStrip && !showUpdate) {
    return null;
  }

  return (
    <>
      {showTopStrip && (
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
          </div>
        </div>
      )}

      {showUpdate && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed z-40 left-3 right-3 sm:left-auto sm:right-5 sm:w-auto sm:max-w-[360px] lg:bottom-5 print:hidden ${
            hasBottomNav
              ? 'bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))]'
              : 'bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]'
          }`}
        >
          <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-[#0D1B3E]/95 backdrop-blur-md border border-white/15 px-3.5 py-2 text-white shadow-xl shadow-[#080E1C]/35">
            <div className="flex items-center gap-2 min-w-0">
              <RefreshCw
                className={`w-4 h-4 text-[#38BDF8] shrink-0 ${
                  pwaState.applyingUpdate ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span className="text-xs sm:text-sm font-medium text-white whitespace-nowrap truncate">
                Update available
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={pwaState.dismissUpdate}
                className="px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => void pwaState.applyUpdate()}
                disabled={pwaState.applyingUpdate}
                className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#080E1C] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {pwaState.applyingUpdate ? 'Updating...' : 'Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
