'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../lib/krillion/engine');
const sea = require('../public/fathom-sea');

test('the ocean zones match the scored depth bands', () => {
  for (const depth of [0, 1, 120, 999, 1000, 1800, 2499, 2500, 3800, 4499, 4500, 5200, 6499, 6500, 7000]) {
    assert.equal(sea.zoneName(depth), engine.zone(depth).name, String(depth));
  }
});

test('rarer answers sink farther and longer, and a miss only bobs', () => {
  const foam = sea.dropPlan('foam', 10);
  const clever = sea.dropPlan('clever', 15);
  const school = sea.dropPlan('school', 30);
  const rare = sea.dropPlan('rare', 60);
  const deep = sea.dropPlan('deep', 85);
  const gem = sea.dropPlan('gem', 100);
  const miss = sea.dropPlan('miss', 0);
  assert.deepEqual([foam.metres, clever.metres, school.metres, rare.metres, deep.metres, gem.metres], [100, 150, 300, 600, 850, 1000]);
  assert.ok(foam.ms >= 2000 && foam.ms < clever.ms && clever.ms < school.ms && school.ms < rare.ms && rare.ms < deep.ms && deep.ms < gem.ms);
  assert.ok(gem.ms <= 4000);
  assert.equal(gem.metres / foam.metres, 10);
  assert.equal(miss.bob, true);
  assert.equal(miss.metres, 0);
  assert.ok(miss.ms < foam.ms);
  assert.ok(sea.cameraOffset(1000, 800) > sea.cameraOffset(0, 800));
  assert.equal(sea.cameraOffset(1000, 800) - sea.cameraOffset(0, 800), 1000 * sea.PX_PER_METRE);
});

test('easing starts fast and settles, and life is placed from the light into the trench', () => {
  assert.ok(sea.easeOutCubic(0.2) > 0.2);
  assert.equal(sea.easeOutCubic(0), 0);
  assert.equal(sea.easeOutCubic(1), 1);
  assert.ok(sea.LIFE.some((life) => life.kind === 'fish' && life.depth < 1000));
  assert.ok(sea.LIFE.some((life) => life.kind === 'jelly' && life.depth >= 1000 && life.depth < 4500));
  assert.ok(sea.LIFE.some((life) => life.kind === 'angler' && life.depth >= 4500));
  assert.match(sea.creatureSvg('fish'), /<svg/);
  assert.match(sea.creatureSvg('angler'), /<svg/);
  const foamLines = sea.linesForDrop(400, sea.dropPlan('foam', 10));
  const gemLines = sea.linesForDrop(400, sea.dropPlan('gem', 100));
  assert.deepEqual(foamLines.map((line) => line.points), [10]);
  assert.equal(foamLines[0].hit, true);
  assert.equal(foamLines[0].depth, 500);
  assert.equal(gemLines.filter((line) => line.hit).map((line) => line.id).join(), 'gem');
  assert.equal(gemLines.length, 6);
  assert.equal(sea.linesForDrop(0, sea.dropPlan('miss', 0)).length, 0);
  assert.ok(sea.FACTS.some((fact) => /wreck|hadal|trench|midnight|light/i.test(fact[1])));
});
