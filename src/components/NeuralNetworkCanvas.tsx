import { useEffect, useRef } from 'react';

interface NodeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
}

const NODE_COLORS = ['#38BDF8', '#60A5FA', '#A78BFA', '#22D3EE'];

/**
 * Interactive canvas neural network background for the dark hero section.
 * - Smooth requestAnimationFrame motion
 * - Connects nearby nodes with subtle glowing lines
 * - Connects nearby nodes to the user's pointer on desktop
 * - Pauses automatically when tab is hidden
 * - Respects prefers-reduced-motion (renders static constellation)
 * - Uses lightweight node counts on mobile viewports
 */
export function NeuralNetworkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let reducedMotion = motionQuery?.matches ?? false;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes: NodeParticle[] = [];
    let rafId: number | null = null;
    let isPageVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let resizeTimer: number | null = null;

    const pointer = { x: -9999, y: -9999, active: false };

    const initNodes = () => {
      const isCompact = width < 768;
      const targetCount = isCompact
        ? Math.min(28, Math.max(16, Math.round((width * height) / 22000)))
        : Math.min(68, Math.max(36, Math.round((width * height) / 18000)));

      nodes = Array.from({ length: targetCount }, (_, i) => {
        const speed = isCompact ? 0.16 : 0.28;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * speed * 2,
          vy: (Math.random() - 0.5) * speed * 2,
          radius: 1.4 + (i % 3) * 0.75,
          color: NODE_COLORS[i % NODE_COLORS.length],
          alpha: 0.45 + Math.random() * 0.45,
        };
      });
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      initNodes();
      drawFrame(false);
    };

    const drawFrame = (advance: boolean) => {
      ctx.clearRect(0, 0, width, height);

      const maxDist = width < 768 ? 115 : 148;
      const maxDistSq = maxDist * maxDist;
      const pointerDist = 175;
      const pointerDistSq = pointerDist * pointerDist;

      if (advance) {
        for (const n of nodes) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < -12) n.x = width + 12;
          else if (n.x > width + 12) n.x = -12;
          if (n.y < -12) n.y = height + 12;
          else if (n.y > height + 12) n.y = -12;
        }
      }

      // Draw connecting neural lines
      ctx.lineWidth = 0.85;
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < maxDistSq) {
            const strength = 1 - Math.sqrt(distSq) / maxDist;
            ctx.strokeStyle = `rgba(56, 189, 248, ${(strength * 0.24).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        // Interactive pointer tethers
        if (pointer.active && width >= 768) {
          const pdx = a.x - pointer.x;
          const pdy = a.y - pointer.y;
          const pDistSq = pdx * pdx + pdy * pdy;
          if (pDistSq < pointerDistSq) {
            const pStrength = 1 - Math.sqrt(pDistSq) / pointerDist;
            ctx.strokeStyle = `rgba(96, 165, 250, ${(pStrength * 0.55).toFixed(3)})`;
            ctx.lineWidth = 1.15;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
            ctx.lineWidth = 0.85;
          }
        }
      }

      // Draw glowing pointer halo when active
      if (pointer.active && width >= 768) {
        const grad = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          80
        );
        grad.addColorStop(0, 'rgba(14, 165, 233, 0.22)');
        grad.addColorStop(0.5, 'rgba(139, 92, 246, 0.08)');
        grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 80, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw luminous node particles
      for (const n of nodes) {
        ctx.globalAlpha = n.alpha * 0.35;
        ctx.fillStyle = n.color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius * 3.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = n.alpha;
        ctx.fillStyle = '#E0F2FE';
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const loop = () => {
      if (!isPageVisible || reducedMotion) {
        rafId = null;
        return;
      }
      drawFrame(true);
      rafId = requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (!reducedMotion && isPageVisible && rafId === null) {
        rafId = requestAnimationFrame(loop);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (inside) {
        pointer.x = e.clientX - rect.left;
        pointer.y = e.clientY - rect.top;
        pointer.active = true;
      } else {
        pointer.active = false;
      }
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleVisibilityChange = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible) {
        startLoop();
      } else {
        stopLoop();
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        drawFrame(false);
      } else {
        startLoop();
      }
    };

    const handleResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 120);
    };

    resize();
    startLoop();

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('blur', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    motionQuery?.addEventListener('change', handleMotionChange);

    return () => {
      stopLoop();
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('blur', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery?.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
