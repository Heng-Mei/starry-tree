import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from '../vendor/three.module.js';
import { flyIn, frameCamera, lens } from '../js/layout.js';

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

test('the opening lands on the reset pose and a zoom brings the whole valley closer', () => {
  const camera = new PerspectiveCamera();
  const view = frameCamera(camera, 1440, 900);
  const target = new Vector3(0, view.center, 0);
  flyIn(camera, target, view, 6);
  assert.ok(camera.position.distanceTo(view.position) < 1e-6);
  const widths = ratio => {
    camera.position.lerpVectors(target, view.position, ratio);
    lens(camera, ratio);
    camera.updateMatrixWorld();
    return [0, -22, -100].map(z =>
      new Vector3(1, 4, z).project(camera).x - new Vector3(-1, 4, z).project(camera).x);
  };
  const wide = widths(1);
  const [fir, village, sky] = widths(.6).map((w, i) => w / wide[i]);
  assert.ok(fir > village && village > sky && sky > 1);
});
