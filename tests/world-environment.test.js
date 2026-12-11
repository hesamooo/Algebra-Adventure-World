'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { decorateWorld } = require('../world-environment.js');

test('world decoration adds twelve radial exploration routes and natural landmarks', () => {
  const additions = [];
  const trees = [];
  const summary = decorateWorld({
    add(...args) { additions.push(args); },
    tree(...args) { trees.push(args); }
  });

  assert.equal(summary.routeSegments, 84);
  const continuousPathTiles = additions.filter(item => item[3] === 5.6 && item[5] === 8.2);
  assert.equal(continuousPathTiles.length, 84, 'each paving tile should bridge the eight-metre route spacing');
  assert.equal(summary.routes, 12);
  assert.ok(summary.lamps >= 24);
  assert.ok(summary.rocks >= 12);
  assert.ok(trees.length >= 24);
  assert.equal(additions.length, summary.staticObjects);
  assert.ok(additions.every(item => item.slice(0, 6).every(Number.isFinite)));
});

test('world decoration can be disabled safely when drawing helpers are unavailable', () => {
  assert.throws(() => decorateWorld(null), /drawing helpers/);
});
