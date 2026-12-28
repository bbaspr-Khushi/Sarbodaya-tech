import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildAdminAttemptsCsv,
  buildAdminCertificatesCsv,
  computeCertificateMetricsByType,
  filterAdminCertificates,
  getAdminCertificateTypeMeta,
} from '../src/lib/exam/adminCertificateUtils';
import { evaluateCertificateEligibility } from '../src/lib/exam/certificateEligibility';
import {
  evaluateRegularCertificateEligibility,
  isWardCertificateVisibleToLearners,
  normalizeCertificateType,
} from '../src/lib/exam/regularCertificateEligibility';
import {
  buildPiiFreeIssuanceDiagnostic,
  mapRegularIssuanceError,
  RegularCertificateIssuanceError,
} from '../src/lib/exam/regularIssuanceErrors';
import {
  DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
  isApprovedSignatureImageUrl,
  MAX_SIGNATURE_FILE_BYTES,
  RegularLmsSignatureSettings,
  RegularSignatureError,
  RegularSignatureStorageProvider,
  removeRegularSignatureWithAuth,
  resolveDisplayableRegularSignature,
  sanitizeRegularSignatureSettings,
  unconfiguredRegularSignatureStorageProvider,
  uploadRegularSignatureWithAuth,
  validateSignatureFile,
} from '../src/lib/exam/regularSignatureConfig';
import type {
  MasterExamAttemptRecord,
  WorkshopCertificateRecord,
} from '../src/lib/exam/workshopFirestore';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const VALID_PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const VALID_JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const FAKE_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); // %PDF-1.4

const MOCK_CERTS: WorkshopCertificateRecord[] = [
  {
    certificateId: 'ALRB-USER1-001',
    userId: 'user1',
    attemptId: 'att1',
    learnerName: 'Sita Sharma',
    phoneNumber: '9800000001',
    certificateLevel: 'basic',
    certificateType: 'AISIKAU_LMS',
    status: 'valid',
  },
  {
    certificateId: 'ALRI-USER2-002',
    userId: 'user2',
    attemptId: 'att2',
    learnerName: 'Hari Thapa',
    phoneNumber: '9800000002',
    certificateLevel: 'intermediate',
    certificateType: 'AISIKAU_LMS',
    rawCertificateType: 'lms_regular',
    status: 'revoked',
  },
  {
    certificateId: 'ASB-USER3-003',
    userId: 'user3',
    attemptId: 'att3',
    learnerName: 'Gita Gurung',
    phoneNumber: '9800000003',
    certificateLevel: 'basic',
    certificateType: 'ward_official',
    status: 'valid',
  },
  {
    certificateId: 'ASW-USER4-004',
    userId: 'user4',
    attemptId: 'att4',
    learnerName: 'Ram KC',
    phoneNumber: '9800000004',
    certificateLevel: 'advanced',
    certificateType: undefined, // legacy missing-type -> ward_official
    status: 'revoked',
  },
];

const MOCK_ATTEMPTS: MasterExamAttemptRecord[] = [
  {
    attemptId: 'att1',
    userId: 'user1',
    learnerName: 'Sita Sharma',
    assessmentLevel: 'basic',
    totalQuestions: 10,
    totalCorrect: 8,
    scorePercent: 80,
    basicScore: 8,
    intermediateScore: 0,
    advancedScore: 0,
    passed: true,
  },
  {
    attemptId: 'att3',
    userId: 'user3',
    learnerName: 'Gita Gurung',
    assessmentLevel: 'basic',
    totalQuestions: 10,
    totalCorrect: 9,
    scorePercent: 90,
    basicScore: 9,
    intermediateScore: 0,
    advancedScore: 0,
    passed: true,
  },
];

describe('Certificate System Health Enhancements — Comprehensive Regression Suite', () => {
  it('1. Both certificate types stay independent across all 4 ON/OFF combinations', () => {
    const combos = [
      { ward: false, regular: true },
      { ward: true, regular: true },
      { ward: false, regular: false },
      { ward: true, regular: false },
    ];
    for (const c of combos) {
      assert.equal(
        isWardCertificateVisibleToLearners({ certificatePrintDownloadEnabled: c.ward }, 'loaded'),
        c.ward
      );
      const regularRes = evaluateRegularCertificateEligibility({
        siteSettings: { regularCertificateEnabled: c.regular },
        availabilityStatus: 'loaded',
        isVerifiedUser: true,
        learnerEligible: true,
        isIssued: true,
        certificate: { certificateId: 'ALRB-X-1', certificateType: 'AISIKAU_LMS', status: 'valid' },
      });
      assert.equal(regularRes.allowed, c.regular);

      const wardRes = evaluateCertificateEligibility({
        siteSettings: {
          certificatePortalEnabled: true,
          certificatePrintDownloadEnabled: c.ward,
          workshopStatus: 'active',
        },
        availabilityStatus: 'loaded',
        isVerifiedUser: true,
        learnerEligible: true,
        isIssued: true,
        certificate: { certificateId: 'ASB-X-1', status: 'valid' },
      });
      assert.equal(wardRes.allowed, c.ward);
    }
  });

  it('2. Both Ward and Regular sample previews omit QR codes and render SAMPLE — NO QR', () => {
    const wardCardSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/MunicipalCertificateCard.tsx'),
      'utf8'
    );
    assert.match(wardCardSrc, /\{isSamplePreview \?\s*\(/);
    assert.match(wardCardSrc, /data-testid="ward-certificate-sample-no-qr"/);
    assert.match(wardCardSrc, /SAMPLE — NO QR/);

    const regularCardSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/RegularLmsCertificateCard.tsx'),
      'utf8'
    );
    assert.match(regularCardSrc, /data-testid="regular-certificate-sample-no-qr"/);
    assert.match(regularCardSrc, /SAMPLE — NO QR/);
  });

  it('3. Both Ward and Regular QR exporters + on-screen QR standardize on error correction H', () => {
    const wardExporterSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/certificateExporter.ts'),
      'utf8'
    );
    const regularExporterSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/regularCertificateExporter.ts'),
      'utf8'
    );
    const qrCompSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CertificateQrCode.tsx'),
      'utf8'
    );

    assert.match(wardExporterSrc, /errorCorrectionLevel:\s*'H'/);
    assert.doesNotMatch(wardExporterSrc, /errorCorrectionLevel:\s*'M'/);
    assert.match(regularExporterSrc, /errorCorrectionLevel:\s*'H'/);
    assert.match(qrCompSrc, /errorCorrectionLevel:\s*'H'/);
  });

  it('4. New Ward certificate write paths explicitly set certificateType: ward_official while preserving legacy fallback', () => {
    const firestoreSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/workshopFirestore.ts'),
      'utf8'
    );
    const wardExplicitMatches = firestoreSrc.match(/certificateType:\s*'ward_official' as const/g) ?? [];
    assert.ok(
      wardExplicitMatches.length >= 4,
      `Expected >=4 explicit ward_official payload entries across sync & save paths, found ${wardExplicitMatches.length}`
    );
    assert.equal(normalizeCertificateType(undefined), 'ward_official');
    assert.equal(normalizeCertificateType(null), 'ward_official');
    assert.equal(normalizeCertificateType('lms_regular'), 'AISIKAU_LMS');
    assert.equal(normalizeCertificateType('AISIKAU_LMS'), 'AISIKAU_LMS');
  });

  it('5. Admin metrics, filtering, legacy alias badges, and CSV export separate types accurately', () => {
    const metrics = computeCertificateMetricsByType(MOCK_CERTS);
    assert.deepEqual(metrics, {
      total: 4,
      valid: 2,
      revoked: 2,
      regular: { total: 2, valid: 1, revoked: 1 },
      ward: { total: 2, valid: 1, revoked: 1 },
    });

    const regularOnly = filterAdminCertificates(MOCK_CERTS, { typeFilter: 'AISIKAU_LMS' });
    assert.equal(regularOnly.length, 2);

    const wardOnly = filterAdminCertificates(MOCK_CERTS, { typeFilter: 'ward_official' });
    assert.equal(wardOnly.length, 2);

    const legacySearch = filterAdminCertificates(MOCK_CERTS, { search: 'lms_regular' });
    assert.equal(legacySearch.length, 1);
    assert.equal(legacySearch[0].certificateId, 'ALRI-USER2-002');

    const phoneSearch = filterAdminCertificates(MOCK_CERTS, { search: '9800000003' });
    assert.equal(phoneSearch.length, 1);
    assert.equal(phoneSearch[0].certificateId, 'ASB-USER3-003');

    const legacyMeta = getAdminCertificateTypeMeta('AISIKAU_LMS', 'lms_regular');
    assert.equal(legacyMeta.isLegacyAlias, true);
    assert.equal(legacyMeta.shortBadge, 'AISIKAU_LMS (legacy: lms_regular)');

    const certsCsv = buildAdminCertificatesCsv(regularOnly);
    assert.match(certsCsv, /CertificateType/);
    assert.match(certsCsv, /LegacyStoredType/);
    assert.match(certsCsv, /"ALRB-USER1-001","AISIKAU_LMS",""/);
    assert.match(certsCsv, /"ALRI-USER2-002","AISIKAU_LMS","lms_regular"/);
    assert.doesNotMatch(certsCsv, /ASB-USER3-003/);

    const attemptsCsv = buildAdminAttemptsCsv(MOCK_ATTEMPTS, MOCK_CERTS, 'AISIKAU_LMS');
    assert.match(attemptsCsv, /CertificateType/);
    assert.match(attemptsCsv, /"AISIKAU_LMS"/);
    assert.doesNotMatch(attemptsCsv, /ASB-USER3-003/);
  });

  it('6. Admin Certificate Studio previews both Regular LMS and Ward Official templates without real IDs or QR', () => {
    const studioSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminCertificateStudio.tsx'),
      'utf8'
    );
    assert.match(studioSrc, /<RegularLmsCertificateCard/);
    assert.match(studioSrc, /<MunicipalCertificateCard/);
    assert.match(studioSrc, /ALRB-SAMPLE-PREVIEW/);
    assert.match(studioSrc, /ASB-SAMPLE-2026/);
    assert.match(studioSrc, /isSamplePreview=\{true\}/);
    assert.match(studioSrc, /<AdminRegularSignatureSection/);
    assert.doesNotMatch(studioSrc, /isWardCertificateVisibleToLearners|verificationUrl=/);
  });

  it('7. Signature file validation enforces PNG/JPG, extension, magic bytes, and 2 MB cap', () => {
    assert.equal(
      validateSignatureFile({
        name: 'sig.png',
        type: 'image/png',
        size: 1024,
        bytes: VALID_PNG_BYTES,
      }).valid,
      true
    );
    assert.equal(
      validateSignatureFile({
        name: 'sig.jpg',
        type: 'image/jpeg',
        size: 1024,
        bytes: VALID_JPEG_BYTES,
      }).valid,
      true
    );
    assert.equal(
      validateSignatureFile({
        name: 'sig.svg',
        type: 'image/svg+xml',
        size: 512,
      }).code,
      'INVALID_EXTENSION'
    );
    assert.equal(
      validateSignatureFile({
        name: 'sig.png',
        type: 'image/gif',
        size: 512,
      }).code,
      'INVALID_MIME'
    );
    assert.equal(
      validateSignatureFile({
        name: 'spoof.png',
        type: 'image/png',
        size: 512,
        bytes: FAKE_BYTES,
      }).code,
      'INVALID_MAGIC_BYTES'
    );
    assert.equal(
      validateSignatureFile({
        name: 'big.png',
        type: 'image/png',
        size: MAX_SIGNATURE_FILE_BYTES + 1,
        bytes: VALID_PNG_BYTES,
      }).code,
      'FILE_TOO_LARGE'
    );
  });

  it('8. Signature URL allowlist rejects base64, http, javascript, and unapproved external origins', () => {
    const origins = ['https://cdn.sarbodaya.com.np'];
    assert.equal(isApprovedSignatureImageUrl('https://cdn.sarbodaya.com.np/sig.png', origins), true);
    assert.equal(isApprovedSignatureImageUrl('https://evil.example.com/sig.png', origins), false);
    assert.equal(isApprovedSignatureImageUrl('http://cdn.sarbodaya.com.np/sig.png', origins), false);
    assert.equal(isApprovedSignatureImageUrl('data:image/png;base64,iVBOR', origins), false);
    assert.equal(isApprovedSignatureImageUrl('javascript:alert(1)', origins), false);
    assert.equal(isApprovedSignatureImageUrl('https://cdn.sarbodaya.com.np/sig.png', []), false);

    const sanitized = sanitizeRegularSignatureSettings({
      signatureImageUrl: 'data:image/png;base64,AAAA',
      signerName: '  Test Signer  ',
      signerDesignation: '',
      organizationLabel: '',
      authorizedConfirmed: true,
    });
    assert.equal(sanitized.signatureImageUrl, '');
    assert.equal(sanitized.signerName, 'Test Signer');
    assert.equal(sanitized.signerDesignation, 'Authorized Signatory');
    assert.equal(sanitized.organizationLabel, 'Sarbodaya Tech – Ai Sikau');
  });

  it('9. Signature upload/remove enforce admin auth, fail safely when unconfigured, and preserve previous config on failure', async () => {
    const prev: RegularLmsSignatureSettings = {
      ...DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
      signatureImageUrl: 'https://cdn.sarbodaya.com.np/old-sig.png',
      signatureStoragePath: 'signatures/old-sig.png',
      signerName: 'Previous Signer',
      authorizedConfirmed: true,
    };

    // Unauthorized rejection
    await assert.rejects(
      () =>
        uploadRegularSignatureWithAuth({
          auth: { isAdmin: false, uid: 'learner1' },
          file: { name: 'sig.png', type: 'image/png', size: 1000, bytes: VALID_PNG_BYTES },
          authorizedConfirmed: true,
          previousSettings: prev,
          storageProvider: unconfiguredRegularSignatureStorageProvider,
        }),
      (err: unknown) => err instanceof RegularSignatureError && err.code === 'UNAUTHORIZED_ADMIN'
    );

    await assert.rejects(
      () =>
        removeRegularSignatureWithAuth({
          auth: { isAdmin: false, uid: 'learner1' },
          previousSettings: prev,
          storageProvider: unconfiguredRegularSignatureStorageProvider,
        }),
      (err: unknown) => err instanceof RegularSignatureError && err.code === 'UNAUTHORIZED_ADMIN'
    );

    // Unconfigured provider blocks safely without faking success
    await assert.rejects(
      () =>
        uploadRegularSignatureWithAuth({
          auth: { isAdmin: true, uid: 'admin1' },
          file: { name: 'sig.png', type: 'image/png', size: 1000, bytes: VALID_PNG_BYTES },
          authorizedConfirmed: true,
          previousSettings: prev,
          storageProvider: unconfiguredRegularSignatureStorageProvider,
        }),
      (err: unknown) => err instanceof RegularSignatureError && err.code === 'STORAGE_NOT_CONFIGURED'
    );

    // Failing mocked provider preserves previous settings (caller receives error, never overwritten object)
    const failingProvider: RegularSignatureStorageProvider = {
      providerName: 'mock-failing',
      isConfigured: true,
      async uploadSignature() {
        throw new Error('network boom');
      },
      async deleteSignature() {
        throw new Error('delete boom');
      },
    };
    await assert.rejects(
      () =>
        uploadRegularSignatureWithAuth({
          auth: { isAdmin: true, uid: 'admin1' },
          file: { name: 'sig.png', type: 'image/png', size: 1000, bytes: VALID_PNG_BYTES },
          authorizedConfirmed: true,
          previousSettings: prev,
          storageProvider: failingProvider,
          approvedOrigins: ['https://cdn.sarbodaya.com.np'],
        }),
      (err: unknown) => err instanceof RegularSignatureError && err.code === 'UPLOAD_FAILED'
    );
    assert.equal(prev.signatureImageUrl, 'https://cdn.sarbodaya.com.np/old-sig.png');

    // Successful mocked provider replaces & removes cleanly
    const mockProvider: RegularSignatureStorageProvider = {
      providerName: 'mock-ok',
      isConfigured: true,
      async uploadSignature({ onProgress }) {
        onProgress?.(50);
        onProgress?.(100);
        return {
          imageUrl: 'https://cdn.sarbodaya.com.np/new-sig.png',
          storagePath: 'signatures/new-sig.png',
          contentType: 'image/png',
          sizeBytes: 1000,
          fileName: 'sig.png',
        };
      },
      async deleteSignature() {
        return;
      },
    };
    const updated = await uploadRegularSignatureWithAuth({
      auth: { isAdmin: true, uid: 'admin1' },
      file: { name: 'sig.png', type: 'image/png', size: 1000, bytes: VALID_PNG_BYTES },
      authorizedConfirmed: true,
      previousSettings: prev,
      storageProvider: mockProvider,
      approvedOrigins: ['https://cdn.sarbodaya.com.np'],
    });
    assert.equal(updated.signatureImageUrl, 'https://cdn.sarbodaya.com.np/new-sig.png');
    assert.equal(updated.signerName, 'Previous Signer');

    const cleared = await removeRegularSignatureWithAuth({
      auth: { isAdmin: true, uid: 'admin1' },
      previousSettings: updated,
      storageProvider: mockProvider,
    });
    assert.equal(cleared.signatureImageUrl, '');
    assert.equal(cleared.signerName, 'Previous Signer');

    // Regular card & exporter share the same resolver and omit unconfigured images
    const resolvedUnconfigured = resolveDisplayableRegularSignature(null);
    assert.equal(resolvedUnconfigured.imageUrl, null);
    assert.equal(resolvedUnconfigured.organizationLabel, 'Sarbodaya Tech – Ai Sikau');
    assert.equal(resolvedUnconfigured.signerDesignation, 'Authorized Signatory');

    const cardSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/RegularLmsCertificateCard.tsx'),
      'utf8'
    );
    const exporterSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/regularCertificateExporter.ts'),
      'utf8'
    );
    assert.match(cardSrc, /resolveDisplayableRegularSignature/);
    assert.match(exporterSrc, /resolveDisplayableRegularSignature/);
  });

  it('10. Admin Site Settings blocks save/reset when siteSettingsStatus is unavailable and provides retry', () => {
    const src = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminSiteSettingsTab.tsx'),
      'utf8'
    );
    assert.match(src, /siteSettingsStatus === 'unavailable' \|\| siteSettingsStatus === 'loading'/);
    assert.match(src, /data-testid="site-settings-unavailable-warning"/);
    assert.match(src, /handleRetryLoad/);
    assert.match(src, /disabled=\{saving \|\| isLoadBlocked\}/);
  });

  it('11. Regular issuance error mapping returns bilingual user-safe messages and PII-free diagnostics', () => {
    assert.equal(mapRegularIssuanceError({ code: 'permission-denied' }).code, 'PERMISSION_DENIED');
    assert.equal(mapRegularIssuanceError({ code: 'unauthenticated' }).code, 'AUTH_REQUIRED');
    assert.equal(mapRegularIssuanceError({ code: 'already-exists' }).code, 'DUPLICATE_ISSUANCE');
    assert.equal(mapRegularIssuanceError({ code: 'unavailable' }).code, 'NETWORK_ERROR');
    assert.equal(
      mapRegularIssuanceError(new RegularCertificateIssuanceError('MISSING_ATTEMPT', 'missing')).code,
      'MISSING_ATTEMPT'
    );
    assert.equal(
      mapRegularIssuanceError(new RegularCertificateIssuanceError('INCOMPLETE_EXAM', 'failed')).code,
      'INCOMPLETE_EXAM'
    );

    const diag = buildPiiFreeIssuanceDiagnostic({
      code: 'PERMISSION_DENIED',
      certificateId: 'ALRB-TEST-1',
      attemptId: 'att-1',
      certificateLevel: 'basic',
      nameBytes: 24,
      errorCode: 'permission-denied',
    });
    assert.equal('phoneNumber' in diag, false);
    assert.equal('email' in diag, false);
    assert.equal('learnerName' in diag, false);
    assert.equal('token' in diag, false);
  });

  it('12. Draft regularCertificateConfig Firestore rule blocks base64 & enforces admin-only writes without weakening existing rules', () => {
    const rulesSrc = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
    assert.match(rulesSrc, /match \/regularCertificateConfig\/\{configId\}/);
    assert.match(rulesSrc, /!data\.signatureImageUrl\.matches\('\^data:\.\*'\)/);
    assert.match(rulesSrc, /allow list: if false;/);
    assert.match(rulesSrc, /allow delete: if false;/); // certificates & verifications still protected
  });
});
