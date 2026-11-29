import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  FlaskConical,
  Pause,
  Play,
} from 'lucide-react';
import { GALLERY_CATEGORIES } from '../../data/galleryCategories';
import { GalleryArtwork3D } from './GalleryArtwork3D';

const AUTOPLAY_INTERVAL_MS = 5000;

export function OpportunityGallery3D() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [cycleKey, setCycleKey] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [progress, setProgress] = useState(0);

  const reduced = useReducedMotion() ?? false;
  const elapsedRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);

  const total = GALLERY_CATEGORIES.length;
  const activeSlide = GALLERY_CATEGORIES[activeIndex];

  const isAutoplayBlocked =
    reduced || isHovered || isFocusWithin || isUserPaused || isTabHidden;

  // Pause cleanly when browser tab becomes inactive
  useEffect(() => {
    const onVisibilityChange = () => {
      const hidden = document.hidden;
      setIsTabHidden(hidden);
      if (!hidden) {
        lastTickRef.current = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Reset full 5-second interval whenever user manually selects a slide
  const selectSlide = useCallback(
    (nextIdx: number, dir: 1 | -1) => {
      setDirection(dir);
      setActiveIndex(((nextIdx % total) + total) % total);
      elapsedRef.current = 0;
      lastTickRef.current = performance.now();
      setProgress(0);
      setCycleKey((k) => k + 1);
    },
    [total]
  );

  const handleNext = useCallback(() => {
    selectSlide(activeIndex + 1, 1);
  }, [activeIndex, selectSlide]);

  const handlePrev = useCallback(() => {
    selectSlide(activeIndex - 1, -1);
  }, [activeIndex, selectSlide]);

  // Smooth RAF-driven 5s autoplay timer with pause/resume support
  useEffect(() => {
    if (isAutoplayBlocked) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      if (lastTickRef.current !== null) {
        elapsedRef.current += now - lastTickRef.current;
      }
      lastTickRef.current = now;

      const pct = Math.min(100, (elapsedRef.current / AUTOPLAY_INTERVAL_MS) * 100);
      setProgress(pct);

      if (elapsedRef.current >= AUTOPLAY_INTERVAL_MS) {
        elapsedRef.current = 0;
        setProgress(0);
        setDirection(1);
        setActiveIndex((prev) => (prev + 1) % total);
        setCycleKey((k) => k + 1);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isAutoplayBlocked, total, cycleKey]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x < -55) {
      handleNext();
    } else if (info.offset.x > 55) {
      handlePrev();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    }
  };

  return (
    <section
      id="categories"
      aria-labelledby="gallery-heading"
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocusWithin(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusWithin(false);
        }
      }}
      tabIndex={0}
      className="scroll-mt-20 border-b border-op-border bg-op-bg py-20 focus:outline-none sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-op-primary">
              Interactive 3D Opportunity Gallery
            </span>
            <h2
              id="gallery-heading"
              className="mt-3 text-3xl font-bold tracking-tight text-op-text sm:text-4xl lg:text-[2.75rem]"
            >
              Explore a world of opportunities.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-op-muted sm:text-base">
              Swipe, drag, or use arrow keys to explore each category environment
              and jump straight into filtered demo listings.
            </p>
          </div>

          {/* Progress counter, autoplay status & prev/next controls */}
          <div className="flex shrink-0 flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {!reduced ? (
              <button
                type="button"
                onClick={() => setIsUserPaused((p) => !p)}
                aria-label={isUserPaused ? 'Resume slideshow' : 'Pause slideshow'}
                aria-pressed={isUserPaused}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-op-border bg-op-surface px-3 text-xs font-medium text-op-muted transition-colors hover:border-op-primary/45 hover:text-op-text"
              >
                {isUserPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5 text-op-primary" aria-hidden="true" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5 text-op-secondary" aria-hidden="true" />
                    <span>{isHovered || isFocusWithin ? 'Paused' : 'Auto · 5s'}</span>
                  </>
                )}
              </button>
            ) : (
              <span className="rounded-xl border border-op-border bg-op-surface px-2.5 py-1.5 text-[11px] font-medium text-op-muted">
                Manual mode
              </span>
            )}

            <span
              className="whitespace-nowrap shrink-0 font-mono text-xs font-semibold text-op-muted"
              aria-live="polite"
            >
              {String(activeIndex + 1).padStart(2, '0')} /{' '}
              {String(total).padStart(2, '0')}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous category"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-op-border bg-op-surface text-op-text transition-colors hover:border-op-primary/55 hover:bg-op-elevated"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next category"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-op-border bg-op-surface text-op-text transition-colors hover:border-op-primary/55 hover:bg-op-elevated"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Full-width Immersive Gallery Stage */}
        <div className="mt-10 overflow-hidden rounded-[2rem] border border-op-border bg-op-surface shadow-lg">
          {/* 5-second Autoplay Progress Strip */}
          <div className="h-1 w-full bg-op-elevated" aria-hidden="true">
            <div
              className="h-full transition-[width] duration-75 ease-linear"
              style={{
                width: reduced ? '100%' : `${progress}%`,
                background: `linear-gradient(90deg, ${activeSlide.primaryColor}, ${activeSlide.secondaryColor})`,
              }}
            />
          </div>

          <div className="relative overflow-hidden">
            {/* Animated Category Background Stage */}
            <motion.div
              key={`bg-${activeSlide.id}`}
              aria-hidden="true"
              initial={{ opacity: 0.35 }}
              animate={{ opacity: 1 }}
              transition={{ duration: reduced ? 0 : 0.5 }}
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 75% 45%, ${activeSlide.primaryColor}26, transparent 55%), radial-gradient(circle at 25% 75%, ${activeSlide.secondaryColor}1E, transparent 52%)`,
              }}
            />

            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={activeSlide.id}
                custom={direction}
                drag={reduced ? false : 'x'}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                onDragEnd={handleDragEnd}
                initial={
                  reduced
                    ? { opacity: 1 }
                    : { opacity: 0, x: direction > 0 ? 44 : -44, scale: 0.99 }
                }
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: direction > 0 ? -44 : 44, scale: 0.99 }
                }
                transition={{ duration: reduced ? 0.1 : 0.38, ease: 'easeOut' }}
                className="relative grid cursor-grab items-center gap-8 p-6 active:cursor-grabbing sm:p-10 lg:grid-cols-12 lg:gap-10"
              >
                {/* Left Content */}
                <div className="lg:col-span-6">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold"
                      style={{
                        borderColor: `${activeSlide.primaryColor}55`,
                        backgroundColor: `${activeSlide.primaryColor}1A`,
                        color: 'var(--op-text)',
                      }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: activeSlide.primaryColor }}
                      />
                      {activeSlide.title}
                    </span>

                    <span className="inline-flex items-center gap-1 rounded-full border border-op-warning/30 bg-op-warning/10 px-2.5 py-1 text-[11px] font-medium text-op-warning">
                      <FlaskConical className="h-3 w-3" aria-hidden="true" />
                      Demo category
                    </span>
                  </div>

                  <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-op-muted">
                    {activeSlide.eyebrow}
                  </p>

                  <h3 className="mt-2 text-3xl font-bold tracking-tight text-op-text sm:text-4xl">
                    {activeSlide.title}
                  </h3>

                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-op-muted sm:text-base">
                    {activeSlide.description}
                  </p>

                  <div className="mt-6 rounded-2xl border border-op-border bg-op-elevated/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-op-muted">
                        Eligible stages:{' '}
                        <strong className="text-op-text">
                          {activeSlide.audience}
                        </strong>
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-op-text">
                      Sample listing: {activeSlide.sampleTitle}
                    </p>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <Link
                      to={`/discover?category=${encodeURIComponent(activeSlide.categoryFilter)}`}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-op-primary px-5 text-sm font-semibold text-op-primary-fg shadow-md transition-transform hover:-translate-y-0.5"
                    >
                      <Compass className="h-4 w-4" aria-hidden="true" />
                      <span>Explore {activeSlide.title}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>

                    <span className="text-xs text-op-muted">
                      Drag or swipe to switch
                    </span>
                  </div>
                </div>

                {/* Right 3D Floating Artwork Stage */}
                <div className="lg:col-span-6">
                  <motion.div
                    initial={reduced ? undefined : { rotateY: direction > 0 ? 6 : -6, scale: 0.96 }}
                    animate={{ rotateY: 0, scale: 1 }}
                    transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
                    className="relative overflow-hidden rounded-3xl border border-white/12 p-4 shadow-inner sm:p-6"
                    style={{ backgroundColor: activeSlide.stageTint }}
                  >
                    <GalleryArtwork3D slide={activeSlide} />
                  </motion.div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Progress Indicator Bar + Direct Category Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-op-border bg-op-elevated/45 px-5 py-4 sm:px-8">
            <div
              role="tablist"
              aria-label="Gallery category slides"
              className="flex flex-wrap gap-2"
            >
              {GALLERY_CATEGORIES.map((slide, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() =>
                      selectSlide(idx, idx >= activeIndex ? 1 : -1)
                    }
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                      isActive
                        ? 'border-op-primary bg-op-primary text-op-primary-fg shadow-xs'
                        : 'border-op-border bg-op-surface text-op-muted hover:text-op-text'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: slide.primaryColor }}
                      aria-hidden="true"
                    />
                    <span>{slide.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
              {GALLERY_CATEGORIES.map((slide, idx) => (
                <span
                  key={slide.id}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeIndex
                      ? 'w-7 bg-op-primary'
                      : 'w-2 bg-op-border'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
