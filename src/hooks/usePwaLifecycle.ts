import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export interface PwaLifecycleState {
  supported: boolean;
  updateAvailable: boolean;
  offlineReady: boolean;
  applyingUpdate: boolean;
  registrationError: string | null;
  applyUpdate: () => Promise<void>;
  dismissUpdate: () => void;
  dismissOfflineReady: () => void;
}

export function usePwaLifecycle(): PwaLifecycleState {
  const supported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator;

  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    if (!supported) return;

    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          // Wait for explicit learner confirmation — never force reload mid-session
          setUpdateAvailable(true);
        },
        onOfflineReady() {
          setOfflineReady(true);
        },
        onRegisterError(err) {
          const msg = err instanceof Error ? err.message : 'Service Worker registration skipped';
          setRegistrationError(msg);
        },
      });
      updateSwRef.current = updateSW;
    } catch (err) {
      setRegistrationError(
        err instanceof Error ? err.message : 'Service Worker unsupported in this context'
      );
    }
  }, [supported]);

  const applyUpdate = useCallback(async () => {
    if (!updateSwRef.current) return;
    setApplyingUpdate(true);
    try {
      await updateSwRef.current(true);
    } catch {
      setApplyingUpdate(false);
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    setUpdateAvailable(false);
  }, []);

  const dismissOfflineReady = useCallback(() => {
    setOfflineReady(false);
  }, []);

  return {
    supported,
    updateAvailable,
    offlineReady,
    applyingUpdate,
    registrationError,
    applyUpdate,
    dismissUpdate,
    dismissOfflineReady,
  };
}
