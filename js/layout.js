import { MathUtils } from '../vendor/three.module.js';

export const iceRadius = 28.6;

export const cottages = [
  [-19, -26.3, -.24, .94], [-14.08, -28.74, .32, .59],
  [15.24, -28.14, -.87, .71], [21.2, 23.97, 3.56, .84],
].map(([x, z, angle, scale]) => ({ x, z, angle, scale, radius: 1.53 * scale }));

export function forest() {
  const pines = [];
  const random = MathUtils.seededRandom;
  random(2412);
  for (let i = 0; i < 2270; i++) {
    const a = i * 2.4, d = 33 + random() * 19;
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    const grove = .52 + .27 * Math.sin(.49 * x + .13 * z) + .21 * Math.cos(.62 * z - .16 * x);
    if (grove < .39 && random() > .31) continue;
    const height = 1.24 + (.75 + 5.8 * grove) * (.19 + .92 * random());
    const radius = height * .238 + .15;
    const overlaps = p => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.radius + radius) ** 2;
    if (cottages.some(overlaps) || pines.some(overlaps)) continue;
    pines.push({ x, z, height, radius });
  }
  return pines;
}

export function frameCamera(camera, width, height) {
  const aspect = width / height;
  const portrait = aspect <= 1.1;
  const shift = portrait ? 0 : .075;
  const distance = 1.08 * (portrait ? Math.max(23.1, 10.35 / aspect) : 18.1);
  const center = portrait ? 5.28 : 4.38;
  const angle = portrait ? -Math.max(.023, .305 - aspect * .238) : 0;
  const polar = 1.62;
  camera.fov = 36.5;
  camera.setViewOffset(width, height, -shift * width, 0, width, height);
  const position = camera.position.clone().setFromSphericalCoords(distance, polar, angle);
  position.y += center;

  return { distance, center, position };
}

export function lens(camera, ratio) {
  const fov = 36.5 * Math.max(.65, ratio ** .42);
  if (Math.abs(camera.fov - fov) > .001) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
