import * as T from 'three';
import { impasto, random, time } from '../js/paint.js';

export const flights = {
  vortex: `
    float a = travel*(5.6+seed);
    mat2 turn = mat2(cos(a),-sin(a),sin(a),cos(a));
    p.xz = turn*(point.xz+normalize(point.xz)*travel*(2.6+1.4*seed));
    p.y += travel*(1.3*sin(point.y*3.+a)-1.);
    stroke.xz = turn*stroke.xz*(1.+travel);
    color = mix(color,vec3(.17,.52,.9),travel);
  `,
  aurora: `
    float a = travel*(1.22+.56*seed);
    mat2 turn = mat2(cos(a),-sin(a),sin(a),cos(a));
    p.xz = turn*point.xz*(1.-.63*travel);
    p.y += travel*(3.6+seed);
    stroke = mix(stroke,vec3(0.,q.x*.73,q.y*.045),travel);
    color = mix(color,mix(vec3(.08,.98,.79),vec3(.59,.52,1.),seed),travel);
  `,
  moon: `
    float a = travel*3.8;
    mat2 turn = mat2(cos(a),-sin(a),sin(a),cos(a));
    p.xz = turn*(point.xz+normalize(point.xz)*travel*2.6);
    p.y -= travel*min(point.y-.12,.85+1.2*seed);
    stroke.xz = turn*stroke.xz;
    color = mix(color,vec3(1.,.57,.04),travel*.76);
  `,
};

const paths = {
  vortex: `
    float climb = clamp((time-1.49)/3.56,0.,1.);
    float wind = 1.-smoothstep(1.,4.92,time);
    float wave = 8.*t+2.1*arm-time*1.6;
    float a = arm*2.0944 - time*1.52 + (6.7+1.4*climb)*t;
    float r = .29+mix(.15,2.52,smoothstep(0.,1.59,time))*(1.-climb)
      + wind*(9.8*t*t+.42*sin(wave)*t);
    float y = .55+7.94*climb+wind*(1.18+1.56*sin(wave))*(.28+1.5*t)-climb*t*1.7;
    y += wind*(1.-wind)*t*(arm-1.)*9.4;
    float w = (.13+.77*wind)*(.51+t);
    r += w*(lane.x*cos(wave)-lane.y*sin(wave));
    y += w*(lane.x*sin(wave)+lane.y*cos(wave));
    p = vec3(r*sin(a),y,r*cos(a));
    float bloom = smoothstep(-.065,.84,time);
    p *= vec3(bloom,.28+.72*bloom,bloom);
    fade *= smoothstep(.08,.08+.55*t,time);
    vec3 blue = mix(vec3(.03,.18,.66),vec3(.46,.9,1.),value);
    vec3 jade = mix(vec3(.019,.29,.42),vec3(.52,.87,.66),value);
    paint = arm==0. ? gold : arm==1. ? blue : mix(blue,jade,smoothstep(.55,2.7,time));
    glow = arm==0. ? vec3(1.,.65,.14) : vec3(.39,.82,1.);
  `,
  aurora: `
    float fall = clamp((time-1.1)/3.68,0.,1.);
    float open = 1.-smoothstep(2.62,4.96,time);
    float v = sin(t*7.-time+arm);
    float a = 2.0944*arm+time*1.98-t*(4.1+fall*4.);
    float r = .14+fall*3.07+t*open*(3.24+.97*v);
    float y = 8.38-7.66*fall+t*(4.2+2.*v)*open;
    float fan = smoothstep(-.25,1.59,time);
    float w = .34+.73*t;
    p = vec3(sin(a)*r+lane.x*w,y+.44*lane.y,cos(a)*r+lane.y*w);
    vec3 veil = vec3((arm-1.)*(2.+6.*t)+2.37*v+lane.x*.92,
                     .6+t*11.+lane.y*.77, 2.7*cos(5.*t+arm+time));
    p = mix(veil,p,fan*(1.-.49*t*t*open));
    vec3 aqua = mix(vec3(.03,.48,.61),vec3(.41,1.,.78),value);
    vec3 lilac = mix(vec3(.18,.18,.76),vec3(.79,.52,1.),value);
    paint = arm==1. ? lilac : aqua;
    paint = mix(paint,vec3(.86,1.,.93),smoothstep(.68,1.,value));
    glow = arm==1. ? vec3(.73,.57,1.) : vec3(.48,1.,.89);
    if (seed.y < .32) {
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
  `,
  moon: `
    float climb = clamp((time-1.47)/3.58,0.,1.);
    float open = 1.-smoothstep(.2,4.95,time);
    float u = t*(.4+.6*open);
    float a = time*1.65+arm*2.0944-u*7.45;
    float loop = sin(u*7.45+arm*2.-time*1.4);
    float r = (.46+2.48*(1.-climb))+open*(5.65*u+loop);
    float y = 1.15+7.28*climb+(.91+1.95*loop)*open+t*open*(1.6+1.83*arm)-1.57*t*climb;
    y += 8.*open*(1.-open)*(arm-1.)*t;
    r += .26*lane.x;
    y += lane.y*(.14+.32*open);
    p = vec3(r*sin(a),y,r*cos(a));
    float reveal = smoothstep(.46,.46+.8*t,time);
    p.y *= .08+.92*reveal;
    p.xz *= .41+.59*reveal;
    fade *= reveal*smoothstep(.43,.93,time);
    vec3 silk = mix(vec3(.48,.019,.13),vec3(1.,.14,.08),value);
    paint = arm==1. || abs(lane.y)>.78 ? gold : silk;
    glow = vec3(1.,.52+.27*value,.08);
  `,
};

export function overture(scene, theme) {
  const strokes = 2100;
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2, 5));
  g.instanceCount = strokes + 4900;
  g.setAttribute('seed', new T.InstancedBufferAttribute(Float32Array.from({ length: g.instanceCount * 4 }, random), 4));
  const mesh = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    uniforms: { time },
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
        vec3 p, paint, glow;
        vec3 gold = mix(vec3(.69,.27,.033),vec3(1.,.97,.53),value);
        ${paths[theme]}
        vec4 view = viewMatrix*vec4(p,1.);
        pen = vec3(position.xy,seed.y*57.);
        if (spark) {
          view.xy += position.xy*(.037+.084*size);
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
        if (ink.a > 0.) gl_FragColor = vec4(ink.rgb*bristles(pen),ink.a);
        else {
          float r = dot(pen.xy,pen.xy);
          gl_FragColor = ink*(.79*exp(-36.*r)+.27*exp(-6.*r));
        }
      }`,
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}
