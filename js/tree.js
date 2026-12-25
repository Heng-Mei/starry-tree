import * as T from 'three';
import { atmosphere, pigment, radial, random, tau, time } from './paint.js';

const { sin, cos, floor, sqrt } = Math;
const radius = t => 2.95 * Math.max(0, 1 - t) ** .84 + .055;
const birth = y => 4.94 - y * .46;

export function solids(scene) {
  const parts = [], jewels = [];
  const material = new T.ShaderMaterial({
    uniforms: { time },
    vertexShader: `
      attribute float birth;
      varying vec3 tint, n, p, local;
      ${atmosphere}
      void main() {
        float growth = smoothstep(birth-.29,birth+.12,time);
        vec3 center = instanceMatrix[3].xyz;
        vec3 offset = mat3(instanceMatrix)*position;
        n = normalize(mat3(instanceMatrix)*normal);
        p = center+growth*offset;
        tint = instanceColor;
        local = position;
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      ${atmosphere}
      varying vec3 tint, n, p, local;
      void main() {
        vec3 N = normalize(n);
        float stroke = sin(35.*local.y + 3.*sin(7.*local.x)+local.z*4.);
        float tooth = sin(78.*local.y+7.*local.x+stroke*2.);
        float sun = dot(N,normalize(vec3(-.5,.78,.54)));
        float edge = 1.-max(0.,dot(N,normalize(cameraPosition-p)));
        float v = .67+.34*sun+.078*stroke+.052*tooth;
        vec3 c = tint*v + vec3(.015,.042,.105)*(1.-sun);
        c += .17*edge*vec3(.42,.63,.91);
        if (tint.r>.91) c += tint*(.24+.09*stroke);
        c += vec3(.39,.31,.14)*smoothstep(.81,.97,sun+.08*stroke);
        gl_FragColor = vec4(air(c,p),1.);
      }`,
  });
  function box(p, a, dims, scale, color, roll, birth) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, a, roll, 'YXZ'));
    m.scale(new T.Vector3(...dims).multiplyScalar(scale)).setPosition(p);
    parts.push([m, pigment(color), birth]);
  }
  function ball(p, r, color, birth) {
    jewels.push([new T.Matrix4().makeScale(r, r, r).setPosition(p), pigment(color), birth]);
  }
  function finish() {
    for (const [list, geo] of [[parts, new T.BoxGeometry()], [jewels, new T.IcosahedronGeometry(1, 2)]]) {
      const mesh = new T.InstancedMesh(geo, material, list.length);
      const starts = new Float32Array(list.length);
      list.forEach(([m, color, birth], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, color);
        starts[i] = birth;
      });
      geo.setAttribute('birth', new T.InstancedBufferAttribute(starts, 1));
      scene.add(mesh);
    }
  }
  return { box, ball, finish };
}

export function tree(scene, dab, glow, { box, ball }, stream) {
  function jewel(p, r, color, star) {
    const a = Math.atan2(p.x, p.z);
    const at = birth(p.y) + .23;
    const height = r * 2.63;
    const thread = p.clone().add(radial(a, height * .63, 0));
    dab(thread, radial(a, height * .66, 0), radial(a + 1.57, 0, .012), pigment(0xf2b548), at);
    if (star) {
      for (let j = 0; j < 5; j++) {
        const b = tau * j / 5;
        const axis = radial(a + 1.57, r * .62 * cos(b), r * .62 * sin(b));
        const side = radial(a + 1.57, -r * .27 * sin(b), r * .27 * cos(b));
        dab(p.clone().addScaledVector(axis, .75), axis, side, pigment(j % 2 ? 0xffc04a : 0xfff3a2), at);
      }
      glow(p, r * 4.3, .58);
      return;
    }
    ball(p, r, color, at);
    ball(p.clone().add(radial(a, r, 0)), r * .24, 0xffc749, at);
    for (let i = 0; i < 12; i++) {
      const b = tau * i / 12;
      const q = p.clone().add(radial(b, -.16 * r + .08 * r * sin(3 * b), r));
      dab(q, radial(b + 1.57, .02 * r, .34 * r), radial(b, .064 * r, .05 * r), pigment(0xffc95a), at);
    }
    const glint = p.clone().add(radial(a - .42, .52 * r, .90 * r));
    dab(glint, radial(a + 1.57, r * .14, r * .19), radial(a, .14 * r, 0), pigment(0xfff8d3), at);
    glow(glint, r * 1.62, .51);
  }

  for (let i = 0; i < 45; i++) {
    const a = i * 2.4;
    dab(radial(a, .88, .24), radial(a, .96, -.05), radial(a + 1.57, 0, .087),
      pigment([0x542537, 0x773427, 0x422235, 0x261735][i % 4]), birth(.53));
  }
  const leaves = [0x051337, 0x062c45, 0x063a56, 0x0f5b75, 0x30899d, 0x62b7c9, 0xa8def0, 0xe4fcff].map(pigment);
  function cluster(a, r, y, k) {
    const branch = (u, side = 0) => {
      const b = a - u * .24 + side * (.052 + .165 * sin(u * 2.9));
      const bend = 1.45 * (1 - u) ** 2 - .31 * u ** 4;
      return radial(b, y + k * (bend - .21 * Math.abs(side)), r * (.11 + u * .89));
    };
    for (let j = 0; j < 58; j++) {
      const u = sqrt(random()), z = random() * 2 - 1;
      const p = branch(u, z);
      const dir = branch(u + .09, z * 1.46).sub(p).setLength((.18 + .32 * random()) * k);
      const across = radial(a + 1.57, .051 * k, .126 * k);
      p.y += k * (.23 * random() - .17);
      dir.y += k * (.13 * random() - .095);
      const value = floor(1.22 * random() + u * 2.3 + (1 - Math.abs(z)) * 1.79 + .46 * sin(4 * a));
      const at = birth(p.y) + .17 * u + random() * .13;
      dab(p, dir, across, leaves[Math.max(value, 0)], at);
      if (j % 3 === 0 || j % 2 === 0) {
        p.y += (.105 + random() * .052) * k;
        dab(p, dir.multiplyScalar(.81), across.multiplyScalar(.69), leaves[5 + j % 3], at + .04);
      }
    }
    return branch;
  }

  const innerBranches = [];
  for (let row = 0; row < 8; row++) {
    const t = row / 8, count = floor(14 - 9 * t);
    const k = 1 - t * .6;
    for (let i = 0; i < count; i++) {
      const a = (i + random() * .31) * tau / count + row * 2.4;
      const r = radius(t) * (.93 + random() * .17);
      const y = 1.21 + t * 7.08 + k * (.13 * sin(4 * a + row) + random() * .2);
      const branch = cluster(a, r, y, k);
      innerBranches.push([a + Math.PI / count, r * .91, y + .32 * k, k]);
      stream(branch, {
        count: 19, speed: .44, width: .053 * k, spread: .14 * k, opacity: .87,
        colors: [0x208d94, 0x6ed6ce, 0xd1ffff],
        trail: i % 2 === 0 ? { color: 0x69e8ff, phase: a / tau - t * 1.35, frequency: .52, heads: 1 } : null,
      });
      for (let j = 0; j < 5; j++) {
        const p = branch(.83 + random() * .16, random() * 1.4 - .7);
        const drop = k * (.093 + random() ** 2 * .59);
        p.y -= drop * .49;
        dab(p, radial(a, -drop, .011), radial(a + 1.57, 0, .03 * k), leaves[6 + j % 2], birth(p.y) + .13);
      }
      if ((i + row) % 3 === 0) {
        const p = branch(1.02);
        p.y -= .23 * k;
        p.add(radial(Math.atan2(p.x, p.z), 0, .14 * k));
        const color = i % 4 === 1 ? 0xffb935 : i % 2 === 0 ? 0x1faabb : 0xdc142b;
        jewel(p, (.136 + .094 * random()) * k, color, i % 3 === 0);
      }
    }
  }

  const gold = [0xba6219, 0xffad26, 0xffda67, 0xfff4ba];
  const garland = t => {
    const a = tau * (t * 3.41 - .24);
    const y = 1.27 + 6.83 * t - (.33 * sin(4 * a + .8) + .19 * cos(a)) * (1 - .78 * t);
    return radial(a, y, radius(t) * .99 + .171);
  };
  stream(garland, {
    count: 720, speed: 1.38, width: .032, spread: .039, colors: gold, opacity: .86,
    trail: { color: 0xffbb48, phase: .12, frequency: .108, heads: 4 },
  });
  for (let i = 0; i < 510; i++) {
    const t = i / 510, p = garland(t);
    const axis = garland(t + .0002).sub(p).setLength(.101 * (1 - t * .64));
    const side = new T.Vector3(0, 1, 0).cross(axis).cross(axis).setLength(.016);
    dab(p, axis, side, pigment(gold[i % 4]), birth(p.y) + .16);
    if (i % 4 === 0) {
      const s = (.7 + random() * .49) * (1 - t * .46);
      glow(p, .73 * s, .84);
      ball(p, s * .043, 0xffea8a, birth(p.y) + .15);
    }
  }

  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10, size = .39 + random() * .39;
    const p = radial(a, size * .41, 1.98 + random() * .78);
    const paper = [0xbb2623, 0x20653e, 0xb07c37][i % 3];
    const ribbon = i % 3 === 2 ? 0xad3324 : 0xeaba51;
    box(p, a, [1, .82, 1], size, paper, 0, 4.76);
    box(p, a, [.15, .86, 1.02], size, ribbon, 0, 4.79);
    box(p, a, [1.02, .86, .15], size, ribbon, 0, 4.79);
    for (const side of [-1, 1]) {
      const q = p.clone().add(radial(a + 1.57, size * .49, side * .15 * size));
      box(q, a, [.38, .09, .17], size, ribbon, side * .46, 4.83);
    }
  }

  const center = new T.Vector3(0, 8.54, 0);
  const vertices = [], colors = [];
  const corners = Array.from({ length: 16 }, (_, i) => {
    const a = i * tau / 16, r = i % 2 ? .262 : .605;
    return [r * sin(a), r * cos(a), 0];
  });
  for (const turn of [false, true]) {
    const plane = turn ? corners.map(([x, y]) => [0, y, x]) : corners;
    for (let i = 0; i < plane.length; i++) {
      for (const z of [.18, -.18]) {
        vertices.push(...plane[i], ...plane[(i + 1) % plane.length], ...(turn ? [z, 0, 0] : [0, 0, z]));
        const face = pigment(i % 2 ? 0xf4ae28 : 0xffe887);
        colors.push(...face, ...face, 1, 1, .88);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const star = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }));
  star.position.copy(center);
  scene.add(star);
  glow(center, 4.1, .64, true);
  const count = 1260, goldenAngle = Math.PI * (3 - sqrt(5));
  for (let i = 0; i < count; i++) {
    const a = i * goldenAngle, y = 1 - 2 * (i + .5) / count;
    const n = radial(a, y, sqrt(1 - y * y));
    const r = .656 + random() ** 2 * .4;
    const p = center.clone().addScaledVector(n, r);
    const dir = radial(a + Math.PI / 2, 0, .06 + random() * .105).applyAxisAngle(n, random() * tau);
    const color = pigment(i % 4 ? 0xffda54 : 0xc6e4eb).multiplyScalar(1.55 - r);
    dab(p, dir, n.multiplyScalar(.009 + random() * .014), color, 5.08 + random() * .35, 'rim');
  }
  // Draw these last to preserve the seeded positions of the main branches and decorations.
  for (const args of innerBranches) cluster(...args);
  return star;
}
