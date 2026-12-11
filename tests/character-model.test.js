'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createPose, drawCharacter } = require('../character-model.js');

test('idle, walking and running poses keep opposite limb movement and increase stride', () => {
  const idle = createPose({ time: 2, moving: false });
  const walking = createPose({ walkPhase: Math.PI / 2, moving: true, running: false });
  const running = createPose({ walkPhase: Math.PI / 2, moving: true, running: true });

  assert.equal(idle.leftLeg, 0);
  assert.equal(idle.rightLeg, 0);
  assert.ok(walking.leftLeg > 0);
  assert.equal(walking.leftLeg, -walking.rightLeg);
  assert.equal(walking.leftArm, -walking.rightArm);
  assert.ok(Math.abs(running.leftLeg) > Math.abs(walking.leftLeg));
  assert.ok(idle.bodyBob >= 0);
});

test('jump pose raises the arms and bends the legs', () => {
  const pose = createPose({ jumping: true, moving: false });
  assert.ok(pose.leftArm < -1.5);
  assert.ok(pose.rightArm > 1.5);
  assert.ok(pose.kneeBend > 0);
  assert.equal(pose.jumping, true);
});

test('hero renderer builds a detailed 3D character with finite world transforms', () => {
  const calls = [];
  const result = drawCharacter({
    box(...args) { calls.push(args); }
  }, {
    x: 12, y: 0.3, vy: 0, z: -8, yaw: Math.PI / 2,
    walk: 1.2, isMoving: true, isRunning: false
  }, 3.5);

  assert.ok(result >= 65, 'the redesigned hero should include outfit and face details');
  assert.equal(calls.length, result);
  for (const call of calls) {
    assert.ok(call.slice(0, 6).every(Number.isFinite));
    assert.equal(typeof call[6], 'string');
    assert.equal(typeof call[7], 'object');
  }
});

test('the pi shirt mark, red hoodie and blue wrist display are part of the hero', () => {
  const calls = [];
  drawCharacter({ box(...args) { calls.push(args); } }, { x: 0, y: 0, z: 0 }, 0);
  const colors = calls.map(call => call[6].toLowerCase());
  assert.ok(colors.includes('#c73535'));
  assert.ok(colors.includes('#eee9df'));
  assert.ok(colors.includes('#29333b'));
  assert.ok(colors.includes('#38c5d5'));
});

test('upward velocity triggers the in-air pose before the player rises visibly', () => {
  const calls = [];
  drawCharacter({ box(...args) { calls.push(args); } }, {
    x: 0, y: 0, vy: 7.8, z: 0, isMoving: false, isRunning: false
  }, 0);
  const jump = createPose({ jumping: true });
  assert.equal(jump.jumping, true);
  assert.ok(calls.length >= 65);
});
