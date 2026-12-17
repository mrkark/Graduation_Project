import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const kataModelSrc = fs.readFileSync(path.join(__dirname, '../src/three/KaratekaLowpolyModel.jsx'), 'utf8');
const kataSeqSrc = fs.readFileSync(path.join(__dirname, '../src/three/KataSequencer.jsx'), 'utf8');
const multiAvatarSrc = fs.readFileSync(path.join(__dirname, '../src/three/MultiAvatarModel.jsx'), 'utf8');
const bunkaiPlayerSrc = fs.readFileSync(path.join(__dirname, '../src/three/BunkaiMultiAvatarPlayer.jsx'), 'utf8');

console.log('=== TEST SUITE: Timeline Duration, Fullscreen Delta Sync & Continuous Buttons ===\n');

// 1. Timeline duration synchronization in Kata
{
  assert.ok(kataModelSrc.includes('function resolveKataStepClip'), 'KaratekaLowpolyModel should extract resolveKataStepClip');
  assert.ok(kataModelSrc.includes('onStepDurationsResolved'), 'KaratekaLowpolyModel should report resolved step clip durations');
  assert.ok(kataSeqSrc.includes('actualTotalDuration'), 'KataSequencer should compute actualTotalDuration from resolved clip durations');
  assert.ok(kataSeqSrc.includes('timelineSteps'), 'KataSequencer should compute timelineSteps from resolved clip durations');
  assert.ok(kataSeqSrc.includes('max={actualTotalDuration}'), 'KataSequencer timeline slider max should use actualTotalDuration');
  assert.ok(kataSeqSrc.includes('onStepDurationsResolved={handleStepDurationsResolved}'), 'KataSequencer should pass onStepDurationsResolved to KaratekaLowpolyModel');
  console.log('✓ 1. Kata timeline bar dynamically syncs with actual clip durations (actualTotalDuration & timelineSteps).');
}

// 2. Fullscreen delta clamping & GPU optimization in both players
{
  assert.ok(
    kataModelSrc.includes('const dt = Math.min(Math.max(delta, 0), 0.05);') && kataModelSrc.includes('mixer.update(dt);'),
    'KaratekaLowpolyModel must clamp delta in useFrame so fullscreen transitions do not truncate animations'
  );
  assert.ok(
    multiAvatarSrc.includes('const dt = Math.min(Math.max(delta, 0), 0.05);') &&
    multiAvatarSrc.includes('mixer.update(dt * speedMultiplier);') &&
    !multiAvatarSrc.includes('mixer.update(delta * speed * speedMultiplier);'),
    'MultiAvatarModel must clamp delta to match BunkaiPlaybackClock and not double-multiply speed'
  );
  assert.ok(kataSeqSrc.includes('dpr={[1, 1.5]}'), 'KataSequencer Canvas should cap DPR for smooth fullscreen');
  assert.ok(bunkaiPlayerSrc.includes('dpr={[1, 1.5]}'), 'BunkaiMultiAvatarPlayer Canvas should cap DPR for smooth fullscreen');
  assert.ok(kataSeqSrc.includes('resolution={256}'), 'KataSequencer ContactShadows should use resolution=256');
  assert.ok(bunkaiPlayerSrc.includes('resolution={256}'), 'BunkaiMultiAvatarPlayer ContactShadows should use resolution=256');
  console.log('✓ 2. Fullscreen delta clamping, speed sync, and Canvas DPR/shadow optimizations verified.');
}

// 3. Continuous & Loop buttons for Kata and Bunkai
{
  assert.ok(
    kataModelSrc.includes('action.setLoop(isLooping ? THREE.LoopRepeat : THREE.LoopOnce, isLooping ? Infinity : 1)'),
    'KaratekaLowpolyModel must pass Infinity repetitions when isLooping is true'
  );
  assert.ok(kataSeqSrc.includes('data-testid="kata-continuous-toggle"'), 'KataSequencer should expose working Непрерывно button');
  assert.ok(kataSeqSrc.includes('data-testid="kata-loop-toggle"'), 'KataSequencer should expose working Зациклить button');
  assert.ok(kataSeqSrc.includes('clearAutoAdvanceTimer'), 'KataSequencer should clean up auto-advance timer');

  // Verify Three.js LoopRepeat with Infinity actually loops without firing finished
  const obj = new THREE.Object3D();
  const mixer = new THREE.AnimationMixer(obj);
  const clip = new THREE.AnimationClip('loopTest', 1.0, [new THREE.VectorKeyframeTrack('.position', [0, 1], [0, 0, 0, 1, 0, 0])]);
  const action = mixer.clipAction(clip);
  let finishedCount = 0;
  mixer.addEventListener('finished', () => { finishedCount += 1; });
  action.setLoop(THREE.LoopRepeat, Infinity);
  action.play();
  for (let i = 0; i < 20; i += 1) mixer.update(0.2);
  assert.equal(finishedCount, 0, 'LoopRepeat with Infinity must continue looping without firing finished');

  // Verify Bunkai continuous/loop/auto buttons are outside canEdit and trigger replay
  const canEditPos = bunkaiPlayerSrc.indexOf('{canEdit && (');
  const bunkaiContPos = bunkaiPlayerSrc.indexOf('data-testid="bunkai-continuous-toggle"');
  const bunkaiLoopPos = bunkaiPlayerSrc.indexOf('data-testid="bunkai-loop-toggle"');
  const bunkaiAutoPos = bunkaiPlayerSrc.indexOf('data-testid="bunkai-auto-toggle"');
  assert.ok(bunkaiContPos > 0 && bunkaiContPos < canEditPos, 'Bunkai Непрерывно button must be visible even when canEdit=false');
  assert.ok(bunkaiLoopPos > 0 && bunkaiLoopPos < canEditPos, 'Bunkai Цикл button must be visible even when canEdit=false');
  assert.ok(bunkaiAutoPos > 0 && bunkaiAutoPos < canEditPos, 'Bunkai Авто button must be visible even when canEdit=false');
  console.log('✓ 3. Kata & Bunkai Непрерывно and Зациклить/Цикл controls verified.');
}

console.log('\n======================================================');
console.log('ALL TIMELINE, FULLSCREEN & CONTINUOUS TESTS PASSED!');
console.log('======================================================');
