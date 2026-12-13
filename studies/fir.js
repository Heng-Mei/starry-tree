import { pigment, radial, random, tau } from '../js/paint.js';

const { sin, cos, floor, sqrt } = Math;
const radius = t => 2.95 * Math.max(0, 1 - t) ** .84 + .055;
const gold = [0xba6219, 0xffad26, 0xffda67, 0xfff4ba];

export function fir(dab, glow, ball, stream, ice, velvet) {
  const birth = y => ice ? 4.94 - y * .46 : 1.51 + y * .435;
  function stitch(path, t, len, width, color, delay = 0) {
    const p = path(t), axis = path(t + .0002).sub(p).setLength(len);
    const side = radial(0, 1, 0).cross(axis).cross(axis).setLength(width);
    dab(p, axis, side, pigment(color), birth(p.y) + delay);
  }
  function jewel(p, r, color, star = false) {
    const a = Math.atan2(p.x, p.z);
    const at = birth(p.y) + .23;
    const height = r * (ice ? 2.63 : 1.56);
    const thread = p.clone().add(radial(a, height * .63, 0));
    dab(thread, radial(a, height * .66, 0), radial(a + 1.57, 0, .012), pigment(0xf2b548), at);
    if (star) {
      for (let j = 0; j < 5; j++) {
        const b = tau * j / 5;
        const axis = radial(a + 1.57, r * .62 * cos(b), r * .62 * sin(b));
        const side = radial(a + 1.57, -r * .27 * sin(b), r * .27 * cos(b));
        dab(p.clone().addScaledVector(axis, .75), axis, side, pigment(j % 2 ? 0xffc04a : 0xfff3a2), at);
      }
      glow(p, r * 4.3, .58);
      return;
    }
    ball(p, r, color, at);
    ball(p.clone().add(radial(a, r, 0)), r * .24, 0xffc749, at);
    for (let i = 0; i < 12; i++) {
      const b = tau * i / 12;
      const q = p.clone().add(radial(b, -.16 * r + .08 * r * sin(3 * b), r));
      dab(q, radial(b + 1.57, .02 * r, .34 * r), radial(b, .064 * r, .05 * r), pigment(0xffc95a), at);
    }
    const glint = p.clone().add(radial(a - .42, .52 * r, .90 * r));
    dab(glint, radial(a + 1.57, r * .14, r * .19), radial(a, .14 * r, 0), pigment(0xfff8d3), at);
    glow(glint, r * 1.62, .51);
  }

  if (velvet) {
    const ribbon = (lane, trim = 0) => t => {
      const a = t * tau * 4.35 - 1.94;
      const fold = .62 * cos(2 * a + .9) + .38 * cos(a * 3 - .36);
      const y = .99 + 7 * t + (.51 * fold + lane * .39) * (1 - t * .71);
      return radial(a + lane * .036, y, radius(t) * (.91 + .13 * fold + lane * .059) + trim);
    };
    const satin = [0x65112e, 0x9c0b29, 0xea1a34, 0xbc112c, 0x8b0e2f, 0xe73238];
    for (let i = 0; i < 3900; i++) {
      const t = random(), lane = random() * 2 - 1;
      const k = 1 - .7 * t;
      stitch(ribbon(lane), t, (.19 + random() * .26) * k, (.051 + .075 * random()) * k, satin[floor((lane + 1) * 3)]);
    }
    for (const edge of [-1, 1]) {
      const rim = ribbon(edge * 1.16, .071);
      for (let i = 0; i < 650; i++) {
        const t = i / 650;
        stitch(rim, t, .153 * (1 - t * .69), .066 * (1 - .46 * t), gold[i % 4], .09);
        if (i % 8 === 2) glow(rim(t), .36, .61);
      }
      stream(rim, { count: 790, speed: 1.26, spread: .059, width: .037, colors: gold, opacity: .91 },
        { color: 0xffb338, phase: .041 * edge, frequency: .119, heads: 3 });
    }
    const embroidery = t => ribbon(.21 * cos(t * tau * 42), .12)(t);
    stream(embroidery, { count: 470, speed: 1.57, spread: .024, width: .031, colors: gold, opacity: .76 });
    for (let i = 0; i < 440; i++) {
      const t = i / 440;
      stitch(embroidery, t, .071 * (1 - t * .73), .022, 0xffbd51, .19);
    }
    for (let i = 0; i < 42; i++) {
      const t = (i + .5) / 44, p = ribbon(-1, .09)(t);
      p.y -= (.26 + random() * .33) * (1 - .41 * t);
      jewel(p, (.14 + random() * .097) * (1 - t * .44), i % 3 ? 0xedaa32 : 0xeb2634, i % 3 === 1);
    }
    for (let i = 0; i < 3; i++) {
      const vine = t => {
        const a = -tau * (1.8 * t + i / 5);
        return radial(a, .12 + 7.83 * t, radius(t) * (.48 + .21 * sin(a * 2 + i)));
      };
      stream(vine, { count: 360, speed: .68, spread: .079, width: .041, colors: gold, opacity: .84 });
      for (let j = 0; j < 44; j++) glow(vine(j / 44), .29, .63);
    }
    return;
  }

  for (let i = 0; i < 45; i++) {
    const a = i * 2.4;
    dab(radial(a, .88, .24), radial(a, .96, -.05), radial(a + 1.57, 0, .087),
      pigment([0x542537, 0x773427, 0x422235, 0x261735][i % 4]), birth(ice ? .53 : 1.76));
  }
  const leaves = (ice
    ? [0x051337, 0x062c45, 0x063a56, 0x0f5b75, 0x30899d, 0x62b7c9, 0xa8def0, 0xe4fcff]
    : [0x03142b, 0x032737, 0x03383a, 0x085b45, 0x187f55, 0x49a277, 0x95c576, 0xe0dc89]).map(pigment);
  const tiers = ice ? 8 : 11;
  for (let row = 0; row < tiers; row++) {
    const t = row / tiers;
    const count = floor((ice ? 14 : 18) - 9 * t);
    const k = 1 - t * .6;
    for (let i = 0; i < count; i++) {
      const a = (i + random() * .31) * tau / count + row * 2.4;
      const r = radius(t) * (.93 + random() * .17);
      const y = (ice ? 1.21 : .93) + t * 7.08 + k * (.13 * sin(4 * a + row) + random() * .2);
      const branch = (u, side = 0) => {
        const b = a + u * (ice ? -.24 : .59) + side * (.052 + .165 * sin(u * 2.9));
        const bend = ice ? 1.45 * (1 - u) ** 2 - .31 * u ** 4 : .94 * (1 - u) ** 2 + .45 * u ** 6;
        return radial(b, y + k * (bend - .21 * Math.abs(side)), r * (.11 + u * .89));
      };
      for (let j = 0; j < 58; j++) {
        const u = sqrt(random()), z = random() * 2 - 1;
        const p = branch(u, z);
        const dir = branch(u + .09, z * 1.46).sub(p).setLength((.18 + .32 * random()) * k);
        const across = radial(a + 1.57, .051 * k, .126 * k);
        p.y += k * (.23 * random() - .17);
        dir.y += k * (.13 * random() - .095);
        const value = floor(1.22 * random() + u * 2.3 + (1 - Math.abs(z)) * 1.79 + .46 * sin(4 * a));
        const at = birth(p.y) + .17 * u + random() * .13;
        dab(p, dir, across, leaves[Math.max(value, 0)], at);
        if (j % 3 === 0 || ice && j % 2 === 0) {
          p.y += (.105 + random() * .052) * k;
          dab(p, dir.multiplyScalar(.81), across.multiplyScalar(ice ? .69 : .26), leaves[ice ? 5 + j % 3 : 3 + j % 4], at + .04);
        }
      }
      stream(branch, {
        count: 19, speed: ice ? .44 : .68, width: .053 * k, spread: .14 * k, opacity: .87,
        colors: ice ? [0x208d94, 0x6ed6ce, 0xd1ffff] : [0x086655, 0x27945b, 0x93b466],
      }, ice && i % 2 === 0 ? { color: 0x69e8ff, phase: a / tau - t * 1.35, frequency: .52, heads: 1 } : null);
      if (ice) {
        for (let j = 0; j < 5; j++) {
          const p = branch(.83 + random() * .16, random() * 1.4 - .7);
          const drop = k * (.093 + random() ** 2 * .59);
          p.y -= drop * .49;
          dab(p, radial(a, -drop, .011), radial(a + 1.57, 0, .03 * k), leaves[6 + j % 2], birth(p.y) + .13);
        }
      }
      if ((i + row) % 3 === 0) {
        const p = branch(ice ? 1.02 : .98);
        p.y -= .23 * k;
        p.add(radial(Math.atan2(p.x, p.z), 0, .14 * k));
        const color = i % 4 === 1 ? 0xffb935 : ice && i % 2 === 0 ? 0x1faabb : 0xdc142b;
        jewel(p, (.136 + .094 * random()) * k, color, ice && i % 3 === 0);
      }
    }
  }
  const garland = t => {
    const a = tau * (t * (ice ? 3.41 : 4.19) - .24);
    const y = 1.27 + 6.83 * t - (.33 * sin(4 * a + .8) + .19 * cos(a)) * (1 - .78 * t);
    return radial(a, y, radius(t) * .99 + .171);
  };
  if (!ice) {
    for (let i = 0; i < 3; i++) {
      stream(t => {
        const a = -tau * (2.43 * t + i / 3);
        const curl = .24 * sin(a * 3.2 + i) * (1 - t);
        return radial(a, 1.01 + t * 6.98 + curl, radius(t) * .97 - curl * .46);
      }, { count: 395, speed: .93, width: .083, spread: .16, colors: [0x065446, 0x187855, 0x369966, 0x99c57b], opacity: .89 },
      { color: 0xffdf6e, phase: i * .18, frequency: .159, heads: 2 });
    }
  }
  stream(garland, { count: 720, speed: 1.38, width: .032, spread: .039, colors: gold, opacity: .86 },
    { color: 0xffbb48, phase: .12, frequency: .108, heads: 4 });
  for (let i = 0; i < 510; i++) {
    const t = i / 510;
    stitch(garland, t, .101 * (1 - t * .64), .016, gold[i % 4], .16);
    if (i % 4 === 0) {
      const p = garland(t);
      const s = (.7 + random() * .49) * (1 - t * .46);
      glow(p, .73 * s, .84);
      ball(p, s * .043, 0xffea8a, birth(p.y) + .15);
    }
  }
}
