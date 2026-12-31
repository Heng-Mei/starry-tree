import { Data3DTexture, LinearFilter } from '../vendor/three.module.js';
import { duration, gold, star } from './opening.js';

// Coordinates in the sky texture after WebGL's vertical flip.
export const crescent = [4519, 503];
const azimuth = (crescent[0] / 8192 - .5) * 2 * Math.PI;
const altitude = (crescent[1] / 896 - .197) / 1.455;
export const moon = [Math.sin(azimuth) * Math.cos(altitude), Math.sin(altitude), -Math.cos(azimuth) * Math.cos(altitude)];
const size = 64, span = 10;
export const lightField = { value: null };
export const garlandBase = 1.48, garlandRise = 6.62;

export const garlandLight = `
  float sweepHeight(float seconds) {
    return mod(seconds-${duration},13.)/9.;
  }
  float lampStart(float height) {
    if (height>8.4) return ${star}+.22;
    float t = clamp((height-${garlandBase})/${garlandRise},0.,1.);
    return mix(${gold},${star},.48*t+.26*(1.-cos(15.708*t)));
  }
  float lampPaint(float height, float seconds) {
    float at = lampStart(height);
    return smoothstep(at,at+.31,seconds);
  }
  float lampLevel(float height, float seconds) {
    return .62+.43*exp(-abs(height-${garlandBase}-${garlandRise}*sweepHeight(seconds))*2.45);
  }
`;

// RGBA: open sky, visible moon, lamplight and contact shadow. One voxel is 15.6 cm.
export function bakeLight(branches, lamps, contacts) {
  const plane = size * size;
  const field = new Uint8Array(4 * plane * size);
  const density = new Float32Array(plane * size);
  function deposit(p, radius, strength, channel) {
    const r = radius * size / span;
    const cx = (p.x / span + .5) * size - .5;
    const cy = p.y / span * size - .5;
    const cz = (p.z / span + .5) * size - .5;
    for (let z = Math.max(0, Math.ceil(cz - r)); z <= Math.min(size - 1, cz + r); z++) {
      for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(size - 1, cy + r); y++) {
        const dyz = (z - cz) ** 2 + (y - cy) ** 2;
        for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(size - 1, cx + r); x++) {
          const t = 1 - (dyz + (x - cx) ** 2) / (r * r);
          if (t <= 0) continue;
          const i = z * plane + y * size + x;
          const amount = strength * t * t;
          if (channel === 0) density[i] += amount;
          else field[4 * i + channel] = Math.min(255, field[4 * i + channel] + 255 * amount);
        }
      }
    }
  }
  for (const [p, width] of branches) deposit(p, width, .46, 0);
  for (const [p, power] of lamps) {
    deposit(p, .76, power * .63, 2);
    deposit(p, 1.68, power * .089, 2);
  }
  for (const [p, width] of contacts) {
    deposit(p, width, 1.8, 3);
    deposit(p, width * .89, 1.3, 0);
  }

  // March from the moon-facing slice; bilinear transport broadens the penumbra with distance.
  const dx = -moon[0] / moon[2], dy = -moon[1] / moon[2];
  for (let z = 0; z < size; z++) {
    for (let y = size - 1; y >= 0; y--) {
      for (let x = 0; x < size; x++) {
        const i = z * plane + y * size + x, j = 4 * i;
        const pass = 1 / (1 + density[i]);
        const sky = y === size - 1 ? 255 : field[j + 4 * size];
        field[j] = Math.round((sky * .93 + 255 * .07) * pass);
        let light = 255;
        if (z > 0 && x < size - 1 && y < size - 1) {
          const k = j - 4 * plane + 1, m = k + 4 * size;
          light = (field[k] * (1 - dx) + field[k + 4] * dx) * (1 - dy)
            + (field[m] * (1 - dx) + field[m + 4] * dx) * dy;
        }
        field[j + 1] = Math.round(light * pass);
      }
    }
  }
  const texture = new Data3DTexture(field, size, size, size);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const lighting = `
  ${garlandLight}
  const vec3 moon = vec3(${moon});
  uniform highp sampler3D lightField;
  vec4 illumination(vec3 p) {
    return texture(lightField, p / ${span}. + vec3(.5,0.,.5));
  }
  vec3 moonlit(vec3 dye, vec3 n, vec4 field, float lamps) {
    float open = field.r, key = field.g*smoothstep(-.24,.88,dot(n,moon));
    float sky = (.48+.52*n.y)*(.32+.68*open);
    vec3 diffuse = vec3(.294,.32,.488) + vec3(.408,.558,.568)*sky + vec3(.57,.565,.468)*key;
    vec3 blue = vec3(.047,.051,.116)*(1.-sky) + vec3(.018,.065,.086)*max(-n.y,0.);
    vec3 warm = field.b*lamps*(vec3(.29,.118,.017)+dye*vec3(.51,.236,.036));
    return dye*diffuse + blue + warm;
  }
`;
