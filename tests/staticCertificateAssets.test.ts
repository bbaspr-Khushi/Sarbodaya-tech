import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BAGLUNG_WARD_10_ASSET_DEFAULTS,
  isValidStaticCertificateAssetPath,
  REGULAR_BRAND_ASSETS,
  REGULAR_SIGNATURE_ASSET_PRESETS,
  validateStaticCertificateAssetPath,
} from '../src/lib/exam/staticCertificateAssets';
import {
  DEFAULT_CERTIFICATE_TEMPLATE_CONFIG,
  sanitizeCertificateTemplateConfig,
  validateCertificateTemplateAssets,
} from '../src/lib/exam/certificateConfig';
import {
  isValidRegularSignatureSource,
  resolveDisplayableRegularSignature,
  sanitizeRegularSignatureSettings,
} from '../src/lib/exam/regularSignatureConfig';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Static Certificate Signature Assets — Spark-Free MVP', () => {
  it('1. All existing bundled assets referenced by presets and defaults actually exist on disk', () => {
    const existingPaths = new Set<string>([
      REGULAR_BRAND_ASSETS.logo,
      REGULAR_BRAND_ASSETS.mountainBackdrop,
      REGULAR_BRAND_ASSETS.circuitWatermark,
      BAGLUNG_WARD_10_ASSET_DEFAULTS.organizerLogoUrl,
      BAGLUNG_WARD_10_ASSET_DEFAULTS.partnerLogoUrl,
      BAGLUNG_WARD_10_ASSET_DEFAULTS.leftSignatureUrl,
      BAGLUNG_WARD_10_ASSET_DEFAULTS.rightSignatureUrl,
      BAGLUNG_WARD_10_ASSET_DEFAULTS.officialSealUrl,
      BAGLUNG_WARD_10_ASSET_DEFAULTS.bottomPagodaSkylineUrl,
      BAGLUNG_WARD_10_ASSET_DEFAULTS.circuitWatermarkUrl,
      BAGLUNG_WARD_10_ASSET_DEFAULTS.mountainBackdropUrl,
    ]);

    for (const preset of REGULAR_SIGNATURE_ASSET_PRESETS) {
      if (preset.path && preset.existsInRepo) {
        existingPaths.add(preset.path);
      }
      if (preset.path && !preset.existsInRepo) {
        const diskPath = path.join(ROOT_DIR, 'public', preset.path.replace(/^\//, ''));
        assert.equal(
          fs.existsSync(diskPath),
          false,
          `Preset marked existsInRepo=false unexpectedly exists: ${diskPath}`
        );
      }
    }

    for (const rel of existingPaths) {
      const diskPath = path.join(ROOT_DIR, 'public', rel.replace(/^\//, ''));
      assert.equal(fs.existsSync(diskPath), true, `Missing bundled asset: ${diskPath}`);
      const stat = fs.statSync(diskPath);
      assert.ok(stat.size > 100, `Asset appears unexpectedly empty: ${diskPath}`);
    }
  });

  it('2. Static path validator rejects Base64, external URLs, traversal, query strings, and SVG signatures', () => {
    const invalidInputs = [
      'data:image/png;base64,iVBORw0KGgo=',
      'https://example.com/sig.png',
      'http://example.com/sig.png',
      'blob:https://sarbodaya.vercel.app/123',
      'javascript:alert(1)',
      '/assets/certificate/../secret.png',
      '/assets/certificate//sig.png',
      '/assets/certificate/sig.png?v=1',
      '/assets/certificate/sig.png#hash',
      '/other/folder/sig.png',
    ];

    for (const input of invalidInputs) {
      assert.equal(
        isValidStaticCertificateAssetPath(input, 'regular', { allowSvg: false }),
        false,
        `Should reject regular signature path: ${input}`
      );
      assert.equal(
        isValidStaticCertificateAssetPath(input, 'institution', { allowSvg: true }),
        false,
        `Should reject institution asset path: ${input}`
      );
    }

    assert.equal(
      isValidStaticCertificateAssetPath('/assets/certificate/regular/sig.svg', 'regular', {
        allowSvg: false,
      }),
      false
    );
    assert.equal(
      isValidStaticCertificateAssetPath('/assets/certificate/regular/sarbodaya-signature.png', 'regular', {
        allowSvg: false,
      }),
      true
    );
    assert.equal(
      isValidStaticCertificateAssetPath('/assets/certificate/institutions/baglung-ward-10/seal.png', 'institution', {
        allowSvg: true,
      }),
      true
    );
  });

  it('3. Strict separation blocks cross-brand contamination between Regular LMS and Official Institution assets', () => {
    const municipalAssets = [
      '/assets/certificate/nepal_emblem.png',
      '/assets/certificate/municipal_seal.png',
      '/assets/certificate/chairperson_sig.png',
      '/assets/certificate/pagoda_skyline_clean.svg',
      '/assets/certificate/institutions/baglung-ward-10/seal.png',
    ];
    for (const asset of municipalAssets) {
      const check = validateStaticCertificateAssetPath(asset, 'regular', { allowSvg: true });
      assert.equal(check.valid, false, `Regular LMS must reject institutional asset: ${asset}`);
    }

    const regularOnly = validateStaticCertificateAssetPath(
      '/assets/certificate/regular/sarbodaya-signature.png',
      'institution',
      { allowSvg: false }
    );
    assert.equal(regularOnly.valid, false);
  });

  it('4. Regular signature resolver accepts valid regular static paths and still rejects Base64 & municipal assets', () => {
    assert.equal(isValidRegularSignatureSource('/assets/certificate/coordinator_sig.png'), true);
    assert.equal(isValidRegularSignatureSource('/assets/certificate/regular/sarbodaya-signature.png'), true);
    assert.equal(isValidRegularSignatureSource('/assets/certificate/chairperson_sig.png'), false);
    assert.equal(isValidRegularSignatureSource('/assets/certificate/municipal_seal.png'), false);
    assert.equal(isValidRegularSignatureSource('data:image/png;base64,AAAA'), false);
    assert.equal(isValidRegularSignatureSource('https://evil.example.com/sig.png'), false);

    const resolvedStatic = resolveDisplayableRegularSignature({
      signatureImageUrl: '/assets/certificate/coordinator_sig.png',
      signerName: 'Authorized Tester',
      signerDesignation: 'Program Director',
      organizationLabel: 'Sarbodaya Tech – Ai Sikau',
      authorizedConfirmed: true,
    });
    assert.equal(resolvedStatic.imageUrl, '/assets/certificate/coordinator_sig.png');

    const stripped = sanitizeRegularSignatureSettings({
      signatureImageUrl: '/assets/certificate/chairperson_sig.png',
      signerName: 'Blocked',
    });
    assert.equal(stripped.signatureImageUrl, '');
  });

  it('5. Official Institution template config sanitizes Base64 and cross-brand paths safely', () => {
    const sanitized = sanitizeCertificateTemplateConfig({
      leftSignatureUrl: 'data:image/png;base64,AAAA',
      rightSignatureUrl: '/assets/certificate/regular/sarbodaya-signature.png',
      officialSealUrl: 'https://evil.example.com/seal.png',
      organizerLogoUrl: '/assets/certificate/institutions/baglung-ward-10/logo.png',
      partnerLogoUrl: '',
    });

    assert.equal(sanitized.leftSignatureUrl, DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.leftSignatureUrl);
    assert.equal(sanitized.rightSignatureUrl, DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.rightSignatureUrl);
    assert.equal(sanitized.officialSealUrl, DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.officialSealUrl);
    assert.equal(
      sanitized.organizerLogoUrl,
      '/assets/certificate/institutions/baglung-ward-10/logo.png'
    );
    assert.equal(sanitized.partnerLogoUrl, '');

    const badCheck = validateCertificateTemplateAssets({
      leftSignatureUrl: 'data:image/png;base64,AAAA',
      officialSealUrl: '/assets/certificate/regular/sarbodaya-logo.png',
    });
    assert.equal(badCheck.valid, false);
    assert.ok(badCheck.errors.leftSignatureUrl);
    assert.ok(badCheck.errors.officialSealUrl);
  });

  it('6. Admin Studio removes FileReader Base64 uploads and both cards handle missing images safely', () => {
    const studioSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminCertificateStudio.tsx'),
      'utf8'
    );
    assert.doesNotMatch(studioSrc, /readAsDataURL|FileReader/);
    assert.match(studioSrc, /StaticAssetPathField/);
    assert.match(studioSrc, /Missing Asset \(404\)/);

    const regularAdminSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminRegularSignatureSection.tsx'),
      'utf8'
    );
    assert.doesNotMatch(regularAdminSrc, /readAsDataURL|FileReader/);
    assert.match(regularAdminSrc, /regular-signature-missing-warning/);

    const regularCardSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/RegularLmsCertificateCard.tsx'),
      'utf8'
    );
    assert.match(regularCardSrc, /sigLoadFailed/);
    assert.match(regularCardSrc, /onError=\{\(\) => setSigLoadFailed\(true\)\}/);

    const wardCardSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/MunicipalCertificateCard.tsx'),
      'utf8'
    );
    assert.match(wardCardSrc, /failedAssets/);
    assert.match(wardCardSrc, /markAssetFailed\('officialSeal'\)/);
    assert.match(wardCardSrc, /markAssetFailed\('leftSignature'\)/);
    assert.match(wardCardSrc, /markAssetFailed\('rightSignature'\)/);
  });
});
