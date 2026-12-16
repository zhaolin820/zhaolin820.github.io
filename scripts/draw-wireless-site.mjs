// Rebuild the Site-Specific Wireless Intelligence artwork with Node and sharp.
// Everything is drawn from a synthetic plan. No external maps, slide images or datasets.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const sharp = createRequire(import.meta.url)("sharp");
const path = (name) => new URL("../assets/images/" + name, import.meta.url);
const { sin, cos, sqrt, min, max, abs, PI } = Math;
let seed = 337;
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;

// Rectangular pieces of an irregular campus, in grid units. Height is only used
// for the relief rendering, never as a parameter of the planar wave model.
const buildings = [
  [-76, -185, 34, 86, 34],
  [-40, -185, 26, 31, 21],
  [-40, -152, 19, 53, 23],
  [10, -181, 74, 31, 25],
  [10, -149, 26, 38, 27],
  [58, -149, 26, 53, 35],
  [34, -119, 22, 23, 16],
  [111, -161, 82, 48, 24],
  [112, -111, 27, 15, 14],
  [159, -111, 34, 15, 17],
  [-196, -178, 96, 34, 23],
  [-195, -143, 20, 33, 33],
  [-143, -128, 43, 18, 33],
  [-194, -72, 27, 67, 29],
  [-166, -72, 57, 23, 21],
  [-166, -47, 23, 42, 33],
  [-138, -30, 29, 25, 15],
  [-81, -75, 63, 24, 32],
  [-81, -49, 21, 22, 23],
  [41, -71, 53, 31, 35],
  [76, -38, 18, 30, 29],
  [118, -71, 30, 60, 27],
  [150, -71, 42, 18, 26],
  [170, -51, 22, 40, 28],
  [-182, 31, 26, 72, 20],
  [-154, 31, 40, 21, 28],
  [-153, 82, 39, 21, 23],
  [-95, 60, 22, 42, 22],
  [-71, 81, 55, 21, 16],
  [-45, 60, 29, 19, 23],
  [30, 37, 35, 66, 36],
  [66, 37, 28, 20, 22],
  [68, 81, 26, 22, 20],
  [115, 27, 83, 25, 18],
  [115, 54, 41, 50, 31],
  [158, 67, 40, 37, 21],
  [-202, 132, 66, 38, 21],
  [-135, 132, 31, 83, 38],
  [-85, 130, 61, 28, 24],
  [-85, 159, 21, 38, 15],
  [0, 131, 22, 64, 21],
  [23, 131, 55, 35, 33],
  [80, 131, 21, 64, 20],
  [126, 131, 70, 31, 24],
  [129, 164, 26, 48, 15],
  [-245, -94, 28, 112, 25],
  [-238, 24, 25, 73, 30],
  [215, -60, 25, 150, 24],
  [-106, -233, 73, 27, 35],
  [9, -228, 44, 29, 28],
  [90, -226, 41, 28, 23],
  [-40, 218, 88, 23, 24],
  [53, 218, 54, 23, 25],
];
// A dimensionless damped scalar wave on a 2D grid. Dirichlet walls, absorbing
// outer boundary. The colors show opposite signs of the instantaneous field.
const N = 640,
  O = N / 2;
const period = 23;
function* wave() {
  const damp = new Float32Array(N * N),
    fluid = new Float32Array(N * N).fill(1);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const edge = min(x, y, N - 1 - x, N - 1 - y);
      damp[y * N + x] = 0.0016 + 0.13 * max(0, 1 - edge / 56) ** 2;
    }
  for (const [x, y, w, h] of buildings) {
    for (let j = y - 5; j < y + h + 5; j++)
      for (let i = x - 5; i < x + w + 5; i++) {
        const k = (j + O) * N + i + O,
          dist = max(x - i, i - x - w + 1, y - j, j - y - h + 1);
        if (dist <= 0) fluid[k] = 0;
        else damp[k] += 0.047 * (1 - dist / 6) ** 2;
      }
  }
  let u = new Float32Array(N * N),
    prev = new Float32Array(N * N);
  for (let t = 0; t < 884 + period; t++) {
    for (let row = 1; row < N - 1; row++)
      for (let k = row * N + 1; k < (row + 1) * N - 1; k++) {
        const v = u[k];
        prev[k] =
          fluid[k] *
          (2 * v -
            prev[k] +
            0.41 * (u[k - 1] + u[k + 1] + u[k - N] + u[k + N] - 4 * v) -
            damp[k] * (v - prev[k]));
      }
    prev[(O + 13) * N + O - 30] = sin((2 * PI * t) / period) * min(t / 85, 1);
    [prev, u] = [u, prev];
    if (t >= 884) yield u;
  }
}
const size = 1600,
  height = size * 0.75,
  scale = size / 365,
  theta = -0.48,
  C = cos(theta),
  S = sin(theta),
  tilt = 0.805,
  up = sqrt(1 - tilt ** 2);
const projection = (x, y, z = 0) => [
  size / 2 + scale * (C * x - S * y),
  height / 2 + scale * ((S * x + C * y) * tilt - z * up + 5),
];
const round = (v) => Math.round(v * 10) / 10;
function field(arr, size = 1600) {
  const height = size * 0.75, scale = size / 365;
  const pixels = Buffer.alloc(size * height * 3);
  const stops = [
    [16, 38, 72],
    [22, 65, 112],
    [62, 117, 158],
    [148, 189, 207],
    [241, 242, 236],
    [251, 219, 167],
    [229, 148, 82],
    [182, 80, 34],
    [139, 50, 22],
  ];
  for (let j = 0; j < height; j++)
    for (let i = 0; i < size; i++) {
      const u = (i - size / 2) / scale,
        v = ((j - height / 2) / scale - 5) / tilt;
      const x = C * u + S * v + O - 0.5,
        y = -S * u + C * v + O - 0.5,
        a = x % 1,
        b = y % 1,
        k = (y | 0) * N + (x | 0);
      const value =
        (1 - b) * ((1 - a) * arr[k] + a * arr[k + 1]) + b * ((1 - a) * arr[k + N] + a * arr[k + N + 1]);
      const t = 4 + 3.999 * Math.tanh(6.4 * value),
        n = t | 0;
      for (let c = 0; c < 3; c++)
        pixels[(j * size + i) * 3 + c] = Math.round((1 - t + n) * stops[n][c] + (t - n) * stops[n + 1][c]);
    }
  return sharp(pixels, { raw: { width: size, height, channels: 3 } });
}

const polygon = (p, fill, stroke = "none", w = 1) =>
  `<polygon points="${p
    .map((a) =>
      projection(...a)
        .map(round)
        .join(","),
    )
    .join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const roof = (x, y, w, h, z, ...inks) =>
  polygon(
    [
      [x, y, z],
      [x + w, y, z],
      [x + w, y + h, z],
      [x, y + h, z],
    ],
    ...inks,
  );
const wall = (x, y, w, h, b, t, ...inks) =>
  polygon(
    [
      [x, y, b],
      [x + w, y + h, b],
      [x + w, y + h, t],
      [x, y, t],
    ],
    ...inks,
  );
function tower(x, y, w, h, z) {
  let s = "";
  for (const longSide of [true, false]) {
    const len = longSide ? w : h,
      floors = max(3, Math.round(z / 3.8)),
      step = z / floors;
    const face = (offset, length, b, t, fill) =>
      longSide ? wall(x + offset, y + h, length, 0, b, t, fill) : wall(x, y + offset, 0, length, b, t, fill);
    s += face(0, len, 0, z, longSide ? "#8897a3" : "#44596c");
    const cols = Math.max(3, Math.floor(len / 3.35)),
      pitch = len / cols,
      banded = random() < 0.45;
    for (let r = 0; r < floors; r++) {
      const a = r * step;
      s += face(0, len, a, a + 0.22, longSide ? "#c2cad1" : "#7b8792");
      const glass = longSide ? "#516578" : "#253848";
      if (banded) s += face(0.4, len - 0.8, a + 0.75, a + step - 0.8, glass);
      else
        for (let c = 0; c < cols; c++)
          s += face(c * pitch + 0.6, pitch - 1.15, a + 0.64, a + step - 0.82, glass);
    }
    if (banded)
      for (let c = 0; c < cols; c++) s += face(c * pitch, 0.2, 0, z, longSide ? "#8697a2" : "#65707b");
    s += face(0, len, z - 0.52, z, "#dbe0e1");
  }
  s += roof(x, y, w, h, z, "#fdfdfb", "#8a949b", 0.75);
  const tone = ["#e0e3e3", "#ebeeef", "#f2f3f2", "#e2e8eb"][Math.floor(random() * 4)];
  s += roof(x + 0.85, y + 0.85, w - 1.7, h - 1.7, z, tone, "#aeb7be", 0.8);
  const pent = (i, j, a, b, k) => {
    const l = x + i,
      t = y + j;
    return (
      roof(l + k * 0.68, t + 1, a, b, z, "#a2afb8") +
      wall(l, t + b, a, 0, z, z + k, "#96a4ad") +
      wall(l, t, 0, b, z, z + k, "#566775") +
      roof(l, t, a, b, z + k, "#fafcfc", "#acb7bf", 0.7)
    );
  };
  const rw = min(w * 0.46, 12),
    rh = min(h * 0.5, 10);

  if (w > 46 && random() < 0.6) {
    for (let i = 0; i < 3; i++) s += pent(4 + (i * (w - 8)) / 3, 4, (w - 8) / 3 - 2, 3.8, 1.25);
  } else if (h > 40 && random() < 0.65) {
    for (let i = 0; i < 4; i++) s += pent(3, 6 + i * 6, 7, 4, 1.5);
  } else if (random() < 0.85)
    s += pent(2.5 + random() * (w - rw - 6), 2.5 + random() * max(0, h - rh - 13), rw, rh, 3);

  const count = min(1 + Math.floor(random() * 5), Math.floor((w - 4) / 3.8));
  for (let i = 0; i < count; i++) {
    const a = 2 + i * 3.8,
      b = h - 5;
    s += pent(a, b, 2.7, 2.7, 1.3);
    const [cx, cy] = projection(x + a + 1.35, y + b + 1.35, z + 1.3);
    s += `<ellipse cx="${cx}" cy="${cy}" rx="3.8" ry="3.1" fill="#92a1ae"/>`;
  }
  if (h > 36) s += pent(w - 7, h * 0.42, 4, 9, 1.8);
  return s;
}
function architecture() {
  const ordered = [...buildings].sort(
    ([x, y, w, h], [a, b, c, d]) => S * (x + w / 2 - a - c / 2) + C * (y + h / 2 - b - d / 2),
  );
  const shadows = ordered
    .map(([x, y, w, h, z]) => roof(x + 0.36 * z, y + 0.29 * z, w, h, 0, "#0a263f"))
    .join("");
  return Buffer.from(
    `<svg width="${size}" height="${height}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter></defs><g opacity=".34" filter="url(#blur)">${shadows}</g>${ordered.map((b) => tower(...b)).join("")}</svg>`,
  );
}
// Project the settled solution onto the driving frequency. This removes
// startup transients and lets the last frame advance smoothly into the first.
async function animateSite() {
  const width = 704, height = width * 3 / 4, count = period * 2;
  const real = new Float32Array(N * N), imag = new Float32Array(N * N);
  const frames = wave();
  for (let j = 0; j < period; j++) {
    const sample = frames.next().value;
    const re = (2 / period) * cos(2 * PI * j / period);
    const im = (2 / period) * sin(2 * PI * j / period);
    for (let k = 0; k < real.length; k++) {
      real[k] += sample[k] * re;
      imag[k] += sample[k] * im;
    }
  }
  // Keep the buildings still and rasterize the shadow layer just once.
  const layout = await sharp(architecture()).resize(width).png().toBuffer();
  const fieldValues = new Float32Array(N * N);
  const pixels = [];
  for (let j = 0; j < count; j++) {
    const re = cos(2 * PI * j / count), im = sin(2 * PI * j / count);
    for (let k = 0; k < real.length; k++) fieldValues[k] = real[k] * re + imag[k] * im;
    const frame = await field(fieldValues, width)
      .composite([{ input: layout }])
      .ensureAlpha().raw().toBuffer();
    pixels.push(frame);
  }
  const animation = await sharp(Buffer.concat(pixels), {
    raw: { width, height: count * height, pageHeight: height, channels: 4 },
  }).webp({ quality: 76, effort: 5, loop: 0, delay: Array(count).fill(65) })
    .toBuffer();
  writeFileSync(path("wireless-site.webp"), animation);
}

if (process.argv.includes("--animate")) {
  await animateSite();
  process.exit(0);
}

const scene = await field(wave().next().value)
  .composite([{ input: architecture() }])
  .jpeg({ quality: 90, chromaSubsampling: "4:4:4" })
  .toBuffer();
writeFileSync(path("wireless-site.jpg"), scene);

// The enlarged plate is a conceptual diagram, with no borrowed plots or data.
// The conditional density and the action graph are illustrative, not fitted results.
const ink = "#172532",
  muted = "#405362",
  warm = "#a3431d",
  hair = "#647886";
const group = (x, y, body, scale = 1) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
// Use the same two type sizes for the site and both branches within each view.
function typography(titleSize, bodySize, leading) {
  const heading = (x, y, title) =>
    `<text x="${x}" y="${y}" font-size="${titleSize}" font-weight="600" fill="${ink}">${title}</text>`;
  const lines = (x, y, body) =>
    body.map((line, i) =>
      `<text x="${x}" y="${y + i * leading}" font-size="${bodySize}" fill="${muted}">${line}</text>`
    ).join("");
  return { heading, lines, leading };
}
const pen = (d, color, width = 2, fill = "none", attrs = "") =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="${fill}" ${attrs}/>`;
const circle = (x, y, r, stroke, fill = "white") =>
  `<circle cx="${x}" cy="${y}" r="${r}" stroke-width="2" stroke="${stroke}" fill="${fill}"/>`;
const link = (d, c = hair) => pen(d, c, 2.5, "none", 'marker-end="url(#arrow)"');
const plot = (pts, stroke, width, fill = "none") =>
  pen("M" + pts.map(([x, y]) => [round(x), round(y)]).join(" "), stroke, width, fill);

// A conditional density surface drawn as a projection of a Gaussian mixture.
// The shading indicates relative density, not a physical unit.
function density() {
  const g = (x, y) => Math.exp(-(x * x + y * y));
  const p = (x, y) =>
    g((x - 0.59) / 0.115, (y - 0.38) / 0.18) +
    0.58 * g((x - 0.28) / 0.132, (y - 0.65) / 0.155) +
    0.29 * g((x - 0.78) / 0.085, (y - 0.67) / 0.16);
  const point = (x, y, h) => [119 + 218 * x - 112 * y, 73 + 54 * x + 83 * y - 127 * h];
  let a = "";
  for (let j = 0; j <= 42; j++) {
    const y = j / 42;
    const samples = Array.from({ length: 96 }, (_, i) => point(i / 95, y, p(i / 95, y)));
    a += plot([point(0, y, 0), ...samples, point(1, y, 0)], "#28648a", 1.24, "#ecf6fc");
  }
  for (let i = 0; i <= 22; i++) {
    const x = i / 22;
    const path = Array.from({ length: 50 }, (_, j) => point(x, j / 49, p(x, j / 49)));
    // Keep just the visible part of each meridian, on the near face.
    const visible = path.filter(([u, v], j) => !path.slice(j + 1).some(([a, b]) => b < v));
    a += plot(visible, "#598db0", 0.87);
  }
  return a;
}

// Different feasible continuations of an action sequence, with a revised path.
function reasoning() {
  const layers = [
    [[10, 114]],
    [
      [77, 53],
      [77, 114],
      [77, 174],
    ],
    [
      [148, 23],
      [148, 83],
      [148, 146],
      [148, 205],
    ],
    [
      [222, 48],
      [222, 111],
      [222, 175],
    ],
    [
      [304, 23],
      [304, 83],
      [304, 146],
      [304, 205],
    ],
  ];
  let s = "";
  for (let k = 0; k < layers.length - 1; k++)
    for (const a of layers[k])
      for (const b of layers[k + 1]) {
        if (abs(a[1] - b[1]) < 70) s += plot([a, b], "#99a9b3", 1.9);
      }
  const route = layers.map((layer, i) => layer[[0, 1, 1, 0, 1][i]]);
  s += plot(route, warm, 4.5);
  for (const layer of layers)
    for (const v of layer) {
      const on = route.includes(v);
      s += circle(...v, on ? 7 : 5.6, on ? warm : "#899ead", on ? warm : "white");
    }
  s += circle(...route.at(-1), 14, warm, "none");
  return s;
}
const cover = (x, y, w) =>
  `<image x="${x}" y="${y}" width="${w}" height="${w * 0.75}" xlink:href="data:image/jpeg;base64,${scene.toString("base64")}"/>`;
const siteTitle = "A site and its digital twin";
const siteBody = ["A digital twin simulates radio propagation", "and network performance at a given site."];

const branches = [
  {
    title: "Site-specific learning",
    graphic: density(),
    center: [172, 109],
    body: [
      "Buildings and terrain shape how",
      "radio waves propagate, so channel",
      "patterns vary from site to site.",
      "We train site-specific models that",
      "learn these patterns and support",
      "a range of wireless AI tasks.",
    ],
  },
  {
    title: "Site-specific reasoning",
    graphic: reasoning(),
    center: [160, 114],
    body: [
      "Network policies must reflect each",
      "site’s topology, resource limits,",
      "and service requirements.",
      "We study how autonomous agents",
      "can optimize the network and build",
      "the applications that run on it.",
    ],
  },
];

// Center both the graphic and its text block on the arrow's axis.
function branchRow(branch, y, layout) {
  const { x, scale, textX, heading, lines, titleOffset, bodyOffset } = layout;
  const [cx, cy] = branch.center;
  const baseline = y - titleOffset;
  return (
    group(x - cx * scale, y - cy * scale, branch.graphic, scale) +
    heading(textX, baseline, branch.title) +
    lines(textX, baseline + bodyOffset, branch.body)
  );
}

function landscape() {
  const layout = {
    ...typography(34, 26, 39),
    x: 956, scale: 0.94, textX: 1150, titleOffset: 114, bodyOffset: 52,
  };
  const mid = 348, shift = 174;
  const first = mid - shift - layout.titleOffset;
  const last = first + 2 * shift + layout.bodyOffset + (branches[1].body.length - 1) * layout.leading;
  let s = layout.heading(44, first, siteTitle) + cover(44, mid - 226.5, 604) +
    layout.lines(44, last - layout.leading, siteBody);
  s += pen(`M648 ${mid}H708`, hair, 2.5);
  for (const [i, branch] of branches.entries()) {
    const y = mid + (i === 0 ? -shift : shift);
    s += link(`M708 ${mid}V${y}H768`) + branchRow(branch, y, layout);
  }
  return s;
}

function portrait() {
  const layout = {
    ...typography(42, 32, 46),
    x: 126, scale: 0.56, textX: 244, titleOffset: 136, bodyOffset: 62,
  };
  let s = layout.heading(34, 64, siteTitle) + cover(34, 102, 732) + layout.lines(34, 711, siteBody);
  for (const [i, branch] of branches.entries()) {
    s += branchRow(branch, 986 + i * 380, layout);
  }
  return s;
}
function saveFigure(vertical) {
  const [w, h] = vertical ? [800, 1570] : [1640, 696];
  const description = [siteBody, ...branches.map((branch) => branch.body)].flat().join(" ");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Helvetica Neue,Arial,sans-serif" stroke-linejoin="round" stroke-linecap="round">
<title>Site-Specific Wireless Intelligence</title>
<desc>${description}</desc>
<defs><marker id="arrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="7" markerHeight="7" orient="auto"><path d="M1 1L11 6L1 11" fill="none" stroke="${hair}" stroke-width="1.7"/></marker></defs>
<rect width="100%" height="100%" fill="white"/>
${vertical ? portrait() : landscape()}
</svg>\n`;
  writeFileSync(
    path("site-specific-wireless-intelligence" + (vertical ? "-portrait" : "") + ".svg"),
    svg.replaceAll("><", ">\n<"),
  );
}
saveFigure(false);
saveFigure(true);
