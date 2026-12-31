import * as T from 'three';
import { atmosphere, impasto, oils, pigment, radial, random, tau, time, underpaint } from './paint.js';
import { crescent, moon } from './moon.js';
import { cottages, forest, iceRadius } from './layout.js';
import { duration, gold, star, strokes } from './opening.js';

const { sin, cos, hypot } = Math;
const { smoothstep } = T.MathUtils;

function elevation(x, z) {
  const bank = hypot(x, z) - iceRadius;
  const hills = .49 * sin(x * .34 + z * .21) + .29 * cos(z * .52) + .14 * sin(.91 * x);
  return smoothstep(bank, 1.4, 5) * (.67 + hills)
    + .28 * smoothstep(bank, 1.4, 2.9) * (1 - smoothstep(bank, 2.9, 7))
    + smoothstep(bank, 1.4, 13.4) * (2.7 + 1.53 * hills + .86 * cos(.24 * x - .21 * z));
}

function icePeaks(dab) {
  const slices = 864, steps = 13, stride = steps + 1;
  const points = [], grain = [], faces = [];
  for (const far of [1, 0]) {
    for (let i = 0; i <= slices; i++) {
      const a = i * tau / slices;
      const ridge = .5 + .5 * cos(9 * a + 3.3 * far + .74 * sin(5 * a) + .6 * sin(13 * a));
      const crags = 1.28 * sin(a * 22 + far) + .63 * sin(a * 39 + 2 * far) + .34 * sin(a * 83) + .18 * sin(a * 161);
      const height = 4.4 + far * 4.1 + (3.8 + 1.1 * far) * ridge + crags + 1.55 * sin(4 * a + .7 + far);
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        const b = a + .009 * sin(27 * a + 4 * t);
        const rock = 2.19 * sin(19 * b + t) + sin(57 * b - 2 * t) + .32 * sin(153 * b + t);
        const r = 40 + far * 16 + t * 14 + rock + .18 * sin(311 * b + t * 36);
        const angle = a + (1 - t) * (.13 * sin(4 * a) + .023 * sin(22 * a));
        const k = points.length, next = k + stride;
        points.push(radial(angle, t * (height + 2) - 2, r));
        grain.push(t, i / slices, far);
        if (i < slices && j < steps) faces.push(k, k + 1, next, next, k + 1, next + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry().setFromPoints(points);
  geometry.setAttribute('grain', new T.Float32BufferAttribute(grain, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  // Follow the actual crest so strokes interrupt the silhouette even when viewed from the side.
  for (let i = 0; i < points.length - stride; i += stride) {
    if ((i / stride + 1) % (slices + 1) === 0) continue;
    const top = points[i + steps];
    const run = points[i + steps + stride].clone().sub(top);
    const flank = points[i + steps - 1].clone().sub(top);
    const far = i < (slices + 1) * stride;
    const blue = pigment(far ? 0x566f95 : 0x283458);
    dab(top, run.multiplyScalar(.73 + random()), flank.multiplyScalar(.17 + .19 * random()),
      blue.multiplyScalar(.81 + .38 * random()));
  }
  return new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: oils, side: T.DoubleSide,
    vertexShader: `
      attribute vec3 grain;
      varying vec3 p, n, bed;
      void main() {
        p = position; n = normal; bed = grain;
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      ${atmosphere}
      ${underpaint}
      ${strokes}
      varying vec3 p, n, bed;
      void main() {
        vec2 uv = bed.xy*vec2(.78,16.);
        uv.y += .33*bed.x+.073*sin(uv.y*6.283+bed.x*5.);
        vec3 broad = relief(uv);
        vec3 thin = relief(uv*vec2(2.,3.)+.18*bed.x);
        vec3 face = normalize(n);
        float ledge = .34*face.y + .46*broad.r + .18*thin.b;
        float snow = smoothstep(.91,1.49,bed.x*.68+.046*p.y+ledge+.04*bed.z);
        float turn = smoothstep(-.72,.58,dot(face,moon)+.4*broad.b);
        vec3 slate = mix(vec3(.047,.106,.229),vec3(.204,.133,.294),.43+1.15*broad.b);
        vec3 cap = mix(vec3(.223,.307,.51),vec3(.497,.615,.699),turn);
        vec3 c = moonlit(mix(slate,cap,snow),face,vec4(1.),0.);
        float rim = smoothstep(.84,1.09,bed.x+.19*broad.r+.09*thin.b);
        c += vec3(.154,.165,.174)*rim*(.59+.36*turn);
        c = brokenColor(c,.92*broad+.48*thin,.84);
        c = air(c,p);
        c = mix(c,vec3(.235,.364,.533),.23*bed.z+.39*(1.-smoothstep(1.,7.4,p.y)));
        c *= mix(.72,.94,bed.z);
        vec2 line = vec2(1.-bed.x,bed.y*19.+.27*bed.x+.036*sin(uv.y*7.+bed.x*2.7));
        float layer = .54-.13*bed.z+.26*(1.-bed.x)+.14*cos(uv.y*4.)+.16*broad.r;
        vec3 block = mix(vec3(.102,.126,.244),vec3(.285,.346,.496),.59*bed.z+.34*bed.x);
        block = brokenColor(block,relief(line*vec2(.37,.51)),.67);
        c = overpaint(block,c,line*vec2(.49,1.17),layer);
        float start = .165+.092*sin(uv.y*11.)+.14*(1.-bed.x)+.34*broad.r;
        gl_FragColor = vec4(c,smoothstep(0.,.523,time-max(.016,start)));
      }`,
  }));
}

export function sky(scene, painting, wind) {
  painting.wrapS = wind.wrapS = T.RepeatWrapping;
  const uniforms = { ...oils, painting: { value: painting }, wind: { value: wind } };
  const skyColor = `
    vec3 skyColor(vec3 pigment, vec3 direction) {
      float light = max(0.,dot(direction,vec3(${moon})));
      float halo = pow(light,24.);
      float warm = smoothstep(.37,.82,pigment.r);
      vec3 blue = pigment*vec3(.94,.914,.815)+vec3(.034,.046,.078);
      float veil = 1.-smoothstep(.035,.29,direction.y);
      blue += vec3(.149,.159,.103)*veil*(.51+halo);
      blue += vec3(.048,.111,.09)*halo;
      blue += vec3(.128,.081,.007)*pow(halo,8.);
      vec3 gold = pigment*vec3(1.,.81,.563)+vec3(.069,.041,.024);
      return mix(blue,gold,warm);
    }`;
  const skyWash = `
    uniform sampler2D wind;
    uniform float time;
    float skyWash(vec2 uv) {
      vec2 flow = textureLod(wind,uv,3.1).rg-.5;
      float tone = textureLod(painting,uv,3.45).g;
      float start = .058+.34*tone+dot(flow,vec2(.161,-.194));
      start += .061*sin(111.*uv.x+12.*uv.y+4.3*flow.y);
      return smoothstep(0.,.626,time-clamp(start,.013,.47));
    }`;
  const dome = new T.Mesh(new T.SphereGeometry(102, 80, 42), new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D painting;
      varying vec3 direction;
      ${skyColor}
      ${skyWash}
      ${underpaint}
      void main() {
        vec3 d = normalize(direction);
        float longitude = atan(d.x,-d.z)/6.283185;
        float height = asin(clamp(d.y,-1.,1.));
        vec2 uv = vec2(.5+longitude,.197+height*1.455);
        vec3 base = textureLod(painting,uv,5.64).rgb;
        vec3 c = vec3(.057,.049,.101)+vec3(.58,.59,.66)*skyColor(base,d);
        c = brokenColor(c,relief(uv*vec2(9.,1.4)),.81);
        c = mix(c,vec3(.035,.086,.201),smoothstep(.87,1.05,uv.y));
        gl_FragColor = vec4(c,skyWash(uv)*(.68+.32*smoothstep(.48,1.01,time)));
      }`,
  }));
  dome.renderOrder = 5;
  scene.add(dome);

  const skyCoords = `
    const vec2 resolution = vec2(8192.,896.);
    const vec2 centerMoon = vec2(${crescent});`;
  const paint = new T.ShaderMaterial({
    uniforms, side: T.DoubleSide,
    vertexShader: `
      uniform sampler2D painting, wind;
      uniform float time;
      attribute vec4 jitter;
      varying vec3 pen, ink;
      varying vec2 sampleAt;
      varying float advance, detail;
      ${skyColor}
      ${skyCoords}
      vec2 direction(vec2 p) {
        vec2 gap = p-centerMoon;
        if (length(gap)<144.) return normalize(vec2(-gap.y,gap.x));
        vec2 flow = textureLod(wind,p/resolution,0.).xy*2.-1.;
        return normalize(flow+vec2(.019,.004));
      }
      void main() {
        vec2 center = jitter.xy*resolution;
        vec2 gap = center-centerMoon;
        float r = length(gap);
        vec2 along = direction(center);
        vec2 across = vec2(-along.y,along.x);
        // The three sizes occupy successive depth ranges on the same curved sky.
        bool broad = jitter.z<.046;
        bool fine = jitter.z>=.154;
        detail = broad ? 0. : fine ? 1. : .52;
        float mip = broad ? 4.62 : fine ? 1.05 : 2.91;
        vec3 tint = textureLod(painting,jitter.xy,mip).rgb;
        float load = fract(jitter.w*67.);
        float group = .15*sin(.013*center.x+.017*center.y+along.y)+.117*cos(.029*center.y-.007*center.x);
        float value = fract(jitter.w*128.43)-.5;
        float at = broad ? .18+.38*load : fine ? .94+.72*jitter.z : .64+.46*load;
        at += (.58+.42*detail)*group+.22*value+.54*detail*smoothstep(.18,.76,tint.r);
        if (time < at) { gl_Position=vec4(2.,2.,2.,1.); return; }
        advance = (time-at)/(.19-.103*detail+.082*load);
        vec2 q = position.xy;
        float span = broad ? 24.+28.*jitter.w : fine ? 4.6+9.8*jitter.w : 12.+16.*jitter.w;
        float radius = broad ? 4.2+3.8*load : fine ? .78+1.43*load : 1.86+2.16*load;
        float run = q.x*span*(.46+.54*smoothstep(22.,119.,r));
        float width = radius*(.78+.22*smoothstep(32.,82.,r));
        vec2 tangent = direction(center+along*run);
        float bend = run*(.47*dot(tangent,across)+.14*(jitter.z-.5));
        vec2 uv = (center+along*run+across*(q.y*width+bend))/resolution;
        float a = (uv.x-.5)*6.283185, h = (uv.y-.197)/1.455;
        float drift = sin(max(0.,time-${duration})*.35)*smoothstep(142.,324.,r);
        a += .0026*drift*along.x;
        h += .0026*drift*along.y;
        sampleAt = vec2(.5+a/6.283185,.197+1.455*h);
        vec3 ray = vec3(sin(a)*cos(h),sin(h),-cos(a)*cos(h));
        vec3 color = textureLod(painting,uv,mip).rgb;
        vec3 dye = mix(color,tint,.56-.37*detail*smoothstep(.32,.69,max(tint.r,color.r)));
        pen = vec3(q,fract(91.*jitter.z));
        ink = skyColor(dye,ray)*(1.+.263*value)+vec3(.021,.035,.055)*value;
        ink = mix(ink*vec3(.57,.64,.74)+vec3(.052,.034,.073),ink,detail);
        ink = mix(ink,vec3(.035,.086,.201),smoothstep(.87,1.05,uv.y));
        gl_Position = projectionMatrix*viewMatrix*vec4(ray*(101.53-.63*detail-.49*jitter.z),1.);
      }`,
    fragmentShader: `
      ${impasto}
      uniform sampler2D painting;
      ${skyWash}
      ${skyCoords}
      varying vec3 pen, ink;
      varying vec2 sampleAt;
      varying float advance, detail;
      void main() {
        vec4 mark = bristles(pen);
        vec3 base = texture2D(painting,sampleAt,-.44).rgb;
        if (mark.a<.32 || advance<.5+.51*pen.x+.12*pen.y*pen.y-.22*(mark.b-.5)) discard;
        vec3 ridges = drag(ink,mark,.49);
        float gold = smoothstep(.48,.91,base.r);
        float bright = gold*detail;
        float r = length(sampleAt*resolution-centerMoon);
        vec3 c = mix(ink,ridges,.86);
        c += vec3(.31,.169,.046)*(gold-bright)*smoothstep(.63,1.39,time);
        c += vec3(.19,.117,.015)*bright;
        c -= vec3(.16,.108,.041)*(detail-bright)*(1.-smoothstep(37.,68.,r));
        c += vec3(.14,.098,.06)*smoothstep(.74,1.,base.b)*bright;
        float fleck = max(0.,base.r-textureLod(painting,sampleAt,2.16).r-.093);
        c += vec3(.96,.862,.68)*fleck*smoothstep(1.54,2.28,time);
        gl_FragColor = vec4(c,skyWash(sampleAt));
      }`,
  });
  // Each stroke owns a fixed patch of the sky, including its bristle relief after the opening.
  for (let arc = 0; arc < 16; arc++) {
    const marks = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2, 5));
    const cols = 176, rows = 296;
    marks.instanceCount = cols * rows;
    const seeds = Float32Array.from({ length: marks.instanceCount * 4 }, random);
    for (let i = 0; i < marks.instanceCount; i++) {
      seeds[i * 4] = (arc * cols + i % cols + seeds[i * 4]) / (16 * cols);
      seeds[i * 4 + 1] = (Math.floor(i / cols) + seeds[i * 4 + 1]) / rows;
    }
    marks.setAttribute('jitter', new T.InstancedBufferAttribute(seeds, 4));
    const a = ((arc + .5) / 16 - .5) * tau;
    marks.boundingSphere = new T.Sphere(new T.Vector3(93 * sin(a), 20, -93 * cos(a)), 47);
    const clouds = new T.Mesh(marks, paint);
    clouds.renderOrder = 4;
    scene.add(clouds);
  }
}

const houses = cottages.map(h => ({ ...h, y: elevation(h.x, h.z) - .15 }));

function snowHeight(x, z) {
  let y = elevation(x, z);
  for (const house of houses) {
    const d = hypot(x - house.x, z - house.z);
    y = T.MathUtils.lerp(house.y, y, smoothstep(d, 1.27 * house.scale, 2.46 * house.scale));
  }
  return y;
}

function village(scene, ctx, dab) {
  const points = [], surfaces = [];
  for (const { x, y, z, angle, scale } of houses) {
    const local = (u, v, w) => new T.Vector3(
      x + scale * (cos(angle) * u + sin(angle) * w), y + scale * v,
      z + scale * (cos(angle) * w - sin(angle) * u));
    function face(kind, ...corners) {
      for (let i = 1; i < corners.length - 1; i++) {
        for (const j of [0, i, i + 1]) {
          const [u, v, w] = corners[j];
          points.push(...local(u, v, w));
          surfaces.push(kind === 1 ? w : u, v, kind);
        }
      }
    }
    for (const s of [-1, 1]) {
      const end = s * .78, eave = s * .98;
      face(0, [-.78, -.4, s], [.78, -.4, s], [.78, 1.14, s], [0, 1.92, s], [-.78, 1.14, s]);
      face(1, [end, -.4, -1], [end, -.4, 1], [end, 1.14, 1], [end, 1.14, -1]);
      face(2, [0, 1.92, -1.16], [0, 1.92, 1.16], [eave, .94, 1.16], [eave, .94, -1.16]);
      for (let i = 0; i < 15; i++) {
        const t = random(), z = (random() - .5) * 2.17;
        const stroke = local(eave * t, 1.97 - .98 * t, z);
        const slope = radial(angle + 1.57, -.16 * scale, .16 * s * scale);
        const snow = pigment(s < 0 ? 0x6584ab : 0x96b5cf);
        dab(stroke, slope, radial(angle, 0, scale * (.118 + .17 * random())), snow.multiplyScalar(.8 + .34 * random()));
      }
      const back = s * .105;
      face(3, [.39, .94, back], [.59, .94, back], [.59, 1.93, back], [.39, 1.93, back]);
      const side = s < 0 ? .39 : .59;
      face(3, [side, .94, -.105], [side, .94, .105], [side, 1.93, .105], [side, 1.93, -.105]);
    }
    face(3, [.39, 1.93, -.105], [.59, 1.93, -.105], [.59, 1.93, .105], [.39, 1.93, .105]);
    const shade = ctx.createRadialGradient(x, z, .84 * scale, x, z, 2.54 * scale);
    shade.addColorStop(0, '#ff0000f0');
    shade.addColorStop(1, '#ff000000');
    ctx.fillStyle = shade;
    ctx.fillRect(x - 3, z - 3, 6, 6);
    const porch = local(0, 0, 1.19);
    const pool = ctx.createRadialGradient(porch.x, porch.z, 0, porch.x, porch.z, scale * 2.87);
    pool.addColorStop(0, '#00ff00');
    pool.addColorStop(1, '#00ff0000');
    ctx.fillStyle = pool;
    ctx.fillRect(porch.x - 3, porch.z - 3, 6, 6);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('surface', new T.Float32BufferAttribute(surfaces, 3));
  geometry.computeVertexNormals();
  scene.add(new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: oils, side: T.DoubleSide,
    vertexShader: `
      attribute vec3 surface;
      varying vec3 p, n, wall;
      void main() {
        p = position; n = normal; wall = surface;
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      ${atmosphere}
      ${underpaint}
      varying vec3 p, n, wall;
      void main() {
        if (clearance(p)<.3) discard;
        vec3 oil = relief(vec2(p.x+p.z,p.y)*.27);
        if (time < .61+.15*sin(.54*p.x)+.063*wall.y+.21*oil.r) discard;
        vec3 face = gl_FrontFacing ? n : -n;
        bool roof = wall.z>1.5 && wall.z<2.5;
        vec3 dye = roof ? vec3(.56,.659,.76) : vec3(.275,.209,.27);
        vec3 c = moonlit(dye,face,vec4(1.),0.);
        if (roof) {
          c += vec3(.14,.16,.17)*smoothstep(1.71,1.93,wall.y+.35*oil.r);
          c *= .71+.29*smoothstep(.97,1.11,wall.y+.13*oil.r);
        }
        if (wall.z<1.5) {
          vec2 pane = abs(vec2(abs(wall.x)-.43,wall.y-.62)+oil.rg*.049);
          float distance = max(pane.x,pane.y*.7);
          float glass = 1.-smoothstep(.098,.141,distance);
          glass *= .54+.46*smoothstep(0.,.026,min(pane.x,pane.y));
          float warm = (.78+.22*sin(p.x+1.2*p.z))*smoothstep(1.88,2.47,time+.13*sin(.41*p.x));
          float eave = mix(1.88-abs(wall.x),1.09,step(.5,wall.z));
          c *= .61+.43*smoothstep(.08,.39,eave-wall.y);
          c += vec3(.108,.069,.021)*smoothstep(.07,.43,face.x);
          c *= .61+.39*smoothstep(.144,.186,distance);
          if (wall.z<.5 && abs(wall.x+.043*oil.r)<.151 && wall.y<.69) c *= .51;
          c += vec3(.99,.56,.118)*warm*(.34*exp(-5.*dot(pane,pane))+glass);
          float drift = .094+.28*oil.r+.062*sin(5.*wall.x);
          c = mix(vec3(.26,.37,.56),c,smoothstep(drift-.035,drift+.042,wall.y));
        }
        c = brokenColor(c,oil,1.32);
        gl_FragColor = vec4(air(c,p),1.);
      }`,
  })));
}

export function valley(scene, dab) {
  T.MathUtils.seededRandom(1782);
  scene.add(icePeaks(dab));
  const pines = forest();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.translate(256, 256);
  ctx.scale(4, 4);
  const ink = pigment(0x051530), frost = pigment(0x85a7be);
  for (const { x, z, height: h } of pines) {
    const y = snowHeight(x, z);
    const a = random() * tau;
    const rows = 5 + Math.floor(h * .89);
    const hue = ink.clone().lerp(pigment(0x153854), .48 * random());
    const lean = .064 * h * sin(a);
    dab(new T.Vector3(x, y + .45 * h, z), new T.Vector3(lean, h * .63, 0), radial(a, 0, h * .049), ink);
    for (let j = 0; j < rows; j++) {
      const t = j / (rows - 1);
      for (let i = 0; i < 4; i++) {
        const angle = a + j * 2.4 + (i + .23 * random()) * tau / 4;
        const w = h * (.017 + .184 * (1 - t)) * (.69 + .57 * random());
        const p = radial(angle, y + (.11 + t * .79 + .053 * random()) * h, w * .54);
        p.x += x + lean * (t - .48);
        p.z += z;
        const dir = radial(angle + .24, -h * (.11 + .061 * random() - .025 * t), .98 * w);
        const side = radial(angle + 1.57, .21 * w, .74 * w);
        const light = .5 + .5 * (sin(angle) * moon[0] + cos(angle) * moon[2]);
        dab(p, dir, side, hue.clone().lerp(frost, .135 * light + .054 * random() + .049 * t));
        if (random() < .26 + light * .24) {
          p.y += .037 * h;
          dab(p, dir.multiplyScalar(.69), side.multiplyScalar(.37), hue.clone().lerp(frost, .095 + .39 * light));
        }
      }
    }
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(Math.atan2(-moon[2], -moon[0]));
    ctx.scale(h * 1.33, h * .36);
    const shadow = ctx.createRadialGradient(.51, 0, 0, .51, 0, .97);
    shadow.addColorStop(0, '#ff0000dd');
    shadow.addColorStop(.53, '#ff0000a8');
    shadow.addColorStop(1, '#ff000000');
    ctx.fillStyle = shadow;
    ctx.fillRect(-.5, -1, 2, 2);
    ctx.restore();
  }
  village(scene, ctx, dab);
  // The bank alternates between bare snow and low, frost-tipped willow thickets.
  T.MathUtils.seededRandom(29483);
  for (let i = 0; i < 234; i++) {
    const angle = random() * tau;
    const r = iceRadius + .9 + random() * 5.6;
    const center = radial(angle, 0, r);
    if (cottages.some(h => hypot(h.x - center.x, h.z - center.z) < 2.4 * h.scale)) continue;
    const size = (.26 + .65 * random()) * (.69 + .32 * sin(11 * angle + r));
    const brush = pigment(0x101a3d).lerp(pigment(0x285875), .55 * random());
    const n = 8 + 14 * size;
    for (let j = 0; j < n; j++) {
      const u = 2 * random() - 1;
      const p = center.clone().add(radial(angle + 1.57, 0, 1.16 * size * u));
      p.add(radial(angle, 0, .63 * size * (random() - .5)));
      const h = size * (.35 + .39 * random()) * (1 - .58 * u * u);
      p.y = snowHeight(p.x, p.z) + .24 * h;
      const dir = radial(angle + 1.62, h * .72, (.26 + .59 * u) * size);
      const side = radial(angle + .43, -.13 * size * u, (.14 + .24 * random()) * size);
      dab(p, dir, side, brush.clone().lerp(frost, .21 * random()));
      if (random() > .64) {
        p.addScaledVector(dir, .68);
        dab(p, dir.multiplyScalar(.41), side.multiplyScalar(.74), brush.clone().lerp(frost, .38 + .53 * random()));
      }
    }
  }
  const geometry = new T.PlaneGeometry(112, 112, 128, 128).rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    points.setY(i, snowHeight(x, z));
  }
  geometry.computeVertexNormals();
  const map = new T.CanvasTexture(canvas);
  map.premultiplyAlpha = true;
  const reflection = new T.WebGLRenderTarget(1, 1, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  reflection.scissorTest = true;
  const reflectedScene = { value: null };
  const project = new T.Matrix4();
  const groundMesh = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { ...oils, shadows: { value: map }, reflection: reflectedScene, project: { value: project } },
    vertexShader: `
      uniform mat4 project;
      varying vec4 reflected;
      varying vec3 p, n;
      void main() {
        p = position; n = normal;
        reflected = project*vec4(position,1.);
        gl_Position = projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      ${atmosphere}
      ${underpaint}
      ${strokes}
      uniform sampler2D shadows, reflection;
      varying vec4 reflected;
      varying vec3 p, n;
      void main() {
        float d = length(p.xz);
        vec2 uv = p.xz+vec2(.52*sin(.84*p.z),.49*sin(.43*p.x+.19*p.z));
        vec3 paint = relief(uv*vec2(.042,.059));
        vec3 tooth = relief(uv*vec2(.132,.217)+paint.r*.018);
        vec2 light = texture2D(shadows,.5+vec2(p.x,-p.z)/128.).rg;
        float shade = light.r;
        vec4 field = vec4(1.-.58*shade,1.-shade,0.,0.);
        vec3 cold = mix(vec3(.149,.176,.402),vec3(.46,.604,.723),.44+.62*paint.b+.18*n.y);
        vec3 wind = normalize(n+vec3(.47*paint.b,0.,.43*paint.g+.19*tooth.g));
        vec3 snow = moonlit(cold,wind,field,0.);
        snow = brokenColor(snow,paint+.62*tooth,1.01);
        snow = mix(snow,vec3(.077,.105,.252),.67*shade);
        snow += vec3(.48,.219,.037)*light.g*(.88+paint.r)*smoothstep(1.88,2.47,time+.13*sin(.41*p.x));
        vec3 block = mix(vec3(.238,.295,.478),vec3(.095,.136,.261),shade);
        float bank = d - ${iceRadius};
        if (bank < 1.6 && cameraPosition.y > 0.) {
          float shore = bank+.36*sin(p.x*1.42+.7*p.z)+.22*sin(p.z*2.6-p.x)+1.17*paint.g;
          vec2 mirror = reflected.xy/reflected.w*.5+.5;
          mirror += vec2(.011,.024)*(paint.rb+.59*tooth.bg);
          vec3 image = textureLod(reflection,mirror,0.).rgb;
          vec3 reflectedMass = textureLod(reflection,mirror,3.91).rgb;
          vec3 eye = normalize(cameraPosition-p);
          float grazing = 1.-eye.y;
          vec3 ice = mix(vec3(.094,.178,.338),image*vec3(.86,.932,.996),.22+.44*grazing);
          float sheen = smoothstep(.917,.997,dot(reflect(-eye,vec3(0.,1.,0.)),moon));
          float chip = smoothstep(.065,.36,paint.r+.52*tooth.g);
          ice += vec3(.218,.202,.145)*sheen*(.32+1.83*chip+.76*paint.g);
          ice += vec3(.099,.179,.237)*smoothstep(-3.1,.5,shore);
          ice += vec3(.41,.168,.034)*max(0.,image.r-image.b*.76)*(.47+1.62*chip);
          float reach = dot(p.xz,-moon.xz);
          float side = abs(dot(p.xz,vec2(moon.z,-moon.x)))+.54*paint.r;
          float shadow = smoothstep(-.7,2.1,reach)*(1.-smoothstep(2.,16.,reach));
          shadow *= 1.-smoothstep(.76,3.25,side+.09*reach);
          float growth = smoothstep(.21,.98,time);
          ice *= 1.-.32*growth*shadow;
          if (d<5.) {
            vec4 fir = illumination(p+vec3(0.,.28,0.));
            float ao = .33*(1.-fir.r)+.56*fir.a*smoothstep(1.39,2.04,time);
            ice *= 1.-growth*ao;
            ice += vec3(.57,.29,.058)*smoothstep(${gold},${star},time)*(.87*fir.b+.21*exp(-abs(d-2.77)));
          }
          ice = brokenColor(ice,paint+.52*tooth,1.14);
          snow += vec3(.12,.14,.14)*(1.-smoothstep(.2,1.6,bank));
          float land = smoothstep(-.26,.26,shore);
          snow = mix(ice,snow,land);
          block = mix(vec3(.036,.061,.129)+.54*reflectedMass,block,land);
        }
        float layer = .64+.18*sin(p.x*.41)+.11*cos(p.x*.79+p.z*.91)+.17*paint.r;
        vec2 lay = vec2(.054*p.x,.049*p.z+.012*sin(.54*p.x)+paint.r*.009);
        vec3 broad = relief(lay*vec2(.67,1.54));
        block = brokenColor(block,broad,.92);
        snow = overpaint(block,snow,lay,layer);
        float start = .062+.16*smoothstep(.4,4.6,d)+.073*cos(.43*p.x-.4*p.z)+.39*broad.r+.15*paint.r;
        gl_FragColor = vec4(air(snow,p),smoothstep(0.,.58,time-max(.021,start)));
      }`,
  }));
  scene.add(groundMesh);

  const mirror = new T.PerspectiveCamera(), view = new T.Matrix4();
  mirror.userData.reflection = true;
  const look = new T.Vector3(), edge = new T.Vector3();
  let last = -1;
  return (renderer, camera) => {
    const width = Math.ceil(renderer.domElement.width * .42), height = Math.ceil(renderer.domElement.height * .42);
    camera.getWorldDirection(look);
    if (time.value > duration && time.value >= last && time.value - last < 1 / 18 &&
        reflection.width === width && reflection.height === height &&
        camera.matrixWorld.equals(view) && camera.projectionMatrix.equals(mirror.projectionMatrix)) return;
    reflection.setSize(width, height);
    last = time.value;
    view.copy(camera.matrixWorld);
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.position.copy(camera.position);
    mirror.position.y *= -1;
    edge.set(look.x, 0, look.z).setLength(iceRadius + 1.6);
    look.y *= -1;
    mirror.lookAt(look.add(mirror.position));
    mirror.updateMatrixWorld();
    project.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    // The far shore bounds the sampled part of the mirror, plus paint displacement and filtering.
    edge.applyMatrix4(project);
    const bottom = Math.max(0, Math.floor((.5 * edge.y + .475) * height) - 1);
    if (bottom >= height) return;
    reflection.scissor.set(0, bottom, width, height - bottom);
    // Keep the banks in the reflection without sampling the active render target.
    reflectedScene.value = null;
    renderer.setRenderTarget(reflection);
    renderer.render(scene, mirror);
    reflectedScene.value = reflection.texture;
  };
}
