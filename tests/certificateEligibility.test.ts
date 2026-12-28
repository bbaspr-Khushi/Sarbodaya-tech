import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  evaluateCertificateEligibility,
  isSampleCertificateId,
  WorkshopStatusConfig,
} from '../src/lib/exam/certificateEligibility';
import {
  exportCertificateAsPdf,
  exportCertificateAsPng,
  renderCertificateCanvas,
  safePrintCertificate,
} from '../src/lib/exam/certificateExporter';
import {
  DEFAULT_CMS_SITE_SETTINGS,
  mergeSiteSettingsWithCms,
} from '../src/lib/cms/cmsTypes';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ACTIVE_WORKSHOP_SETTINGS: WorkshopStatusConfig = {
  certificatePortalEnabled: true,
  certificatePrintDownloadEnabled: true,
  workshopStatus: 'active',
};

const VALID_CERT = {
  certificateId: 'ASW-2026-REAL001',
  status: 'valid' as const,
};

const DISPLAY_CERT = {
  certificateId: 'ASW-2026-REAL001',
  learnerName: 'Test Learner',
  certificateLevel: 'basic' as const,
};

describe('Central Certificate Eligibility Rule (All 10 Required Scenarios)', () => {
  it('1. Workshop not started -> DENY', () => {
    const res = evaluateCertificateEligibility({
      siteSettings: {
        certificatePortalEnabled: true,
        certificatePrintDownloadEnabled: false,
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(res.allowed, false);
    assert.equal(res.mode, 'sample');
    assert.equal(res.reasonCode, 'WORKSHOP_NOT_STARTED');

    const explicitNotStarted = evaluateCertificateEligibility({
      siteSettings: {
        ...ACTIVE_WORKSHOP_SETTINGS,
        workshopStatus: 'not_started',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(explicitNotStarted.allowed, false);
    assert.equal(explicitNotStarted.reasonCode, 'WORKSHOP_NOT_STARTED');
  });

  it('2. Workshop scheduled for future -> DENY', () => {
    const res = evaluateCertificateEligibility({
      siteSettings: {
        ...ACTIVE_WORKSHOP_SETTINGS,
        workshopStatus: 'scheduled',
        workshopStartAt: '2099-01-01T00:00:00Z',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
      now: Date.parse('2026-01-01T00:00:00Z'),
    });
    assert.equal(res.allowed, false);
    assert.equal(res.reasonCode, 'WORKSHOP_SCHEDULED_FUTURE');

    // Even if status string says active, future startAt must deny
    const futureStartDate = evaluateCertificateEligibility({
      siteSettings: {
        ...ACTIVE_WORKSHOP_SETTINGS,
        workshopStartAt: '2099-05-01T00:00:00Z',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
      now: Date.parse('2026-05-01T00:00:00Z'),
    });
    assert.equal(futureStartDate.allowed, false);
    assert.equal(futureStartDate.reasonCode, 'WORKSHOP_SCHEDULED_FUTURE');
  });

  it('3. Workshop active, learner ineligible -> DENY', () => {
    const unverified = evaluateCertificateEligibility({
      siteSettings: ACTIVE_WORKSHOP_SETTINGS,
      availabilityStatus: 'loaded',
      isVerifiedUser: false,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(unverified.allowed, false);
    assert.equal(unverified.reasonCode, 'LEARNER_INELIGIBLE');

    const ineligible = evaluateCertificateEligibility({
      siteSettings: ACTIVE_WORKSHOP_SETTINGS,
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: false,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(ineligible.allowed, false);
    assert.equal(ineligible.reasonCode, 'LEARNER_INELIGIBLE');
  });

  it('4. Workshop active, certificate not issued -> DENY', () => {
    const missingCert = evaluateCertificateEligibility({
      siteSettings: ACTIVE_WORKSHOP_SETTINGS,
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: false,
      certificate: null,
    });
    assert.equal(missingCert.allowed, false);
    assert.equal(missingCert.reasonCode, 'CERTIFICATE_NOT_ISSUED');

    const unsyncedCert = evaluateCertificateEligibility({
      siteSettings: ACTIVE_WORKSHOP_SETTINGS,
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: false,
      certificate: VALID_CERT,
    });
    assert.equal(unsyncedCert.allowed, false);
    assert.equal(unsyncedCert.reasonCode, 'CERTIFICATE_NOT_ISSUED');
  });

  it('5. Workshop active, certificate revoked -> DENY', () => {
    const revoked = evaluateCertificateEligibility({
      siteSettings: ACTIVE_WORKSHOP_SETTINGS,
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: {
        certificateId: 'ASW-2026-REVOKED1',
        status: 'revoked',
      },
    });
    assert.equal(revoked.allowed, false);
    assert.equal(revoked.reasonCode, 'CERTIFICATE_REVOKED');
  });

  it('6. Workshop active, eligible learner, issued certificate -> ALLOW', () => {
    const allowed = evaluateCertificateEligibility({
      siteSettings: ACTIVE_WORKSHOP_SETTINGS,
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.mode, 'official');
    assert.equal(allowed.reasonCode, 'ELIGIBLE');
  });

  it('7. Workshop status missing -> DENY', () => {
    const missingNull = evaluateCertificateEligibility({
      siteSettings: null,
      availabilityStatus: 'missing',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(missingNull.allowed, false);
    assert.equal(missingNull.reasonCode, 'WORKSHOP_STATUS_MISSING');

    const loading = evaluateCertificateEligibility({
      siteSettings: ACTIVE_WORKSHOP_SETTINGS,
      availabilityStatus: 'loading',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(loading.allowed, false);
    assert.equal(loading.reasonCode, 'WORKSHOP_STATUS_MISSING');
  });

  it('8. Workshop status unavailable or invalid -> DENY', () => {
    const unavailable = evaluateCertificateEligibility({
      siteSettings: ACTIVE_WORKSHOP_SETTINGS,
      availabilityStatus: 'unavailable',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(unavailable.allowed, false);
    assert.equal(unavailable.reasonCode, 'WORKSHOP_STATUS_UNAVAILABLE');

    const invalidStatus = evaluateCertificateEligibility({
      siteSettings: {
        ...ACTIVE_WORKSHOP_SETTINGS,
        workshopStatus: 'unknown_state',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(invalidStatus.allowed, false);
    assert.equal(invalidStatus.reasonCode, 'WORKSHOP_CONFIG_INVALID');

    const invalidDate = evaluateCertificateEligibility({
      siteSettings: {
        ...ACTIVE_WORKSHOP_SETTINGS,
        workshopStartAt: 'not-a-real-date',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(invalidDate.allowed, false);
    assert.equal(invalidDate.reasonCode, 'WORKSHOP_CONFIG_INVALID');

    const paused = evaluateCertificateEligibility({
      siteSettings: {
        ...ACTIVE_WORKSHOP_SETTINGS,
        workshopStatus: 'paused',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });
    assert.equal(paused.allowed, false);
    assert.equal(paused.reasonCode, 'WORKSHOP_NOT_ACTIVE');

    const ended = evaluateCertificateEligibility({
      siteSettings: {
        ...ACTIVE_WORKSHOP_SETTINGS,
        workshopEndAt: '2020-01-01T00:00:00Z',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
      now: Date.parse('2026-01-01T00:00:00Z'),
    });
    assert.equal(ended.allowed, false);
    assert.equal(ended.reasonCode, 'WORKSHOP_NOT_ACTIVE');
  });

  it('9. Direct download & generation handlers called before start or without eligibility -> DENY', async () => {
    const denied = evaluateCertificateEligibility({
      siteSettings: {
        certificatePortalEnabled: true,
        certificatePrintDownloadEnabled: false,
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: VALID_CERT,
    });

    assert.equal(await renderCertificateCanvas(DISPLAY_CERT, undefined, undefined, denied), null);
    assert.equal(await renderCertificateCanvas(DISPLAY_CERT), null);
    assert.equal(await exportCertificateAsPng(DISPLAY_CERT, undefined, undefined, denied), false);
    assert.equal(await exportCertificateAsPng(DISPLAY_CERT), false);
    assert.equal(await exportCertificateAsPdf(DISPLAY_CERT, undefined, undefined, denied), false);
    assert.equal(await exportCertificateAsPdf(DISPLAY_CERT), false);
  });

  it('10. Direct print handler called before start or without eligibility -> DENY without invoking window.print', () => {
    let printCalled = false;
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      self: {},
      top: {},
      print: () => {
        printCalled = true;
      },
    };

    try {
      const denied = evaluateCertificateEligibility({
        siteSettings: {
          certificatePortalEnabled: true,
          certificatePrintDownloadEnabled: false,
        },
        availabilityStatus: 'loaded',
        isVerifiedUser: true,
        learnerEligible: true,
        isIssued: true,
        certificate: VALID_CERT,
      });

      const resDenied = safePrintCertificate(denied);
      assert.equal(resDenied.success, false);
      assert.equal(resDenied.blocked, true);
      assert.equal(printCalled, false);

      const resOmitted = safePrintCertificate();
      assert.equal(resOmitted.success, false);
      assert.equal(resOmitted.blocked, true);
      assert.equal(printCalled, false);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });
});

describe('Sample IDs, Defaults & Hardening Wiring', () => {
  it('blocks sample/preview certificate IDs even when workshop is active', () => {
    assert.equal(isSampleCertificateId('ASW-SAMPLE-001'), true);
    assert.equal(isSampleCertificateId('DEMO-123'), true);
    assert.equal(isSampleCertificateId('PREVIEW-ABC'), true);
    assert.equal(isSampleCertificateId(''), true);
    assert.equal(isSampleCertificateId('ASW-2026-REAL001'), false);

    const res = evaluateCertificateEligibility({
      siteSettings: ACTIVE_WORKSHOP_SETTINGS,
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: { certificateId: 'ASW-SAMPLE-2026', status: 'valid' },
    });
    assert.equal(res.allowed, false);
    assert.equal(res.reasonCode, 'SAMPLE_CERTIFICATE');
  });

  it('defaults CMS site settings certificatePrintDownloadEnabled to false', () => {
    assert.equal(DEFAULT_CMS_SITE_SETTINGS.certificatePrintDownloadEnabled, false);
    assert.equal(mergeSiteSettingsWithCms(null).certificatePrintDownloadEnabled, false);
    const legacy = { ...DEFAULT_CMS_SITE_SETTINGS } as Record<string, unknown>;
    delete legacy.certificatePrintDownloadEnabled;
    assert.equal(
      mergeSiteSettingsWithCms(legacy as unknown as typeof DEFAULT_CMS_SITE_SETTINGS)
        .certificatePrintDownloadEnabled,
      false
    );
  });

  it('enforces sample watermark, no admin bypass, print blocking, and guarded handlers across source files', () => {
    const workshopSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/WorkshopMVP.tsx'),
      'utf8'
    );
    assert.equal(
      workshopSrc.includes('certificatePrintDownloadEnabled || cmsIsAdmin || isAdmin'),
      false,
      'Admin bypass must be removed from certificate download/print eligibility'
    );
    assert.match(workshopSrc, /evaluateCertificateEligibility/);
    assert.match(workshopSrc, /exportCertificateAsPng\(cert,\s*undefined,\s*certTemplate,\s*eligibility\)/);
    assert.match(workshopSrc, /exportCertificateAsPdf\(cert,\s*undefined,\s*certTemplate,\s*eligibility\)/);
    assert.match(workshopSrc, /safePrintCertificate\(eligibility\)/);
    assert.match(workshopSrc, /isSamplePreview=\{!activeCertEligibility\.allowed\}/);
    assert.match(workshopSrc, /document\.body\.dataset\.certPrintAllowed/);

    const cardSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/MunicipalCertificateCard.tsx'),
      'utf8'
    );
    assert.match(cardSrc, /isSamplePreview\s*=\s*true/);
    assert.match(cardSrc, /SAMPLE · नमुना · NOT OFFICIAL/);
    assert.match(cardSrc, /certificate-sample-only/);

    const studioSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminCertificateStudio.tsx'),
      'utf8'
    );
    assert.match(studioSrc, /isSamplePreview=\{true\}/);

    const cssSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/index.css'), 'utf8');
    assert.match(cssSrc, /\.certificate-sample-only/);
    assert.match(cssSrc, /body\[data-cert-print-allowed="false"\] #printable-certificate/);
    assert.match(cssSrc, /body:not\(\[data-cert-print-allowed="true"\]\) #printable-certificate/);

    const rulesSrc = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
    assert.match(rulesSrc, /'certificatePrintDownloadEnabled'/);
    assert.match(rulesSrc, /data\.certificatePrintDownloadEnabled is bool/);

    const blueprintSrc = fs.readFileSync(path.join(ROOT_DIR, 'firebase-blueprint.json'), 'utf8');
    assert.match(blueprintSrc, /"certificatePrintDownloadEnabled"/);
  });

  it('keeps public certificate verification read-only and free of private fields or downloads', () => {
    const verifySrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CertificateVerificationView.tsx'),
      'utf8'
    );
    assert.doesNotMatch(verifySrc, /exportCertificateAsPng|exportCertificateAsPdf|safePrintCertificate|window\.print/);
    assert.doesNotMatch(verifySrc, /phoneNumber|email|scorePercent|totalCorrect|basicScore/);
    assert.match(verifySrc, /lookupPublicCertificate/);
  });
});
