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

/**
 * Persists a new or updated certificate record into the user's local storage.
 * Ensures one valid certificate per level is prioritized while keeping records intact.
 */
export function saveLocalCertificate(
  uid: string,
  certificate: WorkshopCertificateRecord
): WorkshopCertificateRecord[] {
  if (typeof window === 'undefined' || !uid) return [certificate];
  try {
    const existing = getLocalCertificates(uid);
    // Remove duplicate entry with same certificateId if present
    const filtered = existing.filter((c) => c.certificateId !== certificate.certificateId);
    const updated = [certificate, ...filtered];

    const serialized: SerializedCertificateRecord[] = updated.map((c) => {
      let millis = Date.now();
      if (c.issuedAt && typeof c.issuedAt.toMillis === 'function') {
        millis = c.issuedAt.toMillis();
      } else if (c.issuedAt && typeof (c.issuedAt as unknown as { seconds: number }).seconds === 'number') {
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
    return updated;
  } catch {
    return [certificate];
  }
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
  const localCertificates = getLocalCertificates(uid);
  if (localCertificates.length === 0) return remoteCertificates;

  const seenIds = new Set(remoteCertificates.map((c) => c.certificateId));
  const merged = [...remoteCertificates];

  for (const localCert of localCertificates) {
    if (!seenIds.has(localCert.certificateId)) {
      seenIds.add(localCert.certificateId);
      merged.push(localCert);
    }
  }

  return merged.sort(
    (a, b) => (b.issuedAt?.toMillis?.() ?? 0) - (a.issuedAt?.toMillis?.() ?? 0)
  );
}
