// The screenshot scenes behind ?shot=cover|encounter|return|end. Each one
// plays the real rules forward from a fresh world, steered by a BFS
// autopilot that walks to a goal, attacks adjacent foes, eats and rests
// when hurt, so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Walk toward (tx,ty) without ever attacking — for the death scene, where
 *  the player must stand beside a foe and take its hits. */
function walkToQuiet(world, tx, ty, maxTurns) {
  const st = world.state;
  for (let i = 0; i < maxTurns; i += 1) {
    if (st.over || st.won) return false;
    const p = st.player;
    if (p.x === tx && p.y === ty) return true;
    const path = world.findPath(p.x, p.y, tx, ty);
    if (!path || path.length === 0) return false;
    const [nx, ny] = path[0];
    const foe = st.enemies.find((e) => e.alive && e.x === nx && e.y === ny);
    if (foe) {
      // A foe blocks the path: wait — it closes in and attacks instead.
      world.move(0, 0, 'wait');
      continue;
    }
    world.move(nx - p.x, ny - p.y, null);
  }
  return st.player.x === tx && st.player.y === ty;
}

function nearestEnemy(world) {
  const st = world.state;
  let best = null;
  let bestDist = Infinity;
  for (const e of st.enemies) {
    if (!e.alive) continue;
    const d = Math.abs(e.x - st.player.x) + Math.abs(e.y - st.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  return { enemy: best, dist: bestDist };
}

/** Walk toward (tx,ty) one turn at a time; attack foes in the way. Returns false if stuck. */
function walkTo(world, tx, ty, maxTurns) {
  const st = world.state;
  for (let i = 0; i < maxTurns; i += 1) {
    if (st.over || st.won) return false;
    const p = st.player;
    if (p.x === tx && p.y === ty) return true;
    // Attack an adjacent foe first.
    const foe = st.enemies.find((e) => e.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
    if (foe) {
      world.move(foe.x - p.x, foe.y - p.y, null);
      continue;
    }
    // Hurt and near the shrine: go rest.
    if (p.hp <= 8) {
      const s = world.shrine();
      if (!(p.x === s.x && p.y === s.y)) {
        const path = world.findPath(p.x, p.y, s.x, s.y);
        if (path && path.length > 0) {
          const [nx, ny] = path[0];
          world.move(nx - p.x, ny - p.y, null);
          continue;
        }
      } else {
        world.move(0, 0, 'rest');
        continue;
      }
    }
    if (p.hp <= 10 && p.rations > 0) {
      world.move(0, 0, 'eat');
      continue;
    }
    const path = world.findPath(p.x, p.y, tx, ty);
    if (!path || path.length === 0) return false;
    const [nx, ny] = path[0];
    world.move(nx - p.x, ny - p.y, null);
  }
  return st.player.x === tx && st.player.y === ty;
}

/** Collect the three gear items in region order, then stop mid-pass. */
function collectGear(world) {
  const st = world.state;
  const order = ['lantern', 'grapple', 'ward'];
  for (const kind of order) {
    const item = st.items.find((it) => it.kind === kind);
    if (!item) continue;
    walkTo(world, item.x, item.y, 300);
    if (st.over) return;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: geared up, mid-pass, HUD + map legible.
 * encounter: @ beside foes at a choke-point, spikes in reach, choice in the log.
 * return: quest done, pass changed, @ on the way back down.
 * end: a real death, outcome + credits on screen.
 */
export function stageShot(name, world) {
  world.reset();
  const st = world.state;
  if (name === 'encounter') {
    collectGear(world);
    if (st.over) return { screen: SCREEN_OVER };
    // Walk toward the region-5 corridor, then wait until two foes close in.
    const mid = { x: 36, y: 14 };
    walkTo(world, mid.x, mid.y, 200);
    for (let i = 0; i < 60; i += 1) {
      const adjacent = st.enemies.filter((e) => e.alive && Math.abs(e.x - st.player.x) + Math.abs(e.y - st.player.y) === 1).length;
      if (adjacent >= 2 || st.over) break;
      world.move(0, 0, 'wait');
    }
    st.log.push('CHOICE: fight here in the corridor (+2 dmg) or lure them onto the spikes ^.');
    return { screen: st.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'return') {
    collectGear(world);
    if (st.over) return { screen: SCREEN_OVER };
    const t = world.target();
    walkTo(world, t.x, t.y, 600);
    if (!st.questDone) {
      // Beast quest: the target is the beast itself — attack until it falls.
      const beast = st.enemies.find((e) => e.alive && e.kind === 'B');
      if (beast) {
        for (let i = 0; i < 60 && !st.questDone && !st.over; i += 1) {
          const p = st.player;
          if (Math.abs(beast.x - p.x) + Math.abs(beast.y - p.y) === 1) world.move(beast.x - p.x, beast.y - p.y, null);
          else walkTo(world, beast.x, beast.y, 5);
          if (p.hp <= 8 && p.rations > 0) world.move(0, 0, 'eat');
        }
      }
    }
    if (st.over) return { screen: SCREEN_OVER };
    if (st.questDone) {
      // A few steps back down the changed pass.
      const s = world.start();
      walkTo(world, s.x, s.y, 25);
    }
    return { screen: st.won ? SCREEN_WIN : SCREEN_PLAY };
  }
  if (name === 'end') {
    // Reckless climb: walk to the nearest foe, stand beside it and wait —
    // a genuine death through the real combat rules.
    for (let round = 0; round < 6 && !st.over; round += 1) {
      const { enemy } = nearestEnemy(world);
      if (!enemy) break;
      const p = st.player;
      if (Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y) > 1) {
        // Step to a tile next to the foe (never into it: that would attack).
        const path = world.findPath(p.x, p.y, enemy.x, enemy.y);
        if (!path || path.length < 2) break;
        const [nx, ny] = path[path.length - 2];
        walkToQuiet(world, nx, ny, 120);
      }
      for (let i = 0; i < 120 && !st.over; i += 1) {
        const adjacent = st.enemies.some((e) => e.alive && Math.abs(e.x - st.player.x) + Math.abs(e.y - st.player.y) === 1);
        if (!adjacent) break;
        world.move(0, 0, 'wait');
      }
    }
    return { screen: st.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  // cover (default): geared, mid-pass, quest + clue + gear all visible.
  collectGear(world);
  if (!st.over) {
    const mid = { x: 36, y: 14 };
    walkTo(world, mid.x, mid.y, 120);
  }
  return { screen: st.over ? SCREEN_OVER : SCREEN_PLAY };
}
