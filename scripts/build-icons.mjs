// Builds the app icon, Android adaptive icon, favicon, native splash images and
// the opening's animation layers from the drawing in src/features/opening/kantaArt.ts.
//
// Run with: npm run icons
// Then rebuild the native app (npm run android / npm run ios) to see them;
// Expo Go keeps its own icon and splash.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

import {
  BAR_RADIUS,
  BAR_WIDTH,
  BARS,
  BASELINE,
  COLORS,
  HANDLE,
  HIGHLIGHT,
  HOT_BAR,
  LENS,
  SHADOW,
  SPLASH,
  SPLASH_UNIT,
} from '../src/features/opening/kantaArt.ts';

const ROOT = new URL('../', import.meta.url);
const SIZE = 1024;

// Android shows 72 of the adaptive icon's 108 dp and promises only that the
// middle 66 dp circle survives every launcher mask. The mark is drawn as large
// as that circle allows, shadow included, and checkInsideCircle proves it fits.
const ADAPTIVE_CANVAS = 108;
const ADAPTIVE_MARK = 63;
const ADAPTIVE_SAFE_RADIUS = 33;

// Android 12+ shows the splash icon through a 192 dp circle.
const SPLASH_CIRCLE_RADIUS = 96;

const stops = (colors) =>
  colors
    .map((c, i) => `<stop offset="${colors.length === 1 ? 0 : i / (colors.length - 1)}" stop-color="${c}"/>`)
    .join('');

const rect = ({ x, y, width, height, rx }, fill) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}"/>`;

const bar = (b, fill) => rect({ x: b.x, y: b.y, width: BAR_WIDTH, height: b.height, rx: BAR_RADIUS }, fill);

const circlePath = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

function defs({ bars }) {
  return `<defs>
<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1">${stops(COLORS.tile)}</linearGradient>
<linearGradient id="bar" x1="0" y1="0" x2="0" y2="1">${stops(bars)}</linearGradient>
<linearGradient id="hot" x1="0" y1="0" x2="0" y2="1">${stops(COLORS.hot)}</linearGradient>
<linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">${stops(COLORS.rim)}</linearGradient>
<linearGradient id="handle" x1="0" y1="0" x2="1" y2="0">${stops(COLORS.handle)}</linearGradient>
<radialGradient id="glass" cx="38%" cy="30%" r="80%">
<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/>
<stop offset="0.5" stop-color="#DDEBFA" stop-opacity="0.15"/>
<stop offset="1" stop-color="#9DB8D6" stop-opacity="0.3"/>
</radialGradient>
<clipPath id="lens"><circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.glassR}"/></clipPath>
<clipPath id="outsideLens"><path clip-rule="evenodd" d="M-50 -50H150V150H-50Z ${circlePath(LENS.cx, LENS.cy, LENS.glassR)}"/></clipPath>
<filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
<feDropShadow dx="${SHADOW.dx}" dy="${SHADOW.dy}" stdDeviation="${SHADOW.blur}" flood-color="${SHADOW.color}" flood-opacity="${SHADOW.opacity}"/>
</filter>
</defs>`;
}

const baseline = (stroke) =>
  `<line x1="${BASELINE.x1}" y1="${BASELINE.y}" x2="${BASELINE.x2}" y2="${BASELINE.y}" stroke="${stroke}" stroke-width="${BASELINE.width}" opacity="${BASELINE.opacity}"/>`;

function lensContents(glassBg) {
  const { cx, cy, magnify } = LENS;
  const bars = BARS.map((b, i) => bar(b, i === HOT_BAR ? 'url(#hot)' : 'url(#bar)')).join('');
  return `<g clip-path="url(#lens)"><rect x="20" y="18" width="60" height="70" fill="${glassBg}"/>
<g transform="translate(${cx} ${cy}) scale(${magnify}) translate(${-cx} ${-cy})">${bars}</g></g>`;
}

const handle = () =>
  `<g transform="rotate(${HANDLE.angle} ${HANDLE.pivot.x} ${HANDLE.pivot.y})">${rect(HANDLE.grip, 'url(#handle)')}${rect(HANDLE.collar, 'url(#rim)')}</g>`;

const glass = () => `<circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.glassR}" fill="url(#glass)"/>`;
const rim = () =>
  `<circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.rimR}" fill="none" stroke="url(#rim)" stroke-width="${LENS.rimWidth}"/>`;
const highlight = () =>
  `<path d="${HIGHLIGHT.d}" fill="none" stroke="#FFFFFF" stroke-width="${HIGHLIGHT.width}" stroke-linecap="round" opacity="${HIGHLIGHT.opacity}"/>`;

// The approved icon: tile, bars at 0.9, lens with handle, glass and rim under one shadow.
function iconMark({ tile }) {
  return `${tile ? '<rect width="100" height="100" fill="url(#tile)"/>' : ''}
<g opacity="0.9">${BARS.map((b) => bar(b, 'url(#bar)')).join('')}</g>
${baseline(COLORS.iconBaseline)}
${lensContents(COLORS.iconGlassBg)}
<g filter="url(#shadow)">${handle()}${glass()}${rim()}</g>
${highlight()}`;
}

// The opening's first frame, as the layers OpeningOverlay animates separately.
// The bars stop at the glass so they cannot show through it once the glass
// fades; the opaque lens contents hide the difference in the still frame.
// The rim is drawn at twice the size because it stays visible deepest into the zoom.
function splashLayers(mode) {
  const p = SPLASH[mode];
  return [
    { name: `bars-${mode}`, size: SIZE, body: `<g clip-path="url(#outsideLens)">${BARS.map((b) => bar(b, 'url(#bar)')).join('')}${baseline(p.bars[0])}</g>` },
    { name: `lens-${mode}`, size: SIZE, body: lensContents(p.glassBg) },
    { name: 'handle', size: SIZE, body: `<g filter="url(#shadow)">${handle()}</g>` },
    { name: 'glass', size: SIZE, body: glass() },
    { name: 'rim', size: SIZE * 2, body: `<g filter="url(#shadow)">${rim()}</g>${highlight()}` },
  ];
}

// The native splash is the same layers flattened, so the hand-over has no seam.
const splashMark = (mode) => splashLayers(mode).map((l) => l.body).join('');

const svg = (viewBox, bars, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${defs({ bars })}${body}</svg>`;

function render(source, width) {
  return new Resvg(source, { fitTo: { mode: 'width', value: width } }).render();
}

// Fails the build if any visible pixel (shadow included) falls outside the circle.
function checkInsideCircle(image, radiusPx, label) {
  const { width, height, pixels } = image;
  const cx = width / 2;
  const cy = height / 2;
  let worst = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 10) {
        worst = Math.max(worst, Math.hypot(x + 0.5 - cx, y + 0.5 - cy));
      }
    }
  }
  if (worst > radiusPx) {
    throw new Error(`${label}: art reaches ${worst.toFixed(0)} px from the centre, limit ${radiusPx.toFixed(0)} px`);
  }
  console.log(`${label}: fits (${worst.toFixed(0)} of ${radiusPx.toFixed(0)} px)`);
}

function write(file, image) {
  writeFileSync(new URL(file, ROOT), image.asPng());
  console.log(`wrote ${file}`);
}

function checkAppJson() {
  const app = JSON.parse(readFileSync(new URL('app.json', ROOT), 'utf8'));
  const plugin = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-splash-screen');
  const expected = 100 * SPLASH_UNIT;
  if (plugin?.[1]?.imageWidth !== expected) {
    throw new Error(`app.json expo-splash-screen imageWidth must be ${expected} (100 * SPLASH_UNIT)`);
  }
}

checkAppJson();
mkdirSync(new URL('assets/opening/', ROOT), { recursive: true });

const light = SPLASH.light.bars;

// iOS rejects icons with transparency; the tile covers every pixel.
write('assets/icon.png', render(svg('0 0 100 100', COLORS.iconBars, iconMark({ tile: true })), SIZE));
write('assets/favicon.png', render(svg('0 0 100 100', COLORS.iconBars, iconMark({ tile: true })), 48));

const offset = (ADAPTIVE_CANVAS - ADAPTIVE_MARK) / 2;
const foreground = render(
  svg(
    `0 0 ${ADAPTIVE_CANVAS} ${ADAPTIVE_CANVAS}`,
    COLORS.iconBars,
    `<g transform="translate(${offset} ${offset}) scale(${ADAPTIVE_MARK / 100})">${iconMark({ tile: false })}</g>`,
  ),
  SIZE,
);
checkInsideCircle(foreground, (ADAPTIVE_SAFE_RADIUS / ADAPTIVE_CANVAS) * SIZE, 'adaptive icon safe zone');
write('assets/adaptive-icon.png', foreground);
write(
  'assets/adaptive-icon-background.png',
  render(svg('0 0 100 100', light, '<rect width="100" height="100" fill="url(#tile)"/>'), SIZE),
);

for (const mode of ['light', 'dark']) {
  const image = render(svg('0 0 100 100', SPLASH[mode].bars, splashMark(mode)), SIZE);
  checkInsideCircle(image, (SPLASH_CIRCLE_RADIUS / (100 * SPLASH_UNIT)) * SIZE, `splash circle (${mode})`);
  write(mode === 'light' ? 'assets/splash-icon.png' : 'assets/splash-icon-dark.png', image);
  for (const layer of splashLayers(mode)) {
    write(`assets/opening/${layer.name}.png`, render(svg('0 0 100 100', SPLASH[mode].bars, layer.body), layer.size));
  }
}
