import * as T from 'three';
import { pigment, random, tau, time } from './paint.js';

const samples = 512;

// One texture row per path. Equal arc lengths keep the current moving through the tight turns.
export function currents(scene) {
  const rows = [], motes = [];
  function stream(curve, { count, speed, width, spread, color, power, sky = false, spin = 0 }) {
    const path = new T.Curve();
    path.getPoint = curve;
    path.arcLengthDivisions = samples * 2;
    const points = path.getSpacedPoints(samples - 1);
    const rate = speed / path.getLength();
    const row = rows.length / (samples * 4);
    for (const p of points) rows.push(...p, spin);
    const hue = pigment(color);
    for (let i = 0; i < count; i++) {
      const phase = random();
      const seed = random();
      const side = random() * tau;
      const offset = spread * random() ** 2;
      const size = width * (.45 + .95 * random());
      const tail = random() < (sky ? .43 : .25) ? 1.8 + random() * (sky ? 5.2 : 2.6) : .65 + random() * .6;
      motes.push(row, phase, rate * (.72 + .56 * seed), seed,
        Math.sin(side) * offset, Math.cos(side) * offset, size, tail,
        ...hue, power * (sky ? -1 : 1));
    }
  }

  function finish() {
    const paths = new T.DataTexture(new Float32Array(rows), samples, rows.length / (4 * samples), T.RGBAFormat, T.FloatType);
    paths.needsUpdate = true;
    const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
    const buffer = new T.InstancedInterleavedBuffer(new Float32Array(motes), 12);
    g.setAttribute('path', new T.InterleavedBufferAttribute(buffer, 4, 0));
    g.setAttribute('shape', new T.InterleavedBufferAttribute(buffer, 4, 4));
    g.setAttribute('hue', new T.InterleavedBufferAttribute(buffer, 4, 8));
    g.instanceCount = buffer.count;
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false, premultipliedAlpha: true,
      uniforms: { time, paths: { value: paths } },
      vertexShader: `
        uniform highp sampler2D paths;
        uniform float time;
        attribute vec4 path, shape, hue;
        varying vec2 q;
        varying vec4 ink;
        void main() {
          float t = fract(path.y + time * path.z);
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
          float birth = sky ? .6 : 1.39+.44*p.y;
          float fade = smoothstep(birth,birth+.63,time) * smoothstep(.0,.045,min(t,1.-t));
          vec3 side = normalize(cross(tangent,sky ? p : vec3(0.,1.,0.)));
          vec3 up = cross(tangent,side);
          float angle = t*19.+path.w*6.28+time*(sky ? .21 : .84);
          vec2 offset = mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*shape.xy;
          p += side*offset.x+up*offset.y;
          vec4 view = viewMatrix*vec4(p,1.);
          vec3 direction = mat3(viewMatrix)*tangent;
          vec2 axis = normalize(direction.xy+vec2(.0001));
          vec2 along = axis * shape.w * (.4+.6*length(direction.xy));
          q = position.xy;
          view.xy += shape.z*.5*(q.x*along+q.y*vec2(-axis.y,axis.x));
          float pulse = .83+.17*sin(time*(1.7+path.w)+path.y*73.);
          float crest = .46+.96*pow(.5+.5*cos(37.7*t-time*(sky ? .82 : 2.1)),4.);
          // Sky motes add light. The denser tree currents lay down translucent pigment.
          ink = vec4(hue.rgb,sky ? 0. : .7)*abs(hue.w)*fade*crest*pulse;
          gl_Position = projectionMatrix*view;
        }`,
      fragmentShader: `
        varying vec2 q;
        varying vec4 ink;
        void main() {
          float r = dot(q,q);
          float head = .66*exp(-24.*r)+.42*exp(-5.*r);
          gl_FragColor = ink*head;
        }`,
    });
    const mesh = new T.Mesh(g, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  return { stream, finish };
}
