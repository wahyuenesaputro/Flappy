import {
  BIRD_HITBOX_RADIUS,
  DIFFICULTY_CONFIGS,
  DYING_BEAT_DURATION,
  GROUND_HEIGHT,
  MAX_DELTA_TIME,
  PIPE_WIDTH,
  PLAYABLE_HEIGHT,
  WORLD_HEIGHT,
} from './constants';
import type {
  BirdThemeId,
  CloudItem,
  DifficultyMode,
  MedalTier,
  PipePair,
  SimulationState,
} from './types';

export interface StepEvents {
  scored: boolean;
  died: boolean;
  reachedGameOver: boolean;
  passedPipeX?: number;
  passedPipeY?: number;
  collisionX?: number;
  collisionY?: number;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function computeWorldWidth(viewportWidth: number, viewportHeight: number): number {
  if (viewportHeight <= 0 || viewportWidth <= 0) {
    return 960;
  }
  const aspect = viewportWidth / viewportHeight;
  return clamp(Math.round(WORLD_HEIGHT * aspect), 300, 1400);
}

export function getBirdRestX(worldWidth: number): number {
  return clamp(Math.round(worldWidth * 0.25), 76, 240);
}

export function getMedalForScore(score: number): MedalTier {
  if (score >= 50) return 'platinum';
  if (score >= 35) return 'gold';
  if (score >= 20) return 'silver';
  if (score >= 10) return 'bronze';
  return 'none';
}

export function getEffectiveSpeed(difficulty: DifficultyMode, score: number): number {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const progress = clamp(score / 45, 0, 1);
  return lerp(cfg.baseSpeed, cfg.maxSpeed, progress);
}

export function getEffectiveGap(difficulty: DifficultyMode, score: number): number {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const progress = clamp(score / 40, 0, 1);
  return lerp(cfg.pipeGap, cfg.minPipeGap, progress);
}

export function createInitialClouds(worldWidth: number, rng: () => number = Math.random): CloudItem[] {
  const count = Math.max(4, Math.ceil(worldWidth / 180));
  const clouds: CloudItem[] = [];
  for (let i = 0; i < count; i++) {
    clouds.push({
      x: (i / count) * (worldWidth + 160) - 40 + rng() * 60,
      y: 52 + rng() * 170,
      scale: 0.72 + rng() * 0.58,
      speedFactor: 0.14 + rng() * 0.14,
    });
  }
  return clouds;
}

export function createSimulation(
  worldWidth: number,
  difficulty: DifficultyMode = 'klasik',
  birdTheme: BirdThemeId = 'kuning',
  rng: () => number = Math.random
): SimulationState {
  const birdX = getBirdRestX(worldWidth);
  return {
    phase: 'title',
    awaitingFirstFlap: true,
    dying: false,
    dyingTimer: 0,
    hitstopTimer: 0,
    trauma: 0,
    worldWidth,
    worldHeight: WORLD_HEIGHT,
    groundHeight: GROUND_HEIGHT,
    playableHeight: PLAYABLE_HEIGHT,
    score: 0,
    pipesCleared: 0,
    runDuration: 0,
    isNewRecord: false,
    difficulty,
    birdTheme,
    bird: {
      x: birdX,
      y: Math.round(PLAYABLE_HEIGHT * 0.44),
      vy: 0,
      radius: BIRD_HITBOX_RADIUS,
      rotation: 0,
      flapTimer: 0,
      scaleX: 1,
      scaleY: 1,
      hitFlash: 0,
      wingPhase: 0,
    },
    pipes: [],
    nextPipeId: 1,
    groundOffset: 0,
    skyElapsed: 0,
    dayCycleBlend: 0,
    clouds: createInitialClouds(worldWidth, rng),
  };
}

export function resizeSimulation(sim: SimulationState, newWorldWidth: number): void {
  sim.worldWidth = newWorldWidth;
  sim.bird.x = getBirdRestX(newWorldWidth);
}

export function startNewRun(sim: SimulationState, worldWidth?: number): void {
  if (typeof worldWidth === 'number') {
    sim.worldWidth = worldWidth;
  }
  sim.phase = 'playing';
  sim.awaitingFirstFlap = true;
  sim.dying = false;
  sim.dyingTimer = 0;
  sim.hitstopTimer = 0;
  sim.trauma = 0;
  sim.score = 0;
  sim.pipesCleared = 0;
  sim.runDuration = 0;
  sim.isNewRecord = false;
  sim.pipes = [];
  sim.nextPipeId = 1;
  sim.dayCycleBlend = 0;
  sim.bird = {
    x: getBirdRestX(sim.worldWidth),
    y: Math.round(PLAYABLE_HEIGHT * 0.44),
    vy: 0,
    radius: BIRD_HITBOX_RADIUS,
    rotation: 0,
    flapTimer: 0,
    scaleX: 1,
    scaleY: 1,
    hitFlash: 0,
    wingPhase: 0,
  };
}

export function returnToTitle(sim: SimulationState): void {
  startNewRun(sim);
  sim.phase = 'title';
}

export function pauseGame(sim: SimulationState): boolean {
  if (sim.phase === 'playing' && !sim.dying) {
    sim.phase = 'paused';
    return true;
  }
  return false;
}

export function resumeGame(sim: SimulationState): boolean {
  if (sim.phase === 'paused') {
    sim.phase = 'playing';
    return true;
  }
  return false;
}

export function flapBird(sim: SimulationState): boolean {
  if (sim.phase !== 'playing' || sim.dying) {
    return false;
  }
  const cfg = DIFFICULTY_CONFIGS[sim.difficulty];
  sim.awaitingFirstFlap = false;
  sim.bird.vy = cfg.flapVelocity;
  sim.bird.flapTimer = 0.24;
  sim.bird.scaleX = 0.84;
  sim.bird.scaleY = 1.18;
  sim.bird.rotation = -0.44;
  return true;
}

export function spawnPipe(
  sim: SimulationState,
  x: number,
  rng: () => number = Math.random
): PipePair {
  const gapHeight = getEffectiveGap(sim.difficulty, sim.score);
  const margin = 64 + gapHeight * 0.5;
  const minCenter = margin;
  const maxCenter = PLAYABLE_HEIGHT - margin;

  // Smooth gap delta relative to previous pipe so impossible jumps never happen
  const prevPipe = sim.pipes[sim.pipes.length - 1];
  let gapY: number;
  if (prevPipe) {
    const maxStep = 175;
    const low = clamp(prevPipe.baseGapY - maxStep, minCenter, maxCenter);
    const high = clamp(prevPipe.baseGapY + maxStep, minCenter, maxCenter);
    gapY = low + rng() * (high - low);
  } else {
    gapY = minCenter + rng() * (maxCenter - minCenter);
  }

  let oscillateAmp = 0;
  let oscillateSpeed = 0;
  if (
    (sim.difficulty === 'klasik' && sim.score >= 12 && rng() < 0.35) ||
    (sim.difficulty === 'turbo' && sim.score >= 5 && rng() < 0.5)
  ) {
    oscillateAmp = 18 + rng() * 14;
    oscillateSpeed = 1.6 + rng() * 0.8;
  }

  const pipe: PipePair = {
    id: sim.nextPipeId++,
    x,
    width: PIPE_WIDTH,
    gapY,
    baseGapY: gapY,
    gapHeight,
    passed: false,
    oscillateAmp,
    oscillateSpeed,
    oscillatePhase: rng() * Math.PI * 2,
  };
  sim.pipes.push(pipe);
  return pipe;
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < radius * radius;
}

export function checkBirdPipeCollision(bird: SimulationState['bird'], pipe: PipePair): boolean {
  const halfGap = pipe.gapHeight * 0.5;
  const topPipeBottom = pipe.gapY - halfGap;
  const bottomPipeTop = pipe.gapY + halfGap;

  // Top pipe rectangle (extends slightly above 0 so hugging ceiling over a pipe still collides cleanly)
  if (
    circleIntersectsRect(
      bird.x,
      bird.y,
      bird.radius,
      pipe.x,
      -40,
      pipe.width,
      topPipeBottom + 40
    )
  ) {
    return true;
  }

  // Bottom pipe rectangle
  if (
    circleIntersectsRect(
      bird.x,
      bird.y,
      bird.radius,
      pipe.x,
      bottomPipeTop,
      pipe.width,
      PLAYABLE_HEIGHT - bottomPipeTop
    )
  ) {
    return true;
  }

  return false;
}

export function stepSimulation(
  sim: SimulationState,
  rawDt: number,
  rng: () => number = Math.random
): StepEvents {
  const dt = clamp(rawDt, 0, MAX_DELTA_TIME);
  const events: StepEvents = {
    scored: false,
    died: false,
    reachedGameOver: false,
  };

  if (dt === 0) {
    return events;
  }

  sim.skyElapsed += dt;
  sim.trauma = Math.max(0, sim.trauma - dt * 1.9);
  sim.bird.hitFlash = Math.max(0, sim.bird.hitFlash - dt);

  // Exponentially damp squash-and-stretch back to (1, 1)
  const damp = 1 - Math.exp(-14 * dt);
  sim.bird.scaleX = lerp(sim.bird.scaleX, 1, damp);
  sim.bird.scaleY = lerp(sim.bird.scaleY, 1, damp);

  // Smooth day-sunset-night blend target based on score (0..1 cycle every 30 points)
  const targetBlend = (Math.sin((sim.score / 15) * Math.PI - Math.PI / 2) + 1) * 0.5;
  sim.dayCycleBlend = lerp(sim.dayCycleBlend, targetBlend, 1 - Math.exp(-1.5 * dt));

  if (sim.phase === 'paused' || sim.phase === 'gameover') {
    return events;
  }

  // Scroll clouds subtly whenever not paused/gameover
  for (const cloud of sim.clouds) {
    cloud.x -= 28 * cloud.speedFactor * dt;
    if (cloud.x < -140) {
      cloud.x = sim.worldWidth + 80 + rng() * 80;
      cloud.y = 48 + rng() * 170;
    }
  }

  const speed = getEffectiveSpeed(sim.difficulty, sim.score);

  // Title idle or awaiting first flap hover
  if (sim.phase === 'title' || (sim.phase === 'playing' && sim.awaitingFirstFlap && !sim.dying)) {
    const hoverSpeed = sim.phase === 'title' ? speed * 0.65 : speed * 0.85;
    sim.groundOffset = (sim.groundOffset + hoverSpeed * dt) % 48;
    const hoverY = PLAYABLE_HEIGHT * 0.44 + Math.sin(sim.skyElapsed * 4.4) * 9;
    sim.bird.y = hoverY;
    sim.bird.rotation = Math.sin(sim.skyElapsed * 4.4) * 0.08;
    sim.bird.wingPhase += dt * 11;
    return events;
  }

  // Hitstop freeze after impact (renders flash + shake while physics pause briefly)
  if (sim.hitstopTimer > 0) {
    sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
    return events;
  }

  const cfg = DIFFICULTY_CONFIGS[sim.difficulty];

  // Dying tumble beat
  if (sim.dying) {
    sim.dyingTimer += dt;
    sim.bird.vy += cfg.gravity * dt;
    sim.bird.y += sim.bird.vy * dt;
    sim.bird.rotation = clamp(sim.bird.rotation + dt * 7.5, -0.5, Math.PI * 0.5);

    if (sim.bird.y + sim.bird.radius >= PLAYABLE_HEIGHT) {
      sim.bird.y = PLAYABLE_HEIGHT - sim.bird.radius;
      sim.bird.vy = 0;
    }

    if (
      sim.dyingTimer >= DYING_BEAT_DURATION &&
      (sim.bird.y + sim.bird.radius >= PLAYABLE_HEIGHT - 2 || sim.dyingTimer >= DYING_BEAT_DURATION + 0.35)
    ) {
      sim.dying = false;
      sim.phase = 'gameover';
      events.reachedGameOver = true;
    }
    return events;
  }

  // Active gameplay simulation
  sim.runDuration += dt;
  sim.groundOffset = (sim.groundOffset + speed * dt) % 48;

  // Bird vertical integration
  sim.bird.vy += cfg.gravity * dt;
  sim.bird.y += sim.bird.vy * dt;
  sim.bird.flapTimer = Math.max(0, sim.bird.flapTimer - dt);
  sim.bird.wingPhase += dt * (sim.bird.flapTimer > 0 ? 22 : 9);

  // Soft ceiling clamp
  if (sim.bird.y - sim.bird.radius < 0) {
    sim.bird.y = sim.bird.radius;
    if (sim.bird.vy < 0) {
      sim.bird.vy = 0;
    }
  }

  // Pitch rotation mapped to vertical velocity
  if (sim.bird.vy < 110) {
    const targetRot = clamp((sim.bird.vy / Math.abs(cfg.flapVelocity)) * 0.44, -0.46, 0.1);
    sim.bird.rotation = lerp(sim.bird.rotation, targetRot, 1 - Math.exp(-16 * dt));
  } else {
    const fallRatio = clamp((sim.bird.vy - 110) / 520, 0, 1);
    const targetRot = lerp(0.1, Math.PI * 0.46, fallRatio);
    sim.bird.rotation = lerp(sim.bird.rotation, targetRot, 1 - Math.exp(-9 * dt));
  }

  // Ensure initial pipe or trailing pipes spawn fairly
  if (sim.pipes.length === 0) {
    const firstPipeX = Math.max(sim.worldWidth + 40, sim.bird.x + 360);
    spawnPipe(sim, firstPipeX, rng);
  } else {
    const lastPipe = sim.pipes[sim.pipes.length - 1];
    const targetSpawnEdge = Math.max(sim.worldWidth + 60, sim.bird.x + 340);
    if (lastPipe.x <= targetSpawnEdge - cfg.pipeSpacing) {
      spawnPipe(sim, lastPipe.x + cfg.pipeSpacing, rng);
    }
  }

  // Move pipes, check score & collisions
  for (let i = sim.pipes.length - 1; i >= 0; i--) {
    const pipe = sim.pipes[i];
    pipe.x -= speed * dt;

    if (pipe.oscillateAmp > 0) {
      const margin = 64 + pipe.gapHeight * 0.5;
      const offset = Math.sin(sim.skyElapsed * pipe.oscillateSpeed + pipe.oscillatePhase) * pipe.oscillateAmp;
      pipe.gapY = clamp(pipe.baseGapY + offset, margin, PLAYABLE_HEIGHT - margin);
    }

    if (!pipe.passed && pipe.x + pipe.width * 0.5 < sim.bird.x) {
      pipe.passed = true;
      sim.score += 1;
      sim.pipesCleared += 1;
      events.scored = true;
      events.passedPipeX = pipe.x + pipe.width * 0.5;
      events.passedPipeY = pipe.gapY;
    }

    if (checkBirdPipeCollision(sim.bird, pipe)) {
      triggerDeath(sim, pipe.x + pipe.width * 0.5, sim.bird.y, true);
      events.died = true;
      events.collisionX = sim.bird.x;
      events.collisionY = sim.bird.y;
      return events;
    }

    if (pipe.x + pipe.width < -40) {
      sim.pipes.splice(i, 1);
    }
  }

  // Ground collision check
  if (sim.bird.y + sim.bird.radius >= PLAYABLE_HEIGHT) {
    sim.bird.y = PLAYABLE_HEIGHT - sim.bird.radius;
    triggerDeath(sim, sim.bird.x, PLAYABLE_HEIGHT, false);
    events.died = true;
    events.collisionX = sim.bird.x;
    events.collisionY = PLAYABLE_HEIGHT;
  }

  return events;
}

function triggerDeath(sim: SimulationState, _impactX: number, _impactY: number, bounceUp: boolean): void {
  sim.dying = true;
  sim.dyingTimer = 0;
  sim.hitstopTimer = 0.055;
  sim.trauma = 0.85;
  sim.bird.hitFlash = 0.14;
  sim.bird.scaleX = 1.24;
  sim.bird.scaleY = 0.78;
  sim.bird.vy = bounceUp ? -160 : 0;
}
