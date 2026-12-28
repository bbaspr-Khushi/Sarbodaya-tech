import {
  CertificateType,
  normalizeCertificateType,
  REGULAR_CERTIFICATE_TYPE,
} from './regularCertificateEligibility';
import { MasterExamAttemptRecord, WorkshopCertificateRecord } from './workshopFirestore';

export type AdminCertificateTypeFilter = 'all' | CertificateType;

export interface AdminCertificateTypeMeta {
  normalizedType: CertificateType;
  labelEn: string;
  labelNe: string;
  shortBadge: string;
  isLegacyAlias: boolean;
  legacyRawType?: string;
}

export interface CertificateCountSummary {
  total: number;
  valid: number;
  revoked: number;
}

export interface AdminCertificateMetricsByType {
  total: number;
  valid: number;
  revoked: number;
  regular: CertificateCountSummary;
  ward: CertificateCountSummary;
}

export function getAdminCertificateTypeMeta(
  rawType?: unknown,
  legacyRawType?: string
): AdminCertificateTypeMeta {
  const normalizedType = normalizeCertificateType(rawType ?? legacyRawType);
  const effectiveRaw = typeof legacyRawType === 'string' ? legacyRawType : typeof rawType === 'string' ? rawType : '';
  const isLegacyAlias = effectiveRaw === 'lms_regular';

  if (normalizedType === REGULAR_CERTIFICATE_TYPE) {
    return {
      normalizedType: 'AISIKAU_LMS',
      labelEn: 'Regular LMS (AISIKAU_LMS)',
      labelNe: 'नियमित LMS (AISIKAU_LMS)',
      shortBadge: isLegacyAlias ? 'AISIKAU_LMS (legacy: lms_regular)' : 'AISIKAU_LMS',
      isLegacyAlias,
      ...(isLegacyAlias ? { legacyRawType: 'lms_regular' } : {}),
    };
  }

  return {
    normalizedType: 'ward_official',
    labelEn: 'Ward Official (ward_official)',
    labelNe: 'वडा आधिकारिक (ward_official)',
    shortBadge: 'ward_official',
    isLegacyAlias: false,
  };
}

export function computeCertificateMetricsByType(
  certificates: Array<Pick<WorkshopCertificateRecord, 'certificateType' | 'status'>>
): AdminCertificateMetricsByType {
  const metrics: AdminCertificateMetricsByType = {
    total: 0,
    valid: 0,
    revoked: 0,
    regular: { total: 0, valid: 0, revoked: 0 },
    ward: { total: 0, valid: 0, revoked: 0 },
  };

  for (const cert of certificates) {
    const normalized = normalizeCertificateType(cert.certificateType);
    const bucket = normalized === 'AISIKAU_LMS' ? metrics.regular : metrics.ward;
    metrics.total += 1;
    bucket.total += 1;
    if (cert.status === 'valid') {
      metrics.valid += 1;
      bucket.valid += 1;
    } else if (cert.status === 'revoked') {
      metrics.revoked += 1;
      bucket.revoked += 1;
    }
  }

  return metrics;
}

export function filterAdminCertificates<
  T extends Pick<
    WorkshopCertificateRecord,
    'learnerName' | 'certificateId' | 'phoneNumber' | 'certificateType' | 'rawCertificateType'
  >,
>(
  certificates: T[],
  options: { search?: string; typeFilter?: AdminCertificateTypeFilter }
): T[] {
  const q = (options.search ?? '').trim().toLowerCase();
  const typeFilter = options.typeFilter ?? 'all';

  return certificates.filter((cert) => {
    const normalized = normalizeCertificateType(cert.certificateType);
    if (typeFilter !== 'all' && normalized !== typeFilter) {
      return false;
    }
    if (!q) return true;

    const meta = getAdminCertificateTypeMeta(cert.certificateType, cert.rawCertificateType);
    const haystacks = [
      cert.learnerName,
      cert.certificateId,
      cert.phoneNumber ?? '',
      normalized,
      meta.labelEn,
      meta.labelNe,
      cert.rawCertificateType ?? '',
      meta.isLegacyAlias ? 'legacy lms_regular' : '',
    ];
    return haystacks.some((h) => h.toLowerCase().includes(q));
  });
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildAdminCertificatesCsv(
  certificates: WorkshopCertificateRecord[]
): string {
  const header = [
    'CertificateID',
    'CertificateType',
    'LegacyStoredType',
    'LearnerName',
    'PhoneNumber',
    'Level',
    'Status',
    'AttemptID',
    'IssuedAt',
  ].join(',');

  const rows = certificates.map((cert) => {
    const normalized = normalizeCertificateType(cert.certificateType);
    const legacyRaw = cert.rawCertificateType === 'lms_regular' ? 'lms_regular' : '';
    const issuedIso =
      cert.issuedAt && typeof cert.issuedAt.toDate === 'function'
        ? cert.issuedAt.toDate().toISOString()
        : '';
    return [
      escapeCsvCell(cert.certificateId),
      escapeCsvCell(normalized),
      escapeCsvCell(legacyRaw),
      escapeCsvCell(cert.learnerName),
      escapeCsvCell(cert.phoneNumber ?? ''),
      escapeCsvCell(cert.certificateLevel),
      escapeCsvCell(cert.status),
      escapeCsvCell(cert.attemptId ?? ''),
      escapeCsvCell(issuedIso),
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

export function buildAdminAttemptsCsv(
  attempts: MasterExamAttemptRecord[],
  certificates: WorkshopCertificateRecord[],
  typeFilter: AdminCertificateTypeFilter = 'all'
): string {
  const header = [
    'LearnerName',
    'PhoneNumber',
    'AssessmentLevel',
    'TotalCorrect',
    'TotalQuestions',
    'ScorePercent',
    'BasicOutOf10',
    'IntermediateOutOf10',
    'AdvancedOutOf10',
    'Passed',
    'AttemptID',
    'CertificateID',
    'CertificateType',
    'CertificateStatus',
    'SubmittedAt',
  ].join(',');

  const rows: string[] = [];
  for (const a of attempts) {
    const matchingCerts = certificates.filter(
      (c) =>
        (typeFilter === 'all' || normalizeCertificateType(c.certificateType) === typeFilter) &&
        (c.attemptId === a.attemptId ||
          (c.userId === a.userId && c.certificateLevel === a.assessmentLevel))
    );

    if (matchingCerts.length === 0) {
      if (typeFilter !== 'all') continue;
      rows.push(
        [
          escapeCsvCell(a.learnerName),
          escapeCsvCell(''),
          escapeCsvCell(a.assessmentLevel),
          a.totalCorrect,
          a.totalQuestions,
          a.scorePercent,
          a.basicScore,
          a.intermediateScore,
          a.advancedScore,
          a.passed ? 'Yes' : 'No',
          escapeCsvCell(a.attemptId),
          escapeCsvCell(''),
          escapeCsvCell(''),
          escapeCsvCell(''),
          escapeCsvCell(a.submittedAt?.toDate?.()?.toISOString?.() ?? ''),
        ].join(',')
      );
      continue;
    }

    for (const cert of matchingCerts) {
      rows.push(
        [
          escapeCsvCell(a.learnerName),
          escapeCsvCell(cert.phoneNumber ?? ''),
          escapeCsvCell(a.assessmentLevel),
          a.totalCorrect,
          a.totalQuestions,
          a.scorePercent,
          a.basicScore,
          a.intermediateScore,
          a.advancedScore,
          a.passed ? 'Yes' : 'No',
          escapeCsvCell(a.attemptId),
          escapeCsvCell(cert.certificateId),
          escapeCsvCell(normalizeCertificateType(cert.certificateType)),
          escapeCsvCell(cert.status),
          escapeCsvCell(a.submittedAt?.toDate?.()?.toISOString?.() ?? ''),
        ].join(',')
      );
    }
  }

  return [header, ...rows].join('\n');
}
