import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkBirdPipeCollision,
  computeWorldWidth,
  createSimulation,
  flapBird,
  getMedalForScore,
  pauseGame,
  resumeGame,
  spawnPipe,
  startNewRun,
  stepSimulation,
} from './engine';
import { DIFFICULTY_CONFIGS, PLAYABLE_HEIGHT } from './constants';

const fixedRng = () => 0.5;

test('world width adapts to aspect ratio within bounds', () => {
  assert.equal(computeWorldWidth(1440, 900), 1024);
  assert.equal(computeWorldWidth(390, 844), 300);
  assert.equal(computeWorldWidth(2560, 1080), 1400);
});

test('game survives without input in title and awaiting-first-flap playing state', () => {
  const sim = createSimulation(1024, 'klasik', 'kuning', fixedRng);
  assert.equal(sim.phase, 'title');

  for (let i = 0; i < 180; i++) {
    const ev = stepSimulation(sim, 1 / 60, fixedRng);
    assert.equal(ev.died, false);
  }
  assert.equal(sim.phase, 'title');

  startNewRun(sim);
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.awaitingFirstFlap, true);

  for (let i = 0; i < 180; i++) {
    const ev = stepSimulation(sim, 1 / 60, fixedRng);
    assert.equal(ev.died, false);
  }
  assert.equal(sim.phase, 'playing');
});

test('flapping exits awaiting state and propels bird upward', () => {
  const sim = createSimulation(1024, 'klasik', 'kuning', fixedRng);
  startNewRun(sim);
  const startY = sim.bird.y;

  const didFlap = flapBird(sim);
  assert.equal(didFlap, true);
  assert.equal(sim.awaitingFirstFlap, false);
  assert.equal(sim.bird.vy, DIFFICULTY_CONFIGS.klasik.flapVelocity);

  stepSimulation(sim, 0.03, fixedRng);
  assert.ok(sim.bird.y < startY, 'Bird should ascend immediately after flap');
});

test('passing a pipe increments score exactly once', () => {
  const sim = createSimulation(1024, 'klasik', 'kuning', fixedRng);
  startNewRun(sim);
  flapBird(sim);

  // Place a pipe whose midpoint (x + 33) is just ahead of bird.x so one 0.05s step crosses it
  const pipe = spawnPipe(sim, sim.bird.x - 30, fixedRng);
  pipe.gapY = sim.bird.y;

  const ev1 = stepSimulation(sim, 0.05, fixedRng);
  assert.equal(ev1.scored, true);
  assert.equal(sim.score, 1);

  const ev2 = stepSimulation(sim, 0.05, fixedRng);
  assert.equal(ev2.scored, false);
  assert.equal(sim.score, 1);
});

test('pipe collision triggers dying beat and transitions to gameover', () => {
  const sim = createSimulation(1024, 'klasik', 'kuning', fixedRng);
  startNewRun(sim);
  flapBird(sim);

  const pipe = spawnPipe(sim, sim.bird.x - 10, fixedRng);
  // Put gap far below bird so bird hits top pipe
  pipe.gapY = PLAYABLE_HEIGHT - 120;
  sim.bird.y = 80;

  assert.equal(checkBirdPipeCollision(sim.bird, pipe), true);

  const ev = stepSimulation(sim, 0.02, fixedRng);
  assert.equal(ev.died, true);
  assert.equal(sim.dying, true);

  let reached = false;
  for (let i = 0; i < 120; i++) {
    const stepEv = stepSimulation(sim, 0.02, fixedRng);
    if (stepEv.reachedGameOver) {
      reached = true;
      break;
    }
  }
  assert.equal(reached, true);
  assert.equal(sim.phase, 'gameover');
});

test('ground collision triggers gameover after falling without input', () => {
  const sim = createSimulation(1024, 'klasik', 'kuning', fixedRng);
  startNewRun(sim);
  flapBird(sim);

  let died = false;
  let reachedGameOver = false;
  for (let i = 0; i < 300; i++) {
    const ev = stepSimulation(sim, 0.02, fixedRng);
    if (ev.died) died = true;
    if (ev.reachedGameOver) {
      reachedGameOver = true;
      break;
    }
  }
  assert.equal(died, true);
  assert.equal(reachedGameOver, true);
  assert.equal(sim.phase, 'gameover');
});

test('pause and resume freeze and restore simulation cleanly', () => {
  const sim = createSimulation(1024, 'klasik', 'kuning', fixedRng);
  startNewRun(sim);
  flapBird(sim);
  stepSimulation(sim, 0.03, fixedRng);

  const pausedOk = pauseGame(sim);
  assert.equal(pausedOk, true);
  assert.equal(sim.phase, 'paused');

  const frozenY = sim.bird.y;
  stepSimulation(sim, 0.05, fixedRng);
  assert.equal(sim.bird.y, frozenY);

  assert.equal(flapBird(sim), false);
  assert.equal(resumeGame(sim), true);
  assert.equal(sim.phase, 'playing');
});

test('medal thresholds match design tiers', () => {
  assert.equal(getMedalForScore(0), 'none');
  assert.equal(getMedalForScore(9), 'none');
  assert.equal(getMedalForScore(10), 'bronze');
  assert.equal(getMedalForScore(20), 'silver');
  assert.equal(getMedalForScore(35), 'gold');
  assert.equal(getMedalForScore(50), 'platinum');
});

test('aura character theme initializes and simulates cleanly', () => {
  const sim = createSimulation(1024, 'klasik', 'aura', fixedRng);
  assert.equal(sim.birdTheme, 'aura');
  startNewRun(sim);
  assert.equal(flapBird(sim), true);
  stepSimulation(sim, 0.03, fixedRng);
  assert.equal(sim.birdTheme, 'aura');
});
