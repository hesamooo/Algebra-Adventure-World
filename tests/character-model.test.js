'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createPose, drawCharacter } = require('../character-model.js');

test('character pose animates opposite limbs and increases stride when running', () => {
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

test('character renderer creates an articulated 3D figure with finite world transforms', () => {
  const calls = [];
  const result = drawCharacter({
    box(...args) { calls.push(args); }
  }, {
    x: 12, y: 0.3, z: -8, yaw: Math.PI / 2,
    walk: 1.2, isMoving: true, isRunning: false
  }, 3.5);

  assert.ok(result >= 14, 'the hero should be composed of multiple articulated parts');
  assert.ok(calls.length >= 14);
  for (const call of calls) {
    assert.ok(call.slice(0, 6).every(Number.isFinite));
    assert.equal(typeof call[6], 'string');
    assert.equal(typeof call[7], 'object');
  }
});

test('jump pose lifts the arms and tucks the legs while airborne', () => {
  const pose = createPose({ jumping: true, moving: false });
  assert.ok(pose.leftArm < 0);
  assert.ok(pose.rightArm > 0);
  assert.ok(pose.leftLeg < 0);
  assert.ok(pose.rightLeg > 0);
  assert.equal(pose.jumping, true);
});
