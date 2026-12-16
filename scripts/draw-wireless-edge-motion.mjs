// Animate the projected network links over the original fixed-camera Blender rendering.
// Run manually with Node and sharp. Eleventy only needs the exported WebP and JPEG.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const sharp = createRequire(import.meta.url)("sharp");
const image = (name) => new URL("../assets/images/wireless-edge-physical-ai." + name, import.meta.url);

// Quadratic Béziers from the orthographic camera on a 400 × 300 artboard.
// Each row holds the start, control point and endpoint. All devices and
// neural layers stay registered to the same camera as the still image.
const links = [
  [106, 136.22, 40.13, 101.53, 44.25, 177.04],
  [106, 136.22, 79.77, 156.7, 63.44, 239.29],
  [106, 136.22, 169.14, 171.77, 147.79, 248.44],
  [209.25, 98.59, 241.67, 129.92, 215.7, 219.84],
  [302.25, 123.85, 268.02, 148.23, 215.7, 219.84],
  [302.25, 123.85, 366.69, 147.32, 336.14, 203.85],
  [302.25, 123.85, 329.45, 107.34, 361.75, 137.62],
];
const backhaul = [
  [106, 129.11, 157.63, 92.59, 209.25, 91.49],
  [209.25, 91.49, 255.75, 86.4, 302.25, 116.75],
];
const feeds = [
  [96.75, 82.64, 103.13, 105.87, 106, 129.11],
  [209.25, 54.84, 211, 73.16, 209.25, 91.49],
  [314.25, 83.56, 310, 100.15, 302.25, 116.75],
];

const models = [
  // Horizontal center, vertical center, scale, depth slope
  [96.75, 60, 1.05, 0.316],
  [209.25, 36, 0.874, -0.118],
  [314.25, 62, 1, -0.339],
];
const blue = "#075e9a", amber = "#bd4c09";
const point = ([x, y, u, v, a, b], t) => {
  const s = 1 - t;
  return [s*s*x + 2*t*s*u + t*t*a, s*s*y + 2*t*s*v + t*t*b];
};
function marker([x, y], r, color, opacity) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="white" stroke-width="1.15" opacity="${opacity}"/>`;
}
function transit(path, t, color, reverse = false) {
  if (t <= 0 || t >= 1) return "";
  const at = (u) => point(path, reverse ? 1-u : u);
  const fade = Math.min(1, t*9, (1-t)*9);
  const trail = Array.from({length: 7}, (_, i) => at(Math.max(0, t - i*0.03)).join(",")).join(" ");
  return `<polyline points="${trail}" stroke="${color}" stroke-width="2.8" stroke-linecap="round" opacity="${0.82*fade}" fill="none"/>` +
    marker(at(t), 3.8, color, fade);
}
function inference([x, y, scale, slope], time) {
  // Sweep over successive model layers, preserving each layer's original nodes.
  const elevation = Math.sin(29*Math.PI/180), vertical = Math.cos(29*Math.PI/180);
  const gap = 0.493 * 25 * scale * vertical;
  return [3,5,5,3].map((size, layer) => {
    const t = (time - layer * 0.23) / 0.54;
    if (t <= 0 || t >= 1) return "";
    const dx = (layer - 1.5) * 1.125 * 25 * scale;
    return Array.from({length:size}, (_, i) => {
      const p = [x+dx, y-elevation*slope*dx + (i-(size-1)/2)*gap];
      return marker(p, 3.6 * scale, layer===3 ? "#ee792b" : "#2786bf", Math.sin(t*Math.PI));
    }).join("");
  }).join("");
}
function signals(time) {
  const parts = [];
  // Devices report observations, the edge nodes exchange information, then
  // responses travel back. Offsets keep intersecting paths easy to follow.
  links.forEach((path, i) => {
    const lag = [0.22, 0.05, 0.40, 0.26, 0.09, 0.39, 0.18][i];
    parts.push(transit(path, (time-lag)/1.42, amber, true));
    parts.push(transit(path, (time-4.29+lag)/1.40, amber));
  });
  feeds.forEach((path, i) => {
    const lag = 0.08*i;
    parts.push(transit(path, (time-1.55-lag)/0.74, blue, true));
    parts.push(inference(models[i], time-2.15-lag));
    parts.push(transit(path, (time-3.36-lag)/0.72, blue));
  });
  backhaul.forEach((path,i) => {
    parts.push(transit(path, (time-1.77)/1.03, blue, i===1));
    parts.push(transit(path, (time-2.85)/1.08, blue, i===0));
  });
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 400 300">${parts.join("")}</svg>`);
}
const width = 800, height = 600, fps = 20, count = 6 * fps;
const background = await sharp(readFileSync(image("jpg"))).resize(width).ensureAlpha().raw().toBuffer();
const raw = { width, height, channels: 4 };
const frames = [];
for (let i = 0; i < count; i++) {
  const overlay = await sharp(signals(i / fps)).resize(width).raw().toBuffer();
  const frame = await sharp(background, { raw }).composite([{ input: overlay, raw }]).raw().toBuffer();
  frames.push(frame);
}
const animation = await sharp(Buffer.concat(frames), {
  raw: { ...raw, height: height * count, pageHeight: height },
}).webp({ quality: 85, effort: 5, loop: 0, delay: Array(count).fill(1000 / fps) }).toBuffer();
writeFileSync(image("webp"), animation);
