import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from '../vendor/three.module.js';
import { cottages, forest, frameCamera, iceRadius, lens } from '../js/layout.js';
import { moon } from '../js/moon.js';

test('the lake leaves a narrow snow bank before the distant, non-overlapping pines', () => {
  const trees = forest();
  assert.ok(trees.length > 0);
  const treeline = Math.min(...trees.map(p => Math.hypot(p.x, p.z) - p.radius));
  assert.ok(treeline > 30);
  assert.ok(iceRadius >= .9 * treeline && iceRadius + 1.4 < treeline);
  const objects = [...trees, ...cottages];
  for (let i = 0; i < objects.length; i++) {
    const a = objects[i];
    for (let j = 0; j < i; j++) {
      const b = objects[j];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= a.radius + b.radius);
    }
  }
});

test('initial framing keeps the star above the fir and gifts clear of the controls', () => {
  for (const [w, h] of [[320, 568], [390, 844], [360, 900], [820, 1180], [844, 390], [1440, 900]]) {
    const camera = new PerspectiveCamera();
    const { position, center } = frameCamera(camera, w, h);
    camera.position.copy(position);
    camera.lookAt(0, center, 0);
    camera.updateMatrixWorld();
    const star = new Vector3(0, 9.145, 0).project(camera);
    assert.ok(star.y < (w < h ? .57 : .94), `star overlaps greeting or top edge at ${w}×${h}`);
    const crescent = new Vector3(...moon).multiplyScalar(101).project(camera);
    assert.ok(crescent.x > star.x + .29 && crescent.x < .82 && crescent.y > .2 && crescent.y < .65,
      `crescent outside the open sky at ${w}×${h}`);
    // The gifts occupy a ring of radius 3.2, including the corners of the wrapping.
    for (let i = 0; i < 64; i++) {
      const base = new Vector3().setFromCylindricalCoords(3.2, i * Math.PI / 32, 0).project(camera);
      assert.ok(Math.abs(base.x) < 1 && base.y > -.89, `gift outside scene at ${w}×${h}`);
    }
  }
});

test('a zoom brings the whole valley closer', () => {
  const camera = new PerspectiveCamera();
  const view = frameCamera(camera, 1440, 900);
  const target = new Vector3(0, view.center, 0);
  camera.position.copy(view.position);
  camera.lookAt(target);
  const widths = ratio => {
    camera.position.lerpVectors(target, view.position, ratio);
    lens(camera, ratio);
    camera.updateMatrixWorld();
    return [0, -35, -100].map(z =>
      new Vector3(1, 4, z).project(camera).x - new Vector3(-1, 4, z).project(camera).x);
  };
  const wide = widths(1);
  const [fir, forest, sky] = widths(.6).map((w, i) => w / wide[i]);
  assert.ok(fir > forest && forest > sky && sky > 1);
});
