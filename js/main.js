import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { solids, tree } from './tree.js';
import { brush, time, varnish } from './paint.js';
import { currents } from './currents.js';
import { valley, sky } from './valley.js';
import { illumination } from './light.js';
import { flyIn, frameCamera, lens } from './layout.js';
import { musicBox } from './music.js';

const canvas = document.querySelector('canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const full = document.querySelector('#full');
const home = document.querySelector('#home');

async function painting(scene) {
  const loader = new T.TextureLoader();
  const skyMaps = Promise.all(['nocturne', 'wind'].map(name => loader.loadAsync(`assets/${name}.webp`)));
  const sparks = [];
  const glow = (...args) => sparks.push(args);
  const strokes = brush(scene);
  const flow = currents(scene);
  const objects = solids(scene);
  valley(scene, strokes.dab, glow, objects.box);
  const star = tree(scene, strokes.dab, glow, objects, flow.stream);
  strokes.finish();
  objects.finish();
  sky(scene, await skyMaps, flow.stream);
  flow.finish();
  return { star, light: illumination(scene, sparks) };
}

async function main() {
  const renderer = new T.WebGLRenderer({ canvas });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera();
  const controls = new OrbitControls(camera, canvas);
  controls.rotateSpeed = .63;
  controls.dampingFactor = .13;
  controls.minDistance = 5.8;
  controls.minPolarAngle = .08;
  controls.cursor.set(0, 4.35, 0);
  controls.maxTargetRadius = 4.05;

  const theme = { A: 'vortex', B: 'aurora', C: 'moon' }[document.documentElement.dataset.edition];
  const edition = theme ? await import('../studies/scene.js') : { painting, frameCamera, flyIn };
  T.MathUtils.seededRandom(2412);
  const { star, light, reflect } = await edition.painting(scene, theme);
  const render = varnish(renderer, scene, camera);

  let view, dirty = true, start = 0, flying = !reduced.matches;
  let replaying = false;
  function reset(fly = false) {
    controls.enableDamping = false;
    controls.maxPolarAngle = Math.PI;
    controls.update();
    controls.target.set(0, view.center, 0);
    camera.position.copy(view.position);
    controls.update();
    controls.enableDamping = !reduced.matches;
    flying = fly;
    document.body.classList.remove('exploring');
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const budget = Math.sqrt(3840 * 2160 / (w * h));
    renderer.setPixelRatio(Math.min(Math.max(2, devicePixelRatio), budget));
    renderer.setSize(w, h, false);
    view = edition.frameCamera(camera, w, h, theme);
    controls.maxDistance = view.distance * 1.52;
    if (!document.body.classList.contains('exploring')) reset(flying);
    dirty = true;
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  home.onclick = () => {
    replaying = false;
    if (time.value < 8.5) start = performance.now() - 9400;
    document.body.classList.remove('opening');
    dirty = true;
    reset();
  };
  document.querySelector('#replay').onclick = () => {
    reset(true);
    replaying = dirty = true;
    start = 0;
  };
  controls.addEventListener('change', () => {
    flying = false;
    dirty = true;
    document.body.classList.add('exploring');
  });
  reduced.onchange = () => {
    replaying = false;
    dirty = true;
    start = performance.now() - 9400;
    reset();
  };
  canvas.addEventListener('keydown', event => {
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (event.key === 'Home') return home.click();
    if (event.key in arrows) {
      const [x, y] = arrows[event.key];
      if (event.shiftKey) controls.pan(x * 34, y * 34);
      else if (x) controls.rotateLeft(x * .14);
      else controls.rotateUp(-y * .09);
    } else if (event.key === '+' || event.key === '=') controls.dollyIn(.9);
    else if (event.key === '-') controls.dollyOut(.9);
    else return;
    event.preventDefault();
  });
  if (!document.fullscreenEnabled) full.remove();
  full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  document.onfullscreenchange = () => {
    full.title = full.ariaLabel = document.fullscreenElement ? '退出全屏' : '全屏';
  };
  musicBox(document.querySelector('#music'));

  function frame(now) {
    if (reduced.matches && !replaying && !dirty) return;
    if (!start) start = now;
    const t = reduced.matches && !replaying ? 9.4 : Math.max(0, (now - start) / 1000);
    if (t >= 9.4) replaying = false;
    time.value = t;
    document.body.classList.toggle('opening', t < 5.72);
    if (flying) {
      edition.flyIn(camera, controls.target, view, t);
      if (t >= 5.85) flying = false;
    } else {
      const clearance = (controls.target.y - .22) / controls.getDistance();
      controls.maxPolarAngle = Math.PI / 2 + Math.asin(Math.min(.92, clearance));
      controls.update();
    }
    lens(camera, controls.getDistance() / view.distance);
    star.scale.setScalar(T.MathUtils.smoothstep(t, 4.94, 5.32));
    light();
    reflect?.(renderer, camera);
    render();
    dirty = false;
  }
  renderer.setAnimationLoop(frame);
}

if (canvas.getContext('webgl2')) {
  main();
} else {
  document.body.textContent = '请使用支持 WebGL2 的浏览器打开星夜圣诞。';
}
