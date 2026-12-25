import { CubicInterpolant, MathUtils, ZeroSlopeEnding } from '../vendor/three.module.js';

// Seconds, horizontal radius, azimuth, camera height, sightline height.
const stops = [
  [0, 21.7, .54, 4.85, 3.04],
  [.52, 20.14, .51, 3.25, 2.88],
  [1.18, 17.49, .34, 1.78, 4.8],
  [2.16, 15.58, -.09, 4.36, 6.53],
  [3.27, 15.65, -.45, 10.85, 5.12],
  [4.37, 17.29, -.27, 7.88, 3.81],
  [5.18, 17.92, -.055, 4.15, 4.25],
];
export const flightDuration = 5.85;
export const impactTime = .21;
export const iceRadius = 28.6;

export function forest() {
  const pines = [];
  const random = MathUtils.seededRandom;
  random(2412);
  for (let i = 0; i < 1360; i++) {
    const a = i * 2.4, d = 33 + random() * 20;
    const x = Math.sin(a) * d, z = Math.cos(a) * d, height = 1 + random() * 4.7;
    const radius = height * .34 + .09;
    if (pines.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.radius + radius) ** 2)) continue;
    pines.push({ x, z, height, radius });
  }
  return pines;
}

export function frameCamera(camera, width, height) {
  const aspect = width / height;
  const portrait = aspect <= 1.1;
  const shift = portrait ? 0 : .075;
  const base = 18.1, horizon = 4.38;
  const distance = 1.08 * (portrait ? Math.max(23.1, 10.35 / aspect) : base);
  const center = portrait ? 5.28 : horizon;
  const angle = portrait ? -Math.max(.023, .305 - aspect * .238) : 0;
  const polar = 1.62;
  camera.fov = 36.5;
  camera.setViewOffset(width, height, -shift * width, 0, width, height);
  const position = camera.position.clone().setFromSphericalCoords(distance, polar, angle);
  position.y += center;

  const values = stops.flatMap(([t, r, a, y, aim]) => {
    const blend = MathUtils.smoothstep(t, .28, 4.89);
    const wide = 1 + (distance / base - 1) * MathUtils.smoothstep(t, .5, 2.08);
    return [r * wide, a + angle * blend, y, aim + (center - horizon) * blend];
  });
  values.push(distance * Math.sin(polar), angle, position.y, center);
  const rail = new CubicInterpolant([...stops.map(stop => stop[0]), flightDuration], values, 4);
  rail.settings = { endingStart: ZeroSlopeEnding, endingEnd: ZeroSlopeEnding };
  return { distance, center, position, rail };
}

export function lens(camera, ratio) {
  const fov = 36.5 * Math.max(.65, ratio ** .42);
  if (Math.abs(camera.fov - fov) > .001) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

export function flyIn(camera, target, view, seconds) {
  const [radius, angle, height, focus] = view.rail.evaluate(seconds);
  target.y = focus;
  camera.position.setFromCylindricalCoords(radius, angle, height);
  camera.lookAt(target);
}
