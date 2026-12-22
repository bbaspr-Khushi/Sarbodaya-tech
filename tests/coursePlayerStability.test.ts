import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLUEPRINT_LIMITS } from '../src/data/platformContent';
import {
  resolveCourseProgressRenderState,
  resolveNotesDraftOnSync,
  shouldApplyAsyncSaveResult,
  validateCloudActionPreconditions,
  validateStudyNotesInput,
} from '../src/lib/progress/coursePlayerController';
import { calculateLevelProgress } from '../src/lib/progress/progressEngine';
import { resolveSafeVideo } from '../src/lib/videoUrl';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

// ============================================================================
// Scope A: Study Notes Save Confirmation & Lifecycle
// ============================================================================

test('Step 05B Scope A: study notes validation enforces 500-char limit', () => {
  const validExact = 'क'.repeat(BLUEPRINT_LIMITS.SAVED_NOTES_MAX);
  const okResult = validateStudyNotesInput(validExact);
  assert.equal(okResult.valid, true);
  assert.equal(okResult.errorMessage, null);
  assert.equal(okResult.notes.length, BLUEPRINT_LIMITS.SAVED_NOTES_MAX);

  const overLimit = 'क'.repeat(BLUEPRINT_LIMITS.SAVED_NOTES_MAX + 1);
  const failResult = validateStudyNotesInput(overLimit);
  assert.equal(failResult.valid, false);
  assert.ok(failResult.errorMessage?.includes('500'));
});

test('Step 05B Scope A: stale async save responses are ignored after level or user switch', () => {
  assert.equal(
    shouldApplyAsyncSaveResult({
      requestId: 3,
      activeRequestId: 3,
      requestLevelId: 'basic',
      currentLevelId: 'basic',
      requestUid: 'user-1',
      currentUid: 'user-1',
    }),
    true
  );

  // Level switched while async save was in flight
  assert.equal(
    shouldApplyAsyncSaveResult({
      requestId: 3,
      activeRequestId: 3,
      requestLevelId: 'basic',
      currentLevelId: 'intermediate',
      requestUid: 'user-1',
      currentUid: 'user-1',
    }),
    false
  );

  // Signed out or switched user while async save was in flight
  assert.equal(
    shouldApplyAsyncSaveResult({
      requestId: 3,
      activeRequestId: 3,
      requestLevelId: 'basic',
      currentLevelId: 'basic',
      requestUid: 'user-1',
      currentUid: null,
    }),
    false
  );

  // Superseded by a newer save attempt
  assert.equal(
    shouldApplyAsyncSaveResult({
      requestId: 2,
      activeRequestId: 3,
      requestLevelId: 'basic',
      currentLevelId: 'basic',
      requestUid: 'user-1',
      currentUid: 'user-1',
    }),
    false
  );
});

test('Step 05B Scope A: note draft sync preserves local edits on reconnect and resets cleanly on level change', () => {
  // Initial hydration on level load
  const initialSync = resolveNotesDraftOnSync({
    levelChanged: true,
    incomingSavedNotes: 'पहिले सुरक्षित नोट',
    currentDraftNotes: '',
    lastSyncedSavedNotes: '',
  });
  assert.equal(initialSync.shouldUpdateDraft, true);
  assert.equal(initialSync.nextDraftNotes, 'पहिले सुरक्षित नोट');

  // Local edits typed while offline / before save must NOT be overwritten on reconnect
  const reconnectWithLocalEdit = resolveNotesDraftOnSync({
    levelChanged: false,
    incomingSavedNotes: 'पहिले सुरक्षित नोट',
    currentDraftNotes: 'पहिले सुरक्षित नोट + अफलाइनमा थपेको नयाँ मस्यौदा',
    lastSyncedSavedNotes: 'पहिले सुरक्षित नोट',
  });
  assert.equal(reconnectWithLocalEdit.shouldUpdateDraft, false);
  assert.equal(
    reconnectWithLocalEdit.nextDraftNotes,
    'पहिले सुरक्षित नोट + अफलाइनमा थपेको नयाँ मस्यौदा'
  );

  // Switching to another level loads that level's saved notes
  const switchLevel = resolveNotesDraftOnSync({
    levelChanged: true,
    incomingSavedNotes: 'Intermediate नोट',
    currentDraftNotes: 'Basic मस्यौदा',
    lastSyncedSavedNotes: 'पहिले सुरक्षित नोट',
  });
  assert.equal(switchLevel.shouldUpdateDraft, true);
  assert.equal(switchLevel.nextDraftNotes, 'Intermediate नोट');
});

test('Step 05B Scope A: CoursePlayer & LevelModal separate message reset from savedNotes sync', () => {
  const coursePlayerSrc = readSource('src/components/CoursePlayer.tsx');
  assert.match(coursePlayerSrc, /lastSyncedSavedNotesRef\.current = submittedNotes/);
  assert.doesNotMatch(
    coursePlayerSrc,
    /setNotesSavedMsg\(null\);\s*setNotesErrorMsg\(null\);\s*\}, \[level\.id, savedNotesForLevel\]\)/
  );

  const levelModalSrc = readSource('src/components/LevelModal.tsx');
  assert.doesNotMatch(
    levelModalSrc,
    /setSaveFeedback\(null\);\s*\}\s*\}, \[level\?\.id, enrollment\?\.savedNotes\]\)/
  );
});

// ============================================================================
// Scope B: Profile & Offline Cloud Action Guards
// ============================================================================

test('Step 05B Scope B: cloud actions distinguish unauthenticated, offline, profile loading, and missing profile', () => {
  const unauth = validateCloudActionPreconditions({
    isVerifiedSignedIn: false,
    isOnline: true,
    profileLoading: false,
    profileError: null,
    hasProfile: false,
    actionLabel: 'अध्ययन नोट',
  });
  assert.equal(unauth.ok, false);
  if (!unauth.ok) assert.equal(unauth.reason, 'unauthenticated');

  const offline = validateCloudActionPreconditions({
    isVerifiedSignedIn: true,
    isOnline: false,
    profileLoading: false,
    profileError: null,
    hasProfile: true,
    actionLabel: 'अध्ययन नोट',
  });
  assert.equal(offline.ok, false);
  if (!offline.ok) {
    assert.equal(offline.reason, 'offline');
    assert.match(offline.message, /IndexedDB|अफलाइन/);
  }

  const loadingProfile = validateCloudActionPreconditions({
    isVerifiedSignedIn: true,
    isOnline: true,
    profileLoading: true,
    profileError: null,
    hasProfile: false,
  });
  assert.equal(loadingProfile.ok, false);
  if (!loadingProfile.ok) {
    assert.equal(loadingProfile.reason, 'profile_loading');
    assert.match(loadingProfile.message, /लोड हुँदैछ/);
  }

  const missingProfile = validateCloudActionPreconditions({
    isVerifiedSignedIn: true,
    isOnline: true,
    profileLoading: false,
    profileError: 'प्रोफाइल लोड गर्न समस्या भयो',
    hasProfile: false,
  });
  assert.equal(missingProfile.ok, false);
  if (!missingProfile.ok) {
    assert.equal(missingProfile.reason, 'profile_missing');
  }

  const ready = validateCloudActionPreconditions({
    isVerifiedSignedIn: true,
    isOnline: true,
    profileLoading: false,
    profileError: null,
    hasProfile: true,
  });
  assert.deepEqual(ready, { ok: true });
});

test('Step 05B Scope B: AuthContext rejects missing/offline/loading profile instead of silent void success', () => {
  const authSrc = readSource('src/contexts/AuthContext.tsx');
  assert.match(authSrc, /const assertCloudProfileReady = useCallback/);
  assert.match(authSrc, /navigator\.onLine === false/);
  assert.match(authSrc, /if \(profileLoading\)\s*\{\s*throw new Error/);
  assert.match(authSrc, /if \(!profile\)\s*\{\s*throw new Error/);
  assert.doesNotMatch(authSrc, /if \(!user \|\| !user\.emailVerified \|\| !profile\) return;/);
});

// ============================================================================
// Scope C: Progress Loading Stability & Error Fallback
// ============================================================================

test('Step 05B Scope C: progress render state prevents premature 0/5 flash and surfaces load errors', () => {
  // While auth or IndexedDB hydration is pending
  const beforeAuth = resolveCourseProgressRenderState({
    authReady: false,
    progressLoading: false,
    progressError: null,
    levelSummary: null,
  });
  assert.equal(beforeAuth.status, 'loading');
  assert.equal(beforeAuth.showProgressNumbers, false);

  const whileLoading = resolveCourseProgressRenderState({
    authReady: true,
    progressLoading: true,
    progressError: null,
    levelSummary: null,
  });
  assert.equal(whileLoading.status, 'loading');
  assert.equal(whileLoading.showProgressNumbers, false);

  // When IndexedDB fails after loading completes
  const onError = resolveCourseProgressRenderState({
    authReady: true,
    progressLoading: false,
    progressError: 'IndexedDB read failure',
    levelSummary: null,
  });
  assert.equal(onError.status, 'error');
  assert.equal(onError.showProgressNumbers, false);
  assert.equal(onError.errorMessage, 'IndexedDB read failure');

  // Once hydrated with genuinely empty guest progress -> ready (accurate 0%)
  const emptySummary = calculateLevelProgress({ levelId: 'basic', moduleInputs: [] });
  const readyEmpty = resolveCourseProgressRenderState({
    authReady: true,
    progressLoading: false,
    progressError: null,
    levelSummary: emptySummary,
  });
  assert.equal(readyEmpty.status, 'ready');
  assert.equal(readyEmpty.showProgressNumbers, true);
  assert.equal(readyEmpty.errorMessage, null);
});

test('Step 05B Scope C: CoursePlayer returns loading skeleton and error fallback before progress badges render', () => {
  const coursePlayerSrc = readSource('src/components/CoursePlayer.tsx');
  const loadingIdx = coursePlayerSrc.indexOf("progressRenderState.status === 'loading'");
  const errorIdx = coursePlayerSrc.indexOf("progressRenderState.status === 'error'");
  const progressBarIdx = coursePlayerSrc.indexOf('role="progressbar"');

  assert.ok(loadingIdx > 0, 'Loading skeleton branch should exist in CoursePlayer');
  assert.ok(errorIdx > loadingIdx, 'Error fallback branch should follow loading branch');
  assert.ok(progressBarIdx > errorIdx, 'Progress bar must only render after loading/error guards');

  const hookSrc = readSource('src/hooks/useCoursePlayerProgress.ts');
  assert.match(hookSrc, /const actorLevelKey = `\$\{actorScope\.actorId\}__\$\{level\.id\}`/);
  assert.match(hookSrc, /const isSameActorAndLevel = prevHydratedKeyRef\.current === expectedActorKey/);
});

// ============================================================================
// Scope D: Video URL Parser & Embed Failure Fallback
// ============================================================================

test('Step 05B Scope D: resolveSafeVideo supports YouTube watch, youtu.be, shorts, live, embed, and Vimeo', () => {
  const ytWatch = resolveSafeVideo('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');
  assert.equal(ytWatch.kind, 'iframe');
  if (ytWatch.kind === 'iframe') {
    assert.equal(ytWatch.provider, 'youtube');
    assert.equal(ytWatch.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  }

  const ytShortLink = resolveSafeVideo('https://youtu.be/dQw4w9WgXcQ/?si=share123');
  assert.equal(ytShortLink.kind, 'iframe');
  if (ytShortLink.kind === 'iframe') {
    assert.equal(ytShortLink.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  }

  const ytShorts = resolveSafeVideo('https://www.youtube.com/shorts/abc123DEF45/');
  assert.equal(ytShorts.kind, 'iframe');
  if (ytShorts.kind === 'iframe') {
    assert.equal(ytShorts.embedUrl, 'https://www.youtube-nocookie.com/embed/abc123DEF45');
  }

  const ytLive = resolveSafeVideo('https://youtube.com/live/live_ID-99?feature=share');
  assert.equal(ytLive.kind, 'iframe');
  if (ytLive.kind === 'iframe') {
    assert.equal(ytLive.embedUrl, 'https://www.youtube-nocookie.com/embed/live_ID-99');
  }

  const ytEmbed = resolveSafeVideo('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ/');
  assert.equal(ytEmbed.kind, 'iframe');
  if (ytEmbed.kind === 'iframe') {
    assert.equal(ytEmbed.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  }

  const vimeoNoSlash = resolveSafeVideo('https://vimeo.com/123456789');
  assert.equal(vimeoNoSlash.kind, 'iframe');
  if (vimeoNoSlash.kind === 'iframe') {
    assert.equal(vimeoNoSlash.provider, 'vimeo');
    assert.equal(vimeoNoSlash.embedUrl, 'https://player.vimeo.com/video/123456789');
  }

  const vimeoWithSlash = resolveSafeVideo('https://vimeo.com/123456789/');
  assert.equal(vimeoWithSlash.kind, 'iframe');
  if (vimeoWithSlash.kind === 'iframe') {
    assert.equal(vimeoWithSlash.embedUrl, 'https://player.vimeo.com/video/123456789');
  }

  const vimeoPlayer = resolveSafeVideo('https://player.vimeo.com/video/987654321/');
  assert.equal(vimeoPlayer.kind, 'iframe');
  if (vimeoPlayer.kind === 'iframe') {
    assert.equal(vimeoPlayer.embedUrl, 'https://player.vimeo.com/video/987654321');
  }

  const directMp4 = resolveSafeVideo('https://cdn.example.org/videos/lesson1.mp4');
  assert.equal(directMp4.kind, 'video');
});

test('Step 05B Scope D: resolveSafeVideo rejects non-https, invalid IDs, and never creates untrusted iframes', () => {
  assert.deepEqual(resolveSafeVideo(undefined), { kind: 'none' });
  assert.deepEqual(resolveSafeVideo('   '), { kind: 'none' });
  assert.deepEqual(resolveSafeVideo('not a url'), { kind: 'none' });
  assert.deepEqual(resolveSafeVideo('http://www.youtube.com/watch?v=dQw4w9WgXcQ'), {
    kind: 'none',
  });
  assert.deepEqual(resolveSafeVideo('javascript:alert(1)'), { kind: 'none' });
  assert.deepEqual(resolveSafeVideo('data:text/html,<script>alert(1)</script>'), {
    kind: 'none',
  });
  assert.deepEqual(resolveSafeVideo('https://user:pass@www.youtube.com/watch?v=dQw4w9WgXcQ'), {
    kind: 'none',
  });
  assert.deepEqual(resolveSafeVideo('https://www.youtube.com/watch?v=bad!id'), {
    kind: 'none',
  });
  assert.deepEqual(resolveSafeVideo('https://vimeo.com/notnumeric'), { kind: 'none' });

  const untrustedEmbed = resolveSafeVideo('https://youtube.com.evil.example/embed/dQw4w9WgXcQ');
  assert.notEqual(untrustedEmbed.kind, 'iframe');
  assert.equal(untrustedEmbed.kind, 'external');
});

test('Step 05B Scope D: CoursePlayer provides embed error handlers and fallback original link UI', () => {
  const coursePlayerSrc = readSource('src/components/CoursePlayer.tsx');
  assert.match(coursePlayerSrc, /videoEmbedFailed/);
  assert.match(coursePlayerSrc, /onError=\{\(\) => setVideoEmbedFailed\(true\)\}/);
  assert.match(coursePlayerSrc, /href=\{videoInfo\.originalUrl\}/);
  assert.match(coursePlayerSrc, /मूल भिडियो लिङ्क खोल्नुहोस्|मूल भिडियो खोल्नुहोस्/);
});
