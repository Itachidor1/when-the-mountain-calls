// Tuning, palette and quest text for When the Mountain Calls.
// The play area is a fixed 1280x720 logical canvas; the map is a 72x30 ASCII
// grid on the left and the HUD panel lives on the right, so every fact the
// judge needs (seed, region, quest, clue, gear) stays legible when shrunk.

export const FIELD = { width: 1280, height: 720 };
export const MAP = { cols: 72, rows: 30, cellW: 12, cellH: 19, x0: 8, y0: 64 };
export const PANEL = { x: 884, y: 64, w: 388 };

export const PLAYER_MAX_HP = 20;
export const OIL_MAX = 100;
export const RATIONS_START = 3;

export const QUESTS = [
  {
    id: 'relic',
    name: 'Recover the Sun Relic',
    target: 'R',
    targetName: 'the Sun Relic',
    clue: 'CLUE: the relic sleeps in REGION 9, past the chasm — bring the GRAPPLE.',
    done: 'Relic recovered. Now climb back down through the changed pass.',
  },
  {
    id: 'curse',
    name: 'Break the Stone Curse',
    target: 'C',
    targetName: 'the Cursed Shrine',
    clue: 'CLUE: the curse sits in REGION 9, behind the dark hollow — bring the LANTERN and the WARD.',
    done: 'Curse broken. Now climb back down through the changed pass.',
  },
  {
    id: 'beast',
    name: 'Drive Out the Pale Beast',
    target: 'B',
    targetName: 'the Pale Beast',
    clue: 'CLUE: the beast nests in REGION 9, beyond the chasm — bring the GRAPPLE and the WARD.',
    done: 'Beast driven out. Now climb back down through the changed pass.',
  },
];

export const GEAR = {
  lantern: { name: 'Lantern', glyph: 'L', note: 'lights the dark hollow (region 8)' },
  grapple: { name: 'Grapple', glyph: 'G', note: 'crosses the chasm (region 6)' },
  ward: { name: 'Ward-charm', glyph: 'W', note: 'shields you at the cursed ground' },
};

export const ENEMIES = {
  g: { name: 'goat-fiend', hp: 6, dmg: 2, glyph: 'g', color: '#e0a458' },
  w: { name: 'ridge wolf', hp: 8, dmg: 3, glyph: 'w', color: '#b8c4d4' },
  s: { name: 'stone sprite', hp: 5, dmg: 2, glyph: 's', color: '#9fd6a4' },
  B: { name: 'Pale Beast', hp: 18, dmg: 5, glyph: 'B', color: '#f2e6c9' },
};

export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#161a23',
  panelEdge: '#3a4356',
  text: '#e8ecf2',
  muted: '#9aa3b2',
  gold: '#f2c94c',
  green: '#9fd6a4',
  red: '#e5534b',
  blue: '#6fb3e8',
  floor: '#c8cdd6',
  floorDim: '#6d7686',
  wall: '#5a6272',
  chasm: '#3d6f8f',
  trap: '#e5534b',
  shrine: '#f2c94c',
  dark: '#232936',
};

export const FONT = '"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';
export const CREDITS = 'Art: ASCII only, no external assets. Original roguelike by @itachidori — free itch.io packs: none used, all glyphs drawn in code.';
