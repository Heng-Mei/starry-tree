import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { solids, tree } from './tree.js';
import { brush, oils, time, varnish } from './paint.js';
import { currents } from './currents.js';
import { valley, sky } from './valley.js';
import { illumination } from './light.js';
import { frameCamera, lens } from './layout.js';
import { duration, lettering } from './opening.js';
import { musicBox } from './music.js';

const canvas = document.querySelector('canvas');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const full = document.querySelector('#full');
const home = document.querySelector('#home');
const header = document.querySelector('header');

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

  const loader = new T.TextureLoader();
  const maps = Promise.all(['nocturne', 'wind', 'filbert', 'scumble', 'strokes'].map(name => loader.loadAsync(`assets/${name}.webp`)));
  const sparks = [];
  const glow = (...args) => sparks.push(args);
  const strokes = brush(scene);
  const flow = currents(scene);
  const objects = solids(scene);
  // Each layer has its own seed so changing the terrain cannot move the ornaments.
  const reflect = valley(scene, strokes.dab);
  T.MathUtils.seededRandom(4007367453);
  const lamps = tree(scene, strokes.dab, glow, objects, flow.stream);
  strokes.finish(lamps);
  flow.finish();
  objects.finish();
  illumination(scene, sparks);
  T.MathUtils.seededRandom(1905212279);
  const [painting, wind, filbert, scumble, marks] = await maps;
  for (const map of [scumble, marks]) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 8;
  }
  oils.strokes.value = marks;
  oils.scumble.value = scumble;
  oils.filbert.value = filbert;
  sky(scene, painting, wind);
  const render = varnish(renderer, scene, camera);

  let reduced = motion.matches;
  let view, dirty = true, start = 0;
  let replaying = false;
  function reset() {
    controls.enableDamping = false;
    controls.maxPolarAngle = Math.PI;
    controls.update();
    controls.target.set(0, view.center, 0);
    camera.position.copy(view.position);
    controls.update();
    controls.enableDamping = !reduced;
    document.body.classList.remove('exploring');
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const budget = Math.sqrt(3840 * 2160 / (w * h));
    renderer.setPixelRatio(Math.min(Math.max(2, devicePixelRatio), budget));
    renderer.setSize(w, h, false);
    view = frameCamera(camera, w, h);
    controls.maxDistance = view.distance * 1.52;
    if (!document.body.classList.contains('exploring')) reset();
    dirty = true;
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  function skip() {
    replaying = false;
    if (time.value < duration || !start) start = performance.now() - duration * 1000;
    dirty = true;
  }
  home.onclick = () => {
    skip();
    reset();
  };
  document.querySelector('#replay').onclick = () => {
    reset();
    replaying = dirty = true;
    start = 0;
  };
  controls.addEventListener('start', skip);
  controls.addEventListener('change', () => {
    dirty = true;
    document.body.classList.add('exploring');
  });
  motion.onchange = event => {
    reduced = event.matches;
    skip();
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
    skip();
    event.preventDefault();
  });
  if (!document.fullscreenEnabled) full.remove();
  full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  document.onfullscreenchange = () => {
    full.title = full.ariaLabel = document.fullscreenElement ? '退出全屏' : '全屏';
  };
  musicBox(document.querySelector('#music'));

  function frame(now) {
    if (reduced && !replaying && !dirty) return;
    if (!start) start = now;
    const t = reduced && !replaying ? duration : Math.max(0, (now - start) / 1000);
    if (t >= duration) replaying = false;
    time.value = t;
    const opening = t < duration;
    if (opening !== document.body.classList.contains('opening')) {
      document.body.classList.toggle('opening', opening);
      home.title = home.ariaLabel = opening ? '跳过开场' : '重置视角';
    }
    if (opening) {
      document.body.style.setProperty('--shade', Math.min(1, t));
      header.style.setProperty('--pen', Math.max(0, (t - lettering) / (duration - lettering)));
    }
    const clearance = (controls.target.y - .22) / controls.getDistance();
    controls.maxPolarAngle = Math.PI / 2 + Math.asin(Math.min(.92, clearance));
    controls.update();
    lens(camera, controls.getDistance() / view.distance);
    reflect(renderer, camera);
    render();
    dirty = false;
  }
  // Compile the shaders before starting the first stroke.
  frame(0);
  await new Promise(requestAnimationFrame);
  document.querySelector('#loading').remove();
  renderer.setAnimationLoop(frame);
}

if (canvas.getContext('webgl2')) {
  await main();
} else {
  document.querySelector('#loading').textContent = '请使用支持 WebGL2 的浏览器打开星夜圣诞。';
}
