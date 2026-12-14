import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal } from './components/GameOverModal';
import { PauseModal } from './components/PauseModal';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/audio';
import { BIRD_PALETTES } from './game/constants';
import {
  computeWorldWidth,
  createSimulation,
  flapBird,
  getMedalForScore,
  pauseGame,
  resizeSimulation,
  resumeGame,
  returnToTitle,
  startNewRun,
  stepSimulation,
} from './game/engine';
import { GameRenderer } from './game/renderer';
import {
  type BestScoreMap,
  loadBestScores,
  loadBirdThemePreference,
  loadDifficultyPreference,
  loadMutedPreference,
  saveBestScores,
  saveBirdThemePreference,
  saveDifficultyPreference,
  saveMutedPreference,
} from './game/storage';
import type { BirdThemeId, DifficultyMode, GameSnapshot, GameState, SimulationState } from './game/types';

function isAutostartEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const initialDifficulty = loadDifficultyPreference();
  const initialBirdTheme = loadBirdThemePreference();
  const initialMuted = loadMutedPreference();
  const initialBestScores = loadBestScores();
  const autostart = isAutostartEnabled();

  const [gameState, setGameState] = useState<GameState>(autostart ? 'playing' : 'title');
  const [score, setScore] = useState<number>(0);
  const [difficulty, setDifficulty] = useState<DifficultyMode>(initialDifficulty);
  const [birdTheme, setBirdTheme] = useState<BirdThemeId>(initialBirdTheme);
  const [muted, setMuted] = useState<boolean>(initialMuted);
  const [bestScores, setBestScores] = useState<BestScoreMap>(initialBestScores);
  const [gameOverSnapshot, setGameOverSnapshot] = useState<GameSnapshot | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<GameRenderer>(new GameRenderer());
  const simRef = useRef<SimulationState>(
    (() => {
      const initialW =
        typeof window !== 'undefined'
          ? computeWorldWidth(window.innerWidth, window.innerHeight)
          : 1024;
      const sim = createSimulation(initialW, initialDifficulty, initialBirdTheme);
      if (autostart) {
        startNewRun(sim, initialW);
      }
      return sim;
    })()
  );

  const bestScoresRef = useRef<BestScoreMap>(initialBestScores);
  const lastFrameRef = useRef<number | null>(null);
  const needsRenderRef = useRef<boolean>(true);

  // Sync sound engine mute state
  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  // Sync body[data-state]
  useEffect(() => {
    document.body.dataset.state = gameState;
    needsRenderRef.current = true;
  }, [gameState]);

  const performFlap = useCallback(() => {
    const sim = simRef.current;
    if (flapBird(sim)) {
      soundEngine.playFlap();
      rendererRef.current.emitFlapBurst(
        sim.bird.x,
        sim.bird.y,
        BIRD_PALETTES[sim.birdTheme].wing
      );
      needsRenderRef.current = true;
    }
  }, []);

  const handleStart = useCallback(() => {
    const sim = simRef.current;
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const worldW = rect && rect.height > 0 ? computeWorldWidth(rect.width, rect.height) : sim.worldWidth;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    rendererRef.current.resetEffects();
    startNewRun(sim, worldW);
    document.body.dataset.state = 'playing';
    needsRenderRef.current = true;
    setScore(0);
    setGameOverSnapshot(null);
    setGameState('playing');
    soundEngine.playClick();
    canvas?.focus({ preventScroll: true });
  }, []);

  const handlePause = useCallback(() => {
    const sim = simRef.current;
    if (pauseGame(sim)) {
      document.body.dataset.state = 'paused';
      needsRenderRef.current = true;
      setGameState('paused');
      soundEngine.playClick();
    }
  }, []);

  const handleResume = useCallback(() => {
    const sim = simRef.current;
    if (resumeGame(sim)) {
      lastFrameRef.current = null;
      document.body.dataset.state = 'playing';
      needsRenderRef.current = true;
      setGameState('playing');
      soundEngine.playClick();
      canvasRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const handleReturnToTitle = useCallback(() => {
    const sim = simRef.current;
    rendererRef.current.resetEffects();
    returnToTitle(sim);
    document.body.dataset.state = 'title';
    needsRenderRef.current = true;
    setScore(0);
    setGameOverSnapshot(null);
    setGameState('title');
    soundEngine.playClick();
  }, []);

  const handleSelectDifficulty = useCallback((mode: DifficultyMode) => {
    simRef.current.difficulty = mode;
    needsRenderRef.current = true;
    setDifficulty(mode);
    saveDifficultyPreference(mode);
    soundEngine.playClick();
  }, []);

  const handleSelectBirdTheme = useCallback((theme: BirdThemeId) => {
    simRef.current.birdTheme = theme;
    needsRenderRef.current = true;
    setBirdTheme(theme);
    saveBirdThemePreference(theme);
    soundEngine.playClick();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      saveMutedPreference(next);
      if (!next) {
        soundEngine.playClick();
      }
      return next;
    });
  }, []);

  // Store latest handlers in refs so the canvas/RAF mount effect runs strictly once
  const handlersRef = useRef({
    performFlap,
    handleStart,
    handlePause,
    handleResume,
    handleToggleMute,
  });

  useEffect(() => {
    handlersRef.current = {
      performFlap,
      handleStart,
      handlePause,
      handleResume,
      handleToggleMute,
    };
  }, [performFlap, handleStart, handlePause, handleResume, handleToggleMute]);

  // Isolated Canvas + 60Hz simulation loop (mounts once)
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, rect.width * rect.height > 900000 ? 1 : 1.5);
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      resizeSimulation(simRef.current, computeWorldWidth(rect.width, rect.height));
      needsRenderRef.current = true;
    };

    updateCanvasSize();
    const observer = new ResizeObserver(updateCanvasSize);
    observer.observe(container);

    let rafId = 0;

    const frame = (timestamp: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = timestamp;
      }
      const rawDt = Math.max(0, (timestamp - lastFrameRef.current) / 1000);
      lastFrameRef.current = timestamp;

      const sim = simRef.current;
      const renderer = rendererRef.current;
      const isStaticModal = sim.phase === 'paused' || sim.phase === 'gameover';
      const hasMotion =
        !isStaticModal || sim.trauma > 0.001 || renderer.hasActiveEffects() || needsRenderRef.current;

      if (hasMotion) {
        const events = stepSimulation(sim, rawDt);
        renderer.updateEffects(Math.min(rawDt, 0.05));

        if (events.scored) {
          soundEngine.playScore();
          if (events.passedPipeX !== undefined && events.passedPipeY !== undefined) {
            renderer.emitScoreSpark(events.passedPipeX, events.passedPipeY);
          }
          setScore(sim.score);

          const mode = sim.difficulty;
          if (sim.score > bestScoresRef.current[mode]) {
            sim.isNewRecord = true;
            const updated = { ...bestScoresRef.current, [mode]: sim.score };
            bestScoresRef.current = updated;
            setBestScores(updated);
            saveBestScores(updated);
          }
        }

        if (events.died) {
          soundEngine.playHit();
          renderer.emitCrashBurst(
            events.collisionX ?? sim.bird.x,
            events.collisionY ?? sim.bird.y,
            BIRD_PALETTES[sim.birdTheme].body
          );
        }

        if (events.reachedGameOver) {
          const mode = sim.difficulty;
          const currentBest = bestScoresRef.current[mode];
          const finalBest = Math.max(currentBest, sim.score);
          if (sim.score > currentBest) {
            sim.isNewRecord = true;
            const updated = { ...bestScoresRef.current, [mode]: sim.score };
            bestScoresRef.current = updated;
            setBestScores(updated);
            saveBestScores(updated);
          }

          const snapshot: GameSnapshot = {
            state: 'gameover',
            awaitingFirstFlap: false,
            score: sim.score,
            bestScore: finalBest,
            isNewRecord: sim.isNewRecord,
            medal: getMedalForScore(sim.score),
            difficulty: mode,
            birdTheme: sim.birdTheme,
            pipesCleared: sim.pipesCleared,
            runDuration: sim.runDuration,
          };
          document.body.dataset.state = 'gameover';
          setGameOverSnapshot(snapshot);
          setGameState('gameover');
          soundEngine.playGameOver(sim.isNewRecord);
        }

        renderer.render(ctx, sim, canvas.width, canvas.height);
        needsRenderRef.current = false;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      const sim = simRef.current;

      if (e.code === 'KeyM') {
        e.preventDefault();
        handlersRef.current.handleToggleMute();
        return;
      }

      if (sim.phase === 'title') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          handlersRef.current.handleStart();
        }
        return;
      }

      if (sim.phase === 'playing') {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          handlersRef.current.performFlap();
        } else if (e.code === 'KeyP' || e.code === 'Escape') {
          e.preventDefault();
          handlersRef.current.handlePause();
        }
        return;
      }

      if (sim.phase === 'paused') {
        if (e.code === 'KeyP' || e.code === 'Escape') {
          e.preventDefault();
          handlersRef.current.handleResume();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          handlersRef.current.handleStart();
        }
        return;
      }

      if (sim.phase === 'gameover') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          handlersRef.current.handleStart();
        }
      }
    };

    const resetTiming = () => {
      lastFrameRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', resetTiming);
    document.addEventListener('visibilitychange', resetTiming);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', resetTiming);
      document.removeEventListener('visibilitychange', resetTiming);
    };
  }, []);

  const currentBest = bestScores[difficulty];

  return (
    <main className="relative w-full h-full overflow-hidden">
      {/* Isolated full-bleed Canvas Stage */}
      <div ref={containerRef} className="fixed inset-0 z-0">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          data-testid="game-canvas"
          aria-label="Arena permainan Flappy Sky"
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            if (simRef.current.phase === 'playing') {
              performFlap();
            }
          }}
          className="block w-full h-full outline-none cursor-pointer"
        />
      </div>

      {/* State-specific Overlays */}
      {gameState === 'title' && (
        <TitleOverlay
          difficulty={difficulty}
          birdTheme={birdTheme}
          bestScore={currentBest}
          muted={muted}
          onSelectDifficulty={handleSelectDifficulty}
          onSelectBirdTheme={handleSelectBirdTheme}
          onToggleMute={handleToggleMute}
          onStart={handleStart}
        />
      )}

      {gameState === 'playing' && (
        <GameHud
          score={score}
          bestScore={currentBest}
          difficulty={difficulty}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
        />
      )}

      {gameState === 'paused' && (
        <PauseModal
          score={score}
          bestScore={currentBest}
          onResume={handleResume}
          onRestart={handleStart}
          onTitle={handleReturnToTitle}
        />
      )}

      {gameState === 'gameover' && gameOverSnapshot && (
        <GameOverModal
          snapshot={gameOverSnapshot}
          onPlayAgain={handleStart}
          onTitle={handleReturnToTitle}
        />
      )}
    </main>
  );
}
