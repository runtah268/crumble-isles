// Every tuning number of Crumble Isles in one place: the sky, the floating isle's size, the five
// block kinds, the walker's body, and how fast the rim gives way. Tiles are the unit of length,
// seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 28;

/** The sky box the isle hangs in: a grid in tiles, with air everywhere it is not isle. */
export const WORLD = {
  width: 100,
  height: 58,
  /** The main isle's plate: its middle column, how far it reaches, and how far the rim may erode in. */
  center: 50,
  halfWidth: 21,
  margin: 25,
  maxEdge: 75,
  /** The main isle's flat-ish crest row. */
  surface: 18,
};

/** How many skyglass shards a run hides, and how many are buried in the main plate. */
export const SHARD_COUNT = 5;
export const BURIED_SHARDS = 3;

/** Every this many seconds a loose chalk block with air under it falls one tile. */
export const FALL_EVERY = 0.16;

/**
 * The twist: the rim of the main plate crumbles. One block gives way every `start` seconds, faster
 * as the run goes on, down to `floor`. Integrity falls per block lost, rises per block placed and
 * per shard found.
 */
export const CRUMBLE = {
  start: 1.45,
  floor: 0.5,
  ramp: 0.0042,
  integrityHit: 1,
  perPlace: 0.9,
  perShard: 12,
  startIntegrity: 100,
};

export const AIR = 0;
export const MOSS = 1;
export const LOAM = 2;
export const SLATE = 3;
export const CHALK = 4;
export const SKYGLASS = 5;

/** Each block kind: its name, its paint, whether it holds weight, and whether it falls. */
export const BLOCKS = [
  { name: 'Air', color: null, edge: null, solid: false, loose: false },
  { name: 'Moss', color: '#6fcb9a', edge: '#a8e6b8', solid: true, loose: false },
  { name: 'Loam', color: '#b07a5e', edge: '#d19a78', solid: true, loose: false },
  { name: 'Slate', color: '#5c6a86', edge: '#8b98b4', solid: true, loose: false },
  { name: 'Chalk', color: '#e6d7a9', edge: '#fbf1cd', solid: true, loose: true },
  { name: 'Skyglass', color: '#8ef2e8', edge: '#d9fffa', solid: true, loose: false },
];

/** The blocks the walker can place, in hotbar order (keys 1 to 3); moss digs out as loam. */
export const HOTBAR = [LOAM, CHALK, SLATE];

/** What the walker starts with. */
export const START_CARRIED = { [LOAM]: 12, [CHALK]: 6, [SLATE]: 0 };

export const PLAYER = { width: 0.75, height: 1.7, speed: 6.2, jump: 12, gravity: 34, reach: 4.6 };

/** Where the run's best time is kept. */
export const BEST_KEY = 'crumble-isles-best';

/** The palette the whole game is painted from: a wind-bitten sky at the edge of evening. */
export const PALETTE = {
  skyTop: '#131b36',
  skyMid: '#2c3c67',
  skyLow: '#7a6a92',
  horizon: '#e39a7e',
  below: '#3a2b46',
  star: '#fff3da',
  cloud: 'rgba(255, 226, 203, 0.16)',
  cloudDark: 'rgba(90, 96, 140, 0.35)',
  ink: '#101426',
  paper: '#f7ecd8',
  coral: '#ef8354',
  mint: '#6fcb9a',
  amber: '#f2c66d',
  danger: '#e4573d',
  glass: '#8ef2e8',
};
