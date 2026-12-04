// Lintang: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 340,
  maxSpeed: 260,
  drag: 0.55,
  fuelMax: 100,
  burnPerSecond: 2.2,
  hullMax: 100,
  /** Start parked just off the station, facing the open system. */
  startX: 250,
  startY: 360,
};

export const STATION = {
  name: 'Stasiun Lintang',
  x: 150,
  y: 360,
  radius: 34,
  /** Dock when the ship's centre is this far from the station's edge, and slow. */
  dockRange: 96,
  dockMaxSpeed: 90,
  refuelPrice: 1,
  repairPrice: 2,
};

/** Six worlds, each with its own resource, price, survey data and flavour. */
export const PLANETS = [
  { name: 'Thalassa', kind: 'es', resource: 'Es Air', value: 6, data: 14, x: 1055, y: 150, radius: 54, amount: 60, note: 'Danau es bawah permukaan' },
  { name: 'Ferrum', kind: 'besi', resource: 'Bijih Ferrum', value: 8, data: 12, x: 1090, y: 565, radius: 48, amount: 70, note: 'Kawah kaya besi' },
  { name: 'Zephyra', kind: 'gas', resource: 'Helium-3', value: 11, data: 16, x: 620, y: 118, radius: 66, amount: 55, note: 'Badai gas bercahaya' },
  { name: 'Verdania', kind: 'bio', resource: 'Biomassa', value: 9, data: 18, x: 255, y: 565, radius: 52, amount: 60, note: 'Hutan spora bercahaya' },
  { name: 'Aurora', kind: 'kristal', resource: 'Kristal Aurora', value: 14, data: 20, x: 885, y: 385, radius: 44, amount: 45, note: 'Menara kristal beresonansi' },
  { name: 'Kala', kind: 'kuno', resource: 'Artefak Kala', value: 20, data: 25, x: 430, y: 295, radius: 40, amount: 30, note: 'Reruntuhan peradaban lama' },
];

export const SCAN = { range: 150, seconds: 1.6 };
export const MINE = { range: 110, secondsPerUnit: 1 };

export const ASTEROIDS = {
  count: 14,
  minRadius: 10,
  maxRadius: 26,
  minSpeed: 12,
  maxSpeed: 34,
  damage: 14,
  /** Seconds after a hit before the same rock can hurt the ship again. */
  grace: 1.2,
  /** Spawn no closer than this to the station or to the ship's start. */
  clearOfStation: 190,
  clearOfStart: 170,
};

export const FLARE = { firstAt: 55, every: 70, lasts: 12, fuelTimes: 2 };

/** Stars needed on a win, by final score. */
export const STARS = [
  { at: 1600, stars: 5 },
  { at: 1300, stars: 4 },
  { at: 1000, stars: 3 },
  { at: 700, stars: 2 },
  { at: 0, stars: 1 },
];

export const PALETTE = {
  backdrop: '#05070f',
  sky: '#0a0e1e',
  panel: '#10182b',
  panelEdge: '#2a3a5c',
  text: '#eef1f5',
  muted: '#93a0bd',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#7ee787',
  danger: '#ff6b5e',
  scan: '#7dd3fc',
  mine: '#fbbf24',
  cargo: '#c084fc',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lintang.best';
