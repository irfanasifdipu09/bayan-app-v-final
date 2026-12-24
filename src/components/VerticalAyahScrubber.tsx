import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

export interface VerticalAyahScrubberHandle {
  /** Imperatively move the fill/thumb to a 0–1 scroll ratio without React re-renders. */
  setProgress: (ratio: number, labelAyah?: number) => void;
}

interface VerticalAyahScrubberProps {
  surahNumber: number;
  ayahNumber: number;
  totalVerses: number;
  onChangeAyah: (ayah: number) => void;
  onScrubStateChange?: (scrubbing: boolean) => void;
  insideModal?: boolean;
  /** When true, scroll updates come via ref.setProgress() for 60fps zero-re-render tracking. */
  continuous?: boolean;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Buttery-smooth 60fps vertical ayah scrubber along the left viewport edge.
 * Uses pure GPU-composited transforms (scaleY / translate3d) — never top/height —
 * and supports imperative progress updates so normal page scrolling never stutters.
 * Portal-rendered so ancestor transforms never displace it.
 */
export const VerticalAyahScrubber = forwardRef<
  VerticalAyahScrubberHandle,
  VerticalAyahScrubberProps
>(
  (
    {
      surahNumber,
      ayahNumber,
      totalVerses,
      onChangeAyah,
      onScrubStateChange,
      insideModal = false,
      continuous = false,
    },
    ref
  ) => {
    const trackRef = useRef<HTMLDivElement | null>(null);
    const fillRef = useRef<HTMLDivElement | null>(null);
    const thumbRef = useRef<HTMLDivElement | null>(null);
    const bubbleRef = useRef<HTMLDivElement | null>(null);
    const bubbleTextRef = useRef<HTMLSpanElement | null>(null);

    const draggingRef = useRef(false);
    const trackHeightRef = useRef(0);
    const currentRatioRef = useRef(0);
    const lastEmittedAyahRef = useRef(ayahNumber);

    const [dragging, setDragging] = useState(false);
    const [hovering, setHovering] = useState(false);

    const safeTotal = Math.max(1, totalVerses);
    const clampedAyah = Math.min(Math.max(1, ayahNumber), safeTotal);
    const discreteRatio = safeTotal > 1 ? (clampedAyah - 1) / (safeTotal - 1) : 0;

    // Apply exact GPU transform positions directly to DOM nodes (0 layout thrash, 0 React re-render)
    const applyVisualRatio = useCallback(
      (rawRatio: number, labelAyah?: number, animate = false) => {
        const ratio = clamp01(rawRatio);
        currentRatioRef.current = ratio;

        let trackH = trackHeightRef.current;
        if (!trackH && trackRef.current) {
          trackH = trackRef.current.clientHeight;
          trackHeightRef.current = trackH;
        }
        const yPx = trackH > 0 ? ratio * trackH : 0;
        const transition = animate ? 'transform 140ms ease-out' : 'none';

        if (fillRef.current) {
          fillRef.current.style.transition = transition;
          fillRef.current.style.transform = `scaleY(${ratio})`;
        }
        if (thumbRef.current) {
          thumbRef.current.style.transition = transition;
          thumbRef.current.style.transform = `translate3d(-50%, ${yPx}px, 0) translateY(-50%)`;
        }
        if (bubbleRef.current) {
          bubbleRef.current.style.transition = transition;
          bubbleRef.current.style.transform = `translate3d(0, ${yPx}px, 0) translateY(-50%)`;
        }
        if (bubbleTextRef.current) {
          const displayAyah =
            typeof labelAyah === 'number' && Number.isFinite(labelAyah)
              ? Math.min(Math.max(1, labelAyah), safeTotal)
              : Math.round(1 + ratio * (safeTotal - 1));
          bubbleTextRef.current.textContent = `${surahNumber}:${displayAyah}`;
        }
      },
      [safeTotal, surahNumber]
    );

    useImperativeHandle(
      ref,
      () => ({
        setProgress: (ratio: number, labelAyah?: number) => {
          if (draggingRef.current) return;
          applyVisualRatio(ratio, labelAyah, false);
        },
      }),
      [applyVisualRatio]
    );

    // Measure track height cleanly on mount & resize (never inside scroll/move handlers)
    useEffect(() => {
      const el = trackRef.current;
      if (!el) return;
      const updateHeight = () => {
        trackHeightRef.current = el.clientHeight;
        applyVisualRatio(continuous ? currentRatioRef.current : discreteRatio, clampedAyah, false);
      };
      updateHeight();
      if (typeof ResizeObserver === 'undefined') {
        window.addEventListener('resize', updateHeight, { passive: true });
        return () => window.removeEventListener('resize', updateHeight);
      }
      const ro = new ResizeObserver(updateHeight);
      ro.observe(el);
      return () => ro.disconnect();
    }, [applyVisualRatio, continuous, discreteRatio, clampedAyah]);

    // Sync discrete mode (Learn card view) and label updates when not dragging
    useEffect(() => {
      if (draggingRef.current) return;
      lastEmittedAyahRef.current = clampedAyah;
      if (!continuous) {
        applyVisualRatio(discreteRatio, clampedAyah, true);
      } else if (bubbleTextRef.current) {
        bubbleTextRef.current.textContent = `${surahNumber}:${clampedAyah}`;
      }
    }, [continuous, discreteRatio, clampedAyah, surahNumber, applyVisualRatio]);

    const ratioFromClientY = useCallback((clientY: number) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.height <= 0) return currentRatioRef.current;
      trackHeightRef.current = rect.height;
      return clamp01((clientY - rect.top) / rect.height);
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingRef.current = true;
      setDragging(true);
      onScrubStateChange?.(true);

      const ratio = ratioFromClientY(e.clientY);
      const target = Math.round(1 + ratio * (safeTotal - 1));
      applyVisualRatio(ratio, target, false);
      lastEmittedAyahRef.current = target;
      onChangeAyah(target);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      const ratio = ratioFromClientY(e.clientY);
      const target = Math.round(1 + ratio * (safeTotal - 1));
      // Visual thumb tracks cursor 1:1 immediately with zero rubber-banding
      applyVisualRatio(ratio, target, false);
      if (target !== lastEmittedAyahRef.current) {
        lastEmittedAyahRef.current = target;
        onChangeAyah(target);
      }
    };

    const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
      draggingRef.current = false;
      setDragging(false);
      onScrubStateChange?.(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (clampedAyah < safeTotal) onChangeAyah(clampedAyah + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        if (clampedAyah > 1) onChangeAyah(clampedAyah - 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        onChangeAyah(1);
      } else if (e.key === 'End') {
        e.preventDefault();
        onChangeAyah(safeTotal);
      }
    };

    if (safeTotal <= 1 || typeof document === 'undefined') return null;

    const showBubble = dragging || hovering;

    return createPortal(
      <div
        className={`fixed left-1 sm:left-3.5 top-1/2 -translate-y-1/2 flex items-center select-none touch-none ${
          insideModal ? 'z-[50]' : 'z-30'
        }`}
        aria-label="Vertical ayah scrubber"
      >
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-valuemin={1}
          aria-valuemax={safeTotal}
          aria-valuenow={clampedAyah}
          aria-valuetext={`Ayah ${clampedAyah} of ${safeTotal}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => {
            setHovering(false);
          }}
          onKeyDown={handleKeyDown}
          className="relative w-8 h-48 sm:h-64 flex items-center justify-center cursor-ns-resize rounded-full focus-visible:outline-2"
        >
          {/* Hairline vertical track */}
          <div
            className="relative w-[3px] h-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--border-hairline)' }}
          >
            <div
              ref={fillRef}
              className="w-full h-full rounded-full origin-top will-change-transform"
              style={{
                backgroundColor: 'var(--accent)',
                transform: `scaleY(${continuous ? currentRatioRef.current : discreteRatio})`,
              }}
            />
          </div>

          {/* Thumb handle (pure GPU transform) */}
          <div
            ref={thumbRef}
            className="pointer-events-none absolute left-1/2 top-0 rounded-full border-2 shadow-sm will-change-transform"
            style={{
              width: dragging ? '16px' : '12px',
              height: dragging ? '16px' : '12px',
              backgroundColor: 'var(--accent)',
              borderColor: 'var(--bg-elevated)',
              transform: 'translate3d(-50%, 0, 0) translateY(-50%)',
            }}
          />

          {/* Floating surah:ayah pill bubble while dragging/hovering */}
          <div
            ref={bubbleRef}
            className={`pointer-events-none absolute left-9 top-0 px-2.5 py-1 rounded-full border shadow-md text-[11px] font-semibold tabular-nums whitespace-nowrap will-change-transform ${
              showBubble ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--accent)',
              transform: 'translate3d(0, 0, 0) translateY(-50%)',
            }}
            aria-hidden={!showBubble}
          >
            <span ref={bubbleTextRef}>
              {surahNumber}:{clampedAyah}
            </span>
          </div>
        </div>
      </div>,
      document.body
    );
  }
);

VerticalAyahScrubber.displayName = 'VerticalAyahScrubber';
