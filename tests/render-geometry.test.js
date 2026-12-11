'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const helperPath = path.join(root, 'render-geometry.js');

test('static geometry builder transforms vertices, normals and per-vertex colors', () => {
  assert.equal(fs.existsSync(helperPath), true, 'render-geometry.js must provide the static geometry builder');
  const { buildStaticGeometry } = require(helperPath);
  const result = buildStaticGeometry(
    [{ x: 10, y: 2, z: 3, sx: 2, sy: 4, sz: 6, rot: 0, c: '#804020' }],
    new Float32Array([0.5, 0, 0]),
    new Float32Array([1, 0, 0])
  );

  assert.equal(result.vertexCount, 1);
  assert.deepEqual(Array.from(result.positions), [11, 2, 3]);
  assert.deepEqual(Array.from(result.normals), [1, 0, 0]);
  const expectedColors = [128 / 255, 64 / 255, 32 / 255];
  expectedColors.forEach((value, index) => {
    assert.ok(Math.abs(result.colors[index] - value) < 1e-6, 'color channel ' + index + ' should be normalized');
  });
});

test('static geometry builder rotates positions and normals around the Y axis', () => {
  assert.equal(fs.existsSync(helperPath), true, 'render-geometry.js must provide the static geometry builder');
  const { buildStaticGeometry } = require(helperPath);
  const result = buildStaticGeometry(
    [{ x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1, rot: Math.PI / 2, c: '#ffffff' }],
    new Float32Array([1, 0, 0]),
    new Float32Array([1, 0, 0])
  );

  assert.ok(Math.abs(result.positions[0]) < 1e-6);
  assert.ok(Math.abs(result.positions[2] + 1) < 1e-6);
  assert.ok(Math.abs(result.normals[0]) < 1e-6);
  assert.ok(Math.abs(result.normals[2] + 1) < 1e-6);
});

test('render draws the static world as a batch and does not resize every frame', () => {
  const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
  const match = source.match(/function render\(\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(match, 'render() function must exist');
  assert.match(match[1], /drawStaticWorld\(\)/);
  assert.match(match[1], /bindCubeAttributes\(\)/);
  assert.doesNotMatch(match[1], /world\.forEach/);
  const batch = source.match(/function drawStaticWorld\(\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(batch, 'drawStaticWorld() must exist');
  assert.equal((batch[1].match(/gl\.drawArrays\(/g) || []).length, 1, 'static world should use one draw call');
  assert.doesNotMatch(match[1], /resize\(\)/);
});

test('starting a fresh game resizes the canvas after resetting graphics quality', () => {
  const source = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
  const match = source.match(/function beginGame\(fresh\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(match, 'beginGame() function must exist');
  assert.match(match[1], /quality:'medium'/);
  assert.match(match[1], /player\.z=13;\s*\}\s*else/);
  assert.match(match[1], /resize\(\)/, 'fresh game must apply the medium-quality canvas resolution');
});
