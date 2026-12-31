import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../vendor/three.module.js';
import { paintBody } from '../js/pigment.js';

const mesh = paintBody();
for (const [i, { start, count }] of mesh.groups.entries()) {
  test(`paint level ${i} is a closed, outward-facing solid with no open seams or collapsed faces`, () => {
    checkSolid(mesh.index.array.subarray(start, start + count));
  });
}

test('the close-up collapses onto the exact wide mesh before the switch', () => {
  const { position, normal, far_position, far_normal } = mesh.attributes;
  const at = (a, i) => new Vector3().fromBufferAttribute(a, i);
  const wide = mesh.groups[1];
  const expected = mesh.index.array.slice(wide.start, wide.start + wide.count);
  const surviving = [...new Set(expected)];
  const parent = Array.from({ length: position.count }, (_, i) => {
    const j = surviving.find(k => at(position, k).equals(at(far_position, i)));
    assert.ok(j !== undefined && at(normal, j).equals(at(far_normal, i)));
    return j;
  });
  const collapsed = [];
  for (let i = 0; i < mesh.groups[0].count; i += 3) {
    const face = mesh.index.array.slice(i, i + 3).map(k => parent[k]);
    if (new Set(face).size === 3) collapsed.push(...face);
  }
  assert.deepEqual(collapsed, [...expected]);
});

function checkSolid(indices) {
  const { position } = mesh.attributes;
  const edges = new Set();
  let volume = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = Array.from(indices.subarray(i, i + 3));
    for (const [j, a] of triangle.entries()) {
      const b = triangle[(j + 1) % 3];
      const edge = a * position.count + b;
      assert.ok(!edges.has(edge));
      edges.add(edge);
    }
    const [a, b, c] = triangle.map(k => new Vector3().fromBufferAttribute(position, k));
    const normal = b.sub(a).cross(c.sub(a));
    assert.ok(normal.lengthSq() > 1e-10);
    volume += normal.dot(a) / 6;
  }
  for (const edge of edges) {
    assert.ok(edges.has((edge % position.count) * position.count + Math.floor(edge / position.count)));
  }
  assert.ok(volume > 0);
}
