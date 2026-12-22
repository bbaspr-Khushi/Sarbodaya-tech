export interface ClipboardCopyResult {
  ok: boolean;
  message: string;
  method: 'clipboard' | 'execCommand' | 'manual';
  error?: string;
}

/**
 * Copies text safely to clipboard with fallback and clear Nepali feedback.
 * - Prioritizes modern navigator.clipboard.writeText when available and permitted.
 * - Falls back to document.execCommand('copy') in browser DOM.
 * - Never throws or crashes the UI if clipboard access is denied or unavailable.
 * - Returns clear user-facing messages in Nepali.
 */
export async function copyTextToClipboard(text: string): Promise<ClipboardCopyResult> {
  if (typeof text !== 'string' || text.trim().length === 0) {
    return {
      ok: false,
      message: 'प्रतिलिपि गर्नका लागि कुनै सामग्री फेला परेन (सामग्री खाली छ)।',
      method: 'manual',
      error: 'empty_text',
    };
  }

  // 1. Modern Clipboard API
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return {
        ok: true,
        message: 'Prompt क्लिपबोर्डमा सफलतापूर्वक प्रतिलिपि गरियो।',
        method: 'clipboard',
      };
    } catch (err) {
      // Permission denied or security error in sandbox; continue to fallback
    }
  }

  // 2. Browser DOM execCommand Fallback
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'true');
      textarea.setAttribute('aria-hidden', 'true');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '-9999px';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, text.length);

      const successful = document.execCommand('copy');
      document.body.removeChild(textarea);

      if (successful) {
        return {
          ok: true,
          message: 'Prompt क्लिपबोर्डमा सफलतापूर्वक प्रतिलिपि गरियो।',
          method: 'execCommand',
        };
      }
    } catch {
      // execCommand failed or blocked
    }
  }

  // 3. Graceful Failure with clear Nepali guidance
  return {
    ok: false,
    message:
      'क्लिपबोर्डमा प्रतिलिपि गर्न सकिएन। कृपया तलको बाकसबाट म्यानुअल तरिकाले चयन गरी प्रतिलिपि गर्नुहोस्।',
    method: 'manual',
    error: 'clipboard_unavailable',
  };
}

/**
 * Highlights / selects the text inside an element or creates a selection range
 * so the learner can easily press Ctrl+C / Cmd+C or long-press copy.
 */
export function selectElementText(element: HTMLElement | null): boolean {
  if (!element || typeof window === 'undefined') return false;
  try {
    const selection = window.getSelection();
    if (!selection) return false;
    const range = document.createRange();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  } catch {
    return false;
  }
}
