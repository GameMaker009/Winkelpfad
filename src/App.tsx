import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Gem,
  Grid2x2,
  Home,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameCanvas } from './components/GameCanvas';
import { IntroOverlay } from './components/IntroOverlay';
import { SoundEngine } from './game/audio';
import { formatTime } from './game/engine';
import { LEVELS } from './game/levels';
import type { SceneCallbacks, WinkelpfadScene } from './game/scene';
import type { GameHudSnapshot, SavedProgress } from './game/types';

const STORAGE_KEY = 'winkelpfad_progress_v1';

interface CompleteSummary {
  levelIndex: number;
  chapter: number;
  title: string;
  easterEggFound: boolean;
  easterEggName: string;
  elapsedSeconds: number;
  moves: number;
  isFinal: boolean;
}

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedProgress;
      return {
        unlocked: typeof parsed.unlocked === 'number' ? parsed.unlocked : 0,
        levels: parsed.levels ?? {},
        muted: Boolean(parsed.muted),
        introSeen: Boolean(parsed.introSeen),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { unlocked: 0, levels: {}, muted: false, introSeen: false };
}

function saveProgress(progress: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

type ScreenMode = 'intro' | 'title' | 'playing' | 'chapters' | 'complete';

const VICTORY_MOTES = [
  { left: '12%', top: '24%', size: 5, delay: '0s', dur: '6.2s' },
  { left: '24%', top: '72%', size: 4, delay: '-1.4s', dur: '7.1s' },
  { left: '36%', top: '18%', size: 6, delay: '-2.8s', dur: '6.8s' },
  { left: '48%', top: '82%', size: 4, delay: '-0.9s', dur: '7.6s' },
  { left: '62%', top: '22%', size: 5, delay: '-3.5s', dur: '6.4s' },
  { left: '74%', top: '68%', size: 6, delay: '-1.8s', dur: '7.3s' },
  { left: '84%', top: '28%', size: 4, delay: '-4.1s', dur: '6.9s' },
  { left: '88%', top: '76%', size: 5, delay: '-2.2s', dur: '7.8s' },
  { left: '18%', top: '48%', size: 3, delay: '-3.1s', dur: '8.1s' },
  { left: '80%', top: '52%', size: 3, delay: '-0.6s', dur: '7.4s' },
];

export default function App() {
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [mode, setMode] = useState<ScreenMode>(() => (loadProgress().introSeen ? 'title' : 'intro'));
  const [prevMode, setPrevMode] = useState<ScreenMode>('title');
  const [hud, setHud] = useState<GameHudSnapshot | null>(null);
  const [completeData, setCompleteData] = useState<CompleteSummary | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  const soundRef = useRef<SoundEngine>(new SoundEngine(progress.muted));
  const sceneRef = useRef<WinkelpfadScene | null>(null);

  const handleLevelComplete = useCallback((data: CompleteSummary) => {
    setProgress((prev) => {
      const existing = prev.levels[data.levelIndex];
      const next: SavedProgress = {
        ...prev,
        unlocked: Math.max(prev.unlocked, Math.min(LEVELS.length - 1, data.levelIndex + 1)),
        levels: {
          ...prev.levels,
          [data.levelIndex]: {
            completed: true,
            easterEgg: Boolean(existing?.easterEgg || data.easterEggFound),
            bestTime:
              existing?.bestTime !== undefined
                ? Math.min(existing.bestTime, data.elapsedSeconds)
                : data.elapsedSeconds,
          },
        },
      };
      saveProgress(next);
      return next;
    });
    setCompleteData(data);
    setMode('complete');
  }, []);

  const callbacksRef = useRef<SceneCallbacks>({
    onHudUpdate: (snap) => setHud(snap),
    onLevelComplete: handleLevelComplete,
    onWebGLContextLost: () => setContextLost(true),
    onWebGLContextRestored: () => setContextLost(false),
  });
  callbacksRef.current.onLevelComplete = handleLevelComplete;

  useEffect(() => {
    return () => {
      soundRef.current.dispose();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((o) => !o);
      } else if (e.key === 'r' || e.key === 'R') {
        if (mode === 'playing') sceneRef.current?.resetLevel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode]);

  const startChapter = (index: number) => {
    soundRef.current.unlock();
    setCompleteData(null);
    setMode('playing');
    sceneRef.current?.loadLevel(index, false);
  };

  const handleToggleMute = () => {
    soundRef.current.unlock();
    const muted = soundRef.current.toggleMute();
    setProgress((prev) => {
      const next = { ...prev, muted };
      saveProgress(next);
      return next;
    });
  };

  const handleReturnHome = () => {
    setMode('title');
    sceneRef.current?.setMenuPreview(true);
  };

  const handleFinishIntro = () => {
    soundRef.current.unlock();
    setProgress((prev) => {
      if (prev.introSeen) return prev;
      const next: SavedProgress = { ...prev, introSeen: true };
      saveProgress(next);
      return next;
    });
    setMode('title');
  };

  const totalCompleted = Object.values(progress.levels).filter((l) => l.completed).length;
  const totalEggs = Object.values(progress.levels).filter((l) => l.easterEgg).length;
  const activeLevel = LEVELS[hud?.levelIndex ?? 0];
  const isDarkWorld =
    Boolean(activeLevel?.palette.isDark) || hud?.activeDimension === 'alt';

  const surfaceCls = isDarkWorld
    ? 'bg-[#171b2e]/92 text-[#f4f1ea] border border-white/12'
    : 'bg-[#fcf8f2]/92 text-[#23201c] border border-[#23201c]/10';
  const mutedTextCls = isDarkWorld ? 'text-[#c9c6d6]' : 'text-[#5c534a]';
  const btnGhostCls = isDarkWorld
    ? 'hover:bg-white/10 active:bg-white/18 text-[#f4f1ea]'
    : 'hover:bg-[#23201c]/6 active:bg-[#23201c]/12 text-[#23201c]';

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Full-viewport 3D WebGL World */}
      <GameCanvas soundRef={soundRef} sceneRef={sceneRef} callbacksRef={callbacksRef} />

      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#1b1f2e] text-[#f4f1ea] p-6 text-center">
          <div>
            <p className="font-display text-3xl mb-2">Grafikansicht unterbrochen</p>
            <p className="text-sm text-[#c9c6d6] mb-5">
              Die 3D-Ansicht wird wiederhergestellt. Lade die Seite neu, falls sie stehen bleibt.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-lg bg-[#e6c47a] text-[#1b1f2e] text-sm font-medium"
            >
              Neu laden
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          ANIMATED INTRO — Shown on initial launch or replayable from title
          ===================================================================== */}
      {mode === 'intro' && (
        <IntroOverlay totalLevels={LEVELS.length} onFinish={handleFinishIntro} />
      )}

      {/* =====================================================================
          TITLE OVERLAY — Floats cleanly over the live orbiting 3D monument
          ===================================================================== */}
      {mode === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
          <div className="flex items-start justify-between gap-4">
            <div className="pointer-events-auto">
              <h1
                className="font-display font-semibold tracking-tight leading-none text-[#1e1b18]"
                style={{ fontSize: 'clamp(3rem, 7vw, 5.25rem)', textShadow: '0 2px 18px rgba(255,248,238,0.65)' }}
              >
                Winkelpfad
              </h1>
              <p
                className="mt-2 text-sm sm:text-base text-[#3b342e] max-w-sm"
                style={{ textShadow: '0 1px 10px rgba(255,248,238,0.75)' }}
              >
                Zwanzig weitläufige Architekturrätsel voller Illusionen, Teleporter und gut versteckter Trophäen.
              </p>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                onClick={() => {
                  soundRef.current.unlock();
                  setMode('intro');
                }}
                aria-label="Einführung ansehen"
                title="Einführung"
                className="flex items-center justify-center w-11 h-11 rounded-full bg-[#fcf8f2]/90 text-[#23201c] border border-[#23201c]/12 hover:bg-[#fcf8f2] transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 ml-0.5" />
              </button>
              <button
                onClick={handleToggleMute}
                aria-label={progress.muted ? 'Ton einschalten' : 'Ton ausschalten'}
                className="flex items-center justify-center w-11 h-11 rounded-full bg-[#fcf8f2]/90 text-[#23201c] border border-[#23201c]/12 hover:bg-[#fcf8f2] transition-colors cursor-pointer"
              >
                {progress.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="pointer-events-auto flex items-center gap-3">
              <button
                onClick={() => startChapter(totalCompleted >= LEVELS.length ? 0 : Math.min(LEVELS.length - 1, totalCompleted))}
                className="px-8 py-3.5 rounded-xl bg-[#23201c] text-[#fcf8f2] text-sm font-medium tracking-wide hover:bg-[#38332c] active:scale-[0.98] transition-all cursor-pointer shadow-lg whitespace-nowrap shrink-0"
              >
                {totalCompleted > 0 && totalCompleted < LEVELS.length ? 'Weiter spielen' : 'Spielen'}
              </button>
              <button
                onClick={() => {
                  soundRef.current.unlock();
                  setPrevMode('title');
                  setMode('chapters');
                }}
                className="px-6 py-3.5 rounded-xl bg-[#fcf8f2]/92 text-[#23201c] border border-[#23201c]/14 text-sm font-medium hover:bg-[#fcf8f2] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2"
              >
                <Grid2x2 className="w-4 h-4" />
                Kapitel
              </button>
            </div>

            {totalCompleted > 0 && (
              <div className="text-xs text-[#3b342e] flex items-center gap-2 tabular-nums">
                <span>{totalCompleted} / {LEVELS.length} gelöst</span>
                <span aria-hidden="true">·</span>
                <span>{totalEggs} / {LEVELS.length} Trophäen</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          IN-GAME TOP HUD — Minimal, single-line, unboxed metadata
          ===================================================================== */}
      {mode === 'playing' && hud && (
        <header className="pointer-events-none fixed top-0 inset-x-0 z-20 flex items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
          <div className={`pointer-events-auto rounded-xl px-4 py-2.5 shadow-sm ${surfaceCls}`}>
            <div className={`flex items-center gap-2 text-xs ${mutedTextCls} tabular-nums`}>
              <span>Kapitel {hud.chapter}</span>
              {hud.hasDimensions && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{hud.activeDimension === 'alt' ? 'Anderswelt' : 'Lichtwelt'}</span>
                </>
              )}
              {hud.hasShadowTwin && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Zwilling</span>
                </>
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold leading-tight tracking-tight">
              {hud.title}
            </h2>
          </div>

          <div className={`pointer-events-auto flex items-center gap-3 rounded-xl px-3.5 py-2 shadow-sm ${surfaceCls}`}>
            <div className="flex items-center gap-1.5 text-sm font-medium tabular-nums" title="Gesammelte Juwelen">
              <Gem className={`w-4 h-4 ${hud.portalOpen ? 'text-[#26b59f]' : 'text-[#c9953c]'}`} />
              <span>
                {hud.jewelsCollected}/{hud.jewelsTotal}
              </span>
            </div>
            <span className={`text-xs ${mutedTextCls}`} aria-hidden="true">·</span>
            <div
              className="flex items-center"
              title={hud.easterEggFound ? `Trophäe gefunden: ${hud.easterEggName}` : 'Verborgene Trophäe'}
            >
              <Trophy
                className={`w-4 h-4 ${
                  hud.easterEggFound
                    ? 'text-[#e5b02c] fill-[#e5b02c]/30'
                    : mutedTextCls
                }`}
              />
            </div>
            <span className={`text-xs ${mutedTextCls}`} aria-hidden="true">·</span>
            <button
              onClick={() => {
                setPrevMode('playing');
                setMode('chapters');
              }}
              aria-label="Kapitel wählen"
              className={`flex items-center justify-center w-9 h-9 rounded-lg transition-colors cursor-pointer ${btnGhostCls}`}
            >
              <Grid2x2 className="w-4 h-4" />
            </button>
          </div>
        </header>
      )}

      {/* Subtle Whisper Notification (Easter Egg / Illusion Lock / Portal Open) */}
      {mode === 'playing' && hud?.whisper && (
        <div
          key={hud.whisper.id}
          className={`pointer-events-none fixed top-24 sm:top-20 left-1/2 z-30 animate-whisper rounded-xl px-4 py-2 text-xs sm:text-sm font-medium shadow-md whitespace-nowrap max-w-[90vw] truncate ${surfaceCls}`}
        >
          {hud.whisper.text}
        </div>
      )}

      {/* =====================================================================
          COLLAPSIBLE BOTTOM CONTROL DOCK — Zero viewport occlusion
          ===================================================================== */}
      {mode === 'playing' && hud && (
        <div className="fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
          <button
            onClick={() => setDockOpen((o) => !o)}
            aria-label={dockOpen ? 'Steuerung ausblenden' : 'Steuerung einblenden'}
            className={`flex items-center gap-1 px-3 py-1 rounded-t-lg text-[11px] font-medium cursor-pointer transition-colors ${surfaceCls} border-b-0`}
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Ausblenden' : 'Werkzeuge'}</span>
          </button>

          {dockOpen && (
            <div className={`flex items-center gap-1 sm:gap-1.5 rounded-2xl px-2 py-1.5 shadow-lg ${surfaceCls}`}>
              <button
                onClick={handleReturnHome}
                aria-label="Startseite"
                className={`flex items-center justify-center w-10 h-10 rounded-xl transition-colors cursor-pointer shrink-0 ${btnGhostCls}`}
              >
                <Home className="w-4 h-4" />
              </button>

              <button
                onClick={() => sceneRef.current?.resetLevel()}
                aria-label="Kapitel neu starten"
                title="Neu starten"
                className={`flex items-center justify-center w-10 h-10 rounded-xl transition-colors cursor-pointer shrink-0 ${btnGhostCls}`}
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <div className={`w-px h-5 ${isDarkWorld ? 'bg-white/15' : 'bg-[#23201c]/12'}`} />

              <button
                onClick={() => sceneRef.current?.showIllusionHint()}
                aria-label="Winkel ausrichten / Tipp"
                className={`flex items-center gap-1.5 px-3.5 h-10 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${btnGhostCls}`}
              >
                <Compass className="w-4 h-4" />
                <span>Tipp</span>
              </button>

              <div className={`w-px h-5 ${isDarkWorld ? 'bg-white/15' : 'bg-[#23201c]/12'}`} />

              <button
                onClick={handleToggleMute}
                aria-label={progress.muted ? 'Ton einschalten' : 'Ton ausschalten'}
                className={`flex items-center justify-center w-10 h-10 rounded-xl transition-colors cursor-pointer shrink-0 ${btnGhostCls}`}
              >
                {progress.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          FULL-SCREEN LEVEL COMPLETE & GRAND VICTORY SCREEN (Chapter 20)
          ===================================================================== */}
      {mode === 'complete' && completeData && (() => {
        if (completeData.isFinal) {
          const allTrophiesFound = totalEggs >= LEVELS.length;
          const missingTrophies = Math.max(0, LEVELS.length - totalEggs);
          return (
            <div
              className="fixed inset-0 z-40 flex flex-col items-center justify-center p-6 text-center text-[#fcf8f2] overflow-hidden"
              style={{
                background:
                  'radial-gradient(circle at 50% 38%, #47366b 0%, #1c1836 48%, #0d0b1a 100%)',
              }}
            >
              {/* Floating golden victory motes */}
              {VICTORY_MOTES.map((m, idx) => (
                <div
                  key={idx}
                  aria-hidden="true"
                  className="pointer-events-none absolute rounded-full bg-[#ffe394] animate-victory-mote"
                  style={{
                    left: m.left,
                    top: m.top,
                    width: m.size,
                    height: m.size,
                    boxShadow: '0 0 14px rgba(255, 224, 130, 0.85)',
                    animationDelay: m.delay,
                    animationDuration: m.dur,
                  }}
                />
              ))}

              {/* Concentric golden light rings */}
              <div
                className="pointer-events-none absolute top-1/2 left-1/2 w-[280px] h-[280px] sm:w-[380px] sm:h-[380px] rounded-full border border-[#ffe18c]/24 animate-serene-halo"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute top-1/2 left-1/2 w-[440px] h-[440px] sm:w-[600px] sm:h-[600px] rounded-full border border-[#ffe18c]/14 animate-serene-halo"
                style={{ animationDelay: '-2.2s' }}
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute top-1/2 left-1/2 w-[640px] h-[640px] sm:w-[820px] sm:h-[820px] rounded-full border border-white/8 animate-serene-halo"
                style={{ animationDelay: '-4.4s' }}
                aria-hidden="true"
              />

              <div className="relative z-10 animate-fade-up flex flex-col items-center max-w-lg w-full">
                <div className="relative mb-6">
                  <div
                    className="absolute inset-0 rounded-full bg-[#ffd966]/25 blur-xl"
                    aria-hidden="true"
                  />
                  <div className="relative w-20 h-20 rounded-full border border-[#ffe082]/55 bg-[#2a2142]/85 flex items-center justify-center shadow-[0_0_40px_rgba(255,217,102,0.35)]">
                    <Trophy className="w-10 h-10 text-[#ffe082] fill-[#ffe082]/25 animate-intro-float" />
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs tracking-[0.2em] uppercase text-[#ffe396]/85 mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Sieg · Finale vollendet</span>
                  <Sparkles className="w-3.5 h-3.5" />
                </div>

                <h2
                  className="font-display font-semibold tracking-tight leading-none text-[#fff9ec]"
                  style={{ fontSize: 'clamp(2.8rem, 7vw, 4.8rem)' }}
                >
                  Alle 20 Welten gemeistert
                </h2>

                <p className="mt-3 text-base sm:text-lg text-[#e8dfc8]/90 font-display italic">
                  {completeData.title}
                </p>

                <div className="mt-8 w-full max-w-md rounded-2xl border border-[#ffe082]/25 bg-white/6 px-6 py-4 flex items-center justify-around gap-4 text-sm tabular-nums">
                  <div>
                    <div className="text-[11px] text-[#fcf8f2]/60">Kapitel</div>
                    <div className="font-semibold text-base mt-0.5 text-[#fff7e0]">
                      {totalCompleted} / {LEVELS.length}
                    </div>
                  </div>
                  <span className="w-px h-8 bg-white/18" />
                  <div>
                    <div className="text-[11px] text-[#fcf8f2]/60">Trophäen</div>
                    <div className="font-semibold text-base mt-0.5 text-[#ffe082] flex items-center justify-center gap-1.5">
                      <Trophy className="w-4 h-4 fill-[#ffe082]/30" />
                      <span>
                        {totalEggs} / {LEVELS.length}
                      </span>
                    </div>
                  </div>
                  <span className="w-px h-8 bg-white/18" />
                  <div>
                    <div className="text-[11px] text-[#fcf8f2]/60">Finalzeit</div>
                    <div className="font-semibold text-base mt-0.5 text-[#fff7e0]">
                      {formatTime(completeData.elapsedSeconds)}
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-xs sm:text-sm text-[#f4ead1]/80 max-w-sm leading-relaxed">
                  {allTrophiesFound
                    ? 'Unglaublich – du hast jedes einzige Versteck entdeckt und alle 20 goldenen Trophäen gesammelt.'
                    : `Es warten noch ${missingTrophies} versteckte ${
                        missingTrophies === 1 ? 'Trophäe' : 'Trophäen'
                      } in den Kapiteln darauf, von dir gefunden zu werden.`}
                </p>

                <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                  <button
                    onClick={() => {
                      setPrevMode('complete');
                      setMode('chapters');
                    }}
                    className="w-full sm:w-auto px-9 py-3.5 rounded-xl bg-[#ffe082] text-[#1c1626] text-sm font-semibold tracking-wide hover:bg-[#ffebb0] active:scale-[0.98] transition-all cursor-pointer shadow-lg whitespace-nowrap"
                  >
                    {allTrophiesFound ? 'Alle Kapitel' : 'Fehlende Trophäen suchen'}
                  </button>
                  <button
                    onClick={() => startChapter(0)}
                    className="w-full sm:w-auto px-7 py-3.5 rounded-xl border border-white/28 text-[#fcf8f2] text-sm font-medium hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Erneut spielen
                  </button>
                </div>
              </div>
            </div>
          );
        }

        const doneLevel = LEVELS[completeData.levelIndex];
        const calmBackgrounds = [
          'linear-gradient(165deg, #273e4d 0%, #5e7e8a 42%, #e6cfb8 100%)',
          'linear-gradient(165deg, #1f3c4c 0%, #4d7e8a 48%, #d9c8ab 100%)',
          'linear-gradient(165deg, #4b2d42 0%, #986274 48%, #efd0b9 100%)',
          'linear-gradient(165deg, #29423a 0%, #5b8273 48%, #dce3d1 100%)',
          'linear-gradient(165deg, #1b2f4a 0%, #4a6b94 48%, #e8c7a3 100%)',
          'linear-gradient(165deg, #131830 0%, #323f69 52%, #8e87ab 100%)',
          'linear-gradient(165deg, #222938 0%, #515e73 50%, #c9c7bf 100%)',
          'linear-gradient(165deg, #251a40 0%, #644b91 50%, #e6cab8 100%)',
          'linear-gradient(165deg, #18424a 0%, #3d8084 50%, #ebd7aa 100%)',
          'linear-gradient(165deg, #4c3b28 0%, #9c7a4d 48%, #f0dfc2 100%)',
          'linear-gradient(165deg, #161b33 0%, #574570 46%, #e3c194 100%)',
          'linear-gradient(165deg, #182b29 0%, #456968 50%, #d3dbd6 100%)',
          'linear-gradient(165deg, #1e3d31 0%, #4e8065 48%, #e8d8b7 100%)',
          'linear-gradient(165deg, #2e2c3e 0%, #8c5d4a 50%, #ebd2b5 100%)',
          'linear-gradient(165deg, #131229 0%, #43326b 46%, #e6c68f 100%)',
          'linear-gradient(165deg, #163832 0%, #49786b 48%, #d8cfa8 100%)',
          'linear-gradient(165deg, #4a2130 0%, #875060 50%, #e0c6c1 100%)',
          'linear-gradient(165deg, #3b2421 0%, #7d5347 48%, #f0cfa8 100%)',
          'linear-gradient(165deg, #1c3e5e 0%, #4c7da6 48%, #dcebf5 100%)',
          'linear-gradient(165deg, #120f26 0%, #4d3a70 46%, #e0b97e 100%)',
        ];
        const bg = calmBackgrounds[doneLevel.index % calmBackgrounds.length];
        return (
          <div
            className="fixed inset-0 z-40 flex flex-col items-center justify-center p-6 text-center text-[#fcf8f2] overflow-hidden"
            style={{ background: bg }}
          >
            {/* Tranquil geometric concentric light rings */}
            <div
              className="pointer-events-none absolute top-1/2 left-1/2 w-[260px] h-[260px] sm:w-[340px] sm:h-[340px] rounded-full border border-white/18 animate-serene-halo"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute top-1/2 left-1/2 w-[400px] h-[400px] sm:w-[540px] sm:h-[540px] rounded-full border border-white/10 animate-serene-halo"
              style={{ animationDelay: '-2.2s' }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute top-1/2 left-1/2 w-[580px] h-[580px] sm:w-[760px] sm:h-[760px] rounded-full border border-white/6 animate-serene-halo"
              style={{ animationDelay: '-4.4s' }}
              aria-hidden="true"
            />

            <div className="relative z-10 animate-fade-up flex flex-col items-center max-w-md w-full">
              <div className="w-12 h-12 rounded-full border border-white/30 bg-white/10 flex items-center justify-center mb-6">
                <Check className="w-6 h-6 text-[#ffe7a3]" />
              </div>

              <h2
                className="font-display font-semibold tracking-tight leading-none"
                style={{ fontSize: 'clamp(2.8rem, 7vw, 4.5rem)' }}
              >
                {`Level ${completeData.chapter} geschafft`}
              </h2>

              <p className="mt-3 text-base sm:text-lg text-[#f7efe3]/85 font-display italic">
                {completeData.title}
              </p>

              <div className="mt-8 flex items-center justify-center gap-6 text-sm text-[#fcf8f2]/90 tabular-nums">
                <div>
                  <div className="text-[11px] text-[#fcf8f2]/60">Zeit</div>
                  <div className="font-medium mt-0.5">{formatTime(completeData.elapsedSeconds)}</div>
                </div>
                <span className="w-px h-7 bg-white/20" />
                <div>
                  <div className="text-[11px] text-[#fcf8f2]/60">Züge</div>
                  <div className="font-medium mt-0.5">{completeData.moves}</div>
                </div>
                <span className="w-px h-7 bg-white/20" />
                <div>
                  <div className="text-[11px] text-[#fcf8f2]/60">Trophäe</div>
                  <div className="font-medium mt-0.5 flex items-center justify-center gap-1.5">
                    <Trophy
                      className={`w-4 h-4 ${
                        completeData.easterEggFound
                          ? 'text-[#ffd46b] fill-[#ffd46b]/30'
                          : 'text-white/35'
                      }`}
                    />
                    <span>{completeData.easterEggFound ? 'Eingesammelt' : 'Nicht gefunden'}</span>
                  </div>
                </div>
              </div>

              {completeData.easterEggFound && (
                <p className="mt-3 text-xs text-[#ffe7a3]">
                  {completeData.easterEggName}
                </p>
              )}

              <div className="mt-10 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <button
                  onClick={() => startChapter(completeData.levelIndex + 1)}
                  className="w-full sm:w-auto px-10 py-3.5 rounded-xl bg-[#fcf8f2] text-[#23201c] text-sm font-medium tracking-wide hover:bg-white active:scale-[0.98] transition-all cursor-pointer shadow-lg whitespace-nowrap"
                >
                  Weiter
                </button>
                <button
                  onClick={() => {
                    setPrevMode('complete');
                    setMode('chapters');
                  }}
                  className="w-full sm:w-auto px-7 py-3.5 rounded-xl border border-white/28 text-[#fcf8f2] text-sm font-medium hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Alle Kapitel
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* =====================================================================
          20-CHAPTER SELECTION OVERLAY
          ===================================================================== */}
      {mode === 'chapters' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#141720]/50 p-4 sm:p-6">
          <div className="animate-scale-in w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#fcf8f2] text-[#23201c] border border-[#23201c]/12 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#23201c]/10">
              <div>
                <h2 className="font-display text-3xl font-semibold leading-none">Kapitel</h2>
                <p className="text-xs text-[#6f655a] mt-1 tabular-nums">
                  {totalCompleted} von {LEVELS.length} gelöst · {totalEggs} von {LEVELS.length} Trophäen
                </p>
              </div>
              <button
                onClick={() => (prevMode === 'playing' ? setMode('playing') : handleReturnHome())}
                className="px-4 py-2 rounded-lg text-sm font-medium text-[#3b342e] hover:bg-[#23201c]/6 cursor-pointer whitespace-nowrap shrink-0"
              >
                Zurück
              </button>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 sm:gap-3 p-4 sm:p-5 overflow-y-auto">
              {LEVELS.map((lvl) => {
                const lp = progress.levels[lvl.index];
                const isActive = hud?.levelIndex === lvl.index;
                return (
                  <button
                    key={lvl.index}
                    onClick={() => startChapter(lvl.index)}
                    className={`group flex flex-col rounded-xl overflow-hidden text-left border transition-all cursor-pointer ${
                      isActive
                        ? 'border-[#23201c] shadow-md'
                        : 'border-[#23201c]/10 hover:border-[#23201c]/35'
                    }`}
                  >
                    <div
                      className="h-20 w-full relative flex items-end p-2.5"
                      style={{
                        background: `linear-gradient(180deg, ${lvl.palette.skyTop} 0%, ${lvl.palette.skyBottom} 100%)`,
                      }}
                    >
                      <span
                        className="font-display text-3xl font-semibold leading-none tabular-nums"
                        style={{
                          color: lvl.palette.isDark ? '#fcf8f2' : '#1f1b17',
                        }}
                      >
                        {lvl.chapter}
                      </span>
                      <div className="ml-auto flex items-center gap-1.5">
                        <span
                          title={lp?.easterEgg ? 'Trophäe eingesammelt' : 'Trophäe noch offen'}
                          className="flex items-center"
                        >
                          <Trophy
                            className={`w-3.5 h-3.5 ${
                              lp?.easterEgg
                                ? 'text-[#f0be4a] fill-[#f0be4a]/35 drop-shadow-sm'
                                : lvl.palette.isDark
                                  ? 'text-white/28'
                                  : 'text-[#1f1b17]/24'
                            }`}
                          />
                        </span>
                        {lp?.completed && (
                          <Check
                            className={`w-4 h-4 ${
                              lvl.palette.isDark ? 'text-[#9ff0da]' : 'text-[#1c6b59]'
                            }`}
                          />
                        )}
                      </div>
                    </div>
                    <div className="p-2.5 bg-white">
                      <div className="text-xs font-medium leading-tight truncate text-[#23201c]">
                        {lvl.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
