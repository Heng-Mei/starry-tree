import * as T from '../vendor/three.module.js';
import { impasto, oils, pigment, random, time } from './paint.js';
import { garlandLight } from './moon.js';
import { duration } from './opening.js';

const samples = 192;

const samplePath = `
  uniform highp sampler2D paths;
  vec3 samplePath(float row, float t, out vec3 tangent) {
    float x = t*float(textureSize(paths,0).x-1);
    ivec2 index = ivec2(int(x),int(row));
    vec3 a = texelFetch(paths,index,0).xyz;
    vec3 b = texelFetch(paths,index+ivec2(1,0),0).xyz;
    tangent = b-a;
    return mix(a,b,fract(x));
  }
`;

// Branches use equal arc lengths. Garland samples keep the same parameter as the lamp sweep.
export function currents(scene) {
  const rows = [], strokes = [], guides = [];
  function stream(curve, { count, speed, width, spread, colors, opacity, trail }) {
    const path = new T.Curve();
    path.getPoint = curve;
    path.arcLengthDivisions = samples * 2;
    const points = trail?.sweep ? path.getPoints(samples - 1) : path.getSpacedPoints(samples - 1);
    const length = path.getLength();
    const row = rows.length / (samples * 4);
    for (const p of points) rows.push(...p, 0);
    if (trail) guides.push({ row, ...trail });
    const palette = colors.map(pigment);
    for (let i = 0; i < count; i++) {
      const seed = random();
      const size = width * (.25 + .5 * random());
      const reach = size * (3 + 4 * random());
      const hue = palette[Math.floor(random() * palette.length)];
      strokes.push(row, random(), speed / length * (.84 + .32 * seed), seed,
        (2 * random() - 1) * spread, (random() - .5) * spread, size, reach / length,
        ...hue, opacity);
    }
  }

  function finish() {
    const paths = new T.DataTexture(new Float32Array(rows), samples, rows.length / (4 * samples), T.RGBAFormat, T.FloatType);
    paths.needsUpdate = true;
    const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2, 6));
    const buffer = new T.InstancedInterleavedBuffer(new Float32Array(strokes), 12);
    g.setAttribute('path', new T.InterleavedBufferAttribute(buffer, 4, 0));
    g.setAttribute('shape', new T.InterleavedBufferAttribute(buffer, 4, 4));
    g.setAttribute('hue', new T.InterleavedBufferAttribute(buffer, 4, 8));
    g.instanceCount = buffer.count;
    const material = new T.ShaderMaterial({
      transparent: true, premultipliedAlpha: true, side: T.DoubleSide, forceSinglePass: true,
      uniforms: { ...oils, paths: { value: paths } },
      depthWrite: false,
      vertexShader: `
        ${samplePath}
        uniform float time;
        attribute vec4 path, shape, hue;
        varying vec3 pen;
        varying vec4 ink;
        void main() {
          float center = fract(path.y + time * path.z);
          float t = clamp(center+position.x*shape.w,0.,.999999);
          vec3 tangent;
          vec3 p = samplePath(path.x,t,tangent);
          tangent = normalize(tangent);
          float fade = smoothstep(${duration}-1.,${duration},time)*smoothstep(0.,.04,min(center,1.-center));
          vec3 outward = vec3(p.x,.25*length(p.xz),p.z);
          vec3 across = normalize(cross(tangent,outward));
          vec3 normal = cross(across,tangent);
          float taper = 1.-.55*smoothstep(3.,8.4,p.y);
          p += taper*(across*(shape.x+position.y*shape.z*fade)+normal*shape.y);
          float crest = .5+.5*cos(37.7*t-time*1.32);
          float glint = smoothstep(.84,1.,path.w)*pow(crest,4.);
          pen = vec3(position.xy,59.*path.w);
          ink = vec4(hue.rgb*(.9+.18*crest)*hue.w+vec3(.31,.27,.12)*glint,hue.w)*fade;
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        ${impasto}
        varying vec3 pen;
        varying vec4 ink;
        void main() {
          vec4 mark = bristles(pen);
          gl_FragColor = vec4(drag(ink.rgb,mark,ink.a),ink.a)*mark.a;
        }`,
    });
    const mesh = new T.Mesh(g, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    fireflies(scene, paths, guides);
  }
  return { stream, finish };
}

function fireflies(scene, paths, guides) {
  T.MathUtils.seededRandom(1346736349);
  const motes = [];
  for (const { row, phase, frequency, color, sweep } of guides) {
    const hue = pigment(color);
    const count = sweep ? 420 : 19;
    for (let j = 0; j < count; j++) {
      const age = j / count;
      const width = j === 0 ? .84 : j === 1 ? .51 : .037 + .12 * random() ** 2;
      const scatter = age * age * (sweep ? .48 : .12);
      motes.push(row, sweep ? -.23 * age : phase - .53 * age, sweep ? 0 : frequency, age,
        width, scatter * (random() - .5), scatter * (random() - .5), random(), ...hue);
    }
  }
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  const buffer = new T.InstancedInterleavedBuffer(new Float32Array(motes), 11);
  geometry.setAttribute('track', new T.InterleavedBufferAttribute(buffer, 4, 0));
  geometry.setAttribute('profile', new T.InterleavedBufferAttribute(buffer, 4, 4));
  geometry.setAttribute('tint', new T.InterleavedBufferAttribute(buffer, 3, 8));
  geometry.instanceCount = buffer.count;
  const mesh = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { paths: { value: paths }, time },
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    vertexShader: `
      ${samplePath}
      ${garlandLight}
      uniform float time;
      attribute vec4 track, profile;
      attribute vec3 tint;
      varying vec2 q;
      varying vec3 radiance;
      varying float head;
      void main() {
        float age = track.w;
        bool sweep = track.z == 0.;
        float t = sweep ? clamp(sweepHeight(time)+track.y,0.,.99999) : fract(track.y+(time-${duration})*track.z);
        float fade = smoothstep(${duration}-.45,${duration}+.55,time)*smoothstep(0.,.052,min(t,1.-t));
        // Additive sprites also write alpha, which holds wet paint coverage during the first pass.
        if (fade == 0.) { gl_Position=vec4(2.,2.,2.,1.); return; }
        vec3 tangent;
        vec3 p = samplePath(track.x,t,tangent);
        if (!sweep) {
          p.xz += normalize(p.xz)*(.059+.05*profile.w);
          p.y += .124;
        }
        vec4 view = viewMatrix*vec4(p,1.);
        q = position.xy;
        float taper = 1.-.36*smoothstep(2.,8.,p.y);
        view.xy += (profile.yz+q*profile.x*.58)*taper;
        view.z += .093;
        float pulse = .86+.14*sin(time*5.+profile.w*62.);
        head = step(.5,profile.x);
        radiance = tint*fade*pulse*(1.-age)*mix(.29,.88,head)*(sweep ? 1. : .38);
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec2 q;
      varying vec3 radiance;
      varying float head;
      void main() {
        float r = length(q);
        float flare = exp(-min(abs(q.x),abs(q.y))*78.)*pow(max(0.,1.-r),3.);
        float corona = .45*exp(-5.6*r)+1.12*exp(-135.*r*r)+.28*flare;
        gl_FragColor = vec4(radiance*mix(exp(-8.*r*r)+.19*exp(-3.4*r),corona,head),1.);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
}
