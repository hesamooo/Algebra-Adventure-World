'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { populate } = require('../world-details.js');

test('environment details add city navigation, river, bridge and woodland geometry', () => {
  const objects = [];
  const result = populate((...args) => objects.push(args));
  assert.ok(result.count > 80);
  assert.ok(objects.length > 80);
  assert.ok(result.districts.includes('رودخانه شرقی'));
  assert.ok(result.districts.includes('پارک جنگلی جنوب‌غربی'));
  assert.ok(objects.some(([x, y, z, sx, sy, sz, color]) => Math.abs(x - 94) < 0.01 && sz > 200 && color === '#4f9bb1'));
  assert.ok(objects.some(([x, y, z, sx, sy, sz, color]) => x === -91 && z === 70 && color === '#7e9867'));
  assert.ok(objects.every(([x, y, z, sx, sy, sz]) =>
    [x, y, z, sx, sy, sz].every(Number.isFinite) && sx > 0 && sy > 0 && sz > 0
  ));
});

test('environment detail builder rejects an invalid geometry callback', () => {
  assert.throws(() => populate(null), /requires the add function/);
});
