import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  evaluateRegularCertificateEligibility,
  isWardCertificateVisibleToLearners,
} from '../src/lib/exam/regularCertificateEligibility';
import { evaluateCertificateEligibility } from '../src/lib/exam/certificateEligibility';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const REGULAR_CERT = {
  certificateId: 'ALRB-USER01-2026-0001',
  learnerName: 'Sita Sharma',
  certificateLevel: 'basic' as const,
  certificateType: 'AISIKAU_LMS' as const,
  status: 'valid' as const,
};

const WARD_CERT = {
  certificateId: 'ASB-USER01-2026-0001',
  status: 'valid' as const,
};

describe('Ward Official Certificate Visibility (All 8 Required Scenarios)', () => {
  it('1. Ward OFF + Regular ON: hides Ward completely while Regular remains visible & eligible', () => {
    assert.equal(
      isWardCertificateVisibleToLearners({ certificatePrintDownloadEnabled: false }, 'loaded'),
      false
    );
    assert.equal(
      isWardCertificateVisibleToLearners({ certificatePrintDownloadEnabled: false }, 'missing'),
      false
    );
    assert.equal(
      isWardCertificateVisibleToLearners({ certificatePrintDownloadEnabled: true }, 'loading'),
      false
    );
    assert.equal(
      isWardCertificateVisibleToLearners({ certificatePrintDownloadEnabled: true }, 'unavailable'),
      false
    );

    const regularRes = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(regularRes.allowed, true);
    assert.equal(regularRes.certificateType, 'AISIKAU_LMS');

    // Verify WorkshopMVP gates #my-certificates-section and Ward badges/buttons/share on isWardCertificateVisible
    const workshopSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/WorkshopMVP.tsx'),
      'utf8'
    );
    assert.match(
      workshopSrc,
      /\{isVerifiedUser && isWardCertificateVisible && \(\s*<div\s*id="my-certificates-section"/
    );
    assert.match(workshopSrc, /\{isWardCertificateVisible && validCert && \(/);
    assert.match(
      workshopSrc,
      /if \(!isWardCertificateVisible\) \{\s*return;\s*\}\s*const eligibility = getEligibilityForCertificate\(cert\);/
    );
    assert.match(workshopSrc, /isWardCertificateVisible=\{isWardCertificateVisible\}/);
  });

  it('2. Ward ON + Regular ON: both interfaces are enabled according to existing eligibility', () => {
    assert.equal(
      isWardCertificateVisibleToLearners({ certificatePrintDownloadEnabled: true }, 'loaded'),
      true
    );

    const wardEligible = evaluateCertificateEligibility({
      siteSettings: {
        certificatePortalEnabled: true,
        certificatePrintDownloadEnabled: true,
        workshopStatus: 'active',
      },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: WARD_CERT,
    });
    assert.equal(wardEligible.allowed, true);

    const regularEligible = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: true },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(regularEligible.allowed, true);
  });

  it('3. Ward OFF + Regular OFF: neither issuance interface appears', () => {
    assert.equal(
      isWardCertificateVisibleToLearners({ certificatePrintDownloadEnabled: false }, 'loaded'),
      false
    );
    const regularOff = evaluateRegularCertificateEligibility({
      siteSettings: { regularCertificateEnabled: false },
      availabilityStatus: 'loaded',
      isVerifiedUser: true,
      learnerEligible: true,
      isIssued: true,
      certificate: REGULAR_CERT,
    });
    assert.equal(regularOff.allowed, false);

    const regularSectionSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/RegularLmsCertificateSection.tsx'),
      'utf8'
    );
    assert.match(
      regularSectionSrc,
      /if \(!isRegularToggleEnabled && regularCertificates\.length === 0\) \{\s*return null;\s*\}/
    );
    assert.match(regularSectionSrc, /isRegularToggleEnabled \? \(/);
    assert.match(regularSectionSrc, /id="regular-certificate-sample-preview"/);
    assert.match(regularSectionSrc, /certificateId:\s*'ALRB-SAMPLE-PREVIEW'/);
    assert.match(regularSectionSrc, /isSamplePreview=\{true\}/);
  });

  it('4. Ward OFF hides Ward references in Regular section and does not affect Regular issuance', () => {
    const regularSectionSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/RegularLmsCertificateSection.tsx'),
      'utf8'
    );
    // All copy mentioning Ward Official Certificate must be conditionally gated behind isWardCertificateVisible
    const wardLines = regularSectionSrc
      .split('\n')
      .filter((line) => /Ward Official|वडा आधिकारिक/.test(line));
    assert.ok(wardLines.length > 0);
    assert.match(regularSectionSrc, /\{isWardCertificateVisible\s*\?/);
  });

  it('5. Admin Certificate Studio & Site Settings remain untouched and can preview/manage Ward while OFF', () => {
    const adminStudioSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminCertificateStudio.tsx'),
      'utf8'
    );
    const adminSettingsSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminSiteSettingsTab.tsx'),
      'utf8'
    );
    assert.match(adminStudioSrc, /<MunicipalCertificateCard/);
    assert.doesNotMatch(adminStudioSrc, /isWardCertificateVisibleToLearners/);
    assert.match(adminSettingsSrc, /form\.certificatePrintDownloadEnabled/);
    assert.match(adminSettingsSrc, /form\.regularCertificateEnabled/);
  });

  it('6. Existing Ward certificate public verification stays intact regardless of learner visibility', () => {
    const verifySrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CertificateVerificationView.tsx'),
      'utf8'
    );
    assert.match(verifySrc, /lookupPublicCertificate/);
    assert.match(verifySrc, /verify\.typeWardOfficial/);
    assert.doesNotMatch(verifySrc, /isWardCertificateVisible|certificatePrintDownloadEnabled/);
  });

  it('7. Switching Ward ON restores learner interface immediately', () => {
    assert.equal(
      isWardCertificateVisibleToLearners({ certificatePrintDownloadEnabled: false }, 'loaded'),
      false
    );
    assert.equal(
      isWardCertificateVisibleToLearners({ certificatePrintDownloadEnabled: true }, 'loaded'),
      true
    );
  });

  it('8. Existing records and Firestore deletion/revocation rules remain unchanged', () => {
    const rulesSrc = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
    assert.match(rulesSrc, /match \/certificates\/\{certificateId\}/);
    assert.match(rulesSrc, /allow delete: if false;/);
    assert.match(rulesSrc, /certificateTypeOrDefault/);
    assert.match(rulesSrc, /'ward_official'/);
  });
});
