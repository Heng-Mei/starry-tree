import * as T from 'three';
import { time, random } from './paint.js';
import { garlandLight } from './moon.js';
import { duration, star } from './opening.js';

export function illumination(scene, sparks) {
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  T.MathUtils.seededRandom(2152000436);
  const data = [];
  for (const [p, size, power, at] of sparks) data.push(...p, size, power, random(), at, at === star ? 1 : 0);
  for (let i = 0; i < 2700; i++) {
    data.push(random() * 44 - 22, random() * 20, random() * 44 - 22,
      .019 + random() * .046, random(), random(), duration - 1.24, 2);
  }
  const buffer = new T.InstancedInterleavedBuffer(new Float32Array(data), 8);
  geometry.setAttribute('source', new T.InterleavedBufferAttribute(buffer, 4, 0));
  geometry.setAttribute('light', new T.InterleavedBufferAttribute(buffer, 4, 4));
  geometry.instanceCount = buffer.count;
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time },
    vertexShader: `
      uniform float time;
      ${garlandLight}
      attribute vec4 source, light;
      varying vec2 q;
      varying vec3 radiance;
      varying float kind;
      void main() {
        vec3 p = source.xyz;
        float seed = light.y, size = source.w;
        float pulse = sin(seed*76.+time*(1.2+seed*1.8));
        float level = light.x*(.84+.22*pulse);
        vec3 color = vec3(1.,.605,.204);
        kind = light.w;
        float age = time-light.z;
        if (kind == 0.) {
          level *= smoothstep(.05,.34,time-max(light.z,lampStart(p.y)))*lampLevel(p.y,time);
        } else if (kind == 1.) {
          level *= smoothstep(.24,.77,age);
        } else {
          p.y = mod(p.y-time*(.26+.56*seed),20.);
          p.x += .62*sin(.47*time+seed*46.);
          p.z += .3*cos(.7*time+seed*37.);
          float d = distance(p,cameraPosition);
          color = vec3(.7,.87,1.);
          level = (.14+.31*light.x)*smoothstep(.6,2.3,d)*smoothstep(.0,.68,p.y);
          level *= (1.-.53*smoothstep(18.,40.,d))*smoothstep(seed*.78,seed*.78+.46,age);
          size *= 1.+.095*d;
        }
        if (level < .012) { gl_Position=vec4(2.,2.,2.,1.); return; }
        vec4 view = modelViewMatrix*vec4(p,1.);
        q = position.xy;
        view.xy += q*size*.5;
        view.z += kind == 1. ? .26 : .032;
        radiance = color*level;
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec2 q;
      varying vec3 radiance;
      varying float kind;
      void main() {
        float r = length(q);
        float energy;
        if (kind == 2.) {
          energy = exp(-dot(q*vec2(3.1,2.35),q*vec2(3.1,2.35)));
        } else {
          float ray = min(abs(q.x),abs(q.y));
          float star = float(kind == 1.);
          float flare = exp(-ray*108.)*pow(max(0.,1.-r),3.)*(star*1.55+.041);
          flare += star*exp(-abs(abs(q.x)-abs(q.y))*125.)*max(0.,.68-r);
          energy = .5*exp(-r*r*178.)*(1.-star)+flare+
            (.56*exp(-r*6.4)+.078*exp(-r*r*4.))*(1.+star*.75);
        }
        gl_FragColor = vec4(radiance*energy,1.);
      }`,
  });
  const lights = new T.Mesh(geometry, material);
  lights.frustumCulled = false;
  scene.add(lights);
}
