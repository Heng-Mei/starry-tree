import * as T from 'three';
import { impasto, pigment, random, time } from './paint.js';

const samples = 512;

// One texture row per path. Equal arc lengths keep the current moving through the tight turns.
export function currents(scene, descending = false) {
  const rows = [], strokes = [];
  function stream(curve, { count, speed, width, spread, colors, opacity, sky = false, spin = 0 }) {
    const path = new T.Curve();
    path.getPoint = curve;
    path.arcLengthDivisions = samples * 2;
    const points = path.getSpacedPoints(samples - 1);
    const length = path.getLength();
    const row = rows.length / (samples * 4);
    for (const p of points) rows.push(...p, spin);
    const palette = colors.map(pigment);
    for (let i = 0; i < count; i++) {
      const seed = random();
      const size = width * (.25 + .5 * random());
      const reach = size * (3 + 4 * random());
      const hue = palette[Math.floor(random() * palette.length)];
      strokes.push(row, random(), speed / length * (.84 + .32 * seed), seed,
        (2 * random() - 1) * spread, (random() - .5) * spread, size, reach / length,
        ...hue, sky ? -opacity : opacity);
    }
    return row;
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
        uniform highp sampler2D paths;
        uniform float time;
        attribute vec4 path, shape, hue;
        varying vec3 pen;
        varying vec4 ink;
        void main() {
          float center = fract(path.y + time * path.z);
          float t = clamp(center+position.x*shape.w,0.,.999999);
          float x = t * float(textureSize(paths,0).x-1);
          ivec2 index = ivec2(int(x),int(path.x));
          vec4 a = texelFetch(paths,index,0);
          vec3 b = texelFetch(paths,index+ivec2(1,0),0).xyz;
          vec3 p = mix(a.xyz,b,fract(x));
          vec3 tangent = normalize(b-a.xyz);
          if (a.w != 0.) {
            float spin = time*a.w;
            mat2 rotation = mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
            p.xz = rotation*p.xz;
            tangent.xz = rotation*tangent.xz;
          }
          bool sky = hue.w < 0.;
          float birth = sky ? .6 : ${descending ? '4.88-.456*p.y' : '1.39+.44*p.y'};
          float fade = smoothstep(birth,birth+.63,time)*smoothstep(0.,.04,min(center,1.-center));
          vec3 outward = sky ? p : vec3(p.x,.25*length(p.xz),p.z);
          vec3 across = normalize(cross(tangent,outward));
          vec3 normal = cross(across,tangent);
          float taper = sky ? 1. : 1.-.55*smoothstep(3.,8.4,p.y);
          p += taper*(across*(shape.x+position.y*shape.z*fade)+normal*shape.y);
          float crest = .5+.5*cos(37.7*t-time*(sky ? .56 : 1.32));
          float glint = smoothstep(.84,1.,path.w)*pow(crest,4.);
          pen = vec3(position.xy,59.*path.w);
          vec3 shine = sky ? vec3(.26,.36,.46) : vec3(.31,.27,.12);
          ink = vec4(hue.rgb*(.9+.18*crest)*abs(hue.w)+shine*glint,abs(hue.w))*fade;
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
    return paths;
  }
  return { stream, finish };
}
