import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameCanvas } from './components/GameCanvas';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TitleScreen } from './components/TitleScreen';
import {
  detectCreatorAccess,
  detectInitialCreatorFlag,
  registerVisit,
} from './utils/visitorTracking';
import {
  DIFFICULTIES,
  HIGH_SCORE_STORAGE_KEY,
  SELECTED_BIOME_STORAGE_KEY,
  TOTAL_SAVED_STORAGE_KEY,
  WAVE_DEFINITIONS,
} from './game/constants';
import {
  AggressorActionMode,
  AnimalSpecies,
  DifficultyId,
  GameState,
  HudSnapshot,
  RunSummary,
  SelectedBiomeSetting,
  WaveStats,
} from './game/types';

function readStoredNumber(key: string): number {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStoredNumber(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('PLAYING');
  const [difficulty, setDifficulty] = useState<DifficultyId>('protector');
  const [aggressorMode, setAggressorMode] = useState<AggressorActionMode>('red_captura');
  const [wave, setWave] = useState<number>(1);
  const [resetToken, setResetToken] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);

  const [highScore, setHighScore] = useState<number>(() =>
    readStoredNumber(HIGH_SCORE_STORAGE_KEY)
  );
  const [totalSavedAllTime, setTotalSavedAllTime] = useState<number>(() =>
    readStoredNumber(TOTAL_SAVED_STORAGE_KEY)
  );
  const [selectedBiome, setSelectedBiome] = useState<SelectedBiomeSetting>(() => {
    try {
      const saved = window.localStorage.getItem(SELECTED_BIOME_STORAGE_KEY);
      if (saved === 'bosque' || saved === 'sabana' || saved === 'valle' || saved === 'auto') {
        return saved;
      }
    } catch {
      // Ignore
    }
    return 'auto';
  });

  const handleSelectBiome = useCallback((nextBiome: SelectedBiomeSetting) => {
    setSelectedBiome(nextBiome);
    try {
      window.localStorage.setItem(SELECTED_BIOME_STORAGE_KEY, nextBiome);
    } catch {
      // Ignore
    }
  }, []);

  const [hud, setHud] = useState<HudSnapshot>({
    score: 0,
    wave: 1,
    biome: 'bosque',
    rescuedInWave: 0,
    waveTarget: WAVE_DEFINITIONS[0].targetRescues,
    totalRescued: 0,
    lives: DIFFICULTIES.protector.maxLives,
    maxLives: DIFFICULTIES.protector.maxLives,
    followingCount: 0,
    maxFollowCapacity: 3,
    dashCooldownRatio: 0,
    whistleCooldownRatio: 0,
    nonLethalCooldownRatio: 0,
    shieldActive: false,
    wideShieldTimer: 0,
    speedBoostTimer: 0,
    combo: 0,
    activePoachers: 0,
    captureReadyPoachers: 0,
    activeTraps: 0,
    detainedCount: 0,
    escortedAggressors: 0,
    penWaitingCount: 0,
    policeEta: null,
  });

  const [waveStats, setWaveStats] = useState<WaveStats | null>(null);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [followCursorMode, setFollowCursorMode] = useState<boolean>(false);

  const runTotalsRef = useRef({
    blocked: 0,
    perfectBlocks: 0,
    disarmed: 0,
    detained: 0,
    policeHandedOver: 0,
    trapsDisarmed: 0,
    rescued: 0,
  });

  const handleToggleFollowCursor = useCallback(() => {
    setFollowCursorMode((prev) => !prev);
  }, []);

  useEffect(() => {
    const currentUrl = window.location.origin + window.location.pathname;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = currentUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = currentUrl;
  }, []);

  useEffect(() => {
    const hasAccess = detectCreatorAccess();
    const isCreator = detectInitialCreatorFlag(hasAccess);
    let cancelled = false;
    let retryTimer: number | null = null;

    void registerVisit(isCreator).catch(() => {
      if (cancelled) return;
      retryTimer = window.setTimeout(() => {
        if (!cancelled) {
          void registerVisit(isCreator).catch(() => {
            // Ignore persistent offline errors
          });
        }
      }, 3000);
    });

    return () => {
      cancelled = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
    };
  }, []);

  useEffect(() => {
    const unlockMusic = () => {
      if (!muted) {
        soundEngine.startBackgroundMusic();
      }
    };
    window.addEventListener('pointerdown', unlockMusic, { passive: true });
    window.addEventListener('keydown', unlockMusic, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockMusic);
      window.removeEventListener('keydown', unlockMusic);
    };
  }, [muted]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleStartGame = useCallback(() => {
    if (!muted) {
      soundEngine.startBackgroundMusic();
    }
    runTotalsRef.current = {
      blocked: 0,
      perfectBlocks: 0,
      disarmed: 0,
      detained: 0,
      policeHandedOver: 0,
      trapsDisarmed: 0,
      rescued: 0,
    };
    setWave(1);
    setResetToken((t) => t + 1);
    setWaveStats(null);
    setRunSummary(null);
    setGameState('PLAYING');
  }, [muted]);

  const handleTogglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const finalizeRun = useCallback(
    (
      stats: WaveStats,
      rescuedBySpecies: Record<AnimalSpecies, number>,
      victory: boolean
    ) => {
      const totals = runTotalsRef.current;
      totals.blocked += stats.blockedBullets;
      totals.perfectBlocks += stats.perfectBlocks;
      totals.disarmed += stats.poachersDisarmed;
      totals.detained += stats.detainedCount;
      totals.policeHandedOver += stats.policeHandedOver;
      totals.trapsDisarmed += stats.trapsDisarmed;
      totals.rescued += stats.rescued;

      const isNewRecord = stats.score > highScore;
      const nextHigh = Math.max(highScore, stats.score);
      const nextAllTimeSaved = totalSavedAllTime + totals.rescued;

      if (isNewRecord) {
        setHighScore(nextHigh);
        writeStoredNumber(HIGH_SCORE_STORAGE_KEY, nextHigh);
      }
      setTotalSavedAllTime(nextAllTimeSaved);
      writeStoredNumber(TOTAL_SAVED_STORAGE_KEY, nextAllTimeSaved);

      setRunSummary({
        score: stats.score,
        highScore: nextHigh,
        totalRescued: totals.rescued,
        totalBlocked: totals.blocked,
        totalPerfectBlocks: totals.perfectBlocks,
        totalDisarmed: totals.disarmed,
        totalDetained: totals.detained,
        totalPoliceHandedOver: totals.policeHandedOver,
        totalTrapsDisarmed: totals.trapsDisarmed,
        waveReached: stats.wave,
        isNewRecord,
        victory,
        rescuedBySpecies,
      });
      setGameState(victory ? 'VICTORY' : 'GAME_OVER');
    },
    [highScore, totalSavedAllTime]
  );

  const handleWaveComplete = useCallback(
    (stats: WaveStats, rescuedBySpecies: Record<AnimalSpecies, number>) => {
      if (stats.wave >= WAVE_DEFINITIONS.length) {
        finalizeRun(stats, rescuedBySpecies, true);
        return;
      }

      runTotalsRef.current.blocked += stats.blockedBullets;
      runTotalsRef.current.perfectBlocks += stats.perfectBlocks;
      runTotalsRef.current.disarmed += stats.poachersDisarmed;
      runTotalsRef.current.detained += stats.detainedCount;
      runTotalsRef.current.policeHandedOver += stats.policeHandedOver;
      runTotalsRef.current.trapsDisarmed += stats.trapsDisarmed;
      runTotalsRef.current.rescued += stats.rescued;

      setWaveStats(stats);
      setGameState('ROUND_SUMMARY');
    },
    [finalizeRun]
  );

  const handleGameOver = useCallback(
    (stats: WaveStats, rescuedBySpecies: Record<AnimalSpecies, number>) => {
      finalizeRun(stats, rescuedBySpecies, false);
    },
    [finalizeRun]
  );

  const handleNextWave = useCallback(() => {
    setWave((w) => w + 1);
    setWaveStats(null);
    setGameState('PLAYING');
  }, []);

  const handleBackToTitle = useCallback(() => {
    setGameState('TITLE_MENU');
    setWaveStats(null);
    setRunSummary(null);
  }, []);

  const handleClearHistory = useCallback(() => {
    setHighScore(0);
    setTotalSavedAllTime(0);
    try {
      window.localStorage.removeItem(HIGH_SCORE_STORAGE_KEY);
      window.localStorage.removeItem(TOTAL_SAVED_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  if (gameState === 'TITLE_MENU') {
    return (
      <>
        <TitleScreen
          difficulty={difficulty}
          onSelectDifficulty={setDifficulty}
          aggressorMode={aggressorMode}
          onSelectAggressorMode={setAggressorMode}
          selectedBiome={selectedBiome}
          onSelectBiome={handleSelectBiome}
          onStartGame={handleStartGame}
          highScore={highScore}
          totalSavedAllTime={totalSavedAllTime}
          onClearHistory={handleClearHistory}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#0d1f18] text-[#f5f1e6] px-1.5 sm:px-4 pt-[max(0.35rem,env(safe-area-inset-top))] pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:py-3 flex flex-col items-center justify-between gap-1 sm:gap-3">
      <GameHud
        hud={hud}
        gameState={gameState}
        muted={muted}
        followCursorMode={followCursorMode}
        selectedBiome={selectedBiome}
        aggressorMode={aggressorMode}
        onSelectBiome={handleSelectBiome}
        onSelectAggressorMode={setAggressorMode}
        onToggleMute={handleToggleMute}
        onTogglePause={handleTogglePause}
        onToggleFollowCursor={handleToggleFollowCursor}
        onBackToTitle={handleBackToTitle}
      />

      <main className="flex-1 w-full max-w-[1280px] flex items-center justify-center min-h-0 overflow-hidden">
        <GameCanvas
          gameState={gameState}
          difficulty={difficulty}
          aggressorMode={aggressorMode}
          onSelectAggressorMode={setAggressorMode}
          selectedBiome={selectedBiome}
          onSelectBiome={handleSelectBiome}
          wave={wave}
          resetToken={resetToken}
          followCursorMode={followCursorMode}
          onHudUpdate={setHud}
          onWaveComplete={handleWaveComplete}
          onGameOver={handleGameOver}
          onTogglePause={handleTogglePause}
          onToggleFollowCursor={handleToggleFollowCursor}
        />
      </main>

      <footer className="w-full max-w-[1280px] hidden sm:flex [@media(min-height:600px)]:flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-1 text-[11px] sm:text-xs text-emerald-200/70 pb-0.5 shrink-0">
        <button
          type="button"
          onClick={handleBackToTitle}
          className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold underline underline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          <span aria-hidden="true">←</span>
          <span>¿Cómo jugar? Ver instrucciones en Inicio</span>
        </button>
        <span className="hidden md:inline" aria-hidden="true">·</span>
        <span className="hidden md:inline">Mover: Clic/Arrastrar o WASD</span>
        <span className="hidden md:inline" aria-hidden="true">·</span>
        <span className="hidden md:inline">Escudo: Cursor</span>
        <span className="hidden md:inline" aria-hidden="true">·</span>
        <span className="hidden md:inline">Impulso: Espacio</span>
        <span className="hidden md:inline" aria-hidden="true">·</span>
        <span className="hidden md:inline">Silbato: Q / E</span>
        <span className="hidden md:inline" aria-hidden="true">·</span>
        <span className="hidden md:inline">
          {aggressorMode === 'red_captura'
            ? 'Red capturadora (no letal): R'
            : aggressorMode === 'gas_pimienta'
              ? 'Gas pimienta (no letal): R'
              : 'Bala de goma (no letal): R'}
        </span>
        <span className="hidden md:inline" aria-hidden="true">·</span>
        <span className="hidden md:inline text-amber-300 font-medium">Fondo (1 clic): B</span>
      </footer>

      <GameModals
        gameState={gameState}
        waveStats={waveStats}
        runSummary={runSummary}
        aggressorMode={aggressorMode}
        followCursorMode={followCursorMode}
        selectedBiome={selectedBiome}
        highScore={highScore}
        totalSavedAllTime={totalSavedAllTime}
        onClearHistory={handleClearHistory}
        onSelectBiome={handleSelectBiome}
        onSelectAggressorMode={setAggressorMode}
        onToggleFollowCursor={handleToggleFollowCursor}
        onResume={handleTogglePause}
        onNextWave={handleNextWave}
        onPlayAgain={handleStartGame}
        onBackToTitle={handleBackToTitle}
      />
      <OfflineIndicator />
    </div>
  );
}
