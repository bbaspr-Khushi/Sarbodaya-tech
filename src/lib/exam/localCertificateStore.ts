import { Timestamp } from 'firebase/firestore';
import { LevelId } from '../../data/platformContent';
import { WorkshopCertificateRecord } from './workshopFirestore';

const STORAGE_KEY_PREFIX = 'ai_sikau_local_certificates_';

interface SerializedCertificateRecord {
  certificateId: string;
  userId: string;
  attemptId: string;
  learnerName: string;
  phoneNumber: string;
  certificateLevel: LevelId;
  status: 'valid' | 'revoked';
  issuedAtMillis?: number;
}

function createTimestampFromMillis(millis?: number): Timestamp {
  if (typeof millis === 'number' && Number.isFinite(millis)) {
    return Timestamp.fromMillis(millis);
  }
  return Timestamp.now();
}

/**
 * Loads locally persisted certificates for an authenticated user.
 */
export function getLocalCertificates(uid: string): WorkshopCertificateRecord[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed: SerializedCertificateRecord[] = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((c) => c && typeof c.certificateId === 'string' && c.userId === uid)
      .map((c) => ({
        certificateId: c.certificateId,
        userId: c.userId,
        attemptId: c.attemptId || '',
        learnerName: c.learnerName || '',
        phoneNumber: c.phoneNumber || '',
        certificateLevel: c.certificateLevel || 'basic',
        status: c.status === 'revoked' ? 'revoked' : 'valid',
        issuedAt: createTimestampFromMillis(c.issuedAtMillis),
      }));
  } catch {
    return [];
  }
}

export function saveLocalCertificatesList(
  uid: string,
  certificates: WorkshopCertificateRecord[]
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    const serialized: SerializedCertificateRecord[] = certificates.map((c) => {
      let millis = Date.now();
      if (c.issuedAt && typeof c.issuedAt.toMillis === 'function') {
        millis = c.issuedAt.toMillis();
      } else if (
        c.issuedAt &&
        typeof (c.issuedAt as unknown as { seconds: number }).seconds === 'number'
      ) {
        millis = (c.issuedAt as unknown as { seconds: number }).seconds * 1000;
      }
      return {
        certificateId: c.certificateId,
        userId: c.userId,
        attemptId: c.attemptId,
        learnerName: c.learnerName,
        phoneNumber: c.phoneNumber,
        certificateLevel: c.certificateLevel,
        status: c.status,
        issuedAtMillis: millis,
      };
    });
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${uid}`, JSON.stringify(serialized));
  } catch {
    // Ignore storage quota or serialization errors in restricted contexts
  }
}

/**
 * Persists a new or updated certificate record into the user's local storage.
 * Ensures one valid certificate per level is prioritized while keeping records intact.
 */
export function saveLocalCertificate(
  uid: string,
  certificate: WorkshopCertificateRecord
): WorkshopCertificateRecord[] {
  if (typeof window === 'undefined' || !uid) return [certificate];
  const existing = getLocalCertificates(uid);
  const filtered = existing.filter((c) => c.certificateId !== certificate.certificateId);
  const updated = [certificate, ...filtered];
  saveLocalCertificatesList(uid, updated);
  return updated;
}

export interface CertificateReconciliationResult {
  merged: WorkshopCertificateRecord[];
  unsyncedLocalCertificates: WorkshopCertificateRecord[];
  staleLocalIdsRemoved: string[];
}

/**
 * Reconciles cached local certificates against authoritative Firestore records:
 * - Keeps remote certificates as the source of truth
 * - Prunes stale local drafts whose level already has a valid remote certificate with a different ID
 * - Identifies local-only valid certificates awaiting Firestore registration
 */
export function reconcileLocalCertificatesWithRemote(
  remoteCertificates: WorkshopCertificateRecord[],
  uid: string,
  localOverride?: WorkshopCertificateRecord[]
): CertificateReconciliationResult {
  const localCertificates = localOverride ?? getLocalCertificates(uid);
  if (localCertificates.length === 0) {
    return {
      merged: [...remoteCertificates].sort(
        (a, b) => (b.issuedAt?.toMillis?.() ?? 0) - (a.issuedAt?.toMillis?.() ?? 0)
      ),
      unsyncedLocalCertificates: [],
      staleLocalIdsRemoved: [],
    };
  }

  const remoteById = new Set(remoteCertificates.map((c) => c.certificateId));
  const remoteValidLevels = new Set(
    remoteCertificates.filter((c) => c.status === 'valid').map((c) => c.certificateLevel)
  );

  const merged = [...remoteCertificates];
  const unsyncedLocalCertificates: WorkshopCertificateRecord[] = [];
  const staleLocalIdsRemoved: string[] = [];
  const retainedLocal: WorkshopCertificateRecord[] = [...remoteCertificates];
  const retainedIds = new Set(remoteCertificates.map((c) => c.certificateId));

  for (const localCert of localCertificates) {
    if (remoteById.has(localCert.certificateId)) {
      continue;
    }

    // If Firestore already holds a valid cloud certificate for this same level, the un-synced draft is stale.
    if (localCert.status === 'valid' && remoteValidLevels.has(localCert.certificateLevel)) {
      staleLocalIdsRemoved.push(localCert.certificateId);
      continue;
    }

    if (!retainedIds.has(localCert.certificateId)) {
      retainedIds.add(localCert.certificateId);
      merged.push(localCert);
      retainedLocal.push(localCert);
      if (localCert.status === 'valid') {
        unsyncedLocalCertificates.push(localCert);
      }
    }
  }

  if (!localOverride && (staleLocalIdsRemoved.length > 0 || remoteCertificates.length > 0)) {
    saveLocalCertificatesList(uid, retainedLocal);
  }

  merged.sort((a, b) => (b.issuedAt?.toMillis?.() ?? 0) - (a.issuedAt?.toMillis?.() ?? 0));

  return {
    merged,
    unsyncedLocalCertificates,
    staleLocalIdsRemoved,
  };
}

/**
 * Merges remote Firestore certificates with local cached certificates,
 * prioritizing remote records if present, and including any locally earned certificates
 * that may not have completed cloud synchronization.
 */
export function mergeCertificatesWithLocal(
  remoteCertificates: WorkshopCertificateRecord[],
  uid: string
): WorkshopCertificateRecord[] {
  return reconcileLocalCertificatesWithRemote(remoteCertificates, uid).merged;
}

