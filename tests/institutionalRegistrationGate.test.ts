import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  evaluateAddParticipantGate,
  evaluateInstitutionalIssuanceGate,
} from '../src/lib/exam/nepalDateFormat';
import {
  BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
  BAGLUNG_WARD_10_PROGRAM_DEFAULT,
} from '../src/lib/exam/institutionalTypes';
import {
  issueInstitutionalCertificate,
  submitInstitutionalRegistration,
  updateParticipantStatus,
} from '../src/lib/exam/institutionalFirestore';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Phase 1.2 — Institutional Registration Gate Lock (All 10 Scenarios)', () => {
  it('1. Rejects Draft program registration (Baglung Ward No. 10 default remains READY BUT DISABLED)', () => {
    const res = evaluateAddParticipantGate(BAGLUNG_WARD_10_PROGRAM_DEFAULT, {
      institution: BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
    });
    assert.equal(res.allowed, false);
    assert.equal(res.reasonCode, 'PRE_LAUNCH');

    const draftActivated = evaluateAddParticipantGate({
      programStatus: 'Draft',
      isActivated: true,
      registrationStatus: 'Open',
    });
    assert.equal(draftActivated.allowed, false);
    assert.equal(draftActivated.reasonCode, 'PRE_LAUNCH');
  });

  it('2. Rejects Disabled program registration', () => {
    const res = evaluateAddParticipantGate({
      programStatus: 'Disabled',
      isActivated: true,
      registrationStatus: 'Open',
    });
    assert.equal(res.allowed, false);
    assert.equal(res.reasonCode, 'DISABLED');
  });

  it('3. Rejects unactivated program registration even if status says Active and Open', () => {
    const res = evaluateAddParticipantGate({
      programStatus: 'Active',
      isActivated: false,
      registrationStatus: 'Open',
    });
    assert.equal(res.allowed, false);
    assert.equal(res.reasonCode, 'PRE_LAUNCH');
  });

  it('4. Rejects Closed registration on an Active activated program', () => {
    const res = evaluateAddParticipantGate({
      programStatus: 'Active',
      isActivated: true,
      registrationStatus: 'Closed',
    });
    assert.equal(res.allowed, false);
    assert.equal(res.reasonCode, 'REGISTRATION_CLOSED');
  });

  it('5. Rejects Completed program registration', () => {
    const res = evaluateAddParticipantGate({
      programStatus: 'Completed',
      isActivated: true,
      registrationStatus: 'Open',
    });
    assert.equal(res.allowed, false);
    assert.equal(res.reasonCode, 'COMPLETED');
  });

  it('6. Rejects Archived program registration', () => {
    const res = evaluateAddParticipantGate({
      programStatus: 'Archived',
      isActivated: true,
      registrationStatus: 'Open',
    });
    assert.equal(res.allowed, false);
    assert.equal(res.reasonCode, 'ARCHIVED');
  });

  it('7. Allows Active/Registration Open + Activated + Open + active institution + valid window', () => {
    const nowMs = new Date('2026-06-15T06:00:00.000Z').getTime(); // 2026-06-15 11:45 AM NPT

    const okActive = evaluateAddParticipantGate(
      {
        programStatus: 'Active',
        isActivated: true,
        registrationStatus: 'Open',
        registrationOpenDate: '2026-06-10',
        registrationCloseDate: '2026-06-20',
      },
      { institution: { status: 'active' }, nowMs }
    );
    assert.equal(okActive.allowed, true);
    assert.equal(okActive.reasonCode, 'ALLOWED');

    const okRegOpen = evaluateAddParticipantGate(
      {
        programStatus: 'Registration Open',
        isActivated: true,
        registrationStatus: 'Open',
      },
      { institution: { status: 'active' }, nowMs }
    );
    assert.equal(okRegOpen.allowed, true);

    // Inactive institution blocked
    const inactiveInst = evaluateAddParticipantGate(
      { programStatus: 'Active', isActivated: true, registrationStatus: 'Open' },
      { institution: { status: 'inactive' }, nowMs }
    );
    assert.equal(inactiveInst.allowed, false);
    assert.equal(inactiveInst.reasonCode, 'INSTITUTION_INACTIVE');

    // Window not opened yet (Asia/Kathmandu midnight check)
    const beforeOpen = evaluateAddParticipantGate(
      {
        programStatus: 'Active',
        isActivated: true,
        registrationStatus: 'Open',
        registrationOpenDate: '2026-06-16',
      },
      { institution: { status: 'active' }, nowMs }
    );
    assert.equal(beforeOpen.allowed, false);
    assert.equal(beforeOpen.reasonCode, 'REGISTRATION_NOT_OPEN_YET');

    // Window expired
    const afterClose = evaluateAddParticipantGate(
      {
        programStatus: 'Active',
        isActivated: true,
        registrationStatus: 'Open',
        registrationCloseDate: '2026-06-14',
      },
      { institution: { status: 'active' }, nowMs }
    );
    assert.equal(afterClose.allowed, false);
    assert.equal(afterClose.reasonCode, 'REGISTRATION_WINDOW_EXPIRED');

    // Invalid date string fails closed
    const badDate = evaluateAddParticipantGate(
      {
        programStatus: 'Active',
        isActivated: true,
        registrationStatus: 'Open',
        registrationCloseDate: 'invalid-date',
      },
      { institution: { status: 'active' }, nowMs }
    );
    assert.equal(badDate.allowed, false);
    assert.equal(badDate.reasonCode, 'INVALID_REGISTRATION_WINDOW');
  });

  it('8. Rejects unauthorized participant status update via direct service call', async () => {
    const res = await updateParticipantStatus('reg-any-001', 'APPROVED', {
      isAdminAuthorized: false,
    });
    assert.equal(res.ok, false);
    assert.match(res.error || '', /Unauthorized/i);

    const emptyId = await updateParticipantStatus('   ', 'APPROVED');
    assert.equal(emptyId.ok, false);
  });

  it('9. Rejects unauthorized or ineligible certificate issuance', async () => {
    const unauth = await issueInstitutionalCertificate(
      {
        registrationId: 'reg-any-001',
        programId: 'prog-any',
        institutionId: 'baglung-ward-10',
      },
      { isAdminAuthorized: false }
    );
    assert.equal(unauth.ok, false);
    assert.match(unauth.error || '', /Unauthorized/i);

    // Issuance gate checks
    assert.equal(
      evaluateInstitutionalIssuanceGate(BAGLUNG_WARD_10_PROGRAM_DEFAULT).reasonCode,
      'PRE_LAUNCH'
    );
    assert.equal(
      evaluateInstitutionalIssuanceGate({
        programStatus: 'Active',
        isActivated: true,
      }).reasonCode,
      'PROGRAM_NOT_COMPLETED'
    );
    assert.equal(
      evaluateInstitutionalIssuanceGate({
        programStatus: 'Archived',
        isActivated: true,
      }).reasonCode,
      'ARCHIVED'
    );
    assert.equal(
      evaluateInstitutionalIssuanceGate(
        {
          programStatus: 'Completed',
          isActivated: true,
          certificateWindowClosesAt: '2026-06-01T00:00:00.000Z',
        },
        { nowMs: new Date('2026-06-02T00:00:00.000Z').getTime() }
      ).reasonCode,
      'CERT_WINDOW_EXPIRED'
    );
    assert.equal(
      evaluateInstitutionalIssuanceGate(
        {
          programStatus: 'Completed',
          isActivated: true,
          certificateWindowClosesAt: 'not-a-timestamp',
        },
        { nowMs: Date.now() }
      ).reasonCode,
      'INVALID_CERT_WINDOW'
    );
    assert.equal(
      evaluateInstitutionalIssuanceGate(
        {
          programStatus: 'Completed',
          isActivated: true,
          certificateWindowClosesAt: '2026-06-30T00:00:00.000Z',
        },
        { nowMs: new Date('2026-06-15T00:00:00.000Z').getTime(), participantStatus: 'PENDING' }
      ).reasonCode,
      'PARTICIPANT_NOT_ELIGIBLE'
    );
    assert.equal(
      evaluateInstitutionalIssuanceGate(
        {
          programStatus: 'Completed',
          isActivated: true,
          certificateWindowClosesAt: '2026-06-30T00:00:00.000Z',
        },
        { nowMs: new Date('2026-06-15T00:00:00.000Z').getTime(), participantStatus: 'CERTIFICATE_ISSUED' }
      ).reasonCode,
      'ALREADY_ISSUED'
    );
    assert.equal(
      evaluateInstitutionalIssuanceGate(
        {
          programStatus: 'Completed',
          isActivated: true,
          certificateWindowClosesAt: '2026-06-30T00:00:00.000Z',
        },
        {
          institution: { status: 'active' },
          nowMs: new Date('2026-06-15T00:00:00.000Z').getTime(),
          participantStatus: 'CERTIFICATE_ELIGIBLE',
        }
      ).allowed,
      true
    );
  });

  it('10. Direct service-function calls fail closed and UIs reuse single shared gate helpers', async () => {
    const missingFields = await submitInstitutionalRegistration({
      programId: '',
      institutionId: 'baglung-ward-10',
      learnerNameNe: 'राम',
      learnerNameEn: 'Ram',
      contactNumber: '9800000000',
      source: 'PUBLIC',
    });
    assert.equal(missingFields.ok, false);

    const svcSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/exam/institutionalFirestore.ts'),
      'utf8'
    );
    // Must fail closed on missing program / registration / institution docs
    assert.ok(svcSrc.includes("evaluateAddParticipantGate(prog, { institution: inst })"));
    assert.ok(svcSrc.includes("evaluateInstitutionalIssuanceGate(prog, {"));
    assert.ok(svcSrc.includes("input.source === 'PUBLIC' ? 'PENDING'"));
    assert.ok(svcSrc.includes('if (prog.institutionId !== input.institutionId)'));
    assert.ok(svcSrc.includes('if (!snap.exists())'));
    assert.ok(svcSrc.includes("reg.status === 'CERTIFICATE_ISSUED'"));
    assert.ok(svcSrc.includes('if (reg.programId !== params.programId || reg.institutionId !== params.institutionId)'));
    assert.ok(svcSrc.includes('if (!instSnap.exists())'));

    // Public UI and Admin UI must both reuse evaluateAddParticipantGate
    const publicSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/exam/InstitutionalProgramsView.tsx'),
      'utf8'
    );
    assert.ok(publicSrc.includes('evaluateAddParticipantGate'));
    assert.ok(publicSrc.includes("disabled={!progGate.allowed}"));

    const adminSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/admin/AdminInstitutionalCertificatesTab.tsx'),
      'utf8'
    );
    assert.ok(adminSrc.includes('evaluateAddParticipantGate'));
    assert.ok(adminSrc.includes('evaluateInstitutionalIssuanceGate'));
    assert.ok(adminSrc.includes('disabled={!addParticipantGate.allowed || !isAdmin}'));
  });
});
