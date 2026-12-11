'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const character = fs.readFileSync(path.join(root, 'character-model.js'), 'utf8');

test('visual modules load before the existing game loop', () => {
  const environment = html.indexOf('world-environment.js');
  const character = html.indexOf('character-model.js');
  const engine = html.indexOf('game.js');
  assert.ok(environment >= 0 && character >= 0 && engine >= 0);
  assert.ok(environment < engine);
  assert.ok(character < engine);
  assert.match(html, /academy-data\.js/);
  assert.match(html, /study-tools\.js/);
});

test('existing WebGL game calls the additive environment and character layers', () => {
  assert.match(game, /AlgebraWorldEnvironment\.decorateWorld\(\{add,tree\}\)/);
  assert.match(game, /AlgebraCharacter\.drawCharacter\(\{box\},player/);
  assert.match(game, /player\.isMoving=!!\(dx\|\|dz\)/);
  assert.match(game, /player\.isRunning=player\.isMoving/);
  assert.match(game, /keys\.ShiftLeft\|\|keys\.ShiftRight/);
  assert.match(game, /player\.isRunning\?15:8/);
  assert.match(character, /jumping:\s*\(Number\.isFinite\(actor\.y\) && actor\.y > 0\.05\)\s*\|\|\s*\(Number\.isFinite\(actor\.vy\) && actor\.vy > 0\.05\)/);
});

test('three-axis character articulation does not remove legacy yaw-only world rotations', () => {
  assert.match(game, /typeof rotation==='number'\?\{ry:rotation\}/);
  assert.match(game, /const rx=Number\.isFinite\(r\.rx\)/);
});
