import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { evaluateCertificateEligibility } from '../src/lib/exam/certificateEligibility';
import {
  evaluateRegularCertificateEligibility,
  normalizeCertificateType,
} from '../src/lib/exam/regularCertificateEligibility';
import {
  buildRegularCertificateBodyText,
  buildRegularCertificatePdfFilename,
  buildRegularCertificatePngFilename,
  exportRegularCertificateAsPdf,
  exportRegularCertificateAsPng,
  generateCertificateVerificationQrDataUrl,
  REGULAR_CERT_LOGO_ASSET,
  REGULAR_CERT_MOUNTAIN_ASSET,
  REGULAR_CERT_SIGNATURE_ASSET,
  renderRegularCertificateCanvas,
  safePrintRegularCertificate,
} from '../src/lib/exam/regularCertificateExporter';
import {
  buildCertificateVerificationUrl,
  makeRegularCertificateId,
} from '../src/lib/exam/workshopFirestore';
import {
  DEFAULT_CMS_SITE_SETTINGS,
  mergeSiteSettingsWithCms,
} from '../src/lib/cms/cmsTypes';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const REGULAR_CERT = {
  certificateId: 'ALRB-USER01-2026-0001',
  learnerName: 'Sita Sharma',
  certificateLevel: 'basic' as const,
  certificateType: 'AISIKAU_LMS' as const,
  status: 'valid' as const,
};

describe('Ai Sikau Regular LMS Certificate — All 10 Required Scenarios', () => {
  it('1. Eligible learner can receive Regular LMS Certificate before Offline Workshop starts', () => {
    const regularRes = evaluateRegularCertificateEligibility({
      siteSettings: {
        regularCertificateEnabled: true,
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(regularRes.allowed, true);
    assert.equal(regularRes.mode, 'official');
    assert.equal(regularRes.certificateType, 'AISIKAU_LMS');

    // Meanwhile Ward Official Certificate remains strictly blocked before workshop starts
    const wardRes = evaluateCertificateEligibility({
      siteSettings: {
        certificatePortalEnabled: true,
        certificatePrintDownloadEnabled: false,
        workshopStatus: 'not_started',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: { certificateId: 'ASB-USER01-2026-0001', status: 'valid' },
    });
    assert.equal(wardRes.allowed, false);
    assert.equal(wardRes.reasonCode, 'WORKSHOP_NOT_STARTED');
  });

  it('2. Regular LMS Certificate works independently when Ward Official Certificate is disabled', () => {
    const regularWhenCmsMissing = evaluateRegularCertificateEligibility({
      siteSettings: null,
      availabilityStatus: 'missing',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(regularWhenCmsMissing.allowed, true);

    const wardOffSettings = {
      ...DEFAULT_CMS_SITE_SETTINGS,
      certificatePortalEnabled: false,
      certificatePrintDownloadEnabled: false,
      regularCertificateEnabled: true,
    };
    const regularWhenWardOff = evaluateRegularCertificateEligibility({
      siteSettings: wardOffSettings,
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(regularWhenWardOff.allowed, true);
  });

  it('3. Regular LMS Certificate is blocked when its own admin toggle is OFF (without affecting Ward)', () => {
    const regularOff = evaluateRegularCertificateEligibility({
      siteSettings: {
        regularCertificateEnabled: false,
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(regularOff.allowed, false);
    assert.equal(regularOff.reasonCode, 'REGULAR_CERT_DISABLED');

    // Turning regular OFF must NOT affect Ward Official Certificate when workshop is active
    const wardStillOn = evaluateCertificateEligibility({
      siteSettings: {
        certificatePortalEnabled: true,
        certificatePrintDownloadEnabled: true,
        workshopStatus: 'active',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: { certificateId: 'ASB-USER01-2026-0001', status: 'valid' },
    });
    assert.equal(wardStillOn.allowed, true);

    // Offline/unavailable settings fail closed
    const settingsUnavailable = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'unavailable',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(settingsUnavailable.allowed, false);
    assert.equal(settingsUnavailable.reasonCode, 'SETTINGS_UNAVAILABLE');
  });

  it('4. Ineligible learner or wrong certificate type cannot receive Regular LMS Certificate', () => {
    const unverified = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'loaded',
      isVerifiedUser: false,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(unverified.allowed, false);
    assert.equal(unverified.reasonCode, 'LEARNER_INELIGIBLE');

    const failedExam = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: false,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(failedExam.allowed, false);
    assert.equal(failedExam.reasonCode, 'LEARNER_INELIGIBLE');

    const wardCertPassedAsRegular = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: {
        certificateId: 'ASB-WARD-001',
        certificateType: 'ward_official',
        status: 'valid',
      },
    });
    assert.equal(wardCertPassedAsRegular.allowed, false);
    assert.equal(wardCertPassedAsRegular.reasonCode, 'WRONG_CERTIFICATE_TYPE');
  });

  it('5. Each issued regular certificate gets a unique ID and dynamic QR code encoding the real verify URL', async () => {
    const idA = makeRegularCertificateId('basic', 'userAlpha');
    const idB = makeRegularCertificateId('intermediate', 'userAlpha');
    assert.match(idA, /^ALRB-/);
    assert.match(idB, /^ALRI-/);
    assert.notEqual(idA, idB);

    const qrA = await generateCertificateVerificationQrDataUrl(idA);
    const qrB = await generateCertificateVerificationQrDataUrl(idB);
    assert.match(qrA, /^data:image\/png;base64,/);
    assert.match(qrB, /^data:image\/png;base64,/);
    assert.notEqual(qrA, qrB, 'QR codes must differ per unique certificate ID');

    // Verify QR matrix builds cleanly for the exact canonical #verify/{id} route with ECC level H
    const expectedUrl = buildCertificateVerificationUrl(idA);
    assert.equal(expectedUrl, `https://www.sarbodaya.com.np/#verify/${encodeURIComponent(idA)}`);
    const qrMatrix = QRCode.create(expectedUrl, { errorCorrectionLevel: 'H' });
    assert.ok(qrMatrix.modules.size >= 21);

    // Confirm BOTH on-screen CertificateQrCode and exported QR generator standardize on ECC level H
    const onScreenQrSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CertificateQrCode.tsx'),
      'utf8'
    );
    const exporterQrSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/regularCertificateExporter.ts'),
      'utf8'
    );
    assert.match(onScreenQrSrc, /errorCorrectionLevel:\s*'H'/);
    assert.doesNotMatch(onScreenQrSrc, /errorCorrectionLevel:\s*'M'/);
    assert.match(exporterQrSrc, /errorCorrectionLevel:\s*'H'/);

    // Refuse QR generation for sample/empty IDs
    await assert.rejects(() => generateCertificateVerificationQrDataUrl('ALRB-SAMPLE-001'));
    await assert.rejects(() => generateCertificateVerificationQrDataUrl(''));
  });

  it('6. QR URL routes to exact #verify/{id} lookup, stores AISIKAU_LMS, preserves legacy lms_regular & missing-type ward_official, and blocks URL spoofing', () => {
    assert.equal(
      buildCertificateVerificationUrl('ALRB-TEST-001'),
      'https://www.sarbodaya.com.np/#verify/ALRB-TEST-001'
    );
    // Canonical & legacy compatibility normalization
    assert.equal(normalizeCertificateType('AISIKAU_LMS'), 'AISIKAU_LMS');
    assert.equal(normalizeCertificateType('lms_regular'), 'AISIKAU_LMS');
    assert.equal(normalizeCertificateType('ward_official'), 'ward_official');
    assert.equal(normalizeCertificateType(undefined), 'ward_official');
    assert.equal(normalizeCertificateType(null), 'ward_official');
    assert.equal(normalizeCertificateType('?type=ward_official'), 'ward_official');

    // Legacy 'lms_regular' certificate record remains eligible and normalizes to 'AISIKAU_LMS'
    const legacyRegularEligibility = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: {
        ...REGULAR_CERT,
        certificateType: 'lms_regular',
      },
    });
    assert.equal(legacyRegularEligibility.allowed, true);
    assert.equal(legacyRegularEligibility.certificateType, 'AISIKAU_LMS');

    // New issuance writes canonical 'AISIKAU_LMS' (never legacy 'lms_regular')
    const firestoreSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/workshopFirestore.ts'),
      'utf8'
    );
    assert.match(firestoreSrc, /certificateType:\s*'AISIKAU_LMS' as const/);
    assert.doesNotMatch(firestoreSrc, /certificateType:\s*'lms_regular'/);

    const verifySrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CertificateVerificationView.tsx'),
      'utf8'
    );
    assert.match(verifySrc, /result\.certificate\.certificateType === 'AISIKAU_LMS'/);
    assert.match(verifySrc, /verify\.typeRegularLms/);
    assert.match(verifySrc, /verify\.typeWardOfficial/);
    assert.doesNotMatch(verifySrc, /searchParams|URLSearchParams/);
  });

  it('7. Revoked regular certificates are denied for export/print and displayed as revoked', () => {
    const revoked = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: {
        ...REGULAR_CERT,
        status: 'revoked',
      },
    });
    assert.equal(revoked.allowed, false);
    assert.equal(revoked.reasonCode, 'CERTIFICATE_REVOKED');
  });

  it('8. Public verification exposes zero private learner fields or downloads', () => {
    const verifySrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CertificateVerificationView.tsx'),
      'utf8'
    );
    assert.doesNotMatch(
      verifySrc,
      /phoneNumber|email|scorePercent|totalCorrect|basicScore|exportRegularCertificate|exportCertificateAs/
    );
  });

  it('9. Direct PDF, PNG, Canvas, and Print calls enforce eligibility and include QR generation', async () => {
    const denied = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: false },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });

    assert.equal(await renderRegularCertificateCanvas(REGULAR_CERT, undefined, denied), null);
    assert.equal(await renderRegularCertificateCanvas(REGULAR_CERT), null);
    assert.equal(await exportRegularCertificateAsPng(REGULAR_CERT, undefined, denied), false);
    assert.equal(await exportRegularCertificateAsPng(REGULAR_CERT), false);
    assert.equal(await exportRegularCertificateAsPdf(REGULAR_CERT, undefined, denied), false);
    assert.equal(await exportRegularCertificateAsPdf(REGULAR_CERT), false);

    const printBlocked = safePrintRegularCertificate(denied);
    assert.equal(printBlocked.success, false);
    assert.equal(printBlocked.blocked, true);

    assert.equal(
      buildRegularCertificatePngFilename('basic', 'ALRB-TEST-1'),
      'Ai_Sikau_LMS_Certificate_BASIC_ALRB-TEST-1.png'
    );
    assert.equal(
      buildRegularCertificatePdfFilename('ALRB-TEST-1'),
      'Ai-Sikau-LMS-Certificate-ALRB-TEST-1.pdf'
    );
    assert.match(
      buildRegularCertificateBodyText('intermediate'),
      /Intermediate Level — AI Productivity & Professional Skills/
    );

    const exporterSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/regularCertificateExporter.ts'),
      'utf8'
    );
    assert.match(exporterSrc, /generateCertificateVerificationQrDataUrl/);
    assert.match(exporterSrc, /orientation:\s*'landscape'/);
    assert.match(exporterSrc, /format:\s*'a4'/);
    assert.match(exporterSrc, /CERTIFICATE OF COMPLETION/);
  });

  it('10. Real project assets used, zero municipal branding on Regular card, and Ward Official Certificate preserved', () => {
    assert.equal(REGULAR_CERT_LOGO_ASSET, '/assets/certificate/sarbodaya_logo.png');
    assert.equal(REGULAR_CERT_MOUNTAIN_ASSET, '/assets/certificate/himalayan_mountains_clean.svg');
    assert.equal(REGULAR_CERT_SIGNATURE_ASSET, '/assets/certificate/coordinator_sig.png');

    // Confirm real files exist in /public
    for (const rel of [
      REGULAR_CERT_LOGO_ASSET,
      REGULAR_CERT_MOUNTAIN_ASSET,
      REGULAR_CERT_SIGNATURE_ASSET,
    ]) {
      const fullPath = path.join(ROOT_DIR, 'public', rel.replace(/^\//, ''));
      assert.equal(fs.existsSync(fullPath), true, `Missing asset: ${fullPath}`);
    }

    const regularCardSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/RegularLmsCertificateCard.tsx'),
      'utf8'
    );
    assert.match(regularCardSrc, /CERTIFICATE OF COMPLETION/);
    assert.match(regularCardSrc, /CertificateQrCode/);
    assert.doesNotMatch(
      regularCardSrc,
      /nepal_emblem|municipal_seal|chairperson_sig|बागलुङ|वडा नं\. १०|Ward No\. 10/
    );

    // Independent toggle defaults preserved
    assert.equal(DEFAULT_CMS_SITE_SETTINGS.regularCertificateEnabled, true);
    assert.equal(DEFAULT_CMS_SITE_SETTINGS.certificatePrintDownloadEnabled, false);
    const mergedDefault = mergeSiteSettingsWithCms(null);
    assert.equal(mergedDefault.regularCertificateEnabled, true);
    assert.equal(mergedDefault.certificatePrintDownloadEnabled, false);

    // Ward Official Certificate toggle & rules intact; canonical AISIKAU_LMS enforced on create, legacy lms_regular allowed on update
    const rulesSrc = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
    assert.match(rulesSrc, /isValidCertificateType/);
    assert.match(rulesSrc, /isValidNewCertificateType/);
    assert.match(rulesSrc, /\['ward_official', 'lms_regular', 'AISIKAU_LMS'\]/);
    assert.match(rulesSrc, /\['ward_official', 'AISIKAU_LMS'\]/);
    assert.match(rulesSrc, /'regularCertificateEnabled'/);
    assert.match(rulesSrc, /'certificatePrintDownloadEnabled'/);
    assert.match(rulesSrc, /certificateTypeOrDefault/);
    assert.match(rulesSrc, /'ward_official'/);
  });
});
