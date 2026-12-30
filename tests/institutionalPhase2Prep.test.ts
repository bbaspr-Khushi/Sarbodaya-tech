import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
  BAGLUNG_WARD_10_PROGRAM_DEFAULT,
  toPublicInstitutionCatalog,
} from '../src/lib/exam/institutionalTypes';
import {
  evaluateInstitutionPreLaunchChecklist,
  resolveCertificateWindowEndNpt,
} from '../src/lib/exam/nepalDateFormat';

describe('Phase 2 Prep — PII-Free Projection, NPT Custom Window & Readiness Checklist', () => {
  it('1. toPublicInstitutionCatalog strips contact PII and private signatory fields', () => {
    const pub = toPublicInstitutionCatalog({
      ...BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
      signatoryName: 'Private Chair Name',
      contactEmail: 'private@baglungmun.gov.np',
      contactPhone: '9857620010',
      agreementDate: '2026-10-01',
    });

    assert.equal(pub.institutionId, 'baglung-ward-10');
    assert.equal(pub.nameEn, 'Baglung Municipality, Ward No. 10');
    assert.equal(pub.logoUrl, '/assets/certificate/nepal_emblem.png');
    assert.equal(pub.officialSealUrl, '/assets/certificate/municipal_seal.png');
    assert.equal('contactEmail' in pub, false);
    assert.equal('contactPhone' in pub, false);
    assert.equal('signatoryName' in pub, false);
    assert.equal('signatureUrl' in pub, false);
    assert.equal('secondSignatoryName' in pub, false);
    assert.equal('secondSignatureUrl' in pub, false);
    assert.equal('agreementDate' in pub, false);
  });

  it('2. resolveCertificateWindowEndNpt supports preset durations and rejects out-of-range days', () => {
    const nowMs = Date.parse('2026-12-28T06:00:00.000Z');
    const ok = resolveCertificateWindowEndNpt({ mode: 'preset', windowDays: 30, nowMs });
    assert.equal(ok.ok, true);
    assert.equal(ok.windowDays, 30);
    assert.equal(ok.closesAtMs, nowMs + 30 * 24 * 60 * 60 * 1000);

    assert.equal(resolveCertificateWindowEndNpt({ mode: 'preset', windowDays: 0, nowMs }).ok, false);
    assert.equal(resolveCertificateWindowEndNpt({ mode: 'preset', windowDays: 366, nowMs }).ok, false);
  });

  it('3. resolveCertificateWindowEndNpt parses custom YYYY-MM-DD as end of day in Nepal Time (+05:45)', () => {
    const nowMs = Date.parse('2026-12-28T06:00:00.000Z');
    const custom = resolveCertificateWindowEndNpt({
      mode: 'custom',
      customDateNpt: '2027-01-15',
      nowMs,
    });
    assert.equal(custom.ok, true);
    // 2027-01-15T23:59:59.999+05:45 == 2027-01-15T18:14:59.999Z
    assert.equal(custom.closesAtIso, '2027-01-15T18:14:59.999Z');
    assert.ok((custom.windowDays || 0) >= 18 && (custom.windowDays || 0) <= 20);

    // Past date rejected
    assert.equal(
      resolveCertificateWindowEndNpt({ mode: 'custom', customDateNpt: '2026-12-20', nowMs }).ok,
      false
    );
    // Over 365 days rejected
    assert.equal(
      resolveCertificateWindowEndNpt({ mode: 'custom', customDateNpt: '2028-02-01', nowMs }).ok,
      false
    );
    // Blank / invalid rejected
    assert.equal(
      resolveCertificateWindowEndNpt({ mode: 'custom', customDateNpt: '', nowMs }).ok,
      false
    );
    assert.equal(
      resolveCertificateWindowEndNpt({ mode: 'custom', customDateNpt: 'not-a-date', nowMs }).ok,
      false
    );
  });

  it('4. Baglung Ward 10 default remains locked until checklist items are filled', () => {
    const defaultCheck = evaluateInstitutionPreLaunchChecklist(
      BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
      BAGLUNG_WARD_10_PROGRAM_DEFAULT
    );
    assert.equal(defaultCheck.allReady, false);
    const missingIds = defaultCheck.items.filter((i) => !i.ready).map((i) => i.id);
    assert.ok(missingIds.includes('agreement_date'));
    assert.ok(missingIds.includes('signatory_name'));
    assert.ok(missingIds.includes('contact_email'));
    assert.ok(missingIds.includes('contact_phone'));
    assert.ok(missingIds.includes('program_schedule'));

    // Static assets are verified locally by default
    const assetItem = defaultCheck.items.find((i) => i.id === 'static_assets');
    assert.equal(assetItem?.ready, true);

    // Completing all fields unlocks readiness
    const readyCheck = evaluateInstitutionPreLaunchChecklist(
      {
        ...BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
        agreementDate: '2026-10-01',
        signatoryName: 'Authorized Ward Chairperson',
        contactEmail: 'ward10@baglungmun.gov.np',
        contactPhone: '9857620010',
      },
      {
        ...BAGLUNG_WARD_10_PROGRAM_DEFAULT,
        startDate: '2027-01-10',
        endDate: '2027-01-12',
        registrationOpenDate: '2027-01-01',
        registrationCloseDate: '2027-01-09',
      }
    );
    assert.equal(readyCheck.allReady, true);
    assert.equal(readyCheck.completedCount, readyCheck.requiredCount);
  });

  it('5. Pre-launch checklist rejects cloud/base64 asset URLs and requires local static assets', () => {
    const badAsset = evaluateInstitutionPreLaunchChecklist(
      {
        ...BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
        agreementDate: '2026-10-01',
        signatoryName: 'Authorized Ward Chairperson',
        contactEmail: 'ward10@baglungmun.gov.np',
        contactPhone: '9857620010',
        logoUrl: 'data:image/png;base64,AAAA',
      },
      {
        ...BAGLUNG_WARD_10_PROGRAM_DEFAULT,
        startDate: '2027-01-10',
        endDate: '2027-01-12',
        registrationOpenDate: '2027-01-01',
        registrationCloseDate: '2027-01-09',
      }
    );
    assert.equal(badAsset.allReady, false);
    assert.equal(badAsset.items.find((i) => i.id === 'static_assets')?.ready, false);
  });

  it('6. firebase-blueprint.json includes all institutional collections and proposed rules stay separate from live rules', () => {
    const blueprint = JSON.parse(fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8'));
    for (const col of [
      '/institutions/{institutionId}',
      '/publicInstitutions/{institutionId}',
      '/institutionalPrograms/{programId}',
      '/institutionalRegistrations/{registrationId}',
      '/institutionalCertificates/{certificateId}',
      '/institutionalSettings/{docId}',
    ]) {
      assert.ok(blueprint.firestore[col], `Missing blueprint path: ${col}`);
    }
    const proposedRules = fs.readFileSync(path.resolve('proposed/institutional-firestore.rules'), 'utf8');
    assert.match(proposedRules, /match \/publicInstitutions\/\{institutionId\}/);
    const liveRules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
    assert.doesNotMatch(liveRules, /publicInstitutions/);
  });
});
