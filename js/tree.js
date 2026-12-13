import * as T from 'three';
import { atmosphere, pigment, radial, random, tau, time } from './paint.js';

const radius = y => 3.02 * (1 - y / 8.35) ** .86;
const arrival = y => 1.48 + y * .433;

export function solids(scene, wake) {
  const parts = [], jewels = [];
  const material = new T.ShaderMaterial({
    uniforms: { time },
    vertexShader: `
      attribute float birth;
      varying vec3 tint, n, p, local;
      ${atmosphere}
      void main() {
        float growth = ${wake ? 'birth<1. ? 1. : ' : ''}smoothstep(birth-.29,birth+.12,time);
        vec3 center = instanceMatrix[3].xyz;
        if (length(center.xz)>12.) growth *= smoothstep(6.,11.,-(viewMatrix*vec4(center,1.)).z)*clearance(center);
        vec3 offset = mat3(instanceMatrix)*position;
        n = normalize(mat3(instanceMatrix)*normal);
        p = center+growth*offset;
        tint = instanceColor;
        ${wake ? `
          if (birth < 1.) {
            float age = time-(${wake});
            tint *= .12+.88*smoothstep(-.12,.21,age);
            tint += vec3(.37,.21,.084)*exp(-abs(age)*8.);
          }` : ''}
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
        gl_FragColor = vec4(air(c,p)${wake ? '' : '*smoothstep(.05,1.68,time)'},1.);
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
  const pine = [0x091f37, 0x0b3038, 0x104337, 0x18543d, 0x276948, 0x468565, 0xa3cac3].map(pigment);
  for (let arm = 0; arm < 3; arm++) {
    for (let i = 0; i < 510; i++) {
      const t = random(), edge = 2 * random() - 1;
      const p = bough(t, arm, edge);
      const length = (.13 + .35 * random()) * (1 - .65 * t);
      const dir = bough(t + .001, arm, edge).sub(p).setLength(length);
      const side = bough(t, arm, edge + 1).sub(p).setLength((.036 + .07 * random()) * (1 - .58 * t));
      dir.addScaledVector(side, 2.8 * (random() - .5));
      p.addScaledVector(side, 3.6 * (random() - .5));
      const tint = pine[Math.floor((edge + 1) * 1.45 + 2.7 * random())];
      const birth = arrival(p.y) + random() * .32;
      dab(p, dir, side, tint, birth);
      if (i % 3 === 0) {
        dab(p.addScaledVector(side, .86), dir, side.multiplyScalar(.26), pine[i % 2 ? 5 : 6], birth);
      }
    }
    for (const edge of [-1, 1]) {
      stream(t => bough(t, arm, edge * 1.18), {
        count: 290, speed: 1.04 + .18 * edge, spread: .23, width: .108, opacity: .94,
        colors: edge < 0 ? [0x0c283c, 0x0d383b, 0x124936, 0x19563f]
          : [0x114334, 0x17583e, 0x256846, 0x397d56, 0x579170, 0x8cb7ac],
      });
    }
  }
}

function baubles(dab, glow, ball) {
  for (let row = 0; row < 11; row++) {
    for (let i = 0; i < 3; i++) {
      const p = bough((row + .34 + random() * .48) / 12, i, 1);
      const a = Math.atan2(p.x, p.z);
      const s = (.128 + random() * .084) * (1.04 - row * .042);
      p.add(radial(a, -s, s * .72));
      const birth = arrival(p.y) + .37;
      const gold = (row + i) % 4 === 0;
      ball(p, s, gold ? 0xe8a735 : 0xc62b2d, birth);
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
      glow(p.clone().add(radial(a, s * .48, s * .92)), s * 1.85, gold ? .5 : .32);
    }
  }
}

function constellations(dab, glow, stream) {
  const lights = 19;
  function strand(t, lane = 0) {
    const a = t * tau * 4.76 - 1.36;
    const arc = Math.sin(t * lights * Math.PI) * (1 - .62 * t);
    const y = .98 + 7.18 * t - .24 * Math.cos(2 * a) * (1 - t) + lane * arc * .15;
    return radial(a, y, radius(y) + .18 + (.14 + lane * .12) * arc);
  }
  for (let i = 1; i < lights; i++) {
    const center = strand(i / lights);
    const a = Math.atan2(center.x, center.z);
    const s = .112 + random() * .084;
    glow(center, .86 + random() * .44, .67);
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
    stream(orbit, { count: 14, speed: .27, spread: .04, colors: [0xe9aa39, 0xffe69c], width: .023, opacity: .86 });
  }
  for (const lane of [-1, 1]) {
    stream(t => strand(t, lane), {
      count: 340, speed: 1.36 + .27 * lane, spread: .065, width: .043, opacity: .87,
      colors: [0xad7130, 0xe2a238, 0xf1c154, 0xffdf80],
    });
  }
  for (let i = 0; i < 3; i++) {
    stream(t => {
      const a = tau * (t * 2.65 + i / 3);
      const y = .09 + t * 8.18;
      const r = radius(y) * (.27 + .27 * (1 - t) ** 10 + .2 * Math.cos(2 * a + 3 * t));
      return radial(a, y, r + .06);
    }, {
      count: 310, speed: .83, spin: -.25, spread: .27, width: .132, opacity: .94,
      colors: i ? [0x092635, 0x0a353a, 0x164939, 0x205d42, 0x3d7352]
        : [0x184639, 0x39694b, 0x769266, 0xb69445, 0xe5bc60],
    });
  }
  for (let i = 0; i < 78; i++) {
    const h = 1.02 + 6.92 * (1 - Math.sqrt(random()));
    const a = random() * tau;
    const p = radial(a, h, radius(h) + random() * .4 - .18);
    glow(p, .21 + random() * .41, .45);
    dab(p, radial(a + 1.57, .024, .052), radial(a, .033, .022), pigment(0xffdd70), arrival(h));
  }
}

export function crown(scene, dab, glow, points = 5) {
  const center = new T.Vector3(0, 8.54, 0);
  const vertices = [], colors = [];
  const corners = Array.from({ length: points * 2 }, (_, i) => {
    const a = i * tau / (points * 2), r = i % 2 ? .262 : .605;
    return [r * Math.sin(a), r * Math.cos(a), 0];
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
  const count = 1260, goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const a = i * goldenAngle, y = 1 - 2 * (i + .5) / count;
    const n = radial(a, y, Math.sqrt(1 - y * y));
    const r = .656 + random() ** 2 * .4;
    const p = center.clone().addScaledVector(n, r);
    const dir = radial(a + Math.PI / 2, 0, .06 + random() * .105).applyAxisAngle(n, random() * tau);
    const color = pigment(i % 4 ? 0xffda54 : 0xc6e4eb).multiplyScalar(1.55 - r);
    dab(p, dir, n.multiplyScalar(.009 + random() * .014), color, 5.08 + random() * .35, true);
  }
  return star;
}

export function gifts(box, birth = 1.79) {
  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10, size = .39 + random() * .39;
    const p = radial(a, size * .41, 1.98 + random() * .78);
    const paper = [0xbb2623, 0x20653e, 0xb07c37][i % 3];
    const ribbon = i % 3 === 2 ? 0xad3324 : 0xeaba51;
    box(p, a, [1, .82, 1], size, paper, 0, birth);
    box(p, a, [.15, .86, 1.02], size, ribbon, 0, birth + .03);
    box(p, a, [1.02, .86, .15], size, ribbon, 0, birth + .03);
    for (const side of [-1, 1]) {
      const q = p.clone().add(radial(a + 1.57, size * .49, side * .15 * size));
      box(q, a, [.38, .09, .17], size, ribbon, side * .46, birth + .07);
    }
  }
}

export function tree(scene, dab, glow, { box, ball }, stream) {
  branches(dab, stream);
  baubles(dab, glow, ball);
  constellations(dab, glow, stream);
  gifts(box);
  return crown(scene, dab, glow);
}
