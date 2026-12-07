// The Kanta mark: five bars and a gold-rimmed lens magnifying the tallest one.
// This file is the single source for the drawing. scripts/build-icons.mjs turns
// it into the app icon, the native splash and the opening's image layers.
// OpeningOverlay reads the lens position from it to line its zoom up with them.
//
// Everything is in units of a 100 x 100 box, the visible area of the iOS icon.
// The file has no imports so Node can load it directly (type stripping).

export const BAR_WIDTH = 9;
export const BAR_RADIUS = 2.5;

export const BARS = [
  { x: 18, y: 58, height: 22 },
  { x: 30, y: 46, height: 34 },
  { x: 42, y: 30, height: 50 },
  { x: 54, y: 42, height: 38 },
  { x: 66, y: 52, height: 28 },
] as const;

// The bar the lens sits over, drawn in hibiscus inside the glass.
export const HOT_BAR = 2;

export const BASELINE = { x1: 14, x2: 80, y: 80.6, width: 1.2, opacity: 0.35 } as const;

export const LENS = { cx: 46, cy: 44, glassR: 19, rimR: 20.6, rimWidth: 4.2, magnify: 1.55 } as const;

export const HANDLE = {
  angle: -45,
  pivot: { x: 72, y: 70 },
  grip: { x: 66.5, y: 58, width: 11, height: 28, rx: 5.5 },
  collar: { x: 66, y: 56, width: 12, height: 6, rx: 2 },
} as const;

export const HIGHLIGHT = { d: 'M32 36 A16 16 0 0 1 50 28', width: 3, opacity: 0.9 } as const;

export const SHADOW = { dx: 1.5, dy: 3.5, blur: 3, color: '#1B2A3D', opacity: 0.35 } as const;

// Gradient stops, top to bottom (or top-left to bottom-right for the rim).
export const COLORS = {
  tile: ['#FFFFFF', '#E9E3D6'],
  hot: ['#FF6B74', '#C42634'],
  rim: ['#F8E7B4', '#C8993A', '#6E5019'],
  handle: ['#2E5077', '#1B365D', '#0A1828'],
  iconBars: ['#2E5077', '#142A47'],
  iconGlassBg: '#FBF9F4',
  iconBaseline: '#1B365D',
} as const;

// The splash has no tile. Dark mode lifts the bars so they read on the dark ground.
export const SPLASH = {
  light: { background: '#FAFAF7', bars: ['#2E5077', '#142A47'], glassBg: '#FBF9F4' },
  dark: { background: '#0A0D13', bars: ['#4A77AD', '#2E5077'], glassBg: '#10141C' },
} as const;

// Pixels (dp/pt) per unit on the splash. 100 units at 1.8 is 180 dp, which keeps
// the whole mark inside Android 12's 192 dp splash circle. app.json's splash
// imageWidth must equal 100 * SPLASH_UNIT; the build script checks it.
export const SPLASH_UNIT = 1.8;
