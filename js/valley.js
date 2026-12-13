import * as T from 'three';
import { atmosphere, pigment, radial, random, tau, time } from './paint.js';

const { sin, cos, hypot } = Math;
const { smoothstep } = T.MathUtils;

export function elevation(x, z) {
  const d = hypot(x, z);
  const hills = .52 * sin(x * .42) + .36 * cos(z * .68) + .3 * sin((x + z) * .9);
  const ridge = Math.abs(3 * sin(z * .27 + x * .21) + 2 * sin(x * .54) + sin(z * .83));
  return smoothstep(d, 3.6, 24) * (hills + .028 * d)
    + smoothstep(d, 28, 54) * (2.6 + .57 * ridge + 1.65 * sin(z * .19) + hills * 1.4);
}

// Centers, radii and twist of the original paint field, in nocturne.webp pixels.
const eddies = [
  [-891,346,121,4.7], [-583,96,107,-4.8], [-261,244,154,5.6], [287,392,181,-6.8], [716,170,155,5.9],
  [1040,464,129,4.4], [-1040,63,121,5.89], [1370,303,195,4.2], [-1370,99,134,4.37],
  [1700,417,170,-6.91], [-1700,279,141,4.97], [2030,191,140,6.53], [-2030,137,162,-4.42],
  [2360,116,113,4.8], [-2360,386,143,5.02], [2690,403,146,-5.36], [-2690,240,159,5.46],
  [3020,224,184,4.67], [-3020,149,122,-5.48], [3350,391,197,4.14], [-3350,178,112,-6.56],
  [3680,433,193,-6.27], [-3680,281,158,-6.68], [4010,382,134,4.59], [-4010,421,182,-5.09],
].reverse();

function celestial(x, y) {
  const azimuth = x * tau / 8192;
  const altitude = ((704 - y) / 896 - .197) / 1.455;
  return new T.Vector3().setFromSphericalCoords(100, Math.PI / 2 - altitude, Math.PI - azimuth);
}

function starlight(stream) {
  for (let i = 0; i < 8; i++) {
    const left = 1024 * (i - 4);
    const local = eddies.filter(([cx, , r]) => cx + r * 3 > left && cx - r * 3 < left + 1024);
    for (const band of [46, 112, 136, 155, 227, 269, 283, 298, 319, 337, 376, 439, 479]) {
      const curve = t => {
        let x = left + t * 1024;
        const a = x * tau / 8192;
        let y = band - 47 * sin(9 * a) - 23 * sin(16 * a) - 11 * sin(34 * a);
        for (const [cx, cy, r, twist] of local) {
          const dx = x - cx, dy = y - cy;
          const angle = -twist * Math.exp(-(dx * dx + dy * dy) / (r * r));
          x = cx + dx * cos(angle) - dy * sin(angle);
          y = cy + dx * sin(angle) + dy * cos(angle);
        }
        return celestial(x, y);
      };
      const warm = band === 298 || band === 136;
      stream(curve, {
        sky: true, count: warm ? 18 : 77, speed: warm ? 2.38 : 1.55, spread: 1.34,
        width: warm ? .22 : .34, opacity: warm ? .43 : .28,
        colors: warm ? [0xb88e4c, 0xffde86] : [0x0e3574, 0x1f5899, 0x4287bb, 0x73b3c9],
      });
    }
  }
  for (const r of [74, 89, 113]) {
    stream(t => celestial(424 + r * cos(tau * t), 201 + r * sin(tau * t)), {
      sky: true, count: 45, speed: 1.52, spread: .43, width: .32, colors: [0xeac167, 0xffec9f], opacity: .54,
    });
  }
}

export function sky(scene, [painting, wind], stream) {
  starlight(stream);
  painting.wrapS = wind.wrapS = T.RepeatWrapping;
  const dome = new T.Mesh(new T.SphereGeometry(102, 80, 42), new T.ShaderMaterial({
    uniforms: { time, painting: { value: painting }, wind: { value: wind } },
    side: T.BackSide,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D painting, wind;
      uniform float time;
      varying vec3 direction;
      void main() {
        vec3 d = normalize(direction);
        float longitude = atan(d.x,-d.z)/6.283185;
        float height = asin(d.y);
        vec2 uv = vec2(.5+longitude,.197+height*1.455);
        vec2 dx = dFdx(uv), dy = dFdy(uv);
        dx.x -= round(dx.x);
        dy.x -= round(dy.x);
        vec3 flow = textureGrad(wind,uv,dx,dy).rgb;
        vec2 drift = (flow.xy*2.-1.) * vec2(25./8192.,25./896.);
        // The other layer carries the brushstroke while its partner wraps.
        float phase = fract(time*.52+flow.z);
        vec3 a = textureGrad(painting,uv+drift*(.5-phase),dx,dy).rgb;
        vec3 b = textureGrad(painting,uv+drift*(.5-fract(phase+.5)),dx,dy).rgb;
        vec3 base = textureGrad(painting,uv,dx,dy).rgb;
        vec3 paint = mix(a,b,.5+.5*cos(6.283185*phase));
        float stars = smoothstep(.37,.66,max(base.r,paint.r));
        vec3 c = mix(base,paint,.86*(1.-stars));
        c *= 1.+.045*sin(421.*longitude+height*48.+time*1.4)*smoothstep(.5,.9,c.r);
        c = mix(c,vec3(.021,.06,.16),smoothstep(.87,1.05,uv.y));
        c *= .13+.87*smoothstep(.05,2.1,time+height*.8);
        gl_FragColor = vec4(c,1.);
      }`,
  }));
  dome.renderOrder = 5;
  scene.add(dome);
}

export function valley(scene, dab, glow, box) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  ctx.translate(1024, 1024);
  ctx.scale(32, 32);
  function pool(x, z, r, color) {
    const gradient = ctx.createRadialGradient(x, z, 0, x, z, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, z - r, 2 * r, 2 * r);
  }
  ctx.fillStyle = '#274e87';
  ctx.fillRect(-32, -32, 64, 64);
  for (let i = 0; i < 700; i++) {
    const a = random() * tau, d = 5 + 34 * random();
    pool(sin(a) * d, cos(a) * d, 1 + random() * 4, i % 2 ? '#83b9dd6e' : '#0c29557d');
  }
  const clearing = ctx.createRadialGradient(0, 0, 0, 0, 0, 17);
  clearing.addColorStop(0, '#092638');
  clearing.addColorStop(.14, '#1d4f52');
  clearing.addColorStop(.23, '#427767');
  clearing.addColorStop(.36, '#6da597ed');
  clearing.addColorStop(.53, '#76a8bdab');
  clearing.addColorStop(1, '#5485be00');
  ctx.fillStyle = clearing;
  ctx.fillRect(-17, -17, 34, 34);
  function pine(x, z, h) {
    const y = elevation(x, z);
    const a = random() * tau;
    const distant = hypot(x, z) > 28;
    const ink = pigment(distant ? 0x183665 : 0x0a2b3b);
    const frost = pigment(distant ? 0x5180ae : 0x77aebe);
    const n = distant ? 14 : 42;
    dab(new T.Vector3(x, y + .43 * h, z), new T.Vector3(0, h * .57, 0), radial(a, 0, h * .075), ink);
    for (let j = 0; j < n; j++) {
      const t = (j + random()) / n;
      const angle = a + j * 2.4;
      const w = h * (.03 + .15 * (1 - t));
      const p = radial(angle, y + (.12 + t * .87) * h, w * .44);
      p.x += x;
      p.z += z;
      const dir = radial(angle, -h * (.055 + .052 * random()), w * .87);
      const side = radial(angle + 1.57, w * .26, w * .89);
      dab(p, dir, side, ink.clone().multiplyScalar(.66 + random() * .67));
      if (!distant && j % 2 === 0) {
        p.y += .03 * h;
        dab(p, dir.multiplyScalar(.92), side.multiplyScalar(.38), frost.clone().multiplyScalar(.38 + .54 * random()));
      }
    }
    pool(x, z, h * .44, '#061a39cb');
  }
  for (let i = 0; i < 1360; i++) {
    const d = 18 + random() * 35;
    const a = i * 2.4;
    pine(sin(a) * d, cos(a) * d, 1 + random() * (d > 29 ? 4.7 : 1.5));
  }
  for (let i = 0; i < 86; i++) {
    const a = i * 2.4;
    const r = 8.7 + random() * 8;
    if (Math.abs(sin(a)) < .63) continue;
    pine(r * sin(a), r * cos(a), 1.3 + random() * 2.48);
  }
  function house(x, z, size, church) {
    const y = elevation(x, z);
    const a = Math.atan2(-x, -z) + random() - .5;
    const position = (u, v, w) => new T.Vector3(x + (u * cos(a) + w * sin(a)) * size,
      y + size * v, z + (w * cos(a) - u * sin(a)) * size);
    const wall = random() > .5 ? 0x21335b : 0x293859;
    const h = church ? 2.1 : .85;
    box(position(0, h / 2 - .12, 0), a, [1.3, h + .24, 1.15], size, wall);
    box(position(0, h - .14, 0), a, [.85, .85, 1.14], size, wall, Math.PI / 4);
    box(position(0, .23, .58), a, [.23, .6, .06], size, 0x0a1935);
    box(position(.38, h + .31, -.33), a, [.16, .57, .2], size, 0x1f2c4a);
    for (const side of [-1, 1]) {
      box(position(.39 * side, h + .17, 0), a, [1.03, .14, 1.51], size, 0x8cbbdc, -.59 * side);
      const lamp = position(side * .35, h * .56, .58);
      box(lamp, a, [.18, .29, .04], size, 0xffcc52);
      box(position(side * .35, h * .57, .605), a, [.22, .037, .025], size, 0x592d20);
      glow(lamp, size * 1.36, .78);
      const window = position(side * .66, .36, 0);
      box(window, a, [.035, .23, .32], size, 0xffdb72);
      glow(window, size * 1.14, .49);
    }
    if (church) {
      for (let j = 0; j < 4; j++) {
        const angle = a + j * Math.PI / 2;
        const p = radial(angle, y + size * (h + 1.1), size * .21);
        p.x += x; p.z += z;
        dab(p, radial(angle, size * 1.09, size * -.28), radial(angle + 1.57, 0, .56 * size), pigment(0x0e254a));
      }
      glow(position(0, h + 1.94, 0), size * .66, .83);
    }
    pool(x, z, size * 1.9, '#0d1c43');
    pool(x, z + size * .7, size * 1.8, '#ffb32c99');
  }
  for (let i = 0; i < 103; i++) {
    const a = i * 2.4;
    const d = 22 + random() * 14;
    house(sin(a) * d, cos(a) * d, .91 + random() * 1.25, i % 23 === 5);
  }
  house(-14, -15, 1.44, true);
  for (let i = 0; i < 24; i++) {
    const angle = i * tau / 24;
    pool(2.42 * sin(angle), 2.42 * cos(angle), 1.02, '#091d32a2');
  }
  for (let arm = 0; arm < 5; arm++) {
    for (let j = 0; j < 68; j++) {
      const r = 2.8 + j * .25;
      const a = arm * tau / 5 + .28 * sin(r * .67) + .076 * r;
      const x = r * sin(a), z = r * cos(a);
      pool(x, z, .56 + random() * .6, '#f4c56157');
      if (j % 3 === 0) glow(new T.Vector3(x, .11 + elevation(x, z), z), .26 + random() * .6, .84);
    }
  }
  for (let i = 0; i < 87000; i++) {
    const r = 36 * Math.sqrt(random()), a = random() * tau;
    const x = sin(a) * r, z = cos(a) * r;
    const angle = a + .35 * sin(r * 2 + 3 * a);
    ctx.strokeStyle = random() > .57 ? '#bce1e84f' : r < 7.5 ? '#10344540' : '#122b5a40';
    ctx.lineWidth = .025 + random() * .13;
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(x + .64 * cos(angle), z - .64 * sin(angle));
    ctx.stroke();
  }
  const geometry = new T.PlaneGeometry(148, 148, 300, 300).rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) points.setY(i, elevation(points.getX(i), points.getZ(i)));
  geometry.computeVertexNormals();
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  scene.add(new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { time, surface: { value: map } },
    vertexShader: `
      varying vec3 p, n;
      void main() {
        p = position; n = normal;
        gl_Position = projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      ${atmosphere}
      uniform sampler2D surface;
      varying vec3 p, n;
      void main() {
        float d = length(p.xz);
        vec3 pigment = texture2D(surface,.5+vec2(p.x,-p.z)/64.).rgb;
        float sun = clamp(dot(n,vec3(.65,.86,.4)),0.,1.);
        vec3 slope = mix(vec3(.025,.07,.18),vec3(.20,.38,.6),sun);
        slope += vec3(.22,.29,.32)*smoothstep(6.,11.,p.y)*sun;
        slope += texture2D(surface,p.xz*.055).rgb*.27-.08;
        vec3 snow = mix(pigment*(.6+.46*sun),slope,smoothstep(26.,45.,d));
        float dawn = smoothstep(.4,2.6,time+.007*d);
        float wave = exp(-abs(d-(1.+(time-5.26)*16.))*.84)*step(5.26,time);
        snow = mix(vec3(.02,.046,.11),air(snow,p),dawn);
        snow += vec3(.25,.14,.04)*exp(-d*d*.47)*(1.-smoothstep(.92,2.18,time));
        snow += vec3(.64,.38,.1)*wave;
        snow += vec3(.19,.13,.035)*exp(-abs(d-3.18)*1.72)*(.81+.19*sin(time*2.+p.x))*dawn;
        gl_FragColor = vec4(snow,1.);
      }`,
  })));
}
