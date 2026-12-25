import * as T from 'three';
import { atmosphere, impasto, time, random } from './paint.js';
import { impactTime } from './layout.js';

function formation(scene) {
  const strokes = 2100, sparks = 4900;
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
        float arm = floor(seed.x*3.);
        float progress = fract(seed.x*3.-time*.245);
        float fade = smoothstep(0.,.079,progress)*(1.-smoothstep(.63,1.,progress));
        fade *= 1.-smoothstep(4.12+.66*(1.-progress),5.21-.31*progress,time);
        float size = seed.y;
        float t = progress+(spark ? 0. : position.x*(.006+.021*size)*fade);
        vec2 lane = seed.zw*2.-1.;
        float value = clamp(.46+.28*lane.x+.21*lane.y+.25*sin(52.*size),0.,1.);
        if (spark) lane *= 1.12+3.6*pow(size,5.);
        else lane.y += position.y*(.09+.2*size)*fade;

        float fall = clamp((time-1.1)/3.68,0.,1.);
        float open = 1.-smoothstep(2.62,4.96,time);
        float v = sin(t*7.-time+arm);
        float a = 2.0944*arm+time*1.98-t*(4.1+fall*4.);
        float r = .14+fall*3.07+t*open*(3.24+.97*v);
        float y = 8.38-7.66*fall+t*(4.2+2.*v)*open;
        float fan = smoothstep(-.25,1.59,time);
        float w = .34+.73*t;
        vec3 p = vec3(sin(a)*r+lane.x*w,y+.44*lane.y,cos(a)*r+lane.y*w);
        vec3 veil = vec3((arm-1.)*(2.+6.*t)+2.37*v+lane.x*.92,
                         .6+t*11.+lane.y*.77,2.7*cos(5.*t+arm+time));
        p = mix(veil,p,fan*(1.-.49*t*t*open));
        vec3 aqua = mix(vec3(.03,.48,.61),vec3(.41,1.,.78),value);
        vec3 lilac = mix(vec3(.18,.18,.76),vec3(.79,.52,1.),value);
        vec3 paint = arm==1. ? lilac : aqua;
        paint = mix(paint,vec3(.86,1.,.93),smoothstep(.68,1.,value));
        vec3 glow = arm==1. ? vec3(.73,.57,1.) : vec3(.48,1.,.89);
        if (size < .32) {
          float reach = smoothstep(.05,.86,t);
          float angle = 2.0944*arm+time*2.12+t*5.4;
          float pool = 2.89*exp(-t*6.);
          float width = .31+pool+.29*sin(4.*t+time)+.56*lane.x;
          p = vec3(width*sin(angle),.21+reach*(8.2-7.66*fall)+.24*lane.y,width*cos(angle));
          p.xz += reach*vec2(1.12*v,.7*cos(6.*t+arm))*(1.-fall);
          if (!spark) p.xz += vec2(cos(angle),-sin(angle))*position.y*.067*fade;
          paint = mix(paint,vec3(1.,.81,.48),.59*(1.-reach));
          fade *= smoothstep(.08,.82,time)*(1.-smoothstep(.59,.97,fall));
        } else if (spark) {
          p.y -= 4.3*pow(size,5.)*open;
        }
        fade *= smoothstep(.57+.29*t,1.14+.23*t,time);
        vec4 view = viewMatrix*vec4(p,1.);
        pen = vec3(position.xy,size*57.);
        if (spark) {
          view.xy += position.xy*(.037+.084*size);
          // With premultiplied blending, zero alpha adds light without covering the paint.
          ink = vec4(glow*(.55+.18*sin(69.*size+time*4.))*fade,0.);
        } else {
          float alpha = .78*fade;
          ink = vec4(paint*alpha,alpha);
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
          gl_FragColor = ink*(.79*exp(-36.*r)+.27*exp(-6.*r));
        } else {
          gl_FragColor = vec4(ink.rgb*bristles(pen),ink.a);
        }
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

export function illumination(scene, sparks) {
  T.MathUtils.seededRandom(3385505326);
  const opening = formation(scene);
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  T.MathUtils.seededRandom(2152000436);
  // source: position + diameter; light: energy + phase + kind.
  const data = [0, .04, 0, 5.68, 1, 0, 5];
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
          float birth = 4.88-.456*p.y+seed*.52;
          level *= smoothstep(birth-.12,birth+.22,time);
          level *= .76+.68*exp(-abs(p.y-8.*sweep)*3.);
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
        } else if (kind == 5.) {
          p.y += 3.06*(1.-pow(min(time/${impactTime},1.),2.));
          size += 1.36*sin(5.2*time);
          level = 1.-smoothstep(.22,.83,time);
          color = vec3(.549,.961,1.);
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
          color = mix(vec3(1.,.66,.12),vec3(.29,.69,1.),step(.68,seed));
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
          energy = exp(-r*r*11.);
        } else if (kind == 5.) {
          float ray = min(abs(q.x),abs(q.y));
          energy = 2.7*exp(-r*r*221.)+.63*exp(-r*5.)+exp(-ray*84.)*pow(max(0.,1.-r),3.);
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
    opening.visible = time.value > .57 && time.value < 5.22;
    geometry.instanceCount = time.value >= 5.22 && time.value < 8.45 ? buffer.count : steady;
  };
}
