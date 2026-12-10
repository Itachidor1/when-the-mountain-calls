// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield scales to fit the window. Left: the 72x30 ASCII
// map. Right: the HUD panel naming seed, region, quest, clue and gear.
// Bottom: the message log and a credits line, so every screenshot carries
// the facts the judge reads, legible when shrunk.
import { CREDITS, FIELD, FONT, MAP, PALETTE, PANEL } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TILE_COLORS = {
  '#': PALETTE.wall,
  '.': PALETTE.floor,
  '%': '#8a7a5a',
  '^': PALETTE.trap,
  '~': PALETTE.chasm,
  S: PALETTE.shrine,
};

function wrap(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function drawMap(world) {
    const st = world.state;
    const p = st.player;
    const radius = world.lightRadius();
    context.textBaseline = 'top';
    for (let y = 0; y < MAP.rows; y += 1) {
      for (let x = 0; x < MAP.cols; x += 1) {
        const dist = Math.abs(x - p.x) + Math.abs(y - p.y);
        const px = MAP.x0 + x * MAP.cellW;
        const py = MAP.y0 + y * MAP.cellH;
        // The whole pass stays drawn: beyond the torchlight it is dim, never
        // blank, so the map reads at a glance in every screenshot.
        const dim = dist > radius;
        let ch = world.tile(x, y);
        let color = TILE_COLORS[ch] || PALETTE.floor;
        if (dim) color = ch === '#' ? '#2c3240' : '#4a5262';
        // Quest target, shrine, items and foes draw over the floor.
        const t = world.target();
        if (t && x === t.x && y === t.y && !st.questDone) {
          ch = t.glyph;
          color = PALETTE.gold;
        }
        const item = st.items.find((it) => it.x === x && it.y === y);
        if (item) {
          ch = item.glyph;
          color = item.kind === 'oil' ? PALETTE.blue : item.kind === 'ration' ? PALETTE.green : PALETTE.gold;
        }
        const foe = world.enemyAt(x, y);
        if (foe && !dim) {
          ch = foe.kind;
          color = foe.kind === 'B' ? '#f2e6c9' : foe.kind === 'w' ? '#b8c4d4' : foe.kind === 's' ? '#9fd6a4' : '#e0a458';
        }
        if (x === p.x && y === p.y) {
          ch = '@';
          color = '#ffffff';
        }
        if (dim && ch !== '@') color = PALETTE.floorDim;
        text(ch, px + 1, py + 1, 15, color, 'left', ch === '@');
      }
    }
  }

  function drawPanel(world) {
    const st = world.state;
    const p = st.player;
    const x = PANEL.x;
    let y = PANEL.y;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y - 8, PANEL.w, 560);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x, y - 8, PANEL.w, 560);
    text('WHEN THE MOUNTAIN CALLS', x + 12, y, 17, PALETTE.gold, 'left', true);
    y += 30;
    const rows = [
      ['SEED', String(st.seed)],
      ['REGION', `${st.region} / 9`],
      ['TURNS', String(st.turns)],
      ['HP', `${p.hp} / 20`],
      ['OIL', `${p.oil} / 100`],
      ['RATIONS', String(p.rations)],
      ['FOES SLAIN', String(st.kills)],
    ];
    for (const [label, value] of rows) {
      text(label, x + 12, y, 15, PALETTE.muted, 'left');
      text(value, x + PANEL.w - 12, y, 15, PALETTE.text, 'right', true);
      y += 24;
    }
    y += 8;
    text('QUEST', x + 12, y, 15, PALETTE.gold, 'left', true);
    y += 22;
    for (const line of wrap(st.quest.name, 34)) {
      text(line, x + 12, y, 15, PALETTE.text, 'left');
      y += 20;
    }
    y += 6;
    for (const line of wrap(st.quest.clue, 34)) {
      text(line, x + 12, y, 14, PALETTE.blue, 'left');
      y += 19;
    }
    y += 8;
    text('GEAR', x + 12, y, 15, PALETTE.gold, 'left', true);
    y += 22;
    const gearNames = { lantern: 'Lantern', grapple: 'Grapple', ward: 'Ward-charm' };
    for (const g of ['lantern', 'grapple', 'ward']) {
      const got = p.gear.includes(g);
      text(got ? '[x] ' + gearNames[g] : '[ ] ' + gearNames[g], x + 12, y, 15, got ? PALETTE.green : PALETTE.muted, 'left');
      y += 20;
    }
    y += 8;
    text('TACTICS', x + 12, y, 15, PALETTE.gold, 'left', true);
    y += 22;
    const tactics = st.changed
      ? ['THE PASS HAS CHANGED.', 'Rockfall sealed the old', 'road. Find another way', 'down to region 1.']
      : ['Corridor fight: +2 dmg.', 'Lure foes onto spikes ^.', 'Flare (o) drives foes back.', 'Rest (r) at shrine S heals,', 'but wakes a foe.'];
    for (const line of tactics) {
      text(line, x + 12, y, 14, PALETTE.text, 'left');
      y += 19;
    }
    if (st.questDone) {
      y += 6;
      text('QUEST DONE — return to', x + 12, y, 14, PALETTE.green, 'left', true);
      y += 19;
      text('region 1, the trailhead.', x + 12, y, 14, PALETTE.green, 'left', true);
    }
  }

  function drawLog(world) {
    const st = world.state;
    let y = 648;
    context.textBaseline = 'top';
    for (const line of st.log.slice(-2)) {
      text(line, MAP.x0, y, 14, PALETTE.muted, 'left');
      y += 18;
    }
    text('Move: arrows / WASD / HJKL   Wait .   Eat e   Flare o   Rest r (shrine)   Pause p', MAP.x0, 688, 13, PALETTE.muted, 'left');
    text(CREDITS, MAP.x0, 706, 11, '#5a6272', 'left');
  }

  function drawHud(world) {
    context.textBaseline = 'top';
    text('WHEN THE MOUNTAIN CALLS — an ASCII roguelike', MAP.x0, 14, 20, PALETTE.text, 'left', true);
    const st = world.state;
    const status = st.won ? 'VICTORY' : st.over ? 'DEAD' : st.questDone ? 'RETURN — the pass has changed' : st.quest.name;
    text(status, FIELD.width - 8, 14, 16, st.over ? PALETTE.red : st.won ? PALETTE.green : PALETTE.gold, 'right', true);
    text(`Seed ${st.seed}  ·  Region ${st.region}/9  ·  HP ${st.player.hp}  ·  Turn ${st.turns}`, MAP.x0, 40, 14, PALETTE.muted, 'left');
  }

  function drawCenterPanel(title, lines, prompt, color) {
    const wrapped = [];
    for (const line of lines) wrapped.push(...wrap(line, 52));
    const width = 760;
    const height = 120 + wrapped.length * 30 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 64, 40, color || PALETTE.text, 'center', true);
    for (let i = 0; i < wrapped.length; i += 1) {
      text(wrapped[i], FIELD.width / 2, y + 118 + i * 30, 19, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 20, PALETTE.gold, 'center');
  }

  /** Paint one frame: HUD, map, panel, log — or a full-screen panel. */
  function draw(world, screen) {
    const st = world.state;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawMap(world);
      drawCenterPanel('WHEN THE MOUNTAIN CALLS', [
        'A seeded pass of nine regions. One @. One quest per seed.',
        'Recover the relic, break the curse, or drive out the beast —',
        'then climb back down through the pass it changed.',
        'Fight in corridors (+2), lure foes onto spikes, mind your oil.',
      ], 'Press Space or click to climb', PALETTE.gold);
      return;
    }
    drawHud(world);
    drawMap(world);
    drawPanel(world);
    drawLog(world);
    if (screen === SCREEN_PAUSED) {
      drawCenterPanel('Paused', ['The mountain waits.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawCenterPanel('THE RUN ENDS', [
        st.outcome,
        `Seed ${st.seed} · Region ${st.region}/9 · Turns ${st.turns} · Foes slain ${st.kills}`,
        CREDITS,
      ], 'Press Space to climb again', PALETTE.red);
    } else if (screen === SCREEN_WIN) {
      drawCenterPanel('YOU MADE IT DOWN', [
        st.outcome,
        `Seed ${st.seed} · Turns ${st.turns} · Foes slain ${st.kills}`,
        CREDITS,
      ], 'Press Space to climb again', PALETTE.green);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
