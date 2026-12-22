import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share2,
  X,
} from 'lucide-react';
import { LevelId } from '../../data/platformContent';
import {
  buildSocialShareLinks,
  LessonSharePayload,
  renderLessonShareCardPng,
} from '../../lib/lessonShareCard';
import { trapFocusInContainer } from '../../lib/accessibility';
import basicArtworkUrl from '../../assets/images/level_basic_literacy_1797523235731.jpg';
import intermediateArtworkUrl from '../../assets/images/level_intermediate_skills_1797523235785.jpg';
import advancedArtworkUrl from '../../assets/images/level_advanced_educators_1797523878947.jpg';

const BUNDLED_LEVEL_ARTWORK: Record<LevelId, string> = {
  basic: basicArtworkUrl,
  intermediate: intermediateArtworkUrl,
  advanced: advancedArtworkUrl,
};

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
  const [captionText, setCaptionText] = useState(payload.shareText);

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
    setCaptionText(payload.shareText);

    const resolvedArtwork =
      payload.kind === 'course_complete' ? BUNDLED_LEVEL_ARTWORK[payload.levelId] : undefined;

    void renderLessonShareCardPng(payload, resolvedArtwork)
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

  const effectiveCaption = captionText.trim() || payload.shareText;
  const dynamicLinks = useMemo(
    () => buildSocialShareLinks(payload.shareUrl, effectiveCaption),
    [payload.shareUrl, effectiveCaption]
  );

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
            text: effectiveCaption,
            url: payload.shareUrl,
          });
          return;
        }
      }

      await navigator.share({
        title: payload.shareTitle,
        text: effectiveCaption,
        url: payload.shareUrl,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setShareNote('सीधा सेयर खुल्न सकेन — तलबाट PNG डाउनलोड वा सन्देश कपी गर्नुहोस्।');
    }
  };

  const handleCopyPostAndLink = async () => {
    const content = `${effectiveCaption}\n${payload.shareUrl}`;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setShareNote(null);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setShareNote('सन्देश कपी गर्न सकिएन — कृपया तलको सन्देश म्यानुअल रूपमा कपी गर्नुहोस्।');
    }
  };

  const socialPlatforms = [
    { label: 'WhatsApp', href: dynamicLinks.whatsapp },
    { label: 'Facebook', href: dynamicLinks.facebook },
    { label: 'LinkedIn', href: dynamicLinks.linkedin },
    { label: 'X', href: dynamicLinks.x },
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
              {payload.modalHeading}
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

        {/* Dynamic 1200x630 Smart Share Card Preview */}
        <div className="rounded-xl overflow-hidden border border-[#E5EAF2] bg-[#080E1C] aspect-[1200/630] flex items-center justify-center">
          {rendering ? (
            <p className="text-xs text-slate-300 px-4 text-center">
              उपलब्धि कार्ड चित्र तयार हुँदैछ...
            </p>
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt={`${payload.lessonTitle} — Ai Sikau सामाजिक सेयर कार्ड`}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <p className="text-xs text-slate-300 px-4 text-center">
              {payload.lessonTitle}
            </p>
          )}
        </div>

        {/* Editable Bilingual Motivational Social Post Caption */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="share-motivational-caption"
              className="text-xs font-semibold text-[#172033]"
            >
              परिवार र साथीहरूका लागि पोस्ट सन्देश (Post Caption)
            </label>
            <span className="text-[11px] text-[#64748B]">नेपाली + English</span>
          </div>
          <textarea
            id="share-motivational-caption"
            rows={3}
            value={captionText}
            onChange={(e) => setCaptionText(e.target.value)}
            className="w-full rounded-xl border border-[#CBD5E1] bg-[#F7F9FC] focus:bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#172033] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
          />
        </div>

        {/* Primary Actions: Native Share, Download PNG, Copy Post */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Share</span>
            </button>
          )}

          {previewUrl ? (
            <a
              href={previewUrl}
              download={payload.filename}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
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
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#E5EAF2] text-[#64748B] text-xs sm:text-sm font-semibold whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download PNG</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyPostAndLink()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F7F9FC] hover:bg-[#EFF6FF] border border-[#E5EAF2] text-[#172033] text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                <span className="text-[#15803D]">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <span>Copy Post</span>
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
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl border border-[#E5EAF2] bg-white hover:bg-[#F7F9FC] hover:border-[#2563EB]/40 text-xs sm:text-sm font-semibold text-[#172033] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <span>{platform.label}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>

        {shareNote && (
          <p
            role="status"
            className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2"
          >
            {shareNote}
          </p>
        )}
      </div>
    </div>
  );
}
