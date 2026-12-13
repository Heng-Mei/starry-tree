import * as T from 'three';
import { atmosphere, impasto, time, random } from './paint.js';

function formation(scene) {
  const strokes = 1950, sparks = 7200;
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2, 5));
  geometry.instanceCount = strokes + sparks;
  const seeds = Float32Array.from({ length: geometry.instanceCount * 4 }, random);
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4));
  const mesh = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { time },
    transparent: true, depthWrite: false, premultipliedAlpha: true, side: T.DoubleSide, forceSinglePass: true,
    vertexShader: `
      uniform float time;
      attribute vec4 seed;
      varying vec3 pen;
      varying vec4 ink;
      void main() {
        bool spark = gl_InstanceID >= ${strokes};
        bool core = seed.y < .21;
        float arm = floor(seed.x*3.);
        float phase = fract(seed.x*3.);
        float size = fract(seed.y*17.);
        vec2 lane = seed.zw*2.-1.;
        float center = core ? fract(phase+time*.36) : (time-.4+phase*1.78+.32*lane.x+.23*lane.y)/6.;
        float fade = smoothstep(0.,.065,center)*(1.-smoothstep(.72,.98,center));
        if (core) fade *= 1.-smoothstep(1.4,2.48,time);
        else fade *= smoothstep(0.,.21,min(phase,1.-phase))*(1.-smoothstep(4.78,5.22,time));
        if (fade < .002) { gl_Position = vec4(2.,2.,2.,1.); return; }

        float reach = core ? .015+.023*size : .003+.008*size;
        float t = center+(spark ? 0. : position.x*reach*fade);
        float spread = 1.-smoothstep(1.35,3.45,time);
        float gather = smoothstep(.3,.74,t);
        float a = -2.094395*arm;
        float r, h;
        if (core) {
          float root = smoothstep(.62,2.04,time);
          a -= 10.*t+time*1.6;
          r = mix(.29+2.28*t*t,2.68-2.1*t,root)+.16*arm*spread;
          h = .35+t*(5.3-2.35*root)+.36*sin(a*2.+time);
        } else {
          a -= 11.*t+8.*t*t;
          float wind = 26.*t-1.3*time+arm*2.7;
          r = 7.3*(1.-t)*(1.-t)+3.95*(1.-t)+.77*cos(wind)*(1.-gather);
          r += .52*(1.-arm)*spread;
          float valley = 3.5+2.16*sin(13.*t+arm*2.-1.75);
          h = mix(valley,1.+7.54*smoothstep(.31,1.,t),smoothstep(.16,.56,t));
          h += (.79*sin(wind)+.35*sin(1.8*wind))*(1.-.79*gather);
          h += (arm == 1. ? .63-.96*cos(a+.6) : .74+.16*arm)*spread;
        }
        float taper = core ? .63 : 1.-.78*smoothstep(.21,.94,t);
        vec2 offset = vec2(.31*lane.y,.65*lane.x+.23*sin(lane.x*9.+t*21.));
        offset *= 1.+vec2(.42,.28)*spread;
        if (spark) offset *= 1.1+3.1*pow(size,5.);
        else offset.y += position.y*(.045+.107*size)*fade;
        float twist = 7.*t+arm*2.+.93*lane.x+.49*sin(19.*t-time*1.7);
        offset = mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*offset*taper;
        r += offset.x; h += offset.y;
        vec4 view = viewMatrix*vec4(r*sin(a),h,r*cos(a),1.);

        pen = vec3(position.xy,59.*seed.y);
        if (spark) {
          view.xy += position.xy*(core ? .05+.108*size : (.033+.11*seed.y*seed.y)*pow(taper,.67));
          vec3 glow = arm == 1. || core ? vec3(1.,.7,.21) : vec3(.47,.8,1.);
          float pulse = .75+.25*sin(68.*seed.y+time*5.);
          // With premultiplied blending, zero alpha adds light without covering the paint.
          ink = vec4(glow*fade*pulse,0.);
        } else {
          float value = clamp(.45+.28*lane.x+.23*lane.y+.21*sin(53.*seed.y),0.,1.);
          vec3 blue = mix(vec3(.06,.19,.42),vec3(.35,.68,.87),value);
          vec3 pine = mix(vec3(.035,.18,.22),vec3(.34,.61,.47),value);
          vec3 gold = mix(vec3(.59,.32,.11),vec3(1.,.86,.43),value);
          vec3 pigment = arm == 1. ? mix(gold,pine,gather*.38) : mix(blue,pine,gather);
          if (core) pigment = mix(gold,blue,smoothstep(.24,.85,t));
          pigment = mix(pigment,vec3(.89,.93,.8),.72*smoothstep(.78,1.,value));
          float alpha = .83*fade;
          ink = vec4(pigment*alpha,alpha);
        }
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      ${impasto}
      varying vec3 pen;
      varying vec4 ink;
      void main() {
        if (ink.a == 0.) {
          float r = dot(pen.xy,pen.xy);
          gl_FragColor = ink*(.77*exp(-38.*r)+.29*exp(-5.*r));
        } else {
          gl_FragColor = vec4(ink.rgb*bristles(pen),ink.a);
        }
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

export function illumination(scene, sparks, { opening = formation(scene), descending = false, embers = false, wake } = {}) {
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
  for (let i = 0; i < 7800; i++) {
    data.push(random(), random(), random(), .038 + .21 * random() ** 3, random(), random(), 4);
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
          float birth = r > 4. ? ${wake || '1.+seed*.85'} : ${descending ? '4.88-.456*p.y' : '1.58+.433*p.y'}+seed*.52;
          level *= smoothstep(birth-.12,birth+.22,time);
          level *= .76+.68*exp(-abs(p.y-8.*sweep)*3.);
          if (r > 8.) {
            size *= 2.1;
            level *= 1.66;
          }
        } else if (kind == 1.) {
          level *= smoothstep(4.88,5.27,time);
          level += .87*exp(-abs(time-5.32)*4.);
          size += 2.8*exp(-abs(time-5.32)*3.5);
        } else if (kind == 2.) {
          p.y = mod(p.y-time*(.26+.56*seed),20.);
          p.x += .62*sin(.47*time+seed*46.);
          p.z += .3*cos(.7*time+seed*37.);
          float d = distance(p,cameraPosition);
          color = vec3(.7,.87,1.);
          level = (.23+.39*light.x)*smoothstep(.6,2.3,d)*smoothstep(.0,.68,p.y);
          size *= 1.+.095*d;
        } else if (kind == 3.) {
          float age = p.z;
          float t = clamp(sweep-age*.38,0.,1.);
          float a = 17.*t-1.9;
          float r = 4.7*(1.-t)+(.15+1.35*age)*p.x;
          p = vec3(r*sin(a),.32+8.22*t+p.y*(.05+1.6*age*age),r*cos(a));
          level = (.3+.75*light.x)*(1.-age)*smoothstep(.0,.06,t)*(1.-smoothstep(.94,1.,t))*step(6.,time);
          size += .64*exp(-age*160.);
        } else {
          float age = time-5.22-.26*seed;
          float t = clamp(age/2.92,0.,1.);
          float branch = floor(p.x*72.);
          float a = branch*2.4+.061*(p.y-.5);
          float b = .76*sin(branch*81.)+.12*(p.z-.5);
          float r = (1.-pow(1.-t,3.))*(3.+8.*light.x);
          p = vec3(r*cos(b)*sin(a),8.54+r*sin(b)-8.*t*t,r*cos(b)*cos(a));
          level = smoothstep(.035,.34,age)*(1.-smoothstep(.27,1.,t))*(.77+.45*pulse);
          size *= 1.+.96*smoothstep(.9,3.9,r);
          color = mix(vec3(1.,.66,.12),${embers ? 'vec3(1.,.18,.07)' : 'vec3(.29,.69,1.)'},step(.68,seed));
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
        } else if (kind == 4.) {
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
  return () => {
    opening.visible = time.value < 5.22;
    geometry.instanceCount = !opening.visible && time.value < 8.45 ? buffer.count : steady;
  };
}
