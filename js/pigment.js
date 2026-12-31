import { BufferGeometry, Float32BufferAttribute } from '../vendor/three.module.js';

// The brush squeezes two lips out of the top surface. The return path closes the underside.
const profile = [
  [-1, .047], [-.89, .377], [-.69, .181], [-.41, .293], [-.03, .207],
  [.32, .308], [.65, .19], [.85, .394], [1, .041], [.69, -.087],
  [-.09, -.135], [-.83, -.064],
];

export function paintBody() {
  const points = [-1, 0, 0];
  const rings = [-.966, -.896, -.781, -.491, -.223, .048, .341, .628, .812, .928, .981];
  for (const x of rings) {
    const width = Math.sqrt(1 - x ** 4) * (.92 - .058 * x);
    const load = width * (.91 + .49 * Math.exp(-((x + .78) ** 2) * 42) - .16 * x);
    for (const [y, z] of profile) points.push(x, y * width, z * load);
  }
  const tip = points.length / 3;
  points.push(1, 0, 0);
  const body = new BufferGeometry();
  body.setAttribute('position', new Float32BufferAttribute(points, 3));

  // All three index ranges share positions and the close-up normals.
  const indices = [];
  function skin(rings, section) {
    const start = indices.length;
    let first = 0;
    for (const ring of rings) {
      const next = 1 + ring * profile.length;
      for (let j = 0; j < section.length; j++) {
        const a = section[j], b = section[(j + 1) % section.length];
        if (!first) indices.push(0, next + a, next + b);
        else indices.push(first + a, next + a, first + b, next + a, next + b, first + b);
      }
      first = next;
    }
    for (let j = 0; j < section.length; j++) {
      indices.push(first + section[j], tip, first + section[(j + 1) % section.length]);
    }
    body.addGroup(start, indices.length - start);
  }
  skin(rings.map((_, i) => i), profile.map((_, i) => i));
  body.setIndex(indices);
  body.computeVertexNormals();
  const broad = [0, 2, 5, 8, 10], outline = [0, 1, 4, 7, 8, 10];
  skin(broad, outline);
  skin([2, 5, 8], [0, 1, 7, 8, 10]);
  body.setIndex(indices);
  body.setDrawRange(0, body.groups[0].count);

  // Collapse the extra rings onto surviving vertices before changing the index range.
  const parent = [0];
  for (let i = 0; i < rings.length; i++) {
    const ring = broad.reduce((a, b) => Math.abs(i - a) <= Math.abs(i - b) ? a : b);
    for (const edge of [0, 1, 1, 4, 4, 4, 7, 7, 8, 8, 10, 0]) {
      parent.push(1 + ring * profile.length + edge);
    }
  }
  parent.push(tip);
  for (const name of ['position', 'normal']) {
    const src = body.attributes[name], dst = src.clone();
    parent.forEach((j, i) => dst.copyAt(i, src, j));
    body.setAttribute(`far_${name}`, dst);
  }
  return body;
}
