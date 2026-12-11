'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const source = fs.readFileSync(path.join(root, 'hero-3d.mjs'), 'utf8');
const recipe = JSON.parse(fs.readFileSync(path.join(root, 'hero.character.json'), 'utf8'));
const workflow = fs.readFileSync(path.join(root, '.github/workflows/build-hero.yml'), 'utf8');

test('the game loads a locally hosted GLB and bundles its renderer without import maps', () => {
  assert.ok(html.includes('hero-3d.bundle.mjs'));
  assert.ok(!html.includes('type="importmap"'));
  assert.ok(source.includes("new URL('./assets/hero/Algebra_Hero.glb', import.meta.url)"));
  assert.ok(source.includes("from 'three'"));
  assert.ok(source.includes('GLTFLoader'));
  assert.ok(source.includes('loadAsync(modelUrl)'));
  assert.ok(source.includes('function addPiMark(root)'));
  assert.ok(source.includes("context.fillText('π', 128, 99)"));
  assert.ok(!source.includes('esm.sh/ara3d'));
  assert.ok(game.includes('AlgebraRealHero.render({player,viewMatrix:view,projectionMatrix:proj,canvas})'));
});

test('the recipe contains the requested appearance, rig and four animation mappings', () => {
  assert.equal(recipe.kind, 'ara-character');
  assert.equal(recipe.params.name, 'Algebra_Hero');
  assert.equal(recipe.params.jacket, 'racing_jacket');
  assert.equal(recipe.params.top, 'oversized_tee');
  assert.equal(recipe.params.bottom, 'cargo_pants');
  assert.equal(recipe.params.carry, 'backpack');
  assert.equal(recipe.params.rig, 'game');
  for (const clip of ['idle', 'walk', 'run', 'jump']) {
    assert.ok(source.includes(`findClip(gltf.animations, '${clip}')`));
    assert.ok(workflow.includes(`--animations idle,walk,run,jump`));
  }
  assert.ok(workflow.includes('node scripts/check-hero-glb.mjs'));
  assert.ok(workflow.includes('git push'));
  assert.ok(workflow.includes('actions/deploy-pages@v4'));
  assert.ok(workflow.includes('esbuild@0.28.2'));
});

test('the existing educational game and fallback character remain intact', () => {
  assert.ok(game.includes('!window.AlgebraRealHero || !window.AlgebraRealHero.ready'));
  assert.ok(game.includes('AlgebraCharacter.drawCharacter'));
  assert.ok(fs.existsSync(path.join(root, 'academy-data.js')));
  assert.ok(fs.existsSync(path.join(root, 'world-mode.js')));
});
