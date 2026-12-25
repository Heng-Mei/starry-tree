import * as T from 'three';
import { atmosphere, pigment, radial, random, tau, time } from './paint.js';
import { forest, iceRadius, impactTime } from './layout.js';

const { sin, cos, hypot } = Math;
const { smoothstep } = T.MathUtils;

function elevation(x, z) {
  const bank = hypot(x, z) - iceRadius;
  const hills = .46 * sin(x * .45 + z * .28) + .35 * cos(z * .65) + .18 * sin(.95 * x);
  return smoothstep(bank, 1.4, 5) * (.67 + hills)
    + .28 * smoothstep(bank, 1.4, 2.9) * (1 - smoothstep(bank, 2.9, 7))
    + smoothstep(bank, 1.4, 13.4) * (2.5 + 1.6 * hills);
}

function icePeaks() {
  T.MathUtils.seededRandom(2412);
  const slices = 1536, steps = 17, stride = steps + 1;
  const points = [], colors = [], faces = [];
  const shadow = pigment(0x101742), snow = pigment(0xa3d9ff), haze = pigment(0x67488a);
  const sun = new T.Vector3(-.86, .5, 0);
  const up = new T.Vector3(), across = new T.Vector3(), color = new T.Color();
  for (const far of [1, 0]) {
    const start = points.length;
    for (let i = 0; i < slices; i++) {
      const a = i * tau / slices;
      const ridge = 1 - Math.abs(sin(a * 6 + 1.3 * far + 1.06 * sin(a * 11)));
      const crags = 1.21 * sin(a * 32) + .94 * sin(a * 59) + .48 * sin(a * 154);
      const height = 4 + 3 * far + 8 * ridge + crags + random() * .66;
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        const b = a + .006 * sin(39 * a + t * 5);
        const rock = 2.8 * sin(29 * b + t) + sin(83 * b - 2 * t) + .53 * sin(173 * b + t);
        const r = 40 + far * 17 + t * 16 + rock + random() * .65;
        const angle = a + (1 - t) * (.111 * sin(4 * a) + .007 * random());
        const k = points.length, next = start + ((i + 1) % slices) * stride + j;
        points.push(radial(angle, t * (height + 2) - 2, r));
        if (j < steps) faces.push(k, k + 1, next, next, k + 1, next + 1);
      }
    }
    for (let i = start; i < points.length; i++) {
      const next = start + (i - start + stride) % (slices * stride);
      const base = i % stride === steps ? i - 1 : i;
      up.subVectors(points[base + 1], points[base]);
      across.subVectors(points[next], points[i]);
      const light = up.cross(across).normalize().dot(sun);
      const cap = smoothstep(points[i].y + 1.25 * random(), 4 + far * 3, 10 + far * 3);
      color.copy(shadow).lerp(snow, (.14 + cap * .86) * (.1 + .77 * smoothstep(light, .12, .68)));
      colors.push(...color.lerp(haze, .29 * far + .32 * (1 - cap)));
    }
  }
  const geometry = new T.BufferGeometry().setFromPoints(points);
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  return new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
}

export function sky(scene, [painting, wind]) {
  painting.wrapS = wind.wrapS = T.RepeatWrapping;
  const uniforms = { time, painting: { value: painting }, wind: { value: wind } };
  const dome = new T.Mesh(new T.SphereGeometry(102, 80, 42), new T.ShaderMaterial({
    uniforms,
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
        vec2 drift = (flow.xy*2.-1.) * vec2(14./8192.,14./896.);
        // The other layer carries the brushstroke while its partner wraps.
        float phase = fract(time/6.5+flow.z);
        vec3 a = textureGrad(painting,uv+drift*(.5-phase),dx,dy).rgb;
        vec3 b = textureGrad(painting,uv+drift*(.5-fract(phase+.5)),dx,dy).rgb;
        vec3 base = textureGrad(painting,uv,dx,dy).rgb;
        vec3 paint = mix(a,b,.5+.5*cos(6.283185*phase));
        float stars = smoothstep(.37,.66,max(base.r,paint.r));
        vec3 c = mix(base,paint,.48*(1.-stars));
        vec2 texel = uv*vec2(8192.,896.);
        vec3 grain = fract(floor(texel.xyx)*vec3(.1031,.1030,.0973));
        grain += dot(grain,grain.yzx+33.33);
        float fleck = fract((grain.x+grain.y)*grain.z)-.5;
        float detail = 1.-smoothstep(.8,2.,max(length(dx*vec2(8192.,896.)),length(dy*vec2(8192.,896.))));
        vec3 weave = clamp(base-textureLod(painting,uv,2.3).rgb,-.065,.065);
        c += (1.-stars)*detail*(.59*weave+fleck*(.026+.14*c));
        c *= 1.+.029*sin(421.*longitude+height*48.+time*.8)*smoothstep(.5,.9,c.r);
        c = mix(c,vec3(.021,.06,.16),smoothstep(.87,1.05,uv.y));
        c *= .13+.87*smoothstep(.05,2.1,time+height*.8);
        gl_FragColor = vec4(c,1.);
      }`,
  }));
  dome.renderOrder = 5;
  scene.add(dome);

  // One brush mark per 8×8 texels, following the same spherical projection as the underpainting.
  const marks = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  marks.instanceCount = 1024 * 112;
  const seeds = Float32Array.from({ length: marks.instanceCount * 4 }, random);
  marks.setAttribute('jitter', new T.InstancedBufferAttribute(seeds, 4));
  const clouds = new T.Mesh(marks, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform sampler2D painting, wind;
      uniform float time;
      attribute vec4 jitter;
      varying vec3 pen;
      varying vec4 ink;
      void main() {
        vec2 cell = vec2(gl_InstanceID%1024,gl_InstanceID/1024);
        vec2 center = (cell+jitter.xy)/vec2(1024.,112.);
        vec2 field = textureLod(wind,center,0.).xy*2.-1.;
        vec2 along = normalize(field);
        vec2 across = vec2(-along.y,along.x);
        vec3 tint = textureLod(painting,center,.7).rgb;
        float swirl = smoothstep(.62,.94,length(field));
        float phase = fract(time/mix(8.,5.5,swirl)+jitter.w);
        float fade = smoothstep(0.,.19,min(phase,1.-phase));
        float drift = (phase-.5)*mix(.8,1.3,swirl);
        vec2 q = position.xy;
        vec2 offset = along*(q.x+drift)*(5.+7.*jitter.x) + across*q.y*(1.8+1.75*jitter.y);
        vec2 uv = center+offset/vec2(8192.,896.);
        float a = (uv.x-.5)*6.283185, h = (uv.y-.197)/1.455;
        vec3 ray = vec3(sin(a)*cos(h),sin(h),-cos(a)*cos(h));
        float alpha = .78*fade*(1.-smoothstep(.86,1.,center.y))*(1.-smoothstep(.35,.79,tint.r));
        alpha *= smoothstep(.05,2.1,time+h*.8);
        pen = vec3(q,jitter.z*53.);
        ink = vec4(tint*(.65+.70*jitter.z),alpha);
        gl_Position = projectionMatrix*viewMatrix*vec4(ray*101.6,1.);
      }`,
    fragmentShader: `
      varying vec3 pen;
      varying vec4 ink;
      void main() {
        float x = pen.x, y = pen.y+.14*sin(2.7*x+pen.z);
        float fiber = 1.-smoothstep(.07,.31,fwidth(y));
        float hair = sin(16.*y+pen.z+1.4*x)*fiber;
        float edge = 1.-x*x-y*y*(1.3+.55*x)+.21*hair;
        float alpha = ink.a*smoothstep(0.,.29,edge)*(.83+.17*hair);
        gl_FragColor = vec4(ink.rgb,alpha);
      }`,
  }));
  clouds.frustumCulled = false;
  clouds.renderOrder = -1;
  scene.add(clouds);
}

export function valley(scene, dab) {
  const peaks = icePeaks();
  scene.add(peaks);
  const pines = forest();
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
  ctx.fillStyle = '#6596c3';
  ctx.fillRect(-32, -32, 64, 64);
  for (let i = 0; i < 700; i++) {
    const a = random() * tau, d = 5 + 34 * random();
    pool(sin(a) * d, cos(a) * d, 1 + random() * 4, i % 2 ? '#d1eaff55' : '#18386463');
  }
  const ink = pigment(0x0b2645), frost = pigment(0x86aed0);
  for (const { x, z, height: h } of pines) {
    const y = elevation(x, z);
    const a = random() * tau;
    const rows = 6 + Math.floor(h * .7);
    dab(new T.Vector3(x, y + .43 * h, z), new T.Vector3(0, h * .57, 0), radial(a, 0, h * .026), ink);
    for (let j = 0; j < rows; j++) {
      const t = j / (rows - 1);
      for (let i = 0; i < 5; i++) {
        const angle = a + j * 2.4 + (i + .23 * random()) * tau / 5;
        const w = h * (.027 + .177 * (1 - t)) * (.8 + .29 * random());
        const p = radial(angle, y + (.135 + t * .79 + .042 * random()) * h, w * .54);
        p.x += x;
        p.z += z;
        const dir = radial(angle, -h * (.065 + .055 * random() - .025 * t), .76 * w);
        const side = radial(angle + 1.57, .19 * w, .7 * w);
        const light = .5 + .5 * cos(angle - 1.);
        dab(p, dir, side, ink.clone().lerp(frost, .06 + .19 * light + .07 * random()), 0, 'leaf');
        if (random() < .24 + light * .25) {
          p.y += .027 * h;
          dab(p, dir.multiplyScalar(.86), side.multiplyScalar(.68), ink.clone().lerp(frost, .38 + .32 * light), 0, 'leaf');
        }
      }
    }
    pool(x, z, h * .44, '#061a39cb');
  }
  for (let i = 0; i < 87000; i++) {
    const r = 36 * Math.sqrt(random()), a = random() * tau;
    const x = sin(a) * r, z = cos(a) * r;
    const angle = a + .35 * sin(r * 2 + 3 * a);
    ctx.strokeStyle = random() > .49 ? '#e0f4ff42' : '#25467a32';
    ctx.lineWidth = .016 + random() * .084;
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(x + .41 * cos(angle), z - .41 * sin(angle));
    ctx.stroke();
  }
  const geometry = new T.PlaneGeometry(148, 148, 300, 300).rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) points.setY(i, elevation(points.getX(i), points.getZ(i)));
  geometry.computeVertexNormals();
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  const reflection = new T.WebGLRenderTarget(1, 1);
  const reflectedScene = { value: null };
  const project = new T.Matrix4();
  const groundMesh = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { time, surface: { value: map }, reflection: reflectedScene, project: { value: project } },
    vertexShader: `
      uniform mat4 project;
      varying vec4 reflected;
      varying vec3 p, n;
      void main() {
        p = position; n = normal;
        reflected = project*vec4(position,1.);
        gl_Position = projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      ${atmosphere}
      uniform sampler2D surface, reflection;
      varying vec4 reflected;
      varying vec3 p, n;
      void main() {
        float d = length(p.xz);
        vec3 pigment = texture2D(surface,.5+vec2(p.x,-p.z)/64.).rgb;
        float sun = clamp(dot(n,vec3(.65,.86,.4)),0.,1.);
        vec3 slope = mix(vec3(.025,.07,.18),vec3(.20,.38,.6),sun);
        slope += texture2D(surface,p.xz*.055).rgb*.18-.09;
        vec3 snow = mix(pigment*(.52+.49*sun),slope,smoothstep(17.,43.,d));
        float bank = d - ${iceRadius};
        if (bank < 1.6 && cameraPosition.y > 0.) {
          float frost = texture2D(surface,p.xz*.098).g-.55;
          float shore = bank+.36*sin(p.x*1.42+.7*p.z)+.22*sin(p.z*2.6-p.x)+.51*frost;
          vec2 uv = reflected.xy/reflected.w*.5+.5;
          uv += .004*vec2(pigment.g-.55,frost);
          vec3 image = texture2D(reflection,uv).rgb;
          float grazing = 1.-normalize(cameraPosition-p).y;
          vec3 ice = mix(vec3(.04,.19,.30),image*vec3(.86,.98,1.07),.51+.33*grazing);
          ice += vec3(.14,.26,.31)*(frost*.27+smoothstep(-2.2,.5,shore));
          ice *= .75+.25*smoothstep(1.4,3.6,d);
          snow += vec3(.14,.16,.17)*(1.-smoothstep(.2,1.6,bank));
          snow = mix(ice,snow,smoothstep(-.26,.26,shore));
        }
        float dawn = smoothstep(.4,2.6,time+.007*d);
        float wave = exp(-abs(d-(1.+(time-5.26)*16.))*.84)*step(5.26,time);
        snow = mix(vec3(.02,.046,.11),air(snow,p),dawn);
        if (time < 2.47) {
          float age = time-${impactTime};
          float band = exp(-abs(d-24.*age)*3.7)+.55*exp(-abs(d-13.*age)*5.)+.23*exp(-abs(d-9.*age)*6.);
          snow += vec3(.38,1.,.98)*band*(1.-smoothstep(1.12,2.47,time));
          snow += vec3(.15,.65,.98)*exp(-d*.44)*(1.-smoothstep(.36,1.14,time));
        }
        snow += vec3(.64,.38,.1)*wave;
        gl_FragColor = vec4(snow,1.);
      }`,
  }));
  scene.add(groundMesh);

  const mirror = new T.PerspectiveCamera(), look = new T.Vector3();
  return (renderer, camera) => {
    peaks.material.color.setScalar(.13 + .87 * smoothstep(time.value, .05, 2.1));
    reflection.setSize(Math.ceil(renderer.domElement.width / 2), Math.ceil(renderer.domElement.height / 2));
    mirror.copy(camera);
    mirror.position.y *= -1;
    camera.getWorldDirection(look);
    look.y *= -1;
    mirror.lookAt(look.add(mirror.position));
    mirror.updateMatrixWorld();
    project.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    // Keep the banks in the reflection without sampling the active render target.
    reflectedScene.value = null;
    renderer.setRenderTarget(reflection);
    renderer.render(scene, mirror);
    reflectedScene.value = reflection.texture;
  };
}
