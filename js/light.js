import * as T from 'three';
import { atmosphere, time, random } from './paint.js';

export function illumination(scene, sparks) {
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  const data = [];
  // source: position + diameter; light: energy + phase + kind.
  for (const [p, size, power, star] of sparks) data.push(...p, size, power, random(), star ? 1 : 0);
  for (let i = 0; i < 4400; i++) {
    data.push(random() * 44 - 22, random() * 20, random() * 44 - 22, .023 + random() * .047, random(), random(), 2);
  }
  for (let i = 0; i < 1400; i++) {
    data.push(random() - .5, random() - .5, i / 1400, .07 + .24 * random(), random(), random(), 3);
  }
  const steady = data.length / 7;
  for (let i = 0; i < 36000; i++) {
    data.push(random(), random(), random(), .038 + .21 * random() ** 3, random(), random(), i < 24600 ? 4 : i < 32400 ? 5 : 6);
  }
  const buffer = new T.InstancedInterleavedBuffer(new Float32Array(data), 7);
  geometry.setAttribute('source', new T.InterleavedBufferAttribute(buffer, 4, 0));
  geometry.setAttribute('light', new T.InterleavedBufferAttribute(buffer, 3, 4));
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time },
    vertexShader: `
      ${atmosphere}
      attribute vec4 source;
      attribute vec3 light;
      varying vec2 q;
      varying vec3 radiance;
      varying float kind;
      const float tau = 6.283185;
      void main() {
        vec3 p = source.xyz;
        float seed = light.y, size = source.w;
        float pulse = sin(seed*76.+time*(1.2+seed*1.8));
        float level = light.x*(.84+.22*pulse);
        vec3 color = vec3(1.,.64,.14);
        kind = light.z;
        float sweep = mod(time-6.,13.)/9.;
        if (kind == 0.) {
          float r = length(p.xz);
          float wake = r > 4. ? 1.+seed*.85 : 1.58+.433*p.y+seed*.52;
          level *= smoothstep(wake-.12,wake+.22,time);
          level *= .76+.68*exp(-abs(p.y-8.*sweep)*3.);
          if (r > 8.) {
            size *= 2.1;
            level *= 1.66;
          }
        } else if (kind == 1.) {
          level *= smoothstep(4.88,5.27,time);
          level += 1.12*exp(-abs(time-5.32)*4.);
          size += 2.8*exp(-abs(time-5.32)*3.5);
        } else if (kind == 2.) {
          p.y = mod(p.y-time*(.26+.56*seed),20.);
          p.x += .62*sin(.47*time+seed*46.);
          p.z += .3*cos(.7*time+seed*37.);
          float d = distance(p,cameraPosition);
          color = vec3(.7,.87,1.);
          level = (.34+.53*light.x)*smoothstep(.6,2.3,d)*smoothstep(.0,.68,p.y);
          size *= 1.+.095*d;
        } else if (kind == 3.) {
          float age = p.z;
          float t = clamp(sweep-age*.38,0.,1.);
          float a = 17.*t-1.9;
          float r = 4.7*(1.-t)+(.15+1.35*age)*p.x;
          p = vec3(r*sin(a),.32+8.22*t+p.y*(.05+1.6*age*age),r*cos(a));
          level = (.3+.75*light.x)*(1.-age)*smoothstep(.0,.06,t)*(1.-smoothstep(.94,1.,t))*step(6.,time);
          size += .64*exp(-age*160.);
        } else if (kind == 4.) {
          float arm = floor(p.x*3.);
          float f = fract(p.x*3.);
          float t = clamp((time-.4+f*1.78)/6.,0.,1.);
          float cloud = pow(p.y,3.);
          float a = tau*arm/3. + 11.*t + 8.*t*t + (seed-.5)*(.08+.93*cloud);
          float r = 9.*pow(1.-t,2.) + 3.7*(1.-t) + (p.z-.5)*(.35+cloud*5.);
          float rise = smoothstep(.26,1.,t);
          float h = 3.1+5.44*rise+2.2*sin(12.*t+arm*2.)*(1.-rise);
          p = vec3(sin(a)*r, h + (seed-.5)*(.41+5.*cloud),cos(a)*r);
          vec3 ice = vec3(.17,.55,1.);
          color = mix(arm == 1. ? vec3(1.,.64,.11) : ice,vec3(1.,.68,.14),smoothstep(.26,.84,t));
          level = (.52+light.x)*(1.-smoothstep(.56,.98,t))*(.8+.2*sin(time*5.+67.*seed));
          level *= smoothstep(0.,.08,t);
          size *= (2.05+cloud*.72)*(1.24-t);
        } else if (kind == 5.) {
          float age = time-5.22-.26*seed;
          float t = clamp(age/2.92,0.,1.);
          float branch = floor(p.x*72.);
          float a = branch*2.4+.061*(p.y-.5);
          float b = .76*sin(branch*81.)+.12*(p.z-.5);
          float r = (1.-pow(1.-t,3.))*(3.+8.*light.x);
          p = vec3(r*cos(b)*sin(a),8.54+r*sin(b)-8.*t*t,r*cos(b)*cos(a));
          level = smoothstep(.035,.34,age)*(1.-smoothstep(.27,1.,t))*(.77+.45*pulse);
          size *= 2.;
          color = mix(vec3(1.,.66,.12),vec3(.29,.69,1.),step(.68,seed));
        } else {
          float f = fract(p.x+time*.36);
          float a = f*14.+time*1.6+tau*floor(p.y*3.)/3.;
          float r = (.12+2.25*f*f+.43*seed)*(.64+.93*time);
          float h = .26 + f*(5.28+time);
          p = vec3(sin(a)*r,h+p.z*.39,cos(a)*r);
          color = mix(vec3(1.,.73,.18),vec3(.26,.65,1.),f);
          level = (.45+.52*light.x)*(1.-smoothstep(.24,1.,f))*(1.-smoothstep(.92,2.25,time));
          size *= 1.84;
        }
        if (level < .012) { gl_Position=vec4(2.,2.,2.,1.); return; }
        vec4 view = modelViewMatrix*vec4(p,1.);
        if (kind == 0. && length(p.xz)>12.) level *= smoothstep(6.,11.,-view.z)*clearance(p);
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
          energy = exp(-r*r*11.);
        } else if (kind >= 4.) {
          energy = .59*exp(-r*4.3)+.77*exp(-r*r*52.);
        } else if (kind == 3.) {
          energy = exp(-r*6.)+.68*exp(-r*r*90.);
        } else {
          float ray = min(abs(q.x),abs(q.y));
          float star = float(kind == 1.);
          float flare = exp(-ray*108.)*pow(max(0.,1.-r),3.)*(star*1.74+.25);
          flare += star*exp(-abs(abs(q.x)-abs(q.y))*125.)*max(0.,.68-r);
          energy = (1.-smoothstep(.035,.117,r))*(1.-star) + flare +
            (.69*exp(-r*7.)+.13*exp(-r*r*4.))*(1.+star*.48);
        }
        gl_FragColor = vec4(radiance*energy,1.);
      }`,
  });
  const lights = new T.Mesh(geometry, material);
  lights.frustumCulled = false;
  scene.add(lights);
  return () => { geometry.instanceCount = time.value < 8.45 ? buffer.count : steady; };
}
