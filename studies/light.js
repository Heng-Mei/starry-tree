import * as T from 'three';
import { pigment, random, time } from '../js/paint.js';

export function fireflies(scene, paths, guides) {
  const motes = [];
  for (const { row, phase, frequency, color, heads } of guides) {
    const hue = pigment(color);
    const branch = heads === 1;
    for (let i = 0; i < heads; i++) {
      const count = branch ? 19 : 128;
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
      uniform highp sampler2D paths;
      uniform float time;
      attribute vec4 track, profile;
      attribute vec3 tint;
      varying vec2 q;
      varying vec3 radiance;
      varying float head;
      void main() {
        float age = track.w;
        float t = fract(track.y+(time-5.37)*track.z);
        float x = t*float(textureSize(paths,0).x-1);
        ivec2 index = ivec2(int(x),int(track.x));
        vec3 a = texelFetch(paths,index,0).xyz;
        vec3 b = texelFetch(paths,index+ivec2(1,0),0).xyz;
        vec3 p = mix(a,b,fract(x));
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

export function spark(scene, ice) {
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time, tint: { value: pigment(ice ? 0x8cf5ff : 0xffb835) } },
    vertexShader: `
      varying vec2 q;
      uniform float time;
      void main() {
        q = position.xy;
        vec4 view = modelViewMatrix*vec4(0.,0.,0.,1.);
        view.xy += q*(1.42+.34*sin(5.2*time));
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec2 q;
      uniform float time;
      uniform vec3 tint;
      void main() {
        float r = length(q);
        float ray = min(abs(q.x),abs(q.y));
        float flare = exp(-ray*84.)*pow(max(0.,1.-r),3.);
        float power = 2.7*exp(-r*r*221.)+.63*exp(-r*5.)+flare;
        gl_FragColor = vec4(tint*power*(1.-smoothstep(.22,.83,time)),1.);
      }`,
  }));
  scene.add(mesh);
  return () => {
    mesh.visible = time.value < .83;
    if (ice) mesh.position.set(5.65, 1.53 * (1 - Math.min(time.value / .21, 1) ** 2) - .14, 9.43);
    else mesh.position.y = .44;
  };
}
