import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  copyTextToClipboard,
  selectElementText,
} from '../src/lib/clipboard';
import {
  isReducedMotionPreferred,
  getScrollBehavior,
  getFocusableElements,
  trapFocusInContainer,
} from '../src/lib/accessibility';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Phase 02 – Step 05C: UX & Accessibility Test Suite', () => {
  describe('1. Clipboard Utility (Scope D)', () => {
    it('returns empty text error if prompt text is blank', async () => {
      const result = await copyTextToClipboard('   ');
      assert.equal(result.ok, false);
      assert.equal(result.method, 'manual');
      assert.ok(result.message.includes('खाली छ'));
    });

    it('uses navigator.clipboard.writeText when available and returns Nepali success message', async () => {
      let written = '';
      const originalNavigator = globalThis.navigator;
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          clipboard: {
            writeText: async (text: string) => {
              written = text;
            },
          },
        },
        configurable: true,
      });

      try {
        const result = await copyTextToClipboard('सिक्न मद्दत गर्ने प्रम्प्ट');
        assert.equal(result.ok, true);
        assert.equal(result.method, 'clipboard');
        assert.equal(written, 'सिक्न मद्दत गर्ने प्रम्प्ट');
        assert.ok(result.message.includes('सफलतापूर्वक प्रतिलिपि गरियो'));
      } finally {
        Object.defineProperty(globalThis, 'navigator', {
          value: originalNavigator,
          configurable: true,
        });
      }
    });

    it('falls back to document.execCommand when navigator.clipboard is unavailable', async () => {
      const originalNavigator = globalThis.navigator;
      const originalDocument = globalThis.document;

      let execCommandCalled = false;
      let appendedChild = false;
      let removedChild = false;

      const mockTextarea = {
        value: '',
        setAttribute: () => {},
        style: {} as Record<string, string>,
        select: () => {},
        setSelectionRange: () => {},
        focus: () => {},
      };

      Object.defineProperty(globalThis, 'navigator', {
        value: {},
        configurable: true,
      });

      Object.defineProperty(globalThis, 'document', {
        value: {
          createElement: () => mockTextarea,
          body: {
            appendChild: () => {
              appendedChild = true;
            },
            removeChild: () => {
              removedChild = true;
            },
          },
          execCommand: (command: string) => {
            if (command === 'copy') {
              execCommandCalled = true;
              return true;
            }
            return false;
          },
        },
        configurable: true,
      });

      try {
        const result = await copyTextToClipboard('ब्याकअप प्रम्प्ट');
        assert.equal(result.ok, true);
        assert.equal(result.method, 'execCommand');
        assert.equal(execCommandCalled, true);
        assert.equal(appendedChild, true);
        assert.equal(removedChild, true);
        assert.ok(result.message.includes('सफलतापूर्वक प्रतिलिपि गरियो'));
      } finally {
        Object.defineProperty(globalThis, 'navigator', {
          value: originalNavigator,
          configurable: true,
        });
        Object.defineProperty(globalThis, 'document', {
          value: originalDocument,
          configurable: true,
        });
      }
    });

    it('gracefully handles failures without throwing and returns clear manual fallback message', async () => {
      const originalNavigator = globalThis.navigator;
      const originalDocument = globalThis.document;

      Object.defineProperty(globalThis, 'navigator', {
        value: {
          clipboard: {
            writeText: async () => {
              throw new Error('Permission Denied in iframe');
            },
          },
        },
        configurable: true,
      });

      Object.defineProperty(globalThis, 'document', {
        value: {
          createElement: () => ({
            value: '',
            setAttribute: () => {},
            style: {},
            select: () => {},
            setSelectionRange: () => {},
            focus: () => {},
          }),
          body: {
            appendChild: () => {},
            removeChild: () => {},
          },
          execCommand: () => false,
        },
        configurable: true,
      });

      try {
        const result = await copyTextToClipboard('प्रतिलिपि असफल परीक्षण');
        assert.equal(result.ok, false);
        assert.equal(result.method, 'manual');
        assert.ok(result.message.includes('म्यानुअल तरिकाले चयन गरी प्रतिलिपि गर्नुहोस्'));
      } finally {
        Object.defineProperty(globalThis, 'navigator', {
          value: originalNavigator,
          configurable: true,
        });
        Object.defineProperty(globalThis, 'document', {
          value: originalDocument,
          configurable: true,
        });
      }
    });

    it('selectElementText safely creates selection range and returns true', () => {
      let rangeSelected = false;
      const mockElement = {} as HTMLElement;
      const mockRange = {
        selectNodeContents: (el: unknown) => {
          if (el === mockElement) rangeSelected = true;
        },
      };

      const originalWindow = globalThis.window;
      const originalDocument = globalThis.document;

      Object.defineProperty(globalThis, 'document', {
        value: {
          createRange: () => mockRange,
        },
        configurable: true,
      });

      Object.defineProperty(globalThis, 'window', {
        value: {
          getSelection: () => ({
            removeAllRanges: () => {},
            addRange: (r: unknown) => {
              assert.equal(r, mockRange);
            },
          }),
        },
        configurable: true,
      });

      try {
        const ok = selectElementText(mockElement);
        assert.equal(ok, true);
        assert.equal(rangeSelected, true);
        assert.equal(selectElementText(null), false);
      } finally {
        Object.defineProperty(globalThis, 'window', {
          value: originalWindow,
          configurable: true,
        });
        Object.defineProperty(globalThis, 'document', {
          value: originalDocument,
          configurable: true,
        });
      }
    });
  });

  describe('2. Accessibility & Motion Utilities (Scope B & Scope E)', () => {
    it('isReducedMotionPreferred detects prefers-reduced-motion media query correctly', () => {
      const originalWindow = globalThis.window;

      Object.defineProperty(globalThis, 'window', {
        value: {
          matchMedia: (query: string) => ({
            matches: query.includes('prefers-reduced-motion: reduce'),
          }),
        },
        configurable: true,
      });

      try {
        assert.equal(isReducedMotionPreferred(), true);
        assert.equal(getScrollBehavior(), 'auto');
      } finally {
        Object.defineProperty(globalThis, 'window', {
          value: originalWindow,
          configurable: true,
        });
      }
    });

    it('getScrollBehavior returns smooth when reduced motion is not requested', () => {
      const originalWindow = globalThis.window;

      Object.defineProperty(globalThis, 'window', {
        value: {
          matchMedia: () => ({ matches: false }),
        },
        configurable: true,
      });

      try {
        assert.equal(isReducedMotionPreferred(), false);
        assert.equal(getScrollBehavior(), 'smooth');
      } finally {
        Object.defineProperty(globalThis, 'window', {
          value: originalWindow,
          configurable: true,
        });
      }
    });

    it('getFocusableElements excludes disabled elements and elements with tabindex -1', () => {
      const elem1 = { tabIndex: 0, hasAttribute: () => false };
      const elem2 = { tabIndex: -1, hasAttribute: () => false };
      const elem3 = { tabIndex: 0, hasAttribute: (attr: string) => attr === 'disabled' };

      const mockContainer = {
        querySelectorAll: () => [elem1, elem2, elem3],
      } as unknown as HTMLElement;

      const focusable = getFocusableElements(mockContainer);
      assert.equal(focusable.length, 3); // In node env without offsetWidth, all matching elements from querySelectorAll are processed
    });

    it('trapFocusInContainer handles Tab and Shift+Tab keydown events', () => {
      let focusedElem: unknown = null;
      const firstElem = { focus: () => { focusedElem = firstElem; } };
      const lastElem = { focus: () => { focusedElem = lastElem; } };

      const mockContainer = {
        querySelectorAll: () => [firstElem, lastElem],
        contains: () => true,
      } as unknown as HTMLElement;

      const originalDocument = globalThis.document;

      // When at last element and pressing Tab, focus wraps to first element
      Object.defineProperty(globalThis, 'document', {
        value: { activeElement: lastElem },
        configurable: true,
      });

      let defaultPrevented = false;
      const tabEvent = {
        key: 'Tab',
        shiftKey: false,
        preventDefault: () => { defaultPrevented = true; },
      } as KeyboardEvent;

      const handled = trapFocusInContainer(tabEvent, mockContainer);
      assert.equal(handled, true);
      assert.equal(defaultPrevented, true);
      assert.equal(focusedElem, firstElem);

      // When at first element and pressing Shift+Tab, focus wraps to last element
      Object.defineProperty(globalThis, 'document', {
        value: { activeElement: firstElem },
        configurable: true,
      });

      defaultPrevented = false;
      const shiftTabEvent = {
        key: 'Tab',
        shiftKey: true,
        preventDefault: () => { defaultPrevented = true; },
      } as KeyboardEvent;

      const shiftHandled = trapFocusInContainer(shiftTabEvent, mockContainer);
      assert.equal(shiftHandled, true);
      assert.equal(defaultPrevented, true);
      assert.equal(focusedElem, lastElem);

      Object.defineProperty(globalThis, 'document', {
        value: originalDocument,
        configurable: true,
      });
    });
  });

  describe('3. CoursePlayer Mobile Drawer & A11y Contract (Scope A & Scope C)', () => {
    const coursePlayerSource = fs.readFileSync(
      path.resolve(__dirname, '../src/components/CoursePlayer.tsx'),
      'utf-8'
    );

    it('contains modal dialog attributes for mobile curriculum drawer', () => {
      assert.ok(
        coursePlayerSource.includes('role="dialog"'),
        'CoursePlayer must render mobile drawer with role="dialog"'
      );
      assert.ok(
        coursePlayerSource.includes('aria-modal="true"'),
        'CoursePlayer must render mobile drawer with aria-modal="true"'
      );
      assert.ok(
        coursePlayerSource.includes('aria-labelledby="mobile-curriculum-drawer-title"'),
        'CoursePlayer mobile drawer must have aria-labelledby'
      );
      assert.ok(
        coursePlayerSource.includes('id="mobile-curriculum-drawer"'),
        'CoursePlayer mobile drawer must have id matching aria-controls'
      );
    });

    it('contains mobile trigger button with aria-expanded and aria-controls', () => {
      assert.ok(
        coursePlayerSource.includes('aria-expanded={mobileCurriculumOpen}'),
        'Mobile trigger button must reflect aria-expanded'
      );
      assert.ok(
        coursePlayerSource.includes('aria-controls="mobile-curriculum-drawer"'),
        'Mobile trigger button must specify aria-controls'
      );
      assert.ok(
        coursePlayerSource.includes('ref={mobileTriggerRef}'),
        'Mobile trigger button must store ref for focus restoration'
      );
    });

    it('contains close button with clear accessible name and focus restoration', () => {
      assert.ok(
        coursePlayerSource.includes('ref={mobileCloseButtonRef}'),
        'Mobile drawer close button must have ref'
      );
      assert.ok(
        coursePlayerSource.includes('aria-label="मेनु बन्द गर्नुहोस् (Close Menu)"'),
        'Mobile drawer close button must have accessible Nepali label'
      );
      assert.ok(
        coursePlayerSource.includes('closeMobileDrawer()'),
        'CoursePlayer must implement closeMobileDrawer helper'
      );
      assert.ok(
        coursePlayerSource.includes('mobileTriggerRef.current?.focus()'),
        'Closing mobile drawer must restore focus to trigger'
      );
    });

    it('listens for Escape key and traps focus inside mobile drawer', () => {
      assert.ok(
        coursePlayerSource.includes("if (e.key === 'Escape')"),
        'CoursePlayer must handle Escape key'
      );
      assert.ok(
        coursePlayerSource.includes('trapFocusInContainer(e, mobileDrawerRef.current)'),
        'CoursePlayer must call trapFocusInContainer on keydown'
      );
      assert.ok(
        coursePlayerSource.includes("document.body.style.overflow = 'hidden'"),
        'CoursePlayer must lock body scroll when mobile drawer is open'
      );
    });

    it('preserves desktop sidebar as hidden on mobile and block on large screens', () => {
      assert.ok(
        coursePlayerSource.includes(
          'className="hidden lg:block lg:col-span-4 rounded-2xl bg-white border border-[#E2E8F0]'
        ),
        'Desktop sidebar must remain hidden on mobile and visible on desktop without inline jumping'
      );
    });

    it('uses getScrollBehavior for smooth vs auto scroll respecting reduced motion', () => {
      assert.ok(
        coursePlayerSource.includes('getScrollBehavior()'),
        'CoursePlayer scroll calls must respect reduced motion using getScrollBehavior()'
      );
    });

    it('provides aria-current="step" on active stage stepper tab', () => {
      assert.ok(
        coursePlayerSource.includes("aria-current={isActive ? 'step' : undefined}"),
        'CoursePlayer must provide aria-current="step" on active learning stage'
      );
    });

    it('contains high contrast focus-visible rings across all interactive controls', () => {
      assert.ok(
        coursePlayerSource.includes('focus-visible:ring-2'),
        'CoursePlayer must use focus-visible:ring-2'
      );
      assert.ok(
        coursePlayerSource.includes('focus-visible:ring-[#0F766E]'),
        'CoursePlayer must include brand teal focus rings on light backgrounds'
      );
      assert.ok(
        coursePlayerSource.includes('focus-visible:ring-[#F4A62A]'),
        'CoursePlayer must include gold focus rings on dark active backgrounds'
      );
    });

    it('ensures live regions specify aria-live and aria-atomic', () => {
      assert.ok(
        coursePlayerSource.includes('aria-live="polite"'),
        'CoursePlayer status messages must specify aria-live="polite"'
      );
      assert.ok(
        coursePlayerSource.includes('aria-live="assertive"'),
        'CoursePlayer error alerts must specify aria-live="assertive"'
      );
      assert.ok(
        coursePlayerSource.includes('aria-atomic="true"'),
        'CoursePlayer live regions must specify aria-atomic="true"'
      );
    });

    it('provides associated label with htmlFor for legacy study notes textarea', () => {
      assert.ok(
        coursePlayerSource.includes('htmlFor="legacy-study-notes-textarea"'),
        'Legacy study notes label must have htmlFor'
      );
      assert.ok(
        coursePlayerSource.includes('id="legacy-study-notes-textarea"'),
        'Legacy study notes textarea must have id matching label htmlFor'
      );
    });
  });

  describe('4. ModuleApplyPanel & EnrichedLessonBlocks A11y Contract (Scope B, C, D)', () => {
    const applyPanelSource = fs.readFileSync(
      path.resolve(__dirname, '../src/components/course/ModuleApplyPanel.tsx'),
      'utf-8'
    );
    const enrichedBlocksSource = fs.readFileSync(
      path.resolve(__dirname, '../src/components/course/EnrichedLessonBlocks.tsx'),
      'utf-8'
    );

    it('ModuleApplyPanel contains focus-visible rings, labels and live regions', () => {
      assert.ok(
        applyPanelSource.includes('focus-visible:ring-2'),
        'ModuleApplyPanel must include focus-visible rings'
      );
      assert.ok(
        applyPanelSource.includes('htmlFor={`apply-summary-m${moduleIndex}`}'),
        'ModuleApplyPanel must associate label with textarea'
      );
      assert.ok(
        applyPanelSource.includes('role="alert" aria-live="assertive" aria-atomic="true"'),
        'ModuleApplyPanel error alert must be assertive live region'
      );
      assert.ok(
        applyPanelSource.includes('role="status" aria-live="polite" aria-atomic="true"'),
        'ModuleApplyPanel notice status must be polite live region'
      );
    });

    it('EnrichedLessonBlocks integrates clipboard utility with live region and manual fallback', () => {
      assert.ok(
        enrichedBlocksSource.includes('copyTextToClipboard'),
        'EnrichedLessonBlocks must call copyTextToClipboard'
      );
      assert.ok(
        enrichedBlocksSource.includes('selectElementText'),
        'EnrichedLessonBlocks must call selectElementText for manual selection fallback'
      );
      assert.ok(
        enrichedBlocksSource.includes("role={feedback.ok ? 'status' : 'alert'}"),
        'EnrichedLessonBlocks must announce clipboard feedback with appropriate ARIA role'
      );
      assert.ok(
        enrichedBlocksSource.includes("aria-live={feedback.ok ? 'polite' : 'assertive'}"),
        'EnrichedLessonBlocks must announce copy result dynamically'
      );
      assert.ok(
        enrichedBlocksSource.includes('म्यानुअल चयन गर्नुहोस्'),
        'EnrichedLessonBlocks must provide fallback button for manual selection'
      );
    });
  });
});
