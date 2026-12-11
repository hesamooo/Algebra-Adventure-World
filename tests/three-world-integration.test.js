'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const hero = fs.readFileSync(path.join(root, 'hero-3d.mjs'), 'utf8');
const world = fs.readFileSync(path.join(root, 'world-scene-3d.mjs'), 'utf8');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/build-hero.yml'), 'utf8');

test('the full city and hero are rendered by the same bundled Three.js scene', () => {
  assert.ok(hero.includes("import { createWorld3D } from './world-scene-3d.mjs'"));
  assert.ok(hero.includes('createWorld3D(THREE, state.scene'));
  assert.ok(hero.includes('state.renderer.render(state.scene, state.camera)'));
  assert.ok(hero.includes('get worldReady()'));
  assert.ok(html.includes('hero-3d.bundle.mjs'));
  assert.ok(workflow.includes("'world-scene-3d.mjs'"));
});

test('all current gameplay world data is passed to the Three.js scene', () => {
  assert.ok(game.includes('getSceneData(){'));
  assert.ok(game.includes('staticObjects:world, dynamicObjects, buildings, npcs'));
  assert.ok(game.includes('drawDynamic(collect)'));
  assert.ok(game.includes('window.AlgebraWorldScene.draw({box:collect})'));
  assert.ok(world.includes('new THREE.InstancedMesh'));
  assert.ok(world.includes('createBuildingDetails(data.buildings || [])'));
  assert.ok(world.includes('CityTeachersAndNPCs'));
  assert.ok(world.includes('QuestAndWorkshopObjects'));
});

test('the Three.js world includes lighting, shadows and a usable fallback hero', () => {
  assert.ok(hero.includes('renderer.shadowMap.enabled = true'));
  assert.ok(hero.includes('new THREE.Fog'));
  assert.ok(world.includes('makeFallbackHero'));
  assert.ok(world.includes('updateFallback'));
  assert.ok(game.includes('if(!threeWorld)'));
});
