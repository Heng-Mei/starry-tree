import * as T from 'three';
import { impasto, pigment, random, time } from './paint.js';

const samples = 512;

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

// One texture row per path. Equal arc lengths keep the current moving through the tight turns.
export function currents(scene) {
  const rows = [], strokes = [], guides = [];
  function stream(curve, { count, speed, width, spread, colors, opacity, trail }) {
    const path = new T.Curve();
    path.getPoint = curve;
    path.arcLengthDivisions = samples * 2;
    const points = path.getSpacedPoints(samples - 1);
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
      uniforms: { time, paths: { value: paths } },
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
          float birth = 4.88-.456*p.y;
          float fade = smoothstep(birth,birth+.63,time)*smoothstep(0.,.04,min(center,1.-center));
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
          gl_FragColor = vec4(ink.rgb*bristles(pen),ink.a);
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
  for (const { row, phase, frequency, color, heads } of guides) {
    const hue = pigment(color);
    const branch = heads === 1;
    const count = branch ? 19 : 128;
    for (let i = 0; i < heads; i++) {
      for (let j = 0; j < count; j++) {
        const age = j / count;
        const width = j === 0 ? 1.19 : j === 1 ? .65 : .045 + .165 * random() ** 2;
        const lag = age * (branch ? .53 : .093);
        const scatter = age * age * (branch ? .12 : .36);
        motes.push(row, phase + i / heads - lag, frequency, age,
          width, scatter * (random() - .5), scatter * (random() - .5), random(), ...hue);
      }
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
      uniform float time;
      attribute vec4 track, profile;
      attribute vec3 tint;
      varying vec2 q;
      varying vec3 radiance;
      varying float head;
      void main() {
        float age = track.w;
        float t = fract(track.y+(time-5.37)*track.z);
        vec3 tangent;
        vec3 p = samplePath(track.x,t,tangent);
        bool ice = tint.b>.9;
        p.xz += normalize(p.xz)*(.059+.05*profile.w);
        p.y += ice ? .124 : .026;
        vec4 view = viewMatrix*vec4(p,1.);
        q = position.xy;
        float taper = 1.-.36*smoothstep(2.,8.,p.y);
        view.xy += (profile.yz+q*profile.x*.58)*taper;
        view.z += .093;
        float fade = smoothstep(5.43,6.48,time)*smoothstep(0.,.052,min(t,1.-t));
        float pulse = .86+.14*sin(time*5.+profile.w*62.);
        head = step(.5,profile.x);
        radiance = tint*fade*pulse*(1.-age)*mix(.64,1.23,head)*(ice ? .82 : 1.);
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec2 q;
      varying vec3 radiance;
      varying float head;
      void main() {
        float r = length(q);
        float flare = exp(-min(abs(q.x),abs(q.y))*78.)*pow(max(0.,1.-r),3.);
        float corona = .52*exp(-5.6*r)+1.36*exp(-135.*r*r)+.82*flare;
        gl_FragColor = vec4(radiance*mix(exp(-8.*r*r)+.19*exp(-3.4*r),corona,head),1.);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
}
