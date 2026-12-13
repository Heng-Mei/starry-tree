import * as T from 'three';
import { random, time } from '../js/paint.js';

const curtains = `
  float noise(float x) {
    float i = floor(x), u = fract(x);
    vec2 n = fract(sin(vec2(i,i+1.)*147.26)*1654.74);
    return mix(n.x,n.y,u*u*(3.-2.*u));
  }
  vec3 veil(float x, float y, float phase) {
    float w = x+.054*sin(14.*x+phase)+.028*sin(x*19.-phase*.6);
    float edge = .072*sin(w*6.+phase*.5)+.043*cos(w*11.-phase);
    edge += .018*sin(x*32.+phase)+.003*sin(x*98.+phase);
    float h = y-edge;
    float u = w+.035*h+.14*h*h+phase*.042;
    float rays = .26+.44*noise(93.*u)+.28*noise(410.*u)+.18*noise(870.*u);
    float band = exp(-abs(h)*28.)*.48+smoothstep(-.004,.018,h)*exp(-abs(h)*10.)*rays;
    band += .12*exp(-abs(h+.007)*65.);
    vec3 jade = mix(vec3(.06,.94,.62),vec3(.15,.75,1.),smoothstep(.01,.13,h));
    vec3 tint = mix(jade,vec3(.66,.26,1.),smoothstep(.08,.2,h+.074*cos(9.*w)));
    return tint*band*(.66+.32*sin(10.*w+phase));
  }
`;

export async function night(scene, name) {
  const loader = new T.TextureLoader();
  const maps = await Promise.all((name === 'vortex' ? [name, 'current'] : [name]).map(key =>
    loader.loadAsync(new URL(`${key}.webp`, import.meta.url).href)));
  for (const texture of maps) texture.wrapS = T.RepeatWrapping;
  const material = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { time, sky: { value: maps[0] }, current: { value: maps[1] } },
    defines: { [name.toUpperCase()]: 1 },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        float narrow = 1.-smoothstep(.52,1.2,projectionMatrix[1][1]/projectionMatrix[0][0]);
        #ifdef VORTEX
          ray -= 120.*narrow*vec3(.11,.025,-.302);
        #elif defined(MOON)
          ray -= 120.*narrow*vec3(.102,.013,-.47);
        #endif
        gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      uniform float time;
      uniform sampler2D sky, current;
      varying vec3 ray;
      #ifdef AURORA
        ${curtains}
      #endif
      void main() {
        vec3 d = normalize(ray);
        float x = atan(d.x,-d.z), y = asin(d.y);
        vec2 uv = vec2(.5+x/6.283185,.25+y*1.27324);
        vec2 dx = dFdx(uv), dy = dFdy(uv);
        dx.x -= round(dx.x);
        dy.x -= round(dy.x);
        vec3 c = textureGrad(sky,uv,dx,dy).rgb;
        #ifdef VORTEX
          vec3 flow = textureGrad(current,uv,dx,dy).rgb;
          vec2 delta = (2.*flow.xy-1.)*vec2(32./8192.,32./1024.);
          float t = fract(.52*time+flow.z);
          vec3 a = textureGrad(sky,uv+delta*(.5-t),dx,dy).rgb;
          vec3 b = textureGrad(sky,uv+delta*(.5-fract(t+.5)),dx,dy).rgb;
          c = mix(c,mix(a,b,.5+.5*cos(t*6.283185)),.92*(1.-smoothstep(.46,.79,c.r)));
        #endif
        float glint = smoothstep(.24,.56,c.r-textureLod(sky,uv,2.95).r);
        c *= 1.+.21*glint*sin(514.*x+164.*y+time*1.76);
        c = mix(c,vec3(.009,.019,.071),smoothstep(.49,.59,y));
        #ifdef AURORA
          float phase = .29*time;
          vec3 glow = veil(x+.12,y-.2,phase)*1.04 + veil(-x-.35,y-.3,phase*.72+2.9).brg*.75;
          float front = (time-.45)*1.23-abs(sin(x+.44))-.45*y;
          glow *= smoothstep(-.06,.14,front)+.67*exp(-abs(front)*19.);
          c += glow*(1.-smoothstep(.37,.52,y))*smoothstep(.03,.11,y);
        #elif defined(MOON)
          float arc = distance(vec2(x,y),vec2(.2285,.178));
          float front = (time-.3)*.52-min(arc,1.21)+.021*sin(x*23.+y*24.);
          c *= .23+.77*smoothstep(-.015,.165,front);
          c += vec3(.47,.24,.058)*exp(-abs(front)*51.);
        #else
          float cloud = .18*sin(x*6.+y*17.)+.12*sin(21.*x-18.*y);
          float front = (time-1.96)*.91-y+cloud+.075*c.g;
          c *= .23+.77*smoothstep(-.16,.18,front);
          c += vec3(.14,.27,.49)*exp(-abs(front)*23.);
        #endif
        gl_FragColor = vec4(c,1.);
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(120, 60, 34), material);
  dome.renderOrder = 5;
  dome.frustumCulled = false;
  scene.add(dome);
}

export function lanterns(scene) {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  const lamps = [];
  for (let i = 0; i < 195; i++) {
    const a = i * 2.4, r = 9 + random() * 32;
    lamps.push(Math.sin(a) * r, random() * 21, Math.cos(a) * r, random());
  }
  lamps.push(-6.7, 1.74, 11.69, 2);
  g.setAttribute('lamp', new T.InstancedBufferAttribute(new Float32Array(lamps), 4));
  g.instanceCount = lamps.length / 4;
  const mesh = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { time },
    vertexShader: `
      attribute vec4 lamp;
      uniform float time;
      varying vec2 q;
      varying float radiance;
      void main() {
        float id = lamp.w;
        vec3 p = lamp.xyz;
        p.y = 1.+mod(p.y+time*(.28+.35*id)+min(time,4.)*1.12,21.);
        p.x += .55*sin(2.*id+time*.64);
        vec4 v = viewMatrix*vec4(p,1.);
        radiance = smoothstep(8.,17.,-v.z)*smoothstep(1.,3.,p.y)*(1.-smoothstep(17.,22.,p.y));
        radiance *= .25+.75*smoothstep(.15,.54,id);
        radiance *= .93+.07*sin(id*53.+time*4.);
        radiance *= smoothstep(.35+id*.81,1.27+id*.9,time);
        float a = .16*sin(id*63.+time*.86);
        float size = .08+.34*id*id;
        if (id>1.) {
          p = lamp.xyz;
          p.y += .18*time+2.46*time*time;
          p.x += .37*sin(1.1*time);
          v = viewMatrix*vec4(p,1.);
          radiance = (1.-smoothstep(1.5,2.4,time))*(.96+.04*sin(11.*time));
          a = .1*sin(1.9*time);
          size = mix(.49,.59,smoothstep(.48,.82,projectionMatrix[1][1]/projectionMatrix[0][0]));
        }
        q = position.xy*4.;
        v.xy += mat2(cos(a),sin(a),-sin(a),cos(a))*q*size;
        gl_Position = projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec2 q;
      varying float radiance;
      void main() {
        float x = abs(q.x), y = q.y;
        vec3 c = vec3(1.,.32,.04)*(.46*exp(-.64*dot(q,q))+.13*exp(-.28*dot(q,q)));
        float mask = 0.;
        float r = .68-.22*y*y+.065*y;
        if (abs(y)<1. && x<r) {
          mask = 1.;
          float theta = asin(q.x/r);
          float ribs = abs(sin(8.*theta));
          c = mix(vec3(1.,.54,.12),vec3(.81,.043,.015),smoothstep(-.8,.78,y));
          c *= .86+.08*cos(93.*y+1.3*q.x)+.14*cos(q.x*6.);
          c += vec3(.35,.45,.19)*exp(-4.*dot(q,q));
          c *= .69+.31*smoothstep(0.,.14,ribs);
          vec2 leaf = vec2(theta*.67,y+.045);
          float angle = atan(leaf.y,leaf.x);
          float line = length(leaf)-.225-.127*cos(8.*angle);
          if (abs(line)<.023 || abs(length(leaf)-.083)<.018) c = vec3(.87,.23,.02);
          if (abs(y)>.84 || abs(abs(y)-.71-.048*cos(16.*theta))<.021)
            c = abs(y)>.9 ? vec3(.27,.073,.034) : vec3(1.,.66,.14);
        } else if (y<-.96 && y>-1.57 && x<.043+.033*cos(12.*y)) {
          c = y< -1.25 ? vec3(.89,.094,.026)*(.85+.25*sin(q.x*256.)) : vec3(.96,.56,.035);
          mask = 1.;
        }
        gl_FragColor = vec4(c,mask)*radiance;
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
}
