'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8');

test('the Ara hero renderer is layered over the existing game canvas', () => {
  assert.match(html, /<canvas id="heroCanvas"/);
  assert.match(html, /hero-3d\\.mjs/);
  assert.match(html, /"three\\/":"https:\\/\\/cdn\\.jsdelivr\\.net\\/npm\\/three@0\\.186\\.1\\//);
  assert.match(game, /AlgebraRealHero\\.render\\(\\{player,viewMatrix:view,projectionMatrix:proj,canvas\\}\\)/);
  assert.match(game, /AlgebraRealHero\\.ready/);
});

test('the live hero uses Ara 3D Gen with a realistic rig and focused animations', () => {
  const source = fs.readFileSync(path.join(root, 'hero-3d.mjs'), 'utf8');
  assert.match(source, /ara3d@0\\.28\\.0/);
  assert.match(source, /createCharacter/);
  assert.match(source, /The Adventurer/);
  assert.match(source, /outfit: 'none'/);
  assert.match(source, /ageYears: 24/);
  assert.match(source, /pattern: 'jersey'/);
  assert.match(source, /pattern: 'nappa'/);
  assert.match(source, /racing_jacket/);
  assert.match(source, /oversized_tee/);
  assert.match(source, /cargo_pants/);
  assert.match(source, /backpack/);
  assert.match(source, /\\['idle',\\s*'walk',\\s*'run',\\s*'jump'\\]/);
  assert.match(source, /new THREE\\.AnimationMixer/);
  assert.match(source, /\\.locomotion\\(/);
  assert.match(source, /alpha:\\s*true/);
});

test('the legacy cuboid hero remains available only as a loading/error fallback', () => {
  assert.match(game, /!window\\.AlgebraRealHero\\s*\\|\\|\\s*!window\\.AlgebraRealHero\\.ready/);
  assert.match(game, /AlgebraCharacter\\.drawCharacter/);
});
