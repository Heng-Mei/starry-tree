import * as T from 'three';
import { atmosphere, pigment, radial, random, tau, time } from './paint.js';

const radius = y => 3.02 * (1 - y / 8.35) ** .86;
const arrival = y => 1.48 + y * .433;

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
        if (length(center.xz)>12.) growth *= smoothstep(6.,11.,-(viewMatrix*vec4(center,1.)).z)*clearance(center);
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
        gl_FragColor = vec4(air(c,p)*smoothstep(.05,1.68,time),1.);
      }`,
  });
  function box(p, a, dims, scale, color, roll = 0, birth = .85) {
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

function bough(t, arm, edge) {
  const a = -tau * (2.64 * t + arm / 3);
  const curl = Math.sin(3 * a + arm + 7 * t) + .4 * Math.sin(a * 5 - t * 3);
  const y = 1 + 7 * t + (.21 * curl + .22 * edge) * (1 - .78 * t);
  return radial(a, y, radius(y) * (.84 - .09 * curl + .14 * edge));
}

function branches(dab, stream) {
  const blues = [0x071639, 0x0b244c, 0x0c3165, 0x0e4a75, 0x14607f, 0x308aa6, 0x80c4d6].map(pigment);
  for (let arm = 0; arm < 3; arm++) {
    for (let i = 0; i < 510; i++) {
      const t = random(), edge = 2 * random() - 1;
      const p = bough(t, arm, edge);
      const length = (.13 + .35 * random()) * (1 - .65 * t);
      const dir = bough(t + .001, arm, edge).sub(p).setLength(length);
      const side = bough(t, arm, edge + 1).sub(p).setLength((.036 + .07 * random()) * (1 - .58 * t));
      dir.addScaledVector(side, 2.8 * (random() - .5));
      p.addScaledVector(side, 3.6 * (random() - .5));
      const tint = blues[Math.floor((edge + 1) * 1.45 + 2.7 * random())];
      const birth = arrival(p.y) + random() * .32;
      dab(p, dir, side, tint, birth);
      if (i % 3 === 0) {
        dab(p.addScaledVector(side, .86), dir, side.multiplyScalar(.26), blues[i % 2 ? 5 : 6], birth);
      }
    }
    for (const edge of [-1, 1]) {
      stream(t => bough(t, arm, edge * 1.18), {
        count: 1520, speed: 2.17 + .34 * edge, spread: .3, width: .15,
        color: edge < 0 ? 0x377bff : 0x67d9ff, power: 1.1,
      });
    }
  }
}

function baubles(dab, glow, ball) {
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i < 3; i++) {
      const p = bough((row + .12 + random() * .8) / 8, i, 1);
      const a = Math.atan2(p.x, p.z);
      const s = (.086 + random() * .096) * (1.08 - row * .043);
      p.y -= s;
      const birth = arrival(p.y) + .37;
      const gold = (row + i) % 3 === 0;
      ball(p, s, gold ? 0xe8a735 : 0xb73634, birth);
      ball(p.clone().add(new T.Vector3(0, s, 0)), s * .21, 0xf5d476, birth);
      for (let j = 0; j < 18; j++) {
        const b = j * tau / 18;
        const tangent = radial(a + 1.57, 0, 1);
        const center = p.clone().addScaledVector(tangent, Math.sin(b) * s * .82)
          .add(radial(a, s * Math.cos(b) * .82, s * .59));
        const along = radial(a + 1.57, -Math.sin(b) * s * .26, Math.cos(b) * s * .26);
        const side = radial(a + 1.57, Math.cos(b) * s * .09, Math.sin(b) * s * .09);
        const c = Math.cos(b) > 0 ? (gold ? 0xffeb9e : 0xff9d50) : (gold ? 0xb57626 : 0x882840);
        dab(center, along, side, pigment(c), birth);
      }
      glow(p.clone().add(radial(a, s * .48, s * .92)), s * 2.32, gold ? .92 : .64);
    }
  }
}

function constellations(dab, glow, stream) {
  const lights = 28;
  function strand(t, lane = 0) {
    const a = t * tau * 4.76 - 1.36;
    const arc = Math.sin(t * lights * Math.PI) * (1 - .62 * t);
    const y = .98 + 7.18 * t - .24 * Math.cos(2 * a) * (1 - t) + lane * arc * .15;
    return radial(a, y, radius(y) + .18 + (.14 + lane * .12) * arc);
  }
  for (let i = 1; i < lights; i++) {
    const center = strand(i / lights);
    const a = Math.atan2(center.x, center.z);
    const s = .16 + random() * .106;
    glow(center, 1.25 + random() * .57, .91);
    const orbit = t => {
      const b = tau * t, r = s * (.53 + t * .68);
      return radial(a + 1.57, Math.cos(b) * r, Math.sin(b) * r).add(center);
    };
    for (let j = 0; j < 16; j++) {
      const b = j * tau / 16;
      const tangent = radial(a + 1.57, -Math.sin(b), Math.cos(b)).multiplyScalar(s * .22);
      const side = radial(a + 1.57, Math.cos(b), Math.sin(b)).multiplyScalar(s * .059);
      dab(orbit(j / 16), tangent, side, pigment(j % 3 ? 0xffc739 : 0xffefa5), arrival(center.y) + .33);
    }
    stream(orbit, { count: 49, speed: .59, spread: .064, color: 0xffcc51, width: .096, power: .76 });
  }
  for (const lane of [-1, 0, 1]) {
    stream(t => strand(t, lane), {
      count: lane ? 990 : 1950, speed: 2.2 + .41 * lane, spread: lane ? .085 : .21,
      color: lane === 1 ? 0xffdf77 : 0xffa918, width: lane ? .079 : .12, power: lane ? .71 : .9,
    });
  }
  for (let i = 0; i < 3; i++) {
    stream(t => {
      const a = tau * (t * 2.65 + i / 3);
      const y = .09 + t * 8.18;
      const r = radius(y) * (.27 + .27 * (1 - t) ** 10 + .2 * Math.cos(2 * a + 3 * t));
      return radial(a, y, r + .06);
    }, {
      count: 1120, speed: 1.82, spin: -.4, spread: .23, color: i ? 0xffae22 : 0xffdc65, width: .123, power: .96,
    });
  }
  for (let i = 0; i < 186; i++) {
    const h = 1.02 + 6.92 * (1 - Math.sqrt(random()));
    const a = random() * tau;
    const p = radial(a, h, radius(h) + random() * .4 - .18);
    glow(p, .21 + random() * .56, .79);
    dab(p, radial(a + 1.57, .024, .052), radial(a, .033, .022), pigment(0xffdd70), arrival(h));
  }
}

function crown(scene, dab, glow) {
  const center = new T.Vector3(0, 8.54, 0);
  const vertices = [], colors = [];
  const corners = Array.from({ length: 10 }, (_, i) => {
    const a = i * tau / 10, r = i % 2 ? .262 : .605;
    return [r * Math.sin(a), r * Math.cos(a), 0];
  });
  for (const turn of [false, true]) {
    const plane = turn ? corners.map(([x, y]) => [0, y, x]) : corners;
    for (let i = 0; i < 10; i++) {
      for (const z of [.18, -.18]) {
        vertices.push(...plane[i], ...plane[(i + 1) % 10], ...(turn ? [z, 0, 0] : [0, 0, z]));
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
  glow(center, 4.5, .97, true);
  for (let i = 0; i < 380; i++) {
    const a = i * 2.4, r = .57 + random() ** 2 * .51;
    const p = new T.Vector3(r * Math.sin(a), 8.54 + r * Math.cos(a), (random() - .5) * .22);
    const dir = new T.Vector3(Math.cos(a), -Math.sin(a), 0).multiplyScalar(.036 + random() * .096);
    const side = new T.Vector3(Math.sin(a), Math.cos(a), .35).multiplyScalar(.008 + random() * .015);
    const color = pigment(i % 3 ? 0xffda54 : 0xc6e4eb).multiplyScalar(1.45 - r);
    dab(p, dir, side, color, 5.08 + random() * .35);
  }
  return star;
}

export function tree(scene, dab, glow, { box, ball }, stream) {
  branches(dab, stream);
  baubles(dab, glow, ball);
  constellations(dab, glow, stream);
  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10, size = .39 + random() * .39;
    const p = radial(a, size * .41, 1.98 + random() * .78);
    const paper = [0xb6392d, 0x1e6061, 0xb07c37][i % 3];
    const ribbon = i % 3 === 2 ? 0xad3324 : 0xeaba51;
    box(p, a, [1, .82, 1], size, paper, 0, 1.79);
    box(p, a, [.15, .86, 1.02], size, ribbon, 0, 1.82);
    box(p, a, [1.02, .86, .15], size, ribbon, 0, 1.82);
    for (const side of [-1, 1]) {
      const q = p.clone().add(radial(a + 1.57, size * .49, side * .15 * size));
      box(q, a, [.38, .09, .17], size, ribbon, side * .46, 1.86);
    }
  }
  return crown(scene, dab, glow);
}
