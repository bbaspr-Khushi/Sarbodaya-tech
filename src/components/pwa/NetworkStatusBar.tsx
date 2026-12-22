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
          onDarkSurface ? 'text-[#F4A62A]' : 'text-[#B45309]'
        }`}
      >
        <WifiOff
          className={`w-3.5 h-3.5 shrink-0 ${onDarkSurface ? 'text-[#F4A62A]' : 'text-[#D97706]'}`}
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
        className={`w-3.5 h-3.5 shrink-0 ${onDarkSurface ? 'text-[#F4A62A]' : 'text-[#0F766E]'}`}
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
    <div className="border-b border-[#E2E8F0] bg-[#FFFFFF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 space-y-1.5">
        {showOffline && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 text-xs text-[#92400E]"
          >
            <div className="flex items-center gap-2">
              <WifiOff className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
              <span>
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
            className="flex items-center justify-between gap-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 text-xs text-[#15803D]"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
              <span>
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
              className="text-[#15803D] hover:text-[#142B4A] p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {showOfflineReady && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 text-xs text-[#1E40AF]"
          >
            <span>
              Ai Sikau आवश्यक अफलाइन प्रयोगका लागि तयार भयो (अभ्यास डेटा यस उपकरणमा सुरक्षित रहन्छ)।
            </span>
            <button
              type="button"
              onClick={pwaState.dismissOfflineReady}
              aria-label="सूचना बन्द गर्नुहोस्"
              className="text-[#2563EB] hover:text-[#142B4A] p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {showUpdate && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 text-xs text-[#1E3A8A]"
          >
            <div className="flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
              <span>
                Ai Sikau को नयाँ संस्करण तयार छ। तपाईँको हालको काम सुरक्षित राख्दै सुरक्षित रूपमा अद्यावधिक गर्न सक्नुहुन्छ।
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void pwaState.applyUpdate()}
                disabled={pwaState.applyingUpdate}
                className="px-3 py-1.5 min-h-[36px] rounded-md bg-[#0F766E] hover:bg-[#0D645D] text-white font-semibold cursor-pointer disabled:opacity-60"
              >
                {pwaState.applyingUpdate ? 'अद्यावधिक हुँदै...' : 'अद्यावधिक लागू गर्नुहोस्'}
              </button>
              <button
                type="button"
                onClick={pwaState.dismissUpdate}
                className="px-2.5 py-1.5 min-h-[36px] rounded-md bg-white border border-[#E2E8F0] text-[#1E293B] hover:bg-[#F7F9FC] cursor-pointer"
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
