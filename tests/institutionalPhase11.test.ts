import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  evaluateAddParticipantGate,
  formatNepalDate,
  formatNepalDateTime,
  NEPAL_TIMEZONE,
} from '../src/lib/exam/nepalDateFormat';
import { BAGLUNG_WARD_10_PROGRAM_DEFAULT } from '../src/lib/exam/institutionalTypes';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Phase 1.1 — Institutional Security Prep, Timezone & UI State Alignment', () => {
  describe('1. Asia/Kathmandu (UTC+05:45) Timezone Formatting', () => {
    it('uses Asia/Kathmandu as the explicit timezone constant', () => {
      assert.equal(NEPAL_TIMEZONE, 'Asia/Kathmandu');
    });

    it('rolls UTC late-evening timestamps to the next calendar day in Asia/Kathmandu', () => {
      // 2026-05-10 19:00:00 UTC === 2026-05-11 00:45:00 NPT (+05:45)
      const utcLateEvening = '2026-05-10T19:00:00.000Z';
      const formattedDate = formatNepalDate(utcLateEvening, 'en-US');
      const formattedDateTime = formatNepalDateTime(utcLateEvening, 'en-US');

      assert.match(formattedDate, /May 11, 2026/);
      assert.match(formattedDateTime, /May 11, 2026/);
      assert.match(formattedDateTime, /12:45 AM NPT/);
    });

    it('handles Firestore-like Timestamp objects with toDate() and invalid/empty values safely', () => {
      const mockTimestamp = { toDate: () => new Date('2026-01-01T18:30:00.000Z') }; // Jan 2, 2026 12:15 AM NPT
      assert.match(formatNepalDate(mockTimestamp, 'en-US'), /Jan 2, 2026/);
      assert.equal(formatNepalDate('', 'en-US'), '—');
      assert.equal(formatNepalDate(undefined, 'en-US', 'Not set'), 'Not set');
      assert.equal(formatNepalDate('not-a-date', 'en-US'), '—');
    });

    it('is wired into InstitutionalCertificateCard and AdminInstitutionalCertificatesTab', () => {
      const cardSrc = fs.readFileSync(
        path.join(ROOT_DIR, 'src/components/exam/InstitutionalCertificateCard.tsx'),
        'utf8'
      );
      assert.ok(cardSrc.includes('formatNepalDate'), 'InstitutionalCertificateCard must use formatNepalDate');
      assert.ok(!cardSrc.includes('.toLocaleDateString()'), 'Must not use bare toLocaleDateString()');

      const adminSrc = fs.readFileSync(
        path.join(ROOT_DIR, 'src/components/admin/AdminInstitutionalCertificatesTab.tsx'),
        'utf8'
      );
      assert.ok(adminSrc.includes('formatNepalDateTime'), 'Admin tab must format lifecycle dates in NPT');
      assert.ok(adminSrc.includes('Asia/Kathmandu'), 'Admin archive section must label Asia/Kathmandu');
    });
  });

  describe('2. Admin Add Participant UI State Gate (Matches Backend)', () => {
    it('blocks Pre-Launch (Draft / isActivated: false)', () => {
      const res = evaluateAddParticipantGate(BAGLUNG_WARD_10_PROGRAM_DEFAULT);
      assert.equal(res.allowed, false);
      assert.equal(res.reasonCode, 'PRE_LAUNCH');
    });

    it('blocks Archived, Completed, Disabled, and Closed Active programs', () => {
      const archived = evaluateAddParticipantGate({
        isActivated: true,
        programStatus: 'Archived',
        registrationStatus: 'Closed',
      });
      assert.equal(archived.allowed, false);
      assert.equal(archived.reasonCode, 'ARCHIVED');

      const completed = evaluateAddParticipantGate({
        isActivated: true,
        programStatus: 'Completed',
        registrationStatus: 'Closed',
      });
      assert.equal(completed.allowed, false);
      assert.equal(completed.reasonCode, 'COMPLETED');

      const disabled = evaluateAddParticipantGate({
        isActivated: true,
        programStatus: 'Disabled',
        registrationStatus: 'Open',
      });
      assert.equal(disabled.allowed, false);
      assert.equal(disabled.reasonCode, 'DISABLED');

      const closed = evaluateAddParticipantGate({
        isActivated: true,
        programStatus: 'Active',
        registrationStatus: 'Closed',
      });
      assert.equal(closed.allowed, false);
      assert.equal(closed.reasonCode, 'REGISTRATION_CLOSED');
    });

    it('allows only Activated, Active, and Open programs', () => {
      const open = evaluateAddParticipantGate({
        isActivated: true,
        programStatus: 'Active',
        registrationStatus: 'Open',
      });
      assert.equal(open.allowed, true);
      assert.equal(open.reasonCode, 'ALLOWED');
    });

    it('wires evaluateAddParticipantGate into AdminInstitutionalCertificatesTab button and handler', () => {
      const adminSrc = fs.readFileSync(
        path.join(ROOT_DIR, 'src/components/admin/AdminInstitutionalCertificatesTab.tsx'),
        'utf8'
      );
      assert.ok(adminSrc.includes('disabled={!addParticipantGate.allowed}'));
      assert.ok(adminSrc.includes('if (!addParticipantGate.allowed)'));
    });
  });

  describe('3. Static Audit of Live & Proposed Firestore Rules Files', () => {
    it('keeps live /firestore.rules Regular LMS masterExamAttempts requirement intact', () => {
      const liveRules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
      assert.ok(liveRules.includes('masterExamAttempts/$(incoming().attemptId)'));
      assert.ok(!liveRules.includes('match /institutionalRegistrations/'));
      assert.ok(!liveRules.includes('match /institutionalPrograms/'));
    });

    it('proposed/institutional-firestore.rules denies public reads of PII and enforces Admin issuance checks', () => {
      const proposed = fs.readFileSync(
        path.join(ROOT_DIR, 'proposed/institutional-firestore.rules'),
        'utf8'
      );
      // Private participant records: Admin-only read/list/update
      assert.match(proposed, /match \/institutionalRegistrations\/\{registrationId\}\s*\{\s*allow get, list: if isAdmin\(\);/);
      // Institution profiles (contact PII): Admin-only read/list
      assert.match(proposed, /match \/institutions\/\{institutionId\}\s*\{\s*allow get, list: if isAdmin\(\);/);
      // Admin-only institutional certificates with duplicate prevention + program & registration checks
      assert.ok(proposed.includes('!exists(/databases/$(database)/documents/institutionalCertificates/$(certificateId))'));
      assert.ok(proposed.includes('isProgramEligibleForIssuance(incoming().programId)'));
      assert.ok(proposed.includes("in ['APPROVED', 'CERTIFICATE_ELIGIBLE']"));
      // Regular LMS masterExamAttempts check preserved
      assert.ok(proposed.includes('masterExamAttempts/$(incoming().attemptId)'));
      // Public verification remains single-ID get only (no list)
      assert.match(proposed, /match \/certificateVerifications\/\{certificateId\}\s*\{\s*allow get: if isValidId\(certificateId\);\s*allow list: if false;/);
    });
  });
});
