'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const rig = require('../character-rig.js');

test('character animation transitions between idle, walk, run, jump and landing', () => {
  const state = rig.createState();
  rig.updateState(state, { moving: false }, 1 / 30);
  assert.equal(state.mode, 'idle');

  rig.updateState(state, { moving: true }, 1 / 30);
  assert.equal(state.mode, 'walk');
  assert.ok(state.moveWeight > 0);

  rig.updateState(state, { moving: true, running: true }, 1 / 30);
  assert.equal(state.mode, 'run');

  rig.updateState(state, { airborne: true }, 1 / 30);
  assert.equal(state.mode, 'jump');

  rig.updateState(state, { moving: false, airborne: false }, 1 / 30);
  assert.equal(state.mode, 'land');
});

test('animation delta is bounded and idle movement fades out smoothly', () => {
  const state = rig.createState();
  rig.updateState(state, { moving: true }, 10);
  assert.ok(state.phase <= 0.5);
  assert.ok(state.moveWeight > 0);
  for (let i = 0; i < 20; i += 1) rig.updateState(state, { moving: false }, 1 / 30);
  assert.equal(state.mode, 'idle');
  assert.ok(state.moveWeight < 0.5);
});

test('procedural character renderer produces separate body, face and limb parts', () => {
  const calls = [];
  rig.draw((...args) => calls.push(args), { x: 2, y: 0.5, z: -3, yaw: 1, color: '#d99a45', isHero: true }, rig.createState());
  assert.ok(calls.length >= 18);
  assert.ok(calls.every(call => call.length >= 10));
  assert.ok(calls.some(call => call[0] !== 2 || call[2] !== -3), 'limb and face parts should be offset around the character');
});
