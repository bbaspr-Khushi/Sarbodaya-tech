import { AlertTriangle, CheckCircle2, Clock, HardDrive, WifiOff } from 'lucide-react';
import { SyncStatusSnapshot } from '../../lib/syncManager';

interface SyncStatusIndicatorProps {
  snapshot: SyncStatusSnapshot;
  isSignedIn: boolean;
}

export function SyncStatusIndicator({ snapshot, isSignedIn }: SyncStatusIndicatorProps) {
  if (!isSignedIn) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
        {snapshot.isOnline ? (
          <HardDrive className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
        )}
        <span>
          {snapshot.isOnline
            ? 'अतिथि सत्र (लगइन पछि यस उपकरणमा सुरक्षित हुन्छ)'
            : 'Offline – अस्थायी सत्र'}
        </span>
      </span>
    );
  }

  switch (snapshot.state) {
    case 'offline':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-[#92400E] font-semibold tabular-nums">
          <WifiOff className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
          <span>
            Offline – यस उपकरणमा सुरक्षित
            {snapshot.pendingCount > 0 ? ` (${snapshot.pendingCount} प्रतीक्षारत)` : ''}
          </span>
        </span>
      );

    case 'error':
      return (
        <span
          title={snapshot.lastError ?? undefined}
          className="inline-flex items-center gap-1.5 text-xs text-[#DC2626] font-semibold tabular-nums"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            Sync error – पुनः प्रयास गरिनेछ ({snapshot.errorCount})
          </span>
        </span>
      );

    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-[#2563EB] font-semibold tabular-nums">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            Pending sync ({snapshot.pendingCount}) –{' '}
            {snapshot.cloudSyncEnabled
              ? 'समक्रमण हुँदैछ'
              : 'इन्टरनेट वा Cloud स्वीकृतिको प्रतीक्षामा'}
          </span>
        </span>
      );

    case 'synced':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-[#15803D] font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Synced – समक्रमण पुष्टि भयो</span>
        </span>
      );

    case 'idle':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B] font-medium">
          <HardDrive className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
          <span>यस उपकरणमा सुरक्षित (IndexedDB तयार)</span>
        </span>
      );
  }
}
