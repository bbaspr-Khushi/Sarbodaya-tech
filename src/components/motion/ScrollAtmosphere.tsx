import {
  CSSProperties,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * Razor-thin top-edge reading progress indicator synced to window scroll.
 * Uses compositor-only scaleX transform and honors prefers-reduced-motion.
 */
export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    let rafId: number | null = null;

    const update = () => {
      rafId = null;
      const el = barRef.current;
      if (!el) return;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      el.style.transform = `scaleX(${progress.toFixed(4)})`;
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 inset-x-0 z-[60] h-[2.5px] bg-transparent print:hidden"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-gradient-to-r from-[#0EA5E9] via-[#2563EB] to-[#8B5CF6]"
        style={{ transform: 'scaleX(0)', willChange: 'transform' }}
      />
    </div>
  );
}

interface SectionAtmosphereProps {
  id?: string;
  ariaLabelledBy?: string;
  className?: string;
  bgClassName: string;
  borderClassName?: string;
  gridColor?: string;
  gridSizePx?: number;
  orbPrimaryClass: string;
  orbSecondaryClass: string;
  orbTertiaryClass?: string;
  children: ReactNode;
}

/**
 * Wraps a homepage section with:
 * - Seamless topic-matched gradient background
 * - Fine radial-masked geometric grid shifting gently on scroll
 * - Softly blurred drifting gradient orbs with bidirectional scroll parallax
 */
export function SectionAtmosphere({
  id,
  ariaLabelledBy,
  className = 'py-12 sm:py-24',
  bgClassName,
  borderClassName = 'border-b border-[#CBD9EC]/70',
  gridColor = 'rgba(37, 99, 235, 0.055)',
  gridSizePx = 44,
  orbPrimaryClass,
  orbSecondaryClass,
  orbTertiaryClass,
  children,
}: SectionAtmosphereProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (reducedMotion) {
      el.style.setProperty('--scroll-p', '0.5');
      return;
    }

    let rafId: number | null = null;

    const update = () => {
      rafId = null;
      const node = sectionRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const total = vh + rect.height;
      const raw = (vh - rect.top) / Math.max(1, total);
      const clamped = Math.min(1, Math.max(0, raw));
      node.style.setProperty('--scroll-p', clamped.toFixed(4));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  const gridStyle: CSSProperties = {
    backgroundImage: `linear-gradient(to right, ${gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${gridColor} 1px, transparent 1px)`,
    backgroundSize: `${gridSizePx}px ${gridSizePx}px`,
    maskImage: 'radial-gradient(ellipse 88% 76% at 50% 50%, #000 52%, transparent 100%)',
    WebkitMaskImage: 'radial-gradient(ellipse 88% 76% at 50% 50%, #000 52%, transparent 100%)',
    transform: 'translate3d(0, calc((var(--scroll-p, 0.5) - 0.5) * -32px), 0)',
    willChange: 'transform',
  };

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-labelledby={ariaLabelledBy}
      className={`relative overflow-x-clip overflow-y-hidden ${borderClassName} ${bgClassName} ${className}`}
      style={{ '--scroll-p': '0.5' } as CSSProperties}
    >
      {/* Decorative Ambient Grid & Drifting Parallax Orbs */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div
          className="absolute -inset-y-12 inset-x-0"
          style={gridStyle}
        />

        <div
          className="absolute -top-24 -left-16 h-[320px] w-[320px] sm:h-[460px] sm:w-[460px]"
          style={{
            transform: 'translate3d(0, calc((var(--scroll-p, 0.5) - 0.5) * 68px), 0)',
            willChange: 'transform',
          }}
        >
          <div className={`orb-drift-a h-full w-full rounded-full blur-[100px] sm:blur-[125px] ${orbPrimaryClass}`} />
        </div>

        <div
          className="absolute -bottom-24 -right-16 h-[300px] w-[300px] sm:h-[440px] sm:w-[440px]"
          style={{
            transform: 'translate3d(0, calc((var(--scroll-p, 0.5) - 0.5) * -76px), 0)',
            willChange: 'transform',
          }}
        >
          <div className={`orb-drift-b h-full w-full rounded-full blur-[100px] sm:blur-[125px] ${orbSecondaryClass}`} />
        </div>

        {orbTertiaryClass && (
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[260px] w-[360px] sm:h-[360px] sm:w-[540px]"
            style={{
              transform: 'translate3d(-50%, calc(-50% + (var(--scroll-p, 0.5) - 0.5) * 44px), 0)',
              willChange: 'transform',
            }}
          >
            <div className={`orb-drift-a h-full w-full rounded-full blur-[110px] sm:blur-[140px] ${orbTertiaryClass}`} />
          </div>
        )}
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">{children}</div>
    </section>
  );
}

type RevealDirection = 'up' | 'down' | 'left' | 'right' | 'scale';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  direction?: RevealDirection;
  distancePx?: number;
}

/**
 * Bidirectional scroll reveal:
 * - Animates smoothly into view whether scrolling DOWN or scrolling UP
 * - Reverses gently when leaving the viewport so returning always feels alive
 * - Compositor-only transform & opacity; instant visibility under reduced motion
 */
export function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
  direction = 'up',
  distancePx = 24,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [visible, setVisible] = useState(false);
  const [exitFromTop, setExitFromTop] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || reducedMotion) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
          } else {
            // Track whether the element exited above viewport (scroll-down past it)
            // or below viewport (scroll-up past it) for true bidirectional entry
            setExitFromTop(entry.boundingClientRect.top < 0);
            setVisible(false);
          }
        }
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -4% 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const hiddenTransform = (() => {
    if (direction === 'left') return `translate3d(-${distancePx}px, 0, 0)`;
    if (direction === 'right') return `translate3d(${distancePx}px, 0, 0)`;
    if (direction === 'scale') return `translate3d(0, ${exitFromTop ? -distancePx * 0.6 : distancePx * 0.6}px, 0) scale(0.96)`;
    if (direction === 'down') return `translate3d(0, ${exitFromTop ? distancePx : -distancePx}px, 0)`;
    // default 'up': glides from below when scrolling down, from above when scrolling back up
    return `translate3d(0, ${exitFromTop ? -distancePx : distancePx}px, 0)`;
  })();

  const style: CSSProperties = reducedMotion
    ? {}
    : {
        opacity: visible ? 1 : 0,
        transform: visible ? 'translate3d(0, 0, 0) scale(1)' : hiddenTransform,
        transition: `opacity 520ms cubic-bezier(0.16, 1, 0.3, 1) ${visible ? delayMs : 0}ms, transform 560ms cubic-bezier(0.16, 1, 0.3, 1) ${visible ? delayMs : 0}ms`,
        willChange: 'transform, opacity',
      };

  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  );
}
