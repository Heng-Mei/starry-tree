import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from '../vendor/three.module.js';
import { flightDuration, flyIn, forest, frameCamera, iceRadius, impactTime, lens } from '../js/layout.js';

test('the lake leaves a narrow snow bank before the distant, non-overlapping pines', () => {
  const trees = forest();
  assert.ok(trees.length > 0);
  const treeline = Math.min(...trees.map(p => Math.hypot(p.x, p.z) - p.radius));
  assert.ok(treeline > 30);
  assert.ok(iceRadius >= .9 * treeline && iceRadius + 1.4 < treeline);
  for (let i = 0; i < trees.length; i++) {
    const a = trees[i];
    for (let j = 0; j < i; j++) {
      const b = trees[j];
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
    // The gifts occupy a ring of radius 3.2, including the corners of the wrapping.
    for (let i = 0; i < 64; i++) {
      const base = new Vector3().setFromCylindricalCoords(3.2, i * Math.PI / 32, 0).project(camera);
      assert.ok(Math.abs(base.x) < 1 && base.y > -.89, `gift outside scene at ${w}×${h}`);
    }
  }
});

test('the opening follows the falling star, arcs over the fir and settles on the reset pose', () => {
  for (const [w, h] of [[390, 844], [360, 900], [1440, 900]]) {
    const camera = new PerspectiveCamera();
    const view = frameCamera(camera, w, h);
    const target = new Vector3(0, view.center, 0);
    flyIn(camera, target, view, impactTime);
    lens(camera, camera.position.distanceTo(target) / view.distance);
    camera.updateMatrixWorld();
    const impact = new Vector3(0, .04, 0).project(camera);
    const trunk = new Vector3(0, 1, 0).project(camera);
    assert.ok(Math.abs(impact.x - trunk.x) < 1e-6 && impact.y > -.8 && impact.y < -.25);
    flyIn(camera, target, view, 1.18);
    assert.ok(camera.position.y > 1.5 && camera.position.y < 2);
    assert.ok(camera.position.y < target.y);
    flyIn(camera, target, view, 3.27);
    assert.ok(camera.position.y > 9.145 && camera.position.x < 0);
    flyIn(camera, target, view, flightDuration);
    assert.ok(camera.position.distanceTo(view.position) < 1e-6);
    assert.equal(target.y, view.center);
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
