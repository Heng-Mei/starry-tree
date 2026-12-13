import * as T from 'three';
import { atmosphere, pigment, radial, random, tau, time } from '../js/paint.js';

const { sin, cos, hypot } = Math;
const { smoothstep } = T.MathUtils;

function ranges(scene, ice, velvet) {
  const positions = [], colors = [], faces = [];
  const shadow = pigment(ice ? 0x101742 : velvet ? 0x1a1032 : 0x0b2059);
  const snow = pigment(ice ? 0xa3d9ff : velvet ? 0xce5d54 : 0x71b9fa);
  const haze = pigment(ice ? 0x67488a : velvet ? 0xa03856 : 0x3c6cad);
  const sun = new T.Vector3(-.86, .5, 0);
  for (const far of [1, 0]) {
    const n = ice ? 1536 : 960, m = 17, start = positions.length / 3;
    const ring = [];
    for (let i = 0; i < n; i++) {
      const a = i * tau / n;
      const ridge = 1 - Math.abs(sin(a * 6 + 1.3 * far + 1.06 * sin(a * 11)));
      const crags = 1.21 * sin(a * 32) + .94 * sin(a * 59) + .48 * sin(a * 154);
      const h = 4 + 3 * far + (ice ? 8 : 4.7) * ridge + crags + random() * .66;
      for (let j = 0; j <= m; j++) {
        const t = j / m;
        const b = a + .006 * sin(39 * a + t * 5);
        const rock = 2.8 * sin(29 * b + t) + sin(83 * b - 2 * t) + .53 * sin(173 * b + t);
        const r = 40 + far * 17 + t * 16 + rock + random() * .65;
        const p = radial(a + (1 - t) * (.111 * sin(4 * a) + .007 * random()), t * (h + 2) - 2, r);
        ring.push(p);
        positions.push(...p);
        const k = start + i * (m + 1) + j, next = start + ((i + 1) % n) * (m + 1) + j;
        if (j < m) faces.push(k, k + 1, next, next, k + 1, next + 1);
      }
    }
    ring.forEach((p, i) => {
      const v = ring[(i + m + 1) % ring.length].clone().sub(p);
      const u = i % (m + 1) < m ? ring[i + 1].clone().sub(p) : p.clone().sub(ring[i - 1]);
      const l = u.cross(v).normalize().dot(sun);
      const cap = smoothstep(p.y + 1.25 * random(), 4 + far * 3, 10 + far * 3);
      const c = shadow.clone().lerp(snow, (.14 + cap * .86) * (.1 + .77 * smoothstep(l, .12, .68)));
      c.lerp(haze, .29 * far + .32 * (1 - cap));
      colors.push(...c);
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(faces);
  scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
}

export function landscape(scene, dab, glow, box, ice, velvet, wake) {
  ranges(scene, ice, velvet);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1536;
  const ctx = canvas.getContext('2d');
  ctx.translate(768, 768);
  ctx.scale(24, 24);
  function pool(x, z, r, hex) {
    const gradient = ctx.createRadialGradient(x, z, 0, x, z, r);
    gradient.addColorStop(0, hex);
    gradient.addColorStop(1, hex.slice(0, 7) + '00');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, z - r, r * 2, r * 2);
  }
  function hill(x, z) {
    const r = hypot(x, z);
    const h = .46 * sin(x * .45 + z * .28) + .35 * cos(z * .65) + .18 * sin(.95 * x);
    if (ice) {
      if (r < 10) return -.93 * smoothstep(r + .16 * sin(3 * x + z), 3.25, 4.5);
      return -.88 + smoothstep(r, 24, 29) * (1.55 + h) + smoothstep(r, 30, 42) * (2.5 + 1.6 * h);
    }
    return smoothstep(r, 4, 18) * (h + .04 * r) + smoothstep(r, 22, 44) * (3.7 + 1.4 * h);
  }
  ctx.fillStyle = ice ? '#5487ab' : velvet ? '#5b4164' : '#214e93';
  ctx.fillRect(-32, -32, 64, 64);
  for (let i = 0; i < 680; i++) {
    const a = random() * tau, r = 2 + random() * 34;
    pool(sin(a) * r, cos(a) * r, 1 + random() * 6, i % 3 ? '#d2e7ff52' : '#07184295');
  }
  pool(0, 0, 9, ice ? '#b7ecff' : velvet ? '#ffe1bb' : '#87d5e6');
  pool(0, 0, 3.76, '#041130');
  for (let i = 0; i < 62000; i++) {
    const r = Math.sqrt(random()) * 36, a = random() * tau;
    const x = r * sin(a), z = r * cos(a), angle = a + .42 * cos(2 * r + a * 3);
    ctx.strokeStyle = random() > .54 ? '#e5f3ff51' : '#09184259';
    ctx.lineWidth = .023 + random() * .106;
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(x + .53 * cos(angle), z - .53 * sin(angle));
    ctx.stroke();
  }
  function spruce(x, z, size, cypress = false) {
    const base = new T.Vector3(x, hill(x, z), z);
    const n = size > 4 ? 97 : size > 2 ? 39 : 16;
    const dark = pigment(velvet ? 0x201632 : ice ? 0x052338 : 0x031933);
    const top = pigment(velvet ? 0xce81a1 : ice ? 0x94d8ec : 0x4484be);
    dab(base.clone().add(new T.Vector3(0, .44 * size, 0)), new T.Vector3(0, .57 * size, 0), radial(x, 0, .052 * size), dark);
    for (let k = 0; k < n; k++) {
      const f = (k + random()) / n, a = k * 2.4;
      const w = size * (.18 * (1 - f) + .025) * (.8 + random() * .46);
      const p = radial(a, size * (.09 + .89 * f), w * (cypress ? .24 : .44)).add(base);
      const axis = radial(a, size * (cypress ? .117 : -.076), w * (cypress ? .28 : .82));
      const side = radial(a + 1.57, w * .24, w * .72);
      dab(p, axis, side, dark.clone().lerp(top, .35 * random()));
      if (k % 3 === 1) {
        p.y += .032 * size;
        dab(p, axis.multiplyScalar(.93), side.multiplyScalar(.44), dark.clone().lerp(top, .33 + random() * .65));
      }
    }
    pool(x, z, size * .51, '#030b28ed');
  }
  for (let i = 0; i < 1040; i++) {
    const a = i * 2.4, r = (ice ? 28 : velvet ? 26 : 20) + random() * 20;
    spruce(sin(a) * r, cos(a) * r, .9 + random() * (ice ? 2.5 : 3.23));
  }
  function chalet(x, z, s, tower) {
    const base = hill(x, z);
    const a = Math.atan2(-x, -z) + (random() - .5) * .95;
    const p = (u, v, w) => new T.Vector3(x + s * (u * cos(a) + w * sin(a)), base + s * v, z + s * (w * cos(a) - u * sin(a)));
    const rows = tower ? 4 : velvet ? 1 + Math.floor(random() * 3) : 1;
    const h = rows * .71 + .27;
    const ink = velvet ? 0x401934 : 0x132342;
    const wall = velvet ? 0x71344a : ice ? 0x172747 : 0x263458;
    const snow = velvet ? 0xe2afac : 0x93c1eb;
    box(p(0, h / 2 - .2, 0), a, [1.33, h + .4, 1.32], s, wall);
    box(p(0, h - .08, 0), a, [.91, .91, 1.32], s, wall, Math.PI / 4);
    box(p(0, .23, .675), a, [.25, .65, .07], s, ink);
    if (tower) {
      for (let i = 0; i < 16; i++) {
        const w = 1.59 - .095 * i;
        box(p(0, h + .14 * i, 0), a, [w, .18, w], s, i === 0 ? 0xb88242 : ink);
      }
      box(p(0, h + 2.45, 0), a, [.055, .9, .055], s, 0xe9993a);
      glow(p(0, h + 2.88, 0), .79 * s, .87);
    } else {
      box(p(.4, h + .36, -.27), a, [.2, .78, .25], s, ink);
      for (const side of [-1, 1]) {
        box(p(side * .41, h + .24, 0), a, [1.12, .18, 1.69], s, ink, -.72 * side);
        box(p(side * .41, h + .34, 0), a, [1.15, .11, 1.7], s, snow, -.72 * side);
      }
    }
    for (let j = 0; j < rows; j++) {
      const h = .5 + j * .71;
      for (const side of [-1, 1]) {
        const lamp = p(side * .33, h, .67);
        box(lamp, a, [.19, .31, .045], s, 0xffb842);
        box(p(side * .33, h, .705), a, [.26, .043, .03], s, 0x763820);
        glow(lamp, s * .91, velvet ? .53 : .76);
        box(p(side * .67, h, .08), a, [.037, .28, .28], s, 0xffbb57);
      }
    }
    pool(x, z, 1.6 * s, '#0c0d2a');
    pool(x - sin(-a) * s, z + cos(a) * s, s * 2, '#ff942dae');
  }
  const houses = ice ? 39 : velvet ? 93 : 54;
  for (let i = 0; i < houses; i++) {
    const a = i * 2.4, r = ice ? 28 + random() * 4 : velvet ? 16 + random() * 14 : 18 + random() * 13;
    chalet(sin(a) * r, cos(a) * r, .82 + random() * (ice ? .64 : .93), velvet && i % 13 === 3);
  }
  if (!ice) {
    chalet(-13, -10, 1.07, true);
    for (let i = 0; i < 49; i++) {
      const a = i * 2.4, r = 9 + random() * 11;
      if (cos(a) < .65) spruce(r * sin(a), r * cos(a), 1.52 + random() * 2.02);
    }
    if (!velvet) {
      for (const [x, z, h] of [[-9.4, 1.7, 5.8], [-8.6, 1, 4.49], [7.88, -.8, 4.8], [8.8, -.18, 6.31]]) spruce(x, z, h, true);
    }
    for (let arm = 0; arm < 5; arm++) {
      for (let j = 0; j < 86; j++) {
        const r = 3.1 + j * .204;
        const a = arm * tau / 5 + .3 * sin(.54 * r) + .08 * r;
        const x = sin(a) * r, z = cos(a) * r;
        const y = hill(x, z);
        pool(x, z, .47 + random() * .63, velvet ? '#ffd25c32' : '#ffe29137');
        if (j % 4 === 0) glow(new T.Vector3(x, y + .1, z), .49, .81);
        if (j % 19 === 13 && cos(a) < .6) {
          const h = velvet ? 1.84 : 1.05;
          box(new T.Vector3(x, y + h * .47, z), a, [.07, h, .07], 1, 0x251329);
          const lamp = new T.Vector3(x, y + h, z);
          box(lamp, a, [.23, .42, .23], 1, 0xffcb55);
          for (const k of [-1, 1]) box(new T.Vector3(x, lamp.y + .22 * k, z), a, [.32, .07, .32], 1, 0x35182c);
          for (const k of [-1, 1]) {
            const strut = lamp.clone().add(radial(a + k * .82, 0, .173));
            box(strut, a, [.03, .42, .03], 1, 0x23132c);
          }
          box(new T.Vector3(x, lamp.y + .3, z), a, [.21, .12, .21], 1, 0x291934);
          glow(lamp, 2.14, 1);
          pool(x, z, 2.4, '#ff732dc2');
        }
      }
    }
  }
  const g = new T.PlaneGeometry(116, 116, 268, 268).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  scene.add(new T.Mesh(g, new T.ShaderMaterial({
    uniforms: { time, surface: { value: map } },
    vertexShader: `
      varying vec3 p, n;
      void main() {
        p = position; n = normal;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      ${atmosphere}
      varying vec3 p, n;
      uniform sampler2D surface;
      void main() {
        ${ice ? 'if (p.y < -.18) discard;' : ''}
        vec3 c = texture2D(surface,.5+vec2(p.x,-p.z)/64.).rgb;
        float d = length(p.xz);
        float a = atan(p.x,p.z);
        float sun = clamp(dot(n,vec3(.68,.8,-.42)),.0,1.);
        c *= (.46+.64*sun)*(1.-.51*smoothstep(18.,39.,d));
        float wave = exp(-abs(d-(1.+(time-5.26)*14.))*.94)*step(5.26,time);
        c = air(c,p);
        ${ice ? `
          float reach = 24.*(time-(${wake}));
          c *= .28+.72*smoothstep(-1.,4.,reach);
          c += vec3(.16,.48,.58)*exp(-abs(reach)*.92);
        ` : velvet ? `
          float reach = 14.*(time-(${wake}));
          float edge = reach+.25*sin(7.*a+d);
          c *= .24+.76*smoothstep(-1.,4.,edge);
          c += vec3(.72,.31,.063)*exp(-abs(edge)*.92);
          c += vec3(.72,.24,.04)*exp(-length(p.xz-vec2(-6.7,11.69))*.63)*(1.-smoothstep(1.,2.,time));
        ` : `
          float spin = a*5.-.42*d+2.*sin(.83*d)-time*1.84;
          float edge = time*(6.2+5.*time)-d*(1.+.14*sin(spin))+.088*sin(9.*a+d*6.);
          c *= .12+.88*smoothstep(-.2,2.,edge);
          c += mix(vec3(.13,.49,.73),vec3(1.,.62,.12),smoothstep(-.54,.81,cos(spin)))
             *exp(-abs(edge)*1.66)*(.68+.26*sin(a*42.+d));
          c += vec3(.88,.5,.15)*exp(-d*.82)*(1.-smoothstep(.42,1.69,time));
        `}
        c += vec3(.46,.25,.071)*(wave+exp(-abs(d-3.09)*3.)*(.52+.16*sin(a*15.+time)));
        gl_FragColor = vec4(c,1.);
      }`,
  })));
}

export function lake(scene) {
  const target = new T.WebGLRenderTarget(1, 1);
  const mirror = new T.PerspectiveCamera();
  const project = new T.Matrix4();
  const surface = new T.Mesh(new T.CircleGeometry(31, 96).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { time, reflection: { value: target.texture }, project: { value: project } },
    vertexShader: `
      uniform mat4 project;
      varying vec4 reflected;
      varying vec2 water;
      void main() {
        water = position.xz;
        reflected = project*modelMatrix*vec4(position,1.);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform sampler2D reflection;
      varying vec4 reflected;
      varying vec2 water;
      void main() {
        vec2 uv = reflected.xy/reflected.w*.5+.5;
        float waves = sin(water.y*25.+time*1.1+3.*sin(.82*water.x+water.y*2.));
        waves += .63*sin(water.y*53.-time*1.7+sin(3.*water.x+water.y*4.));
        float shimmer = sin(156.*uv.y+5.*sin(uv.x*83.+uv.y*34.)+.87*time);
        uv.y += waves*.006+shimmer*.002;
        uv.x += .0016*waves;
        vec3 c = texture2D(reflection,uv).rgb;
        c = mix(c*vec3(.83,.96,1.11),vec3(.017,.117,.22),.28);
        c += vec3(.04,.13,.16)*(.28*waves+.16*shimmer+.5);
        c += vec3(.12,.28,.31)*exp(-abs(length(water)-3.7)*3.);
        float r = distance(water,vec2(5.65,9.43));
        float age = time-.21;
        float ripple = r-24.*age+.044*waves;
        c *= .19+.81*(1.-smoothstep(-2.6,.33,ripple));
        float band = exp(-abs(ripple)*3.7)+.55*exp(-abs(r-13.*age)*5.)+.23*exp(-abs(r-9.*age)*6.);
        c += vec3(.38,1.,.98)*band*(1.-smoothstep(1.12,2.47,time));
        c += vec3(.15,.65,.98)*exp(-r*.76)*(1.-smoothstep(.36,1.14,time));
        gl_FragColor = vec4(c,1.);
      }`,
  }));
  surface.position.y = -.18;
  scene.add(surface);
  const look = new T.Vector3();
  return (renderer, camera) => {
    target.setSize(Math.ceil(renderer.domElement.width * .54), Math.ceil(renderer.domElement.height * .54));
    mirror.copy(camera);
    mirror.position.y = 2 * surface.position.y - camera.position.y;
    camera.getWorldDirection(look);
    look.y *= -1;
    mirror.lookAt(look.add(mirror.position));
    mirror.updateMatrixWorld();
    project.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    surface.visible = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, mirror);
    surface.visible = true;
  };
}
