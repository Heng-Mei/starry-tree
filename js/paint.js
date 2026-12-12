import * as T from 'three';

export const random = () => T.MathUtils.seededRandom();
export const tau = Math.PI * 2;
export const radial = (a, y, r) => new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
export const pigment = hex => new T.Color(hex).convertLinearToSRGB();
export const time = { value: 0 };

// Pigments and the painting use the same display-referred values until the final varnish pass.
export const atmosphere = `
  uniform float time;
  vec3 air(vec3 color, vec3 p) {
    float mist = smoothstep(12.,74.,distance(cameraPosition,p));
    vec3 blue = mix(vec3(.13,.26,.47),vec3(.28,.51,.72),smoothstep(0.,12.,p.y));
    return mix(color,blue,.58*mist);
  }
  float clearance(vec3 p) {
    vec2 radial = normalize(cameraPosition.xz+vec2(.001));
    float depth = dot(radial,p.xz);
    float lateral = abs(dot(vec2(-radial.y,radial.x),p.xz));
    return 1.-smoothstep(4.,8.,depth)*(1.-smoothstep(2.4,5.,lateral))*(1.-smoothstep(6.,13.,cameraPosition.y));
  }
`;

export function brush(scene) {
  const strokes = [];
  function dab(p, along, across, color, arrival = 0) {
    strokes.push(...p, ...along, ...across, ...color, arrival, random());
  }
  function finish() {
    const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
    const buffer = new T.InstancedInterleavedBuffer(new Float32Array(strokes), 14);
    for (const [i, name] of ['point', 'along', 'across', 'tint', 'timing'].entries()) {
      g.setAttribute(name, new T.InterleavedBufferAttribute(buffer, i === 4 ? 2 : 3, 3 * i));
    }
    g.instanceCount = buffer.count;
    const material = new T.ShaderMaterial({
      uniforms: { time }, side: T.DoubleSide,
      vertexShader: `
        ${atmosphere}
        attribute vec3 point, along, across, tint;
        attribute vec2 timing;
        varying vec3 paint, pen;
        void main() {
          float seed = timing.y;
          float travel = timing.x == 0. ? 0. : 1.-smoothstep(timing.x-1.95,timing.x,time);
          vec3 p = point;
          if (travel > 0.) {
            float a = atan(point.x,point.z) + travel*(4.+4.*seed);
            float r = length(point.xz) + travel*(4.+11.*seed);
            p = vec3(r*sin(a),point.y+travel*(4.+6.*sin(a*2.+seed)),r*cos(a));
          }
          vec2 q = position.xy;
          float scale = 1.-smoothstep(.02,.82,travel);
          if (timing.x == 0.) {
            float depth = -(viewMatrix*vec4(point,1.)).z;
            scale *= smoothstep(5.,10.,depth)*clearance(point);
          }
          if (scale < .01) { gl_Position = vec4(2.,2.,2.,1.); return; }
          p += scale*(along*q.x + across*q.y);
          pen = vec3(q,seed*59.);
          paint = air(mix(tint,vec3(1.,.76,.31),travel),p);
          paint *= mix(.085,1.,smoothstep(.42,2.32,time));
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        varying vec3 paint, pen;
        void main() {
          float x = pen.x, y = pen.y-.16*sin(x*2.+pen.z);
          float bristle = sin(y*17.+pen.z+x*2.);
          if (abs(y) > .88-.55*x*x-.19*x+.085*bristle) discard;
          float ridge = .11*bristle+.08*sin(y*29.+pen.z+3.*x);
          gl_FragColor = vec4(paint*(1.+ridge+.22*x-.14*y),1.);
        }`,
    });
    const layer = new T.Mesh(g, material);
    layer.frustumCulled = false;
    scene.add(layer);
  }
  return { dab, finish };
}

export function varnish(renderer, scene, camera) {
  const target = new T.WebGLRenderTarget(1, 1, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const size = new T.Vector2();
  const canvas = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { image: { value: target.texture }, size: { value: size } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D image;
      uniform vec2 size;
      varying vec2 vUv;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx*vec3(.1031,.1030,.0973));
        q += dot(q,q.yzx + 33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main() {
        vec2 px = 1./size;
        vec2 p = vUv*size;
        float grain = hash(floor(p))-.5;
        float tooth = hash(floor(p/vec2(4.,1.7)+sin(p.yx*.09)))-.5;
        vec2 uv = vUv + px*(.4*grain+1.16*tooth);
        vec3 base = textureLod(image,uv,0.).rgb;
        vec3 near = textureLod(image,uv,1.35).rgb;
        vec3 halo = textureLod(image,uv,3.6).rgb;
        vec3 light = textureLod(image,uv,5.45).rgb;
        vec3 c = mix(base,near,.26);
        c += vec3(.42,.29,.09)*max(0.,halo.r-.51) + vec3(.3,.19,.04)*max(0.,light.r-.37);
        c += vec3(.019,.022,.045)*(1.-c.r);
        c += (grain*.037+tooth*.049)*(.55+c);
        gl_FragColor = vec4(c,1.);
      }`,
    depthTest: false,
  }));
  canvas.frustumCulled = false;
  return () => {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(canvas, camera);
  };
}
