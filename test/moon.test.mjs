import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../vendor/three.module.js';
import { bakeLight, moon } from '../js/moon.js';

test('branches block sky below and moonlight behind, independently of local lights and contact shadows', () => {
  const branch = new Vector3(0, 3, 0);
  const lamp = new Vector3(-2, 2, 0), gift = new Vector3(0, .25, 1.8);
  const { data, width } = bakeLight([[branch, .66]], [[lamp, 1]], [[gift, .65]]).image;
  function sample(p) {
    const [x, y, z] = p.toArray().map((v, i) => Math.floor(width * (v / 10 + (i === 1 ? 0 : .5))));
    const index = 4 * (x + width * (y + width * z));
    return data.subarray(index, index + 4);
  }
  const below = sample(new Vector3(0, 2, 0));
  const behind = sample(branch.clone().addScaledVector(new Vector3(...moon), -1.6));
  assert.ok(below[0] < 160 && below[1] === 255);
  assert.ok(behind[0] === 255 && behind[1] < 160);
  const near = sample(lamp.clone().add(new Vector3(.4, 0, 0)))[2];
  const far = sample(lamp.clone().add(new Vector3(.8, 0, 0)))[2];
  assert.ok(sample(lamp)[2] > 170 && sample(lamp)[2] > near && near > far && far > 0);
  assert.equal(sample(gift)[2], 0);
  assert.ok(sample(gift)[3] > 200 && sample(lamp)[3] === 0);
});
