import * as T from '../vendor/three.module.js';
import { lightField, lighting } from './moon.js';
import { paintBody } from './pigment.js';

export const random = () => T.MathUtils.seededRandom();
export const tau = Math.PI * 2;
export const radial = (a, y, r) => new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
export const pigment = hex => new T.Color(hex).convertLinearToSRGB();
export const time = { value: 0 };
export const oils = { time, lightField, filbert: { value: null }, scumble: { value: null }, strokes: { value: null } };

// Pigments and the painting use the same display-referred values until the final varnish pass.
export const atmosphere = `
  uniform float time;
  ${lighting}
  vec3 air(vec3 color, vec3 p) {
    vec3 view = p-cameraPosition;
    float mist = smoothstep(15.,102.,length(view));
    float nearMoon = max(0.,dot(normalize(view),moon));
    vec3 blue = mix(vec3(.22,.267,.466),vec3(.38,.523,.664),nearMoon*nearMoon);
    return mix(color,blue,mist*mix(.71,.45,smoothstep(1.,13.,p.y)));
  }
  float clearance(vec3 p) {
    vec2 radial = normalize(cameraPosition.xz+vec2(.001));
    float depth = dot(radial,p.xz);
    float lateral = abs(dot(vec2(-radial.y,radial.x),p.xz));
    return 1.-smoothstep(4.,8.,depth)*(1.-smoothstep(2.4,5.,lateral))*(1.-smoothstep(6.,13.,cameraPosition.y));
  }
`;

const filbert = `
  uniform sampler2D filbert;
  vec2 address(vec3 pen) {
    float id = floor(fract(pen.z)*16.);
    vec2 cell = vec2(mod(id,4.),floor(id*.25));
    return (cell+.5+.5*pen.xy)*.25;
  }
`;

export const impasto = `
  ${filbert}
  vec4 bristles(vec3 pen) {
    return texture2D(filbert,address(pen),-.36);
  }
  vec3 drag(vec3 color, vec4 mark, float sheen) {
    float slope = dot(mark.rg-.5,vec2(-.35,.83));
    float ridge = mark.b-.54;
    return color*(1.+.48*slope+.51*ridge)+vec3(.21,.189,.144)*sheen*smoothstep(.14,.55,slope+.63*ridge);
  }
`;

export const underpaint = `
  uniform sampler2D scumble;
  vec3 relief(vec2 uv) {
    return texture2D(scumble,uv).rgb-vec3(.538,.5,.504);
  }
  vec3 brokenColor(vec3 color, vec3 oil, float strength) {
    vec3 ridges = (.36*oil.r+.46*oil.g+.15*oil.b)*(color+.113);
    vec3 dye = vec3(.093,.053,-.067)*oil.r+vec3(.09,.083,.061)*smoothstep(.19,.44,oil.g);
    return color+strength*(ridges+dye);
  }
`;

const sculpt = `
  varying vec3 surface, tangent, world;
  varying vec4 daylight, wick;
`;

export function brush(scene) {
  const strokes = [], boughs = [];
  function dab(p, along, across, color, arrival = 0, kind) {
    const seed = random();
    if (kind === 'leaf' || kind === 'snow') {
      const leaf = kind === 'leaf';
      const up = new T.Vector3().crossVectors(along, across).normalize();
      const width = across.length();
      const edge = new T.Vector3().crossVectors(up, along).setLength(width);
      if (leaf) {
        const bed = p.clone().addScaledVector(up, -.24 * width);
        const dark = color.clone().multiplyScalar(.46 + .22 * seed);
        dark.b += .059;
        boughs.push(...bed, ...along.clone().multiplyScalar(.87), ...edge.clone().multiplyScalar(.623),
          ...dark, .23 * arrival + .095 * seed - .098, seed, 0);
      }
      const pairs = leaf ? (seed < .39 ? 2 : 3) : (seed < .55 ? 1 : 2);
      for (let i = 0; i <= 2 * pairs; i++) {
        const s = !i ? 0 : i % 2 ? 1 : -1;
        const id = (seed + i * .381966) % 1;
        const k = id * 29.1 % 1, h = id * 71.36 % 1;
        const t = i ? (Math.ceil(i / 2) - 1) / pairs : 0;
        const spread = s * (.52 + .18 * h - .32 * t);
        const length = i ? .41 + .21 * id - .13 * t : .86 + .14 * k;
        const center = p.clone().addScaledVector(edge, spread)
          .addScaledVector(along, i ? -.34 + t * 1.24 + .22 * k : .04)
          .addScaledVector(up, width * (.15 + .23 * h - .23 * Math.abs(spread)));
        const axis = along.clone().multiplyScalar(length)
          .addScaledVector(edge, spread * (leaf ? .79 : .41) + .23 * (k - .5))
          .addScaledVector(up, width * (.12 - .34 * h));
        const rim = edge.clone().multiplyScalar((leaf ? .209 : .279) + .114 * k)
          .addScaledVector(up, -.18 * width * spread);
        const dye = color.clone().multiplyScalar(.79 + .29 * h + .115 * t + (i ? .045 : -.06));
        if (leaf) {
          dye.g += .031 * id;
          dye.r += .102 * t * h;
          dye.b += .081 * t * (1 - h);
        }
        boughs.push(...center, ...axis, ...rim, ...dye, arrival + .029 * i, id, 0);
      }
      return;
    }
    const data = kind === 'fir' ? boughs : strokes;
    data.push(...p, ...along, ...across, ...color, arrival, seed, kind === 'wire' ? -1 : Number(kind === 'rim'));
  }
  function layer(data, lamps) {
    if (!data.length) return;
    const fir = !!lamps;
    const g = new T.InstancedBufferGeometry().copy(fir ? paintBody() : new T.PlaneGeometry(2, 2));
    const buffer = new T.InstancedInterleavedBuffer(new Float32Array(data), 15);
    for (const [i, name] of ['point', 'along', 'across', 'tint', 'timing'].entries()) {
      g.setAttribute(name, new T.InterleavedBufferAttribute(buffer, 3, 3 * i));
    }
    g.instanceCount = buffer.count;
    if (fir) {
      // The nearest bulb supplies direction and a sharp highlight; the volume holds the diffuse spill.
      const sources = new Float32Array(4 * buffer.count);
      const p = new T.Vector3();
      for (let i = 0; i < buffer.count; i++) {
        p.fromArray(data, 15 * i);
        let best = Infinity;
        for (const [lamp, power] of lamps) {
          const d = p.distanceToSquared(lamp) / power;
          if (d >= best) continue;
          best = d;
          lamp.toArray(sources, 4 * i);
          sources[4 * i + 3] = power;
        }
      }
      g.setAttribute('source', new T.InstancedBufferAttribute(sources, 4));
    }
    const material = new T.ShaderMaterial({
      uniforms: { ...oils, coarsen: { value: 0 } },
      side: fir ? T.FrontSide : T.DoubleSide, transparent: !fir, forceSinglePass: true,
      defines: { FIR: fir },
      vertexShader: `
        ${atmosphere}
        attribute vec3 point, along, across, tint, timing;
        varying vec3 paint, pen;
        varying float advance;
        #ifdef FIR
          ${filbert}
          ${sculpt}
          attribute vec4 source;
          uniform float coarsen;
          attribute vec3 far_position, far_normal;
        #else
          varying float coverage;
        #endif
        void main() {
          float seed = timing.y;
          #ifdef FIR
            vec3 body = mix(position,far_position,coarsen);
            vec3 face = mix(normal,far_normal,coarsen);
            vec2 q = body.xy;
          #else
            vec2 q = position.xy;
          #endif
          float at = timing.x;
          float scale = 1.;
          #ifndef FIR
            vec3 edge = across;
            coverage = 1.;
            if (timing.x == 0.) {
              float depth = -(viewMatrix*vec4(point,1.)).z;
              scale = smoothstep(5.,10.,depth)*clearance(point);
              float grove = .13*sin(.44*point.x)+.09*cos(point.z*.51);
              at = .28+grove+.14*seed+.96*tint.g+.026*point.y;
              coverage = smoothstep(.24,.86,time);
            } else if (timing.z > 0.) {
              float facing = abs(dot(normalize(across),normalize(cameraPosition-point)));
              coverage = 1.-smoothstep(.035,.48,facing);
              scale = sqrt(coverage);
            } else if (timing.z < 0.) {
              edge = normalize(cross(along,cameraPosition-point))*length(across);
            }
          #endif
          if (scale < .01 || time < at) { gl_Position = vec4(2.,2.,2.,1.); return; }
          float spanTime = .079+.085*seed+.092*min(1.,length(along));
          advance = (time-at)/spanTime;
          pen = vec3(q,seed);
          #ifdef FIR
            tangent = normalize(along);
            vec3 up = normalize(cross(tangent,across));
            vec3 side = cross(up,tangent);
            float width = length(across);
            float bow = 1.-q.x*q.x;
            float bend = (seed-.5)*1.29;
            float roll = fract(seed*13.)-.5;
            float rise = .13+.29*fract(37.*seed);
            float taper = .54*fract(seed*9.)-.05;
            pen.xy = vec2(.778*q.x-.016,q.y*(.744+.12*q.x*q.x));
            vec4 load = textureLod(filbert,address(pen),1.32);
            float lift = body.z + rise*bow + roll*q.x*q.y;
            lift += max(-.114,.61*(load.b-.51))*max(0.,face.z)*bow;
            float span = q.y*(1.-taper*q.x+.21*(load.b-.5))+bend*bow;
            float pull = q.x + q.y*(.31*roll+.044*(load.g-.5));
            float tail = smoothstep(.24,1.,q.x);
            float curl = sin(5.3*q.y+seed*43.);
            lift += tail*(.091+.104*curl);
            pull += tail*(.017+.069*fract(seed*71.))*curl;
            vec3 stroke = along*pull + width*(side*span + up*lift);
            float ny = face.y-face.z*roll*q.x;
            float nx = face.x+ny*(2.*q.x*bend+taper*q.y)+face.z*(2.*q.x*rise-roll*q.y);
            surface = normalize(tangent*(nx*width/length(along))+side*ny+up*face.z);
            daylight = illumination(point+stroke+.065*up);
            wick = source;
            float power = lampPaint(source.y,time);
            wick.w *= power;
            daylight.b *= power;
          #else
            vec3 stroke = along*q.x + edge*q.y;
          #endif
          vec3 p = point+scale*stroke;
          #ifdef FIR
            world = p;
            paint = tint;
          #else
            paint = air(tint,p);
          #endif
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        ${impasto}
        varying vec3 paint, pen;
        varying float advance;
        #ifdef FIR
          ${atmosphere}
          ${underpaint}
          ${sculpt}
        #else
          varying float coverage;
        #endif
        void main() {
          vec4 mark = bristles(pen);
          vec3 fresh = paint;
          if (advance < 1.3) {
            float front = .48+.55*pen.x+.12*pen.y*pen.y+.053*sin(pen.y*43.+pen.z*83.)-.18*(mark.b-.5);
            if (front > advance) discard;
            fresh += vec3(.038,.043,.052)*smoothstep(-.16,0.,front-advance);
          }
          #ifdef FIR
            vec3 comb = relief(pen.xy*vec2(.22,.192)+pen.z*28.);
            mark.rg = mix(vec2(.5),mark.rg,mark.a);
            vec3 B = cross(surface,tangent);
            vec3 N = normalize(surface + tangent*(1.35*(mark.r-.5)+.17*comb.r)
                             + B*(1.86*(mark.g-.5)+.42*comb.g));
            vec3 V = normalize(cameraPosition-world);
            vec3 L = wick.xyz-world;
            float d2 = dot(L,L);
            L *= inversesqrt(.001+d2);
            float facing = smoothstep(-.28,.9,dot(N,L));
            float fire = wick.w*(.52+.57*lampLevel(wick.y,time))/(1.26+d2*10.4);
            float ridge = mark.b-.548+.29*comb.b;
            vec3 dye = fresh*(1.+.65*ridge)+vec3(.142,.094,-.081)*ridge;
            vec3 c = moonlit(dye,N,daylight,(.46+.34*facing)*(.8+.36*lampLevel(world.y,time)));
            float rim = pow(max(0.,dot(N,normalize(V+moon))),18.);
            float sky = pow(max(0.,dot(N,normalize(V+vec3(-.54,.8,.26)))),27.);
            float gloss = pow(max(0.,dot(N,normalize(V+L))),22.);
            c += vec3(.229,.31,.34)*daylight.g*rim + vec3(.247,.283,.281)*sky*daylight.r;
            c += fire*(vec3(.52,.235,.062)*(.09+facing)+vec3(.67,.485,.233)*gloss);
            float bevel = smoothstep(.56,.92,mark.b)*smoothstep(.25,.84,N.y-.3*N.x);
            c += vec3(.129,.167,.162)*bevel*(.26+.74*daylight.r);
            c *= .66+.34*smoothstep(.07,.54,mark.b);
            c = brokenColor(c,comb,.52);
            float stain = smoothstep(.082,.772,time+.094*mark.b+.052*pen.z+.043*sin(3.25*world.y+world.x));
            gl_FragColor = vec4(air(c,world),stain);
          #else
            if (mark.a < .23) discard;
            gl_FragColor = vec4(drag(fresh,mark,.36),coverage*smoothstep(.12,.91,mark.a));
          #endif
        }`,
    });
    const mesh = new T.Mesh(g, material);
    if (fir) {
      mesh.onBeforeRender = (_, __, camera) => {
        const distance = Math.hypot(camera.position.x, camera.position.y - 4, camera.position.z);
        const fade = T.MathUtils.smoothstep(distance, 8.5, 12);
        material.uniforms.coarsen.value = fade;
        const range = g.groups[camera.userData.reflection ? 2 : fade === 1 ? 1 : 0];
        g.setDrawRange(range.start, range.count);
      };
    }
    mesh.renderOrder = fir ? -.6 : -.5;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  function finish(lamps) {
    layer(strokes);
    layer(boughs, lamps);
  }
  return { dab, finish };
}

export function varnish(renderer, scene, camera) {
  const target = new T.WebGLRenderTarget(1, 1, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  target.depthTexture = new T.DepthTexture(1, 1);
  const size = new T.Vector2();
  const canvas = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { image: { value: target.texture }, depth: { value: target.depthTexture }, size: { value: size },
      scumble: oils.scumble, time },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D image, scumble;
      uniform highp sampler2D depth;
      uniform float time;
      uniform vec2 size;
      uniform mat4 projectionMatrix;
      varying vec2 vUv;
      float distanceAt(vec2 uv) {
        float z = 2.*texture2D(depth,uv).r-1.;
        return projectionMatrix[3][2]/(z+projectionMatrix[2][2]);
      }
      // Oblique skylight leaves a short shadow under overlapping paint, limited to nearby surfaces.
      float crease(float z, vec2 offset, float radius) {
        float gap = (z-distanceAt(vUv+offset/size))/radius;
        return smoothstep(.51,2.3,gap)*(1.-smoothstep(4.,10.,gap));
      }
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
        vec4 pigment = texelFetch(image,ivec2(p),0);
        vec3 base = pigment.rgb;
        vec3 halo = textureLod(image,vUv,3.6+radius).rgb;
        vec3 light = textureLod(image,vUv,5.45+radius).rgb;
        float z = distanceAt(vUv);
        if (z < 44.) {
          float r = clamp(size.y/612.,1.2,4.);
          float pixel = 2.*z/(size.y*projectionMatrix[1][1]);
          float shadow = crease(z,vec2(-.63,.83)*r,r*pixel)+crease(z,vec2(.81,.46)*r,r*pixel)
                       + .74*crease(z,vec2(-1.7,1.12)*r,2.*r*pixel)+.52*crease(z,vec2(.26,-1.47)*r,1.5*r*pixel);
          base *= 1.-vec3(.107,.091,.071)*shadow*(1.-smoothstep(26.,44.,z));
        }
        vec3 c = base + vec3(.38,.23,.092)*max(0.,min(halo.r,halo.g*1.43)-.44);
        c += vec3(.33,.17,.071)*max(0.,min(light.r,light.g*1.4)-.326);
        c += vec3(.024,.016,.049)*(1.-c.r);
        c = c*(.926+.155*smoothstep(.085,.57,c.g));
        c -= .58*max(vec3(0.),c-.805);
        c += (grain*.015+tooth*.012)*(.55+c);
        if (pigment.a < 1.) {
          vec2 cloth = (vUv-.5)*size/size.y;
          vec3 oil = textureLod(scumble,cloth+.24,0.).rgb-vec3(.538,.5,.504);
          float weave = sin(p.x*1.76+.47*sin(p.y*.54))+sin(p.y*1.98+.38*sin(p.x*.3));
          float fiber = .013*weave+.062*grain+.069*oil.g+.046*oil.r;
          vec3 linen = vec3(.686,.582,.459)+fiber+.036*oil.b-.07*length(vUv-.5);
          // Each surface supplies its own paint coverage. Only the linen is in screen space.
          float edge = max(0.,halo.g-base.g)+.56*max(0.,light.b-base.b);
          float sketch = smoothstep(0.,.22,time)*smoothstep(.007,.137,edge+.083*oil.g);
          linen -= vec3(.27,.258,.193)*sketch;
          c = mix(linen,c,pigment.a);
        }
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
