import test from 'node:test';
import assert from 'node:assert/strict';
import { MathUtils, Scene, Vector3 } from '../vendor/three.module.js';
import { currents } from '../js/currents.js';
import { duration, gold, lettering, star } from '../js/opening.js';
import { brush, pigment } from '../js/paint.js';
import { solids, tree } from '../js/tree.js';

test('a leaf keeps its dark base underneath a fan of narrower strokes', () => {
  const scene = new Scene();
  const paint = brush(scene);
  MathUtils.seededRandom(412);
  const point = new Vector3(0, 4, 0);
  paint.dab(point, new Vector3(1, 0, 0), new Vector3(0, .3, 0), pigment(0x145954), 1.2, 'leaf');
  paint.finish([[point, 1]]);
  const { point: p, across, tint, timing } = scene.children[0].geometry.attributes;
  assert.ok(timing.count >= 6 && timing.getX(0) < .5);
  assert.ok(p.getY(2) > point.y && p.getY(3) < point.y);
  for (let i = 1; i < timing.count; i++) {
    assert.ok(timing.getX(i) > timing.getX(i - 1));
    assert.ok(p.getZ(i) > p.getZ(0) && across.getY(i) < across.getY(0));
    assert.ok(tint.getY(i) > tint.getY(0));
  }
});

test('the whole tree is blocked in together and all strokes finish before the opening ends', () => {
  const scene = new Scene();
  const paint = brush(scene);
  MathUtils.seededRandom(4007367453);
  const lamps = tree(scene, paint.dab, () => {}, solids(scene), currents(scene).stream);
  paint.finish(lamps);
  const early = new Set(), detail = new Set();
  for (const mesh of scene.children) {
    const { timing, point } = mesh.geometry.attributes;
    if (!timing) continue;
    assert.ok(timing.array.every(Number.isFinite));
    for (let i = 0; i < timing.count; i++) {
      const at = timing.getX(i);
      assert.ok(at >= 0 && at + .33 < duration);
      if (mesh.material.defines.FIR) {
        const height = Math.floor(point.getY(i));
        if (at < .5) early.add(height);
        if (at > 1 && at < gold) detail.add(height);
      }
    }
  }
  for (let h = 1; h <= 7; h++) assert.ok(early.has(h) && detail.has(h), `missing layer at height ${h}`);
  assert.ok(gold < star && star < lettering && lettering < duration && duration < 5);
});
