import { useEffect, useState, type AnimationEvent, type CSSProperties } from 'react';
import { siteName } from '../../config/site';
import { useI18n } from '../../i18n/I18nContext';
import { INTRO_MS, markIntroSeen } from '../../utils/intro';

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

/**
 * Abertura da home: selo da marca, anel desenhado, nome e traço, depois some.
 * Qualquer toque, clique, rolagem ou tecla pula a abertura.
 */
export function IntroSplash({ onDone }: { onDone: () => void }) {
  const [skipping, setSkipping] = useState(false);
  const { m } = useI18n();

  useEffect(() => {
    markIntroSeen();

    const skip = () => setSkipping(true);
    const events = ['keydown', 'wheel', 'touchstart'] as const;
    events.forEach((event) => window.addEventListener(event, skip, { passive: true, once: true }));
    const fallback = window.setTimeout(onDone, INTRO_MS + 800);
    return () => {
      events.forEach((event) => window.removeEventListener(event, skip));
      window.clearTimeout(fallback);
    };
  }, [onDone]);

  const handleEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onDone();
  };

  return (
    <div
      aria-hidden="true"
      onPointerDown={() => setSkipping(true)}
      onAnimationEnd={handleEnd}
      className={`intro-cover fixed inset-0 z-[100] flex cursor-pointer items-center justify-center bg-cocoa text-surface ${
        skipping ? 'is-skipping' : ''
      }`}
    >
      {/* Moldura fina de catálogo impresso */}
      <div className="pointer-events-none absolute inset-4 rounded-xl border border-cocoa-line/80 sm:inset-8" />

      <div className="flex flex-col items-center px-6 text-center">
        <div className="relative h-36 w-36 sm:h-44 sm:w-44">
          <svg viewBox="0 0 100 100" className="intro-ring absolute inset-0 h-full w-full -rotate-90">
            <circle cx="50" cy="50" r="48" pathLength={1} style={delay(150)} />
          </svg>
          <img
            src="/logo.webp"
            alt=""
            className="intro-seal absolute inset-[9%] h-[82%] w-[82%] rounded-full object-contain"
            style={delay(0)}
          />
        </div>

        <p
          className="intro-step mt-7 font-serif text-3xl font-semibold uppercase tracking-[0.16em] text-surface sm:text-4xl"
          style={delay(350)}
        >
          {siteName}
        </p>
        <span className="intro-line mt-4 block h-px w-24 bg-primary-soft sm:w-32" style={delay(750)} />
        <p
          className="intro-step mt-4 font-mono text-[11px] font-medium uppercase tracking-[0.28em] text-primary-soft"
          style={delay(900)}
        >
          {m.intro.tagline}
        </p>
      </div>
    </div>
  );
}
