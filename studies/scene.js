import * as T from 'three';
import { brush } from '../js/paint.js';
import { currents } from '../js/currents.js';
import { illumination } from '../js/light.js';
import { crown, gifts, solids } from '../js/tree.js';
import { night, lanterns } from './sky.js';
import { landscape, lake } from './land.js';
import { fir } from './fir.js';
import { overture, flights } from './overture.js';
import { fireflies, spark } from './light.js';

// Seconds, horizontal radius, orbit, camera height, sightline height.
const rails = {
  vortex: [
    [0, 1.65, -2.06, 10.3, .66],
    [.65, 3.3, -1.91, 13.6, .89],
    [1.49, 9.1, -1.42, 18.6, 1.74],
    [2.44, 15.92, -.77, 10.1, 2.98],
    [3.36, 14.32, -.34, 2.1, 3.65],
    [4.32, 15.88, -.11, 1.66, 4.89],
    [5.18, 18.18, -.015, 2.56, 4.64],
  ],
  aurora: [
    [0, 21.7, .54, 2.74, .65],
    [.52, 20.14, .51, 1.78, .75],
    [1.18, 17.49, .34, 1.12, 4.8],
    [2.16, 15.58, -.09, 4.36, 6.53],
    [3.27, 15.65, -.45, 10.85, 5.12],
    [4.37, 17.29, -.27, 7.88, 3.81],
    [5.18, 19.98, -.055, 3.61, 3.84],
  ],
  moon: [
    [0, 17.86, -.52, 1.54, 2.12],
    [.52, 17.42, -.493, 1.68, 2.42],
    [1.39, 15.55, -.24, 2.79, 3.04],
    [2.31, 14.11, .22, 5.8, 3.31],
    [3.44, 15.21, .54, 8.6, 4.26],
    [4.48, 16.35, .25, 4.25, 4.84],
    [5.29, 18.2, .035, 2.54, 4.6],
  ],
};

export async function painting(scene, theme) {
  const ice = theme === 'aurora', velvet = theme === 'moon';
  document.title = `${ice ? '极光冰湖' : velvet ? '金月灯城' : '星涡雪谷'} · 了凡`;
  const sky = night(scene, theme);
  const wake = ice ? '.21+distance(p.xz,vec2(5.65,9.43))/24.'
    : velvet ? '.11+distance(p.xz,vec2(-6.7,11.69))/14.'
    : 'sqrt(1.+length(p.xz)*.2)-.73';
  const paints = brush(scene, flights[theme], wake);
  const flow = currents(scene, ice);
  const objects = solids(scene, wake);
  const sparks = [];
  const glow = (...args) => sparks.push(args);
  landscape(scene, paints.dab, glow, objects.box, ice, velvet, wake);
  if (velvet) lanterns(scene);
  const guides = [];
  fir(paints.dab, glow, objects.ball, (path, opts, trail) => {
    const row = flow.stream(path, opts);
    if (trail) guides.push({ row, ...trail });
  }, ice, velvet);
  gifts(objects.box, ice ? 4.76 : 1.79);
  const star = crown(scene, paints.dab, glow, ice ? 8 : 5);
  paints.finish();
  const paths = flow.finish();
  objects.finish();
  const opening = overture(scene, theme);
  const light = illumination(scene, sparks, { opening, descending: ice, embers: velvet, wake });
  fireflies(scene, paths, guides);
  const beacon = velvet ? null : spark(scene, ice);
  await sky;
  return {
    star, reflect: ice ? lake(scene) : null,
    light() {
      light();
      beacon?.();
    },
  };
}

export function frameCamera(camera, width, height, theme) {
  const ice = theme === 'aurora', velvet = theme === 'moon';
  const aspect = width / height;
  const portrait = aspect <= 1.1;
  const base = ice ? 20.8 : 18.65, horizon = ice ? 3.72 : 4.36;
  const distance = portrait ? Math.max(ice ? 25.5 : 23.65, 11.55 / aspect) : base;
  const angle = portrait ? -Math.max(.025, (velvet ? .25 : .296) - aspect * .24) : 0;
  const center = portrait ? (ice ? 4.86 : 5.31) : horizon;
  const polar = ice ? 1.632 : 1.66;
  camera.fov = 36.5;
  camera.setViewOffset(width, height, -(portrait ? 0 : .068) * width, 0, width, height);
  const position = camera.position.clone().setFromSphericalCoords(distance, polar, angle);
  position.y += center;
  const stops = rails[theme];
  const scale = distance / base;
  const values = stops.flatMap(([t, r, a, y, aim]) => {
    const blend = T.MathUtils.smoothstep(t, .28, 4.89);
    const wide = velvet || ice ? 1 + (scale - 1) * T.MathUtils.smoothstep(t, .5, 2.08) : scale;
    return [r * wide, a + angle * blend, y * (r < 10 ? wide : 1), aim + (center - horizon) * blend];
  });
  values.push(distance * Math.sin(polar), angle, position.y, center);
  const rail = new T.CubicInterpolant([...stops.map(stop => stop[0]), 5.85], values, 4);
  rail.settings = { endingStart: T.ZeroSlopeEnding, endingEnd: T.ZeroSlopeEnding };
  return { distance, center, position, rail };
}

export function flyIn(camera, target, view, t) {
  const [r, angle, height, focus] = view.rail.evaluate(t);
  target.y = focus;
  camera.position.setFromCylindricalCoords(r, angle, height);
  camera.lookAt(target);
}
