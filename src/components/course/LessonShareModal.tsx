import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share2,
  X,
} from 'lucide-react';
import {
  LessonSharePayload,
  renderLessonShareCardPng,
} from '../../lib/lessonShareCard';
import { trapFocusInContainer } from '../../lib/accessibility';

interface LessonShareModalProps {
  isOpen: boolean;
  payload: LessonSharePayload;
  onClose: () => void;
}

export function LessonShareModal({ isOpen, payload, onClose }: LessonShareModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [rendering, setRendering] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setRendering(true);
    setShareNote(null);
    setCopied(false);

    void renderLessonShareCardPng(payload)
      .then((res) => {
        if (cancelled) return;
        if (res) {
          setPreviewUrl(res.dataUrl);
          setCardBlob(res.blob);
        } else {
          setPreviewUrl(null);
          setCardBlob(null);
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, payload]);

  useEffect(() => {
    if (!isOpen) return;

    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Tab' && modalRef.current) {
        trapFocusInContainer(e, modalRef.current);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    setShareNote(null);

    try {
      if (cardBlob && typeof File === 'function') {
        const file = new File([cardBlob], payload.filename, { type: 'image/png' });
        if (
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            files: [file],
            title: payload.shareTitle,
            text: payload.shareText,
            url: payload.shareUrl,
          });
          return;
        }
      }

      await navigator.share({
        title: payload.shareTitle,
        text: payload.shareText,
        url: payload.shareUrl,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setShareNote('सीधा सेयर खुल्न सकेन — तलबाट PNG डाउनलोड वा लिङ्क कपी गर्नुहोस्।');
    }
  };

  const handleCopyLink = async () => {
    const content = `${payload.shareText}\n${payload.shareUrl}`;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setShareNote(null);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setShareNote('लिङ्क कपी गर्न सकिएन — कृपया तलको URL कपी गर्नुहोस्।');
    }
  };

  const socialPlatforms = [
    { label: 'WhatsApp', href: payload.socialLinks.whatsapp },
    { label: 'Facebook', href: payload.socialLinks.facebook },
    { label: 'LinkedIn', href: payload.socialLinks.linkedin },
    { label: 'X', href: payload.socialLinks.x },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lesson-share-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#080E1C]/75 backdrop-blur-sm print:hidden"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-white border border-[#E5EAF2] shadow-2xl p-4 sm:p-6 space-y-4 sm:space-y-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EAF2] pb-3.5">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-semibold text-[#2563EB]">{payload.kicker}</p>
            <h2
              id="lesson-share-title"
              className="font-display text-lg sm:text-xl font-bold text-[#172033] leading-snug"
            >
              पाठ सेयर गर्नुहोस् · Share Lesson
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="सेयर विन्डो बन्द गर्नुहोस्"
            className="w-10 h-10 rounded-xl bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] text-[#172033] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Dynamic 1200x630 Lesson Share Card Preview */}
        <div className="rounded-xl overflow-hidden border border-[#E5EAF2] bg-[#080E1C] aspect-[1200/630] flex items-center justify-center">
          {rendering ? (
            <p className="text-xs text-slate-300 px-4 text-center">
              पाठ कार्ड चित्र तयार हुँदैछ...
            </p>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt={`${payload.lessonTitle} — Ai Sikau सामाजिक सेयर कार्ड`}
              className="w-full h-full object-cover"
            />
          ) : (
            <p className="text-xs text-slate-300 px-4 text-center">
              {payload.lessonTitle}
            </p>
          )}
        </div>

        {/* Primary Actions: Native Share, Download PNG, Copy Link */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Share</span>
            </button>
          )}

          {previewUrl ? (
            <a
              href={previewUrl}
              download={payload.filename}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                canNativeShare
                  ? 'bg-[#0D1B3E] hover:bg-[#172033] text-white'
                  : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white sm:col-span-2'
              }`}
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download PNG</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E5EAF2] text-[#64748B] text-xs sm:text-sm font-semibold"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download PNG</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F7F9FC] hover:bg-[#EFF6FF] border border-[#E5EAF2] text-[#172033] text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                <span className="text-[#15803D]">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <span>Copy Link</span>
              </>
            )}
          </button>
        </div>

        {/* Direct Social Platform Links */}
        <div className="pt-2 border-t border-[#E5EAF2] space-y-2.5">
          <p className="text-xs font-medium text-[#64748B]">
            सोसल मिडियामा साझा गर्नुहोस् (डाउनलोड गरिएको चित्र पोस्टसँगै संलग्न गर्न सकिन्छ):
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {socialPlatforms.map((platform) => (
              <a
                key={platform.label}
                href={platform.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl border border-[#E5EAF2] bg-white hover:bg-[#F7F9FC] hover:border-[#2563EB]/40 text-xs sm:text-sm font-semibold text-[#172033] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <span>{platform.label}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>

        {shareNote && (
          <p role="status" className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2">
            {shareNote}
          </p>
        )}
      </div>
    </div>
  );
}
