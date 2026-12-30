import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  evaluateRegularCertificateDownload,
  evaluateRegularCertificateEligibility,
  evaluateRegularCertificateIssuance,
  normalizeCertificateType,
} from '../src/lib/exam/regularCertificateEligibility';
import {
  DEFAULT_REGULAR_TEMPLATE_BRANDING,
  resolveRegularTemplateConfig,
  validateStaticCertificateAssetPath,
} from '../src/lib/exam/staticCertificateAssets';
import { mapRegularIssuanceError, RegularCertificateIssuanceError } from '../src/lib/exam/regularIssuanceErrors';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Regular LMS Certificate Finalization (AISIKAU_LMS)', () => {
  it('1. Enforces ON/OFF toggle for NEW issuance and fails closed when settings are unavailable/loading', () => {
    const allowed = evaluateRegularCertificateIssuance({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      hasExistingValidForLevel: false,
    });
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.reasonCode, 'ELIGIBLE');

    const off = evaluateRegularCertificateIssuance({
      siteSettings: { regularCertificateEnabled: false },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      hasExistingValidForLevel: false,
    });
    assert.equal(off.allowed, false);
    assert.equal(off.reasonCode, 'REGULAR_CERT_DISABLED');
    assert.match(off.reasonEn, /Previously issued certificates remain downloadable/);

    const unavailable = evaluateRegularCertificateIssuance({
      siteSettings: null,
      availabilityStatus: 'unavailable',
      isVerifiedUser: true,
      learnerEligible: true,
    });
    assert.equal(unavailable.allowed, false);
    assert.equal(unavailable.reasonCode, 'SETTINGS_UNAVAILABLE');

    const duplicate = evaluateRegularCertificateIssuance({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      hasExistingValidForLevel: true,
    });
    assert.equal(duplicate.allowed, false);
    assert.equal(duplicate.reasonCode, 'ELIGIBLE');
  });

  it('2. Preserves downloads/print for previously issued valid AISIKAU_LMS and legacy lms_regular certificates even when OFF', () => {
    const canonicalValid = evaluateRegularCertificateDownload({
      isVerifiedUser: true,
      isIssued: true,
      certificate: {
        certificateId: 'ALRB-USER01-2026-0001',
        certificateType: 'AISIKAU_LMS',
        status: 'valid',
      },
    });
    assert.equal(canonicalValid.allowed, true);
    assert.equal(canonicalValid.mode, 'official');

    const legacyValid = evaluateRegularCertificateDownload({
      isVerifiedUser: true,
      isIssued: true,
      certificate: {
        certificateId: 'ALRI-LEGACY-2025-0009',
        certificateType: 'lms_regular',
        status: 'valid',
      },
    });
    assert.equal(legacyValid.allowed, true);
    assert.equal(legacyValid.certificateType, 'AISIKAU_LMS');

    // Legacy evaluator remains unchanged for backward compatibility
    const legacyEvaluatorOff = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: false },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: {
        certificateId: 'ALRB-USER01-2026-0001',
        certificateType: 'AISIKAU_LMS',
        status: 'valid',
      },
    });
    assert.equal(legacyEvaluatorOff.allowed, false);
    assert.equal(legacyEvaluatorOff.reasonCode, 'REGULAR_CERT_DISABLED');
  });

  it('3. Blocks sample IDs, revoked certificates, unissued records, wrong types, and unverified users from official download', () => {
    assert.equal(
      evaluateRegularCertificateDownload({
        isVerifiedUser: true,
        isIssued: true,
        certificate: {
          certificateId: 'ALRB-SAMPLE-PREVIEW',
          certificateType: 'AISIKAU_LMS',
          status: 'valid',
        },
      }).reasonCode,
      'SAMPLE_CERTIFICATE'
    );

    assert.equal(
      evaluateRegularCertificateDownload({
        isVerifiedUser: true,
        isIssued: true,
        certificate: {
          certificateId: 'ALRB-USER01-2026-0002',
          certificateType: 'AISIKAU_LMS',
          status: 'revoked',
        },
      }).reasonCode,
      'CERTIFICATE_REVOKED'
    );

    assert.equal(
      evaluateRegularCertificateDownload({
        isVerifiedUser: true,
        isIssued: false,
        certificate: {
          certificateId: 'ALRB-USER01-2026-0003',
          certificateType: 'AISIKAU_LMS',
          status: 'valid',
        },
      }).reasonCode,
      'CERTIFICATE_NOT_ISSUED'
    );

    assert.equal(
      evaluateRegularCertificateDownload({
        isVerifiedUser: true,
        isIssued: true,
        certificate: {
          certificateId: 'ASB-WARD-2026-0004',
          certificateType: 'ward_official',
          status: 'valid',
        },
      }).reasonCode,
      'WRONG_CERTIFICATE_TYPE'
    );

    assert.equal(
      evaluateRegularCertificateDownload({
        isVerifiedUser: false,
        isIssued: true,
        certificate: {
          certificateId: 'ALRB-USER01-2026-0005',
          certificateType: 'AISIKAU_LMS',
          status: 'valid',
        },
      }).reasonCode,
      'LEARNER_INELIGIBLE'
    );
  });

  it('4. Service layer maps REGULAR_CERT_DISABLED and SETTINGS_UNAVAILABLE and queries Firestore to prevent duplicate issuance', () => {
    const disabledMapped = mapRegularIssuanceError(
      new RegularCertificateIssuanceError('REGULAR_CERT_DISABLED', 'disabled')
    );
    assert.equal(disabledMapped.code, 'REGULAR_CERT_DISABLED');
    assert.match(disabledMapped.messageEn, /turned OFF/);

    const unavailableMapped = mapRegularIssuanceError(
      new RegularCertificateIssuanceError('SETTINGS_UNAVAILABLE', 'unavailable')
    );
    assert.equal(unavailableMapped.code, 'SETTINGS_UNAVAILABLE');

    const workshopSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/workshopFirestore.ts'),
      'utf8'
    );
    const fnStart = workshopSrc.indexOf('export async function issueRegularLmsCertificate');
    assert.ok(fnStart > 0);
    const issueFnBody = workshopSrc.slice(fnStart);
    assert.match(issueFnBody, /regularCertificateEnabled === false/);
    assert.match(issueFnBody, /SETTINGS_UNAVAILABLE/);
    assert.match(issueFnBody, /query\(collection\(db, 'certificates'\), where\('userId', '==', uid\), limit\(20\)\)/);
    assert.match(issueFnBody, /doc\(db, 'certificateVerifications', candidate\.certificateId\)/);
  });

  it('5. Resolves Regular template config safely and blocks Base64, blob, external URIs, traversal, and institutional assets', () => {
    const resolvedDefaults = resolveRegularTemplateConfig(null);
    assert.equal(resolvedDefaults.logoImageUrl, DEFAULT_REGULAR_TEMPLATE_BRANDING.logoImageUrl);
    assert.equal(resolvedDefaults.mountainBackdropUrl, DEFAULT_REGULAR_TEMPLATE_BRANDING.mountainBackdropUrl);
    assert.equal(resolvedDefaults.circuitWatermarkUrl, DEFAULT_REGULAR_TEMPLATE_BRANDING.circuitWatermarkUrl);

    const poisoned = resolveRegularTemplateConfig({
      logoImageUrl: 'data:image/png;base64,iVBORw0KGgo=',
      mountainBackdropUrl: '/assets/certificate/institutions/baglung-ward-10/logo.png',
      circuitWatermarkUrl: '/assets/certificate/nepal_emblem.png',
      credentialRibbonText: '  SARBODAYA   TECH  LMS  ',
      subtitleText: '',
      footerTagline: 'Learn AI — www.sarbodaya.com.np',
    });
    assert.equal(poisoned.logoImageUrl, DEFAULT_REGULAR_TEMPLATE_BRANDING.logoImageUrl);
    assert.equal(poisoned.mountainBackdropUrl, DEFAULT_REGULAR_TEMPLATE_BRANDING.mountainBackdropUrl);
    assert.equal(poisoned.circuitWatermarkUrl, DEFAULT_REGULAR_TEMPLATE_BRANDING.circuitWatermarkUrl);
    assert.equal(poisoned.credentialRibbonText, 'SARBODAYA TECH LMS');
    assert.equal(poisoned.subtitleText, DEFAULT_REGULAR_TEMPLATE_BRANDING.subtitleText);
    assert.equal(poisoned.footerTagline, 'Learn AI — www.sarbodaya.com.np');

    assert.equal(
      validateStaticCertificateAssetPath('/assets/certificate/regular/sarbodaya-logo.png', 'regular', {
        allowSvg: true,
      }).valid,
      true
    );
    assert.equal(
      validateStaticCertificateAssetPath('blob:https://example.com/123', 'regular').valid,
      false
    );
    assert.equal(
      validateStaticCertificateAssetPath('/assets/certificate/municipal_seal.png', 'regular').valid,
      false
    );
    assert.equal(
      validateStaticCertificateAssetPath('/assets/certificate/regular/../chairperson_sig.png', 'regular').valid,
      false
    );
    assert.equal(
      validateStaticCertificateAssetPath('/assets/certificate/regular/sig.svg', 'regular', {
        allowSvg: false,
      }).valid,
      false
    );
  });

  it('6. Dedicated Admin Regular LMS Certificate tab is completely free of institutional/municipal/ward branding', () => {
    const adminTabSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminRegularCertificateTab.tsx'),
      'utf8'
    );
    const adminPanelSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminCmsPanel.tsx'),
      'utf8'
    );

    assert.match(adminPanelSrc, /regular_cert/);
    assert.match(adminPanelSrc, /Regular LMS Certificate/);
    assert.match(adminPanelSrc, /<AdminRegularCertificateTab uid=\{user\.uid\} \/>/);

    // Must contain zero institutional/ward/municipal emblems, seals, signatures, or names
    assert.doesNotMatch(
      adminTabSrc,
      /nepal_emblem|municipal_seal|chairperson_sig|pagoda_skyline|बागलुङ|वडा|\bWard\b|Municipal|municipality|Institution|institutional|संस्थागत/i
    );

    // Must contain required controls: toggle, logo, signature, template settings, sample preview, PDF/PNG/Print, save/warning statuses
    assert.match(adminTabSrc, /saveCmsSiteSettings/);
    assert.match(adminTabSrc, /regularCertificateEnabled/);
    assert.match(adminTabSrc, /REGULAR_LOGO_ASSET_PRESETS/);
    assert.match(adminTabSrc, /REGULAR_SIGNATURE_ASSET_PRESETS/);
    assert.match(adminTabSrc, /<RegularLmsCertificateCard/);
    assert.match(adminTabSrc, /isSamplePreview=\{true\}/);
    assert.match(adminTabSrc, /exportRegularSampleAsPdf/);
    assert.match(adminTabSrc, /exportRegularSampleAsPng/);
    assert.match(adminTabSrc, /safePrintRegularSample/);
    assert.match(adminTabSrc, /regular-admin-missing-assets-warning/);
    assert.match(adminTabSrc, /Browser-Local Path Override/);
  });

  it('7. Card preview and canvas exporter share identical template config, logo fallback, and watermarked NO-QR sample mode', () => {
    const cardSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/RegularLmsCertificateCard.tsx'),
      'utf8'
    );
    const exporterSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/regularCertificateExporter.ts'),
      'utf8'
    );
    const sectionSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/RegularLmsCertificateSection.tsx'),
      'utf8'
    );

    assert.match(cardSrc, /resolveRegularTemplateConfig\(templateConfig\)/);
    assert.match(cardSrc, /regular-logo-fallback/);
    assert.match(cardSrc, /regular-signature-placeholder/);
    assert.match(exporterSrc, /resolveRegularTemplateConfig\(templateConfig\)/);
    assert.match(exporterSrc, /drawMissingLogoFallback/);
    assert.match(exporterSrc, /drawRegularSampleWatermark/);
    assert.match(exporterSrc, /SAMPLE —/);
    assert.match(exporterSrc, /NO QR/);
    assert.match(exporterSrc, /ALRA-SAMPLE-PREVIEW/);
    assert.match(exporterSrc, /ALRI-SAMPLE-PREVIEW/);
    assert.match(exporterSrc, /ALRB-SAMPLE-PREVIEW/);
    assert.match(sectionSrc, /evaluateRegularCertificateDownload/);
    assert.match(sectionSrc, /regularCertificateEnabled:\s*isRegularToggleEnabled/);

    // Verify legacy alias normalization stays intact
    assert.equal(normalizeCertificateType('AISIKAU_LMS'), 'AISIKAU_LMS');
    assert.equal(normalizeCertificateType('lms_regular'), 'AISIKAU_LMS');
    assert.equal(normalizeCertificateType('ward_official'), 'ward_official');
  });

  it('8. Official learner sample print protection remains intact in CSS', () => {
    const cssSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/index.css'), 'utf8');
    assert.match(cssSrc, /\.certificate-sample-only/);
    assert.match(cssSrc, /#printable-regular-certificate\[data-certificate-mode="sample"\]/);
  });
});
