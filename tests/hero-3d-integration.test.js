'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const source = fs.readFileSync(path.join(root, 'hero-3d.mjs'), 'utf8');

test('the Ara hero renderer is layered over the existing game canvas', () => {
  assert.ok(html.includes('<canvas id="heroCanvas"'));
  assert.ok(html.includes('hero-3d.mjs'));
  assert.ok(html.includes('"three/":"https://cdn.jsdelivr.net/npm/three@0.186.1/'));
  assert.ok(game.includes('AlgebraRealHero.render({player,viewMatrix:view,projectionMatrix:proj,canvas})'));
  assert.ok(game.includes('AlgebraRealHero.ready'));
});

test('the live hero uses Ara 3D Gen with a realistic rig and focused animations', () => {
  assert.ok(source.includes('ara3d@0.28.0'));
  assert.ok(source.includes('createCharacter'));
  assert.ok(source.includes('The Adventurer'));
  assert.ok(source.includes("outfit: 'none'"));
  assert.ok(source.includes('ageYears: 24'));
  assert.ok(source.includes("pattern: 'jersey'"));
  assert.ok(source.includes("pattern: 'nappa'"));
  assert.ok(source.includes('racing_jacket'));
  assert.ok(source.includes('oversized_tee'));
  assert.ok(source.includes('cargo_pants'));
  assert.ok(source.includes('backpack'));
  assert.ok(source.includes("['idle', 'walk', 'run', 'jump']"));
  assert.ok(source.includes('new THREE.AnimationMixer'));
  assert.ok(source.includes('.locomotion('));
  assert.ok(source.includes('alpha: true'));
});

test('the legacy cuboid hero remains available only as a loading/error fallback', () => {
  assert.ok(game.includes('!window.AlgebraRealHero || !window.AlgebraRealHero.ready'));
  assert.ok(game.includes('AlgebraCharacter.drawCharacter'));
});
