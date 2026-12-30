import { useEffect, useState } from 'react';
import { ArrowRight, Gem, Trophy } from 'lucide-react';

interface IntroOverlayProps {
  totalLevels: number;
  onFinish: () => void;
}

interface IntroScene {
  kicker: string;
  title: string;
  body: string;
  bg: string;
  durationMs: number;
}

const SCENES: IntroScene[] = [
  {
    kicker: '1 · Perspektive',
    title: 'Drehe die Welt',
    body: 'Bewege die Architektur mit Finger oder Maus, bis ferne Kanten aufeinanderliegen und begehbar werden.',
    bg: 'linear-gradient(160deg, #1b283b 0%, #375772 52%, #e0c3a3 100%)',
    durationMs: 3600,
  },
  {
    kicker: '2 · Die Juwelen',
    title: 'Sammle alle Lichter',
    body: 'Erkunde weite Terrassen, Wände und Schattenwelten – jedes Juwel nährt das schlafende Tor.',
    bg: 'linear-gradient(160deg, #162e3c 0%, #26606b 54%, #bfe0d4 100%)',
    durationMs: 3400,
  },
  {
    kicker: '3 · Das Portal',
    title: 'Öffne den Durchgang',
    body: 'Sobald alle Juwelen einer Welt gesammelt sind, erwacht das Portal und führt dich tiefer hinauf.',
    bg: 'linear-gradient(160deg, #2b2142 0%, #644b8a 52%, #e8c7a3 100%)',
    durationMs: 3400,
  },
  {
    kicker: '4 · Das Geheimnis',
    title: 'Finde alle 20 Trophäen',
    body: 'Hinter geheimen Winkeln, Rückwänden und Decken verbergen sich 20 goldene Pokale. Entdeckst du alle?',
    bg: 'linear-gradient(160deg, #191a2e 0%, #4d3e32 52%, #d9ae62 100%)',
    durationMs: 4400,
  },
];

export function IntroOverlay({ totalLevels, onFinish }: IntroOverlayProps) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const scene = SCENES[sceneIdx];
  const isLast = sceneIdx === SCENES.length - 1;

  useEffect(() => {
    if (paused || isLast) return;
    const t = window.setTimeout(() => {
      setSceneIdx((i) => Math.min(SCENES.length - 1, i + 1));
    }, scene.durationMs);
    return () => window.clearTimeout(t);
  }, [sceneIdx, paused, isLast, scene.durationMs]);

  const handleNext = () => {
    if (isLast) {
      onFinish();
    } else {
      setSceneIdx((i) => i + 1);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between p-6 sm:p-10 text-[#fcf8f2] overflow-hidden select-none transition-all duration-700"
      style={{ background: scene.bg }}
      onClick={() => setPaused(true)}
    >
      {/* Subtle architectural concentric background halo */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 w-[320px] h-[320px] sm:w-[460px] sm:h-[460px] rounded-full border border-white/12 animate-serene-halo"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 w-[500px] h-[500px] sm:w-[680px] sm:h-[680px] rounded-full border border-white/6 animate-serene-halo"
        style={{ animationDelay: '-2.6s' }}
        aria-hidden="true"
      />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="font-display text-2xl sm:text-3xl tracking-tight text-[#fcf8f2]/95">
          Winkelpfad
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onFinish();
          }}
          className="px-4 py-2 rounded-full border border-white/25 text-xs font-medium text-[#fcf8f2]/90 hover:bg-white/12 transition-colors cursor-pointer whitespace-nowrap"
        >
          Überspringen
        </button>
      </div>

      {/* Center Animated Film Stage */}
      <div
        key={sceneIdx}
        className="relative z-10 flex flex-col items-center text-center animate-fade-up my-auto py-4"
      >
        <div className="w-[260px] h-[190px] sm:w-[320px] sm:h-[220px] flex items-center justify-center mb-6 sm:mb-8 relative">
          {sceneIdx === 0 && (
            <svg viewBox="0 0 280 180" className="w-full h-full overflow-visible" aria-hidden="true">
              {/* Left lower floating block */}
              <g>
                <polygon points="48,118 88,98 128,118 88,138" fill="#f7efe4" />
                <polygon points="48,118 88,138 88,168 48,148" fill="#d7c2a7" />
                <polygon points="88,138 128,118 128,148 88,168" fill="#b89f82" />
              </g>
              {/* Right block sliding into optical kiss */}
              <g className="animate-intro-slide">
                <polygon points="128,78 168,58 208,78 168,98" fill="#f7efe4" />
                <polygon points="128,78 168,98 168,146 128,126" fill="#5e87ad" />
                <polygon points="168,98 208,78 208,126 168,146" fill="#3a5e82" />
              </g>
              {/* Golden optical kiss seam */}
              <g className="animate-intro-seam" style={{ transformOrigin: '128px 98px' }}>
                <line x1="108" y1="88" x2="148" y2="108" stroke="#ffe17d" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="128" cy="98" r="9" fill="#ffe17d" opacity="0.35" />
              </g>
              {/* Cloaked traveler crossing the impossible seam */}
              <g className="animate-intro-walk">
                <g transform="translate(82, 108)">
                  <ellipse cx="0" cy="10" rx="8" ry="3.5" fill="#1a1715" opacity="0.28" />
                  <path d="M-7,10 L-4,-8 L4,-8 L7,10 Z" fill="#fcf9f2" />
                  <path d="M-4,-8 L0,-20 L4,-8 Z" fill="#d49d4a" />
                  <circle cx="0" cy="-12" r="3.4" fill="#2a2422" />
                </g>
              </g>
            </svg>
          )}

          {sceneIdx === 1 && (
            <div className="relative flex items-center justify-center gap-8 sm:gap-10">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex flex-col items-center gap-4">
                  <div
                    className={`w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center ${
                      i === 0 ? 'animate-intro-gem-1' : i === 1 ? 'animate-intro-gem-2' : 'animate-intro-gem-3'
                    }`}
                  >
                    <Gem className="w-10 h-10 sm:w-12 sm:h-12 text-[#7ef7e4] drop-shadow-[0_0_18px_rgba(91,232,216,0.75)]" />
                  </div>
                  <div className="w-12 h-3 rounded-full bg-white/18 border border-white/25" />
                </div>
              ))}
              <div className="absolute -bottom-3 text-xs tracking-widest uppercase text-[#9ff5e8] tabular-nums">
                Juwelen · Portal lädt
              </div>
            </div>
          )}

          {sceneIdx === 2 && (
            <div className="relative flex items-center justify-center">
              <div className="absolute w-32 h-32 rounded-full bg-[#ffd97a]/30 blur-xl animate-intro-door" />
              <svg viewBox="0 0 180 180" className="w-40 h-40 sm:w-44 sm:h-44 overflow-visible" aria-hidden="true">
                {/* Stone archway */}
                <path
                  d="M40,152 L40,78 A50,50 0 0,1 140,78 L140,152 Z"
                  fill="none"
                  stroke="#f4ebd9"
                  strokeWidth="12"
                />
                <path
                  d="M52,152 L52,82 A38,38 0 0,1 128,82 L128,152 Z"
                  fill="#ffe391"
                  className="animate-intro-door"
                  style={{ transformOrigin: '90px 104px' }}
                />
                <rect x="24" y="148" width="132" height="12" rx="4" fill="#d9c6a3" />
                {/* Little traveler silhouette inside portal light */}
                <g className="animate-intro-float">
                  <path d="M82,146 L86,122 L94,122 L98,146 Z" fill="#231f2e" />
                  <path d="M86,122 L90,108 L94,122 Z" fill="#231f2e" />
                  <circle cx="90" cy="117" r="4" fill="#fcf9f2" />
                </g>
              </svg>
            </div>
          )}

          {sceneIdx === 3 && (
            <div className="relative w-44 h-44 flex items-center justify-center">
              <div
                className="relative w-32 h-36 animate-intro-turn"
                style={{ transformStyle: 'preserve-3d' }}
              >
                {/* Front side: solid stone facade hiding the secret */}
                <div
                  className="absolute inset-0 rounded-2xl bg-[#3c3a4a] border border-white/18 shadow-2xl flex flex-col items-center justify-center gap-2"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <div className="w-10 h-16 rounded-t-full border border-white/25 bg-[#292736]" />
                  <span className="text-[11px] tracking-widest uppercase text-white/50">Rückseite</span>
                </div>
                {/* Back side: unveiled hidden golden Trophy! */}
                <div
                  className="absolute inset-0 rounded-2xl bg-[#2a2219] border border-[#f5c95b]/55 shadow-[0_0_36px_rgba(245,201,91,0.4)] flex flex-col items-center justify-center gap-2"
                  style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                >
                  <Trophy className="w-14 h-14 text-[#ffd966] fill-[#ffd966]/30 drop-shadow-[0_0_16px_rgba(255,217,102,0.55)] animate-intro-float" />
                  <span className="text-xs font-medium tracking-wide text-[#ffe8a3] tabular-nums">
                    20 / 20
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <p className="text-xs tracking-[0.18em] uppercase text-[#fcf8f2]/70 mb-2">
          {scene.kicker}
        </p>
        <h2
          className="font-display font-semibold leading-none tracking-tight"
          style={{ fontSize: 'clamp(2.4rem, 6vw, 4rem)' }}
        >
          {scene.title}
        </h2>
        <p className="mt-3 text-sm sm:text-base text-[#fcf8f2]/85 max-w-md leading-relaxed">
          {scene.body}
        </p>
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 flex items-center justify-between max-w-md w-full mx-auto gap-4">
        <div className="flex items-center gap-2">
          {SCENES.map((_, i) => (
            <button
              key={i}
              aria-label={`Szene ${i + 1}`}
              onClick={(e) => {
                e.stopPropagation();
                setSceneIdx(i);
                setPaused(false);
              }}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                i === sceneIdx ? 'w-7 bg-[#ffe18c]' : 'w-2 bg-white/30 hover:bg-white/55'
              }`}
            />
          ))}
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#fcf8f2] text-[#23201c] text-sm font-medium hover:bg-white active:scale-[0.98] transition-all cursor-pointer shadow-lg whitespace-nowrap shrink-0"
        >
          <span>{isLast ? `Zu den ${totalLevels} Welten` : 'Weiter'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
