import * as T from '../vendor/three.module.js';
import { atmosphere, oils, pigment, radial, random, tau, underpaint } from './paint.js';
import { bakeLight, garlandBase, garlandRise, lightField } from './moon.js';
import { gold, star as starTime, strokes } from './opening.js';

const { sin, cos, floor, sqrt } = Math;
const radius = t => 2.95 * Math.max(0, 1 - t) ** .84 + .055;

export function solids(scene) {
  const parts = [], loops = [], jewels = [];
  const material = new T.ShaderMaterial({
    uniforms: oils,
    vertexShader: `
      attribute vec2 appearance;
      varying float kind, birth;
      varying vec3 tint, n, p, local;
      ${atmosphere}
      void main() {
        kind = appearance.y;
        vec3 center = instanceMatrix[3].xyz;
        birth = kind == 1. ? lampStart(center.y) : appearance.x;
        if (time < birth) { gl_Position=vec4(2.,2.,2.,1.); return; }
        mat3 axes = mat3(instanceMatrix);
        n = normalize(axes*(normal/vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]))));
        p = center+axes*position;
        tint = instanceColor;
        local = position;
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      ${atmosphere}
      ${underpaint}
      ${strokes}
      varying float kind, birth;
      varying vec3 tint, n, p, local;
      void main() {
        vec3 N = normalize(n);
        vec3 eye = normalize(cameraPosition-p);
        vec3 oil = relief((local.xy+.57*local.zx)*.47);
        float pull = .44+.27*local.x+.39*local.y+.11*sin(13.*local.y)+.21*oil.r;
        vec4 field = illumination(p+.075*N);
        field.b *= lampPaint(p.y,time);
        float level = lampLevel(p.y,time);
        vec3 c = moonlit(tint,N,field,.6+.53*level);
        float edge = 1.-max(0.,dot(N,eye));
        float gloss = smoothstep(.87,1.,dot(N,normalize(moon+eye))+.14*oil.g);
        c += .15*edge*edge*vec3(.42,.63,.91)+vec3(.23,.24,.198)*gloss*field.g;
        if (kind == 1.) {
          float core = smoothstep(.22,.97,dot(N,eye)+.18*oil.g+.12*N.y);
          c = mix(vec3(.8,.317,.092),tint,core)*(.81+.26*level);
          c += vec3(.24,.25,.21)*smoothstep(.87,1.,core+.26*oil.r);
        }
        if (kind == 2.) {
          float a = atan(local.x,local.z);
          float belt = abs(local.y+.12-.116*sin(a*5.)+.058*oil.g);
          float stroke = 1.-smoothstep(.023,.056,belt);
          stroke += .76*(1.-smoothstep(.013,.039,abs(belt-.135)))*smoothstep(-.16,.78,sin(a*20.));
          vec3 leaf = vec3(.97,.68,.25)*(.68+.3*N.y+.26*field.r+.46*field.b);
          c = mix(c,leaf,stroke);
          float gleam = dot(N,normalize(eye+vec3(-.72,1.02,.27)))+.046*oil.g;
          c += vec3(.83,.73,.52)*smoothstep(.966,1.,gleam);
          c += vec3(.36,.17,.037)*field.b*smoothstep(-.16,.84,N.y+.3*oil.g);
          c += vec3(.039,.113,.122)*smoothstep(.48,.86,-N.y+.19*oil.r);
        }
        c += vec3(.205,.123,.042)*smoothstep(.18,.9,N.y+.4*oil.g)*(1.-smoothstep(.63,1.,p.y));
        c *= .72+.28*smoothstep(0.,.28,p.y);
        c = brokenColor(c,oil,.89);
        vec2 face = vec2(local.x+.53*local.z,local.y-.29*local.x+.37*local.z);
        vec4 mark = texture2D(strokes,.235*face);
        float start = birth+.128*pull;
        vec4 block = texture2D(strokes,.058*face);
        if (loaded(block,start,kind == 1. ? .014 : .076)<.04) discard;
        c = mix(paintStroke(c*.67,block),paintStroke(c,mark),loaded(mark,start+.052,.112));
        gl_FragColor = vec4(air(c,p),1.);
      }`,
  });
  function parcel(p, a, size, paper, ribbon, at) {
    function wrap(list, dims, color, birth, x = 0, y = 0, roll = 0) {
      const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, a, roll, 'YXZ'));
      const center = p.clone().add(radial(a + 1.57, size * y, size * x));
      m.scale(new T.Vector3(...dims).multiplyScalar(size)).setPosition(center);
      list.push([m, pigment(color), at + birth, 0]);
    }
    wrap(parts, [1, .82, 1], paper, 0);
    wrap(parts, [.15, .86, 1.02], ribbon, .11);
    wrap(parts, [1.02, .86, .15], ribbon, .15);
    for (const side of [-1, 1]) {
      wrap(loops, [.336, .158, 1.08], ribbon, .26, side * .157, .533, side * .41);
    }
    wrap(parts, [.132, .118, .195], ribbon, .31, 0, .483);
  }
  function ball(p, r, color, birth, kind) {
    jewels.push([new T.Matrix4().makeScale(r, r, r).setPosition(p), pigment(color), birth, kind]);
  }
  function finish() {
    const paper = new T.BoxGeometry(1, 1, 1, 4, 4, 4);
    const points = paper.attributes.position, corners = paper.attributes.normal;
    const v = new T.Vector3(), q = new T.Vector3();
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i);
      q.copy(v).clampScalar(-.456, .456);
      v.sub(q).normalize();
      corners.setXYZ(i, ...v);
      q.addScaledVector(v, .044);
      points.setXYZ(i, ...q);
    }
    for (const [list, geo] of [
      [parts, paper], [loops, new T.TorusGeometry(.5, .074, 8, 20)], [jewels, new T.IcosahedronGeometry(1, 2)],
    ]) {
      const mesh = new T.InstancedMesh(geo, material, list.length);
      const appearance = new Float32Array(list.length * 2);
      list.forEach(([m, color, birth, kind], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, color);
        appearance.set([birth, kind], i * 2);
      });
      geo.setAttribute('appearance', new T.InstancedBufferAttribute(appearance, 2));
      scene.add(mesh);
    }
  }
  return { parcel, ball, finish };
}

export function tree(scene, dab, glow, { parcel, ball }, stream) {
  const branches = [], lamps = [], contacts = [[new T.Vector3(0, .12, 0), .59]];
  function jewel(anchor, p, r, color, star) {
    const a = Math.atan2(p.x, p.z);
    const at = 1.89 + .036 * p.y + .21 * sin(a * 3);
    const thread = anchor.clone().lerp(p, .5);
    dab(thread, anchor.clone().sub(p).multiplyScalar(.69), radial(a + 1.57, 0, .012), pigment(0xb78a53), at, 'wire');
    if (star) {
      const tilt = a + 1.57 + .47 * sin(4 * a + 2.1);
      for (let j = 0; j < 5; j++) {
        const b = tau * j / 5;
        const axis = radial(tilt, r * .62 * cos(b), r * .62 * sin(b));
        const side = radial(tilt, -r * .27 * sin(b), r * .27 * cos(b));
        dab(p.clone().addScaledVector(axis, .75), axis, side, pigment(j % 2 ? 0xe69432 : 0xffe1a2), at + .04 * j, 'fir');
      }
      glow(p, r * 4.3, .58, gold + .089 * p.y);
      return;
    }
    ball(p, r, color, at, 2);
    ball(p.clone().add(radial(a, r, 0)), r * .24, 0xffc749, at, 0);
  }

  for (let i = 0; i < 45; i++) {
    const a = i * 2.4;
    dab(radial(a, .96, .18), radial(a + .41 * sin(a * 3), 1.15, -.063), radial(a - 1.57, 0, .062),
      pigment([0x553033, 0x87432d, 0x492c37, 0x311b33][i % 4]), .012 + .003 * i, 'fir');
  }
  const needles = [0x161931, 0x102b40, 0x104650, 0x145954, 0x3c7865].map(pigment);
  const snow = [0x355378, 0x486d91, 0x7796af, 0x9dbac4, 0xc9d9d4, 0xffebbf].map(pigment);
  function cluster(a, r, y, k, inner, row) {
    const sweep = .13 + .33 * random(), curl = .07 + .29 * random();
    const branch = (u, side = 0) => {
      const b = a - u * sweep + side * (.091 + .178 * sin(u * 2.63));
      const bend = 1.21 * (1 - u) ** 2 - curl * u ** 3;
      return radial(b, y + k * (bend - .19 * side * side), r * (.1 + u * .9));
    };
    for (let j = 1; j <= 10; j++) {
      const u = j * .1;
      branches.push([branch(u), k * (.27 + .2 * sin(Math.PI * u))]);
    }
    const lanes = inner ? 1 : 2;
    const cover = .41 + random() * .5;
    const group = .17 * sin(2 * a + row * 1.4) + .116 * cos(3 * a - row);
    const green = .71 + group + (inner ? -.12 : .08);
    const frost = 1.57 + .16 * cos(a + row) - .61 * group;
    for (let lane = -lanes; lane <= lanes; lane++) {
      const side = lane / lanes;
      const reach = 1 - .145 * side * side + random() * .075;
      const cap = cover - .25 * side * side;
      const count = inner ? 2 : 4;
      for (let j = 0; j < count; j++) {
        const u = (.23 + .74 * (j + random() * .8) / count) * reach;
        const z = side + (random() - .5) * .38;
        const p = branch(u, z);
        const dir = branch(u + .16, z * 1.24).sub(p).setLength((.38 + .32 * random()) * k);
        dir.y -= k * (.04 + .131 * Math.abs(z));
        const across = radial(a - u * sweep + 1.57, -.12 * k * z, (.147 + .144 * random()) * k);
        p.y += (.15 * random() - .17) * k;
        const tone = u * 2.52 + cap + 1.33 * random() + (inner ? -.86 : 0);
        const at = green + .48 * u + random() * .16;
        dab(p, dir, across, needles[Math.max(0, floor(tone))], at, 'leaf');
        if (inner || u < .39 || random() > cap) continue;
        const q = branch(u + .038, z * .95);
        q.y += (.022 + random() * .074) * k;
        const tuft = branch(u + .16, z + .32 * (random() - .69)).sub(q).setLength((.22 + .27 * random()) * k);
        const value = floor(1.74 * u + 1.12 * cap + 1.49 * random() - .56 * Math.abs(z));
        across.multiplyScalar(.53 + .31 * random());
        const white = frost + .29 * u + .068 * z;
        dab(q, tuft, across, snow[value], white, 'snow');
        if (random() < .68) {
          q.y += k * .055;
          q.addScaledVector(across, random() - .54);
          tuft.multiplyScalar(.58 + .46 * random()).addScaledVector(across, random() - .78);
          dab(q, tuft, across.multiplyScalar(.13 + .15 * random()), snow[value + 1], white + .129, 'fir');
        }
      }
    }
    return branch;
  }

  for (let row = 0; row < 8; row++) {
    const t = row / 8, count = floor(14 - 9 * t);
    const k = 1 - t * .6;
    for (let i = 0; i < count; i++) {
      const a = (i + random() * .31) * tau / count + row * 2.4;
      const r = radius(t) * (.94 + random() * .16);
      const y = 1.38 + t * 6.94 + .35 * (1 - t) ** 3 + k * (.158 * sin(4 * a + row) + random() * .22);
      const branch = cluster(a, r, y, k, false, row);
      cluster(a + Math.PI / count, r * .92, y + .39 * k, k, true, row);
      stream(branch, {
        count: 8, speed: .24, width: .062 * k, spread: .11 * k, opacity: .24,
        colors: [0x275d66, 0x608296, 0x8eaeac],
        trail: i % 3 === 0 ? { color: 0x90c7e8, phase: a / tau - t * 1.35, frequency: .31 } : null,
      });
      for (let j = 0; j < 2; j++) {
        const p = branch(.83 + random() * .16, random() * 1.4 - .7);
        const drop = k * (.093 + random() ** 2 * .32);
        p.y -= drop * .49;
        dab(p, radial(a, -drop, .112), radial(a + 1.57, 0, .035 * k), snow[j + 1], 1.89 + .23 * sin(a + row) + j * .09, 'fir');
      }
      if ((i + row) % 3 === 0) {
        const p = branch(.985);
        p.y -= .468 * k;
        p.add(radial(Math.atan2(p.x, p.z), 0, .329 * k));
        const color = i % 4 === 1 ? 0xd18334 : i % 2 === 0 ? 0x298b84 : 0xcb3538;
        jewel(branch(1.042), p, (.136 + .094 * random()) * k, color, i % 3 === 0);
      }
    }
  }

  const brass = [0x945326, 0xc98935, 0xe5a548, 0xf9cd76];
  const garland = t => {
    const a = tau * (t * 3.41 - .24);
    const y = garlandBase + garlandRise * t - (.33 * sin(4 * a + .8) + .19 * cos(a)) * (1 - .78 * t);
    return radial(a, y, radius(t) + .109 + .061 * sin(a * 3.1) - .092 * cos(a * 5.));
  };
  stream(garland, {
    count: 260, speed: .86, width: .019, spread: .018, colors: brass, opacity: .33,
    trail: { color: 0xffc36b, sweep: true },
  });
  for (let i = 0; i < 510; i++) {
    const t = i / 510, p = garland(t);
    const axis = garland(t + .0002).sub(p).setLength(.108 * (1 - t * .64));
    const side = new T.Vector3(0, 1, 0).cross(axis).cross(axis).setLength(.01);
    const at = gold - .38 + .23 * t + .067 * sin(23 * t);
    dab(p, axis, side, pigment(brass[i % 4]).multiplyScalar(.53), at, 'wire');
    if (i % 7 === 0) {
      const s = (.69 + random() * .64) * (1 - t * .38);
      lamps.push([p, s]);
      glow(p, 1.08 * s, .82, gold);
      ball(p, s * .046, i % 3 ? 0xffed9d : 0xffd285, gold, 1);
    }
  }

  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10 + .11, size = .57 + random() * .25;
    const p = radial(a, size * .41, 2.19 + random() * .56);
    const paper = [0xa53432, 0x216455, 0xba7c42][i % 3];
    const ribbon = i % 3 === 2 ? 0x952f2b : 0xe0ac60;
    contacts.push([p, size]);
    parcel(p, a, size, paper, ribbon, 1.59 + .21 * cos(3 * a));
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
  const star = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: oils, side: T.DoubleSide, vertexColors: true,
    vertexShader: `
      varying vec3 dye, p;
      void main() {
        dye = color; p = position;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float time;
      ${underpaint}
      varying vec3 dye, p;
      void main() {
        vec3 paint = relief(p.xy+.63*p.z);
        float angle = atan(p.y,p.x+p.z);
        float ray = floor(mod(4.5-angle*1.27324,4.));
        float age = time-${starTime}-.043*ray-.28*length(p)-.096*paint.r;
        if (age<0.) discard;
        vec3 base = mix(vec3(.82,.446,.105),dye,smoothstep(0.,.22,age));
        gl_FragColor = vec4(brokenColor(base,paint,.82),1.);
      }`,
  }));
  star.position.copy(center);
  scene.add(star);
  lamps.push([center, 2.45]);
  lightField.value = bakeLight(branches, lamps, contacts);
  glow(center, 4.6, .62, starTime);
  const count = 428, goldenAngle = Math.PI * (3 - sqrt(5));
  for (let i = 0; i < count; i++) {
    const a = i * goldenAngle, y = 1 - 2 * (i + .5) / count;
    const n = radial(a, y, sqrt(1 - y * y));
    const r = .565 + .31 * random() + .046 * sin(13 * y);
    const p = center.clone().addScaledVector(n, r);
    const dir = radial(a + Math.PI / 2, 0, .071 + random() * .154).applyAxisAngle(n, random() * tau);
    const color = pigment([0xf9b456, 0x88afb3, 0xfada85, 0xffcf5b, 0xffedac][i % 5]).multiplyScalar(1.7 - r);
    const arc = .5 + Math.atan2(p.x, p.y - center.y) / tau;
    dab(p, dir, n.multiplyScalar(.009 + random() * .049), color, starTime + .14 + .34 * arc + random() * .1, 'rim');
  }
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4, t = i / 21;
    const p = radial(a, 7.82 + .56 * t, .205 - .176 * t);
    dab(p, radial(a, -.23 + .31 * t, .203 - .15 * t), radial(a + 1.57, 0, .084),
      needles[2 + i % 3], .82 + .09 * sin(a), 'leaf');
  }
  return lamps;
}
