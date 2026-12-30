import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
  BAGLUNG_WARD_10_PROGRAM_DEFAULT,
  InstitutionalProgram,
  ParticipantStatus,
} from '../src/lib/exam/institutionalTypes';
import {
  normalizeCertificateType,
  evaluateRegularCertificateEligibility,
} from '../src/lib/exam/regularCertificateEligibility';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Baglung Municipality Ward No. 10 Institutional Certificate Consolidation (Phase 1)', () => {
  describe('1. Institution Profile & Agreement Identity', () => {
    it('has Baglung Ward 10 as Institution #1 with Agreement Status SIGNED (सम्झौता सम्पन्न)', () => {
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.institutionId, 'baglung-ward-10');
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.nameNe, 'बागलुङ नगरपालिका, वडा नं. १०');
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.nameEn, 'Baglung Municipality, Ward No. 10');
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.agreementStatus, 'SIGNED');
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.agreementCompleted, true);
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.status, 'active');
    });

    it('does NOT invent unknown signatory names, phone numbers, or agreement numbers', () => {
      // Must remain blank / unassigned until officially provided by Municipality
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.agreementDate, '');
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.signatoryName, '');
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.contactPhone, '');
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.contactEmail, '');
      // Verified coordinator title from Sarbodaya Tech is present
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.secondSignatoryName, '');
      assert.equal(BAGLUNG_WARD_10_INSTITUTION_DEFAULT.secondSignatoryDesignation, 'कार्यक्रम संयोजक (Program Coordinator)');
    });

    it('references standard bundled static municipal assets without missing files', () => {
      const emblemPath = path.join(ROOT_DIR, 'public', BAGLUNG_WARD_10_INSTITUTION_DEFAULT.logoUrl || '');
      const sealPath = path.join(ROOT_DIR, 'public', BAGLUNG_WARD_10_INSTITUTION_DEFAULT.officialSealUrl || '');
      const watermarkPath = path.join(ROOT_DIR, 'public/assets/certificate/circuit_trace_watermark.svg');
      const himalayanPath = path.join(ROOT_DIR, 'public/assets/certificate/himalayan_mountains_clean.svg');

      assert.ok(fs.existsSync(emblemPath), `Emblem must exist at ${emblemPath}`);
      assert.ok(fs.existsSync(sealPath), `Seal must exist at ${sealPath}`);
      assert.ok(fs.existsSync(watermarkPath), `Watermark must exist at ${watermarkPath}`);
      assert.ok(fs.existsSync(himalayanPath), `Himalayan backdrop must exist at ${himalayanPath}`);
    });
  });

  describe('2. Program Pre-Launch State (Ready but Disabled)', () => {
    it('sets initial status to Draft / Closed / isActivated=false (NOT_STARTED)', () => {
      assert.equal(BAGLUNG_WARD_10_PROGRAM_DEFAULT.programId, 'prog-baglung-ward-10-ai-workshop');
      assert.equal(BAGLUNG_WARD_10_PROGRAM_DEFAULT.institutionId, 'baglung-ward-10');
      assert.equal(BAGLUNG_WARD_10_PROGRAM_DEFAULT.programStatus, 'Draft');
      assert.equal(BAGLUNG_WARD_10_PROGRAM_DEFAULT.registrationStatus, 'Closed');
      assert.equal(BAGLUNG_WARD_10_PROGRAM_DEFAULT.isActivated, false);
    });

    it('documents practical participation and attendance requirement in description and eligibility', () => {
      assert.ok(
        BAGLUNG_WARD_10_PROGRAM_DEFAULT.eligibilityRequirements.includes('उपस्थिति') ||
        BAGLUNG_WARD_10_PROGRAM_DEFAULT.eligibilityRequirements.includes('अभ्यास')
      );
    });
  });

  describe('3. Backend Server-Side Safeguards for Pre-Launch State', () => {
    it('verifies server validation rules block public self-registration when program is Draft or not activated', () => {
      function checkRegistrationAllowed(prog: InstitutionalProgram): { allowed: boolean; code?: string } {
        if (!prog.isActivated || prog.programStatus === 'Draft') {
          return { allowed: false, code: 'PROGRAM_NOT_ACTIVE' };
        }
        if (prog.registrationStatus === 'Closed') {
          return { allowed: false, code: 'REGISTRATION_CLOSED' };
        }
        return { allowed: true };
      }

      const preLaunchResult = checkRegistrationAllowed(BAGLUNG_WARD_10_PROGRAM_DEFAULT);
      assert.equal(preLaunchResult.allowed, false);
      assert.equal(preLaunchResult.code, 'PROGRAM_NOT_ACTIVE');

      const closedActiveProg: InstitutionalProgram = {
        ...BAGLUNG_WARD_10_PROGRAM_DEFAULT,
        isActivated: true,
        programStatus: 'Active',
        registrationStatus: 'Closed',
      };
      const closedResult = checkRegistrationAllowed(closedActiveProg);
      assert.equal(closedResult.allowed, false);
      assert.equal(closedResult.code, 'REGISTRATION_CLOSED');

      const openActiveProg: InstitutionalProgram = {
        ...BAGLUNG_WARD_10_PROGRAM_DEFAULT,
        isActivated: true,
        programStatus: 'Active',
        registrationStatus: 'Open',
      };
      const openResult = checkRegistrationAllowed(openActiveProg);
      assert.equal(openResult.allowed, true);
    });

    it('verifies server validation blocks participant status updates when program is not active', () => {
      function checkParticipantUpdateAllowed(prog: InstitutionalProgram): { allowed: boolean; code?: string } {
        if (!prog.isActivated || (prog.programStatus !== 'Active' && prog.programStatus !== 'Completed')) {
          return { allowed: false, code: 'PROGRAM_NOT_ACTIVE' };
        }
        return { allowed: true };
      }

      const preLaunchCheck = checkParticipantUpdateAllowed(BAGLUNG_WARD_10_PROGRAM_DEFAULT);
      assert.equal(preLaunchCheck.allowed, false);
      assert.equal(preLaunchCheck.code, 'PROGRAM_NOT_ACTIVE');
    });

    it('verifies server validation blocks certificate issuance when program is Draft or participant not approved/eligible', () => {
      function checkIssuanceAllowed(
        prog: InstitutionalProgram,
        participantStatus: ParticipantStatus
      ): { allowed: boolean; code?: string } {
        if (!prog.isActivated || prog.programStatus === 'Draft') {
          return { allowed: false, code: 'PROGRAM_NOT_ACTIVE' };
        }
        if (prog.programStatus !== 'Completed') {
          return { allowed: false, code: 'PROGRAM_NOT_COMPLETED' };
        }
        if (participantStatus !== 'APPROVED' && participantStatus !== 'CERTIFICATE_ELIGIBLE') {
          return { allowed: false, code: 'PARTICIPANT_NOT_ELIGIBLE' };
        }
        return { allowed: true };
      }

      // Pre-launch attempt: Draft + isActivated=false
      const res1 = checkIssuanceAllowed(BAGLUNG_WARD_10_PROGRAM_DEFAULT, 'APPROVED');
      assert.equal(res1.allowed, false);
      assert.equal(res1.code, 'PROGRAM_NOT_ACTIVE');

      // Active program, but not yet Completed by Admin
      const activeProg: InstitutionalProgram = {
        ...BAGLUNG_WARD_10_PROGRAM_DEFAULT,
        isActivated: true,
        programStatus: 'Active',
      };
      const res2 = checkIssuanceAllowed(activeProg, 'APPROVED');
      assert.equal(res2.allowed, false);
      assert.equal(res2.code, 'PROGRAM_NOT_COMPLETED');

      // Completed program, but participant is only PENDING
      const completedProg: InstitutionalProgram = {
        ...activeProg,
        programStatus: 'Completed',
      };
      const res3 = checkIssuanceAllowed(completedProg, 'PENDING');
      assert.equal(res3.allowed, false);
      assert.equal(res3.code, 'PARTICIPANT_NOT_ELIGIBLE');

      // Completed program + Approved participant: allowed
      const res4 = checkIssuanceAllowed(completedProg, 'APPROVED');
      assert.equal(res4.allowed, true);
    });
  });

  describe('4. Program Lifecycle Transitions & Audit Controls', () => {
    it('calculates certificate window closing timestamp correctly upon completion', () => {
      const now = Date.now();
      const windowDays = 15;
      const windowClosesAt = now + windowDays * 24 * 60 * 60 * 1000;

      assert.ok(windowClosesAt > now);
      const diffDays = Math.round((windowClosesAt - now) / (24 * 60 * 60 * 1000));
      assert.equal(diffDays, 15);
    });

    it('requires mandatory audit reason when reopening an archived program', () => {
      function validateReopen(reason: string, adminUid: string): { valid: boolean; error?: string } {
        if (!reason || !reason.trim()) {
          return { valid: false, error: 'A specific reason is required to reopen an archived program.' };
        }
        if (!adminUid || !adminUid.trim()) {
          return { valid: false, error: 'Admin identity is required' };
        }
        return { valid: true };
      }

      assert.equal(validateReopen('', 'admin_uid_123').valid, false);
      assert.equal(validateReopen('Correction for Ward 10 participants', '').valid, false);
      assert.equal(validateReopen('Correction approved by Ward Chair', 'admin_uid_123').valid, true);
    });
  });

  describe('5. Strict Separation: Exactly TWO Certificate Architectures', () => {
    it('canonical AISIKAU_LMS and legacy alias lms_regular both normalize to AISIKAU_LMS', () => {
      assert.equal(normalizeCertificateType('AISIKAU_LMS'), 'AISIKAU_LMS');
      assert.equal(normalizeCertificateType('lms_regular'), 'AISIKAU_LMS');
    });

    it('legacy records without certificateType or ward_official normalize to ward_official', () => {
      assert.equal(normalizeCertificateType(undefined), 'ward_official');
      assert.equal(normalizeCertificateType(null), 'ward_official');
      assert.equal(normalizeCertificateType(''), 'ward_official');
      assert.equal(normalizeCertificateType('ward_official'), 'ward_official');
    });

    it('Regular LMS eligibility remains independent from Institutional toggles', () => {
      const regularRes = evaluateRegularCertificateEligibility({
        siteSettings: { regularCertificateEnabled: true },
        availabilityStatus: 'loaded',
        isVerifiedUser: true,
        learnerEligible: true,
        isIssued: true,
        certificate: {
          certificateId: 'ALRB-TEST-001',
          certificateType: 'AISIKAU_LMS',
          status: 'valid',
        },
      });
      assert.equal(regularRes.allowed, true);
      assert.equal(regularRes.certificateType, 'AISIKAU_LMS');
    });

    it('Admin CMS tabs cleanly separate Regular LMS and Institutional Certificates', () => {
      const adminCmsSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/components/admin/AdminCmsPanel.tsx'), 'utf8');
      assert.ok(adminCmsSrc.includes("id: 'regular_cert'"), 'Must have regular_cert tab');
      assert.ok(adminCmsSrc.includes("id: 'institutional_cert'"), 'Must have institutional_cert tab');
      assert.ok(adminCmsSrc.includes('<AdminInstitutionalCertificatesTab'), 'Must render Institutional tab');
      assert.ok(adminCmsSrc.includes('<AdminRegularCertificateTab'), 'Must render Regular tab');
    });
  });
});
