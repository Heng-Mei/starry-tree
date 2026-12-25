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

export const impasto = `
  float bristles(vec3 pen) {
    float x = pen.x, y = pen.y-.16*sin(x*2.+pen.z);
    float fiber = 1.-smoothstep(.075,.24,fwidth(y));
    float hair = sin(y*17.+pen.z+x*2.)*fiber;
    if (abs(y) > .88-.55*x*x-.19*x+.085*hair) discard;
    float ridge = .11*hair+.08*fiber*fiber*sin(y*29.+pen.z+3.*x);
    return 1.+ridge+.22*x-.14*y;
  }
`;

export function brush(scene) {
  const strokes = [], leaves = [];
  function dab(p, along, across, color, arrival = 0, kind) {
    const data = kind === 'leaf' ? leaves : strokes;
    data.push(...p, ...along, ...across, ...color, arrival, random(), kind === 'rim');
  }
  function layer(data, foliage) {
    const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
    const buffer = new T.InstancedInterleavedBuffer(new Float32Array(data), 15);
    for (const [i, name] of ['point', 'along', 'across', 'tint', 'timing'].entries()) {
      g.setAttribute(name, new T.InterleavedBufferAttribute(buffer, 3, 3 * i));
    }
    g.instanceCount = buffer.count;
    const material = new T.ShaderMaterial({
      uniforms: { time }, side: T.DoubleSide, transparent: foliage, forceSinglePass: true,
      defines: { FOLIAGE: foliage },
      vertexShader: `
        ${atmosphere}
        attribute vec3 point, along, across, tint, timing;
        varying vec3 paint, pen;
        void main() {
          float seed = timing.y;
          vec2 q = position.xy;
          float travel = timing.x == 0. ? 0. : 1.-smoothstep(timing.x-1.42,timing.x,time);
          float scale = 1.-smoothstep(.02,.82,travel);
          if (timing.x == 0.) {
            float depth = -(viewMatrix*vec4(point,1.)).z;
            scale *= smoothstep(5.,10.,depth)*clearance(point);
          } else if (timing.z > 0.) {
            float facing = abs(dot(normalize(across),normalize(cameraPosition-point)));
            scale *= 1.-smoothstep(.13,.54,facing);
          }
          if (scale < .01) { gl_Position = vec4(2.,2.,2.,1.); return; }
          vec3 p = point;
          vec3 stroke = along*q.x + across*q.y;
          vec3 color = tint;
          if (travel > 0.) {
            float a = travel*(1.22+.56*seed);
            mat2 turn = mat2(cos(a),-sin(a),sin(a),cos(a));
            p.xz = turn*point.xz*(1.-.63*travel);
            p.y += travel*(3.6+seed);
            stroke = mix(stroke,vec3(0.,q.x*.73,q.y*.045),travel);
            color = mix(color,mix(vec3(.08,.98,.79),vec3(.59,.52,1.),seed),travel);
          }
          p += scale*stroke;
          pen = vec3(q,seed*59.);
          paint = air(color,p);
          if (timing.x == 0.) paint *= mix(.085,1.,smoothstep(.42,2.32,time));
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        ${impasto}
        varying vec3 paint, pen;
        void main() {
          #ifdef FOLIAGE
            float x = pen.x, y = pen.y-.12*sin(2.*x+pen.z);
            float fiber = 1.-smoothstep(.075,.24,fwidth(y));
            float hair = sin(y*17.+pen.z+x*2.)*fiber;
            float tip = max(0.,x);
            float width = .86*(1.-tip)*(1.+.32*tip)-.51*min(x,0.)*min(x,0.);
            float edge = width*(1.+.07*hair)-abs(y);
            float feather = .19+.68*fwidth(edge);
            float alpha = smoothstep(-.09,feather,edge);
            alpha *= smoothstep(-1.,-.78,x)*(1.-smoothstep(.48,1.,x));
            if (alpha < .04) discard;
            gl_FragColor = vec4(paint*(1.+.09*hair+.14*x-.09*y),alpha);
          #else
            gl_FragColor = vec4(paint*bristles(pen),1.);
          #endif
        }`,
    });
    const mesh = new T.Mesh(g, material);
    if (foliage) mesh.renderOrder = -.5;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  function finish() {
    layer(strokes, false);
    layer(leaves, true);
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
        vec2 p = gl_FragCoord.xy;
        float grain = hash(floor(p))-.5;
        float tooth = hash(floor(p/vec2(4.,1.7)+sin(p.yx*.09)))-.5;
        float radius = log2(max(1.,min(size.x,size.y)/1440.));
        vec3 base = texelFetch(image,ivec2(p),0).rgb;
        vec3 near = textureLod(image,vUv,1.35).rgb;
        vec3 halo = textureLod(image,vUv,3.6+radius).rgb;
        vec3 light = textureLod(image,vUv,5.45+radius).rgb;
        vec3 c = base + .16*clamp(base-near,-.09,.09);
        c += vec3(.42,.29,.09)*max(0.,halo.r-.51) + vec3(.3,.19,.04)*max(0.,light.r-.37);
        c += vec3(.019,.022,.045)*(1.-c.r);
        c += (grain*.013+tooth*.018)*(.55+c);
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
