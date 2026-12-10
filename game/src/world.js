// The game's rules and state, with no drawing and no browser in it: a seeded
// mountain pass of nine connected regions, one @ adventurer, keyboard turns,
// one quest per seed, gear that gates danger, and a pass that changes on the
// way back. move() is one player turn: it moves/attacks/uses, then every
// enemy takes its turn. Nothing here touches the DOM.
//
// Tactical systems (criterion 2 — ordinary encounters must offer real choice):
//  1. CHOKE-POINT vs OPEN GROUND: fighting in a 1-wide corridor gives +2
//     damage; in open ground two adjacent foes flank you (+1 damage each).
//  2. LURE INTO HAZARDS: spike traps (^) hurt anything that steps on them —
//     enemies path greedily, so you can kite them across a trap line.
//  3. TORCH OIL: light radius shrinks as oil burns; 'o' flares 10 oil to
//     drive back nearby foes and reveal the dark. Oil caches (o) refill it.
//  4. SHRINE GAMBLE: resting (r) on the shrine heals you fully but wakes a
//     foe nearby — heal now or push on wounded.
//  5. RATIONS: 'e' eats a ration (+6 HP); only 3 per run, and caches are rare.
import { ENEMIES, GEAR, MAP, OIL_MAX, PLAYER_MAX_HP, QUESTS, RATIONS_START } from './config.js';

export const EVENT_DEAD = 1;
export const EVENT_WIN = 2;
export const EVENT_QUEST = 4;
export const EVENT_CHANGED = 8;

const ROOMS_X = [2, 26, 50];
const ROOMS_Y = [1, 11, 21];
const ROOM_W = 20;
const ROOM_H = 7;

function roomCenter(n) {
  const col = (n - 1) % 3;
  const row = Math.floor((n - 1) / 3);
  return { x: ROOMS_X[col] + Math.floor(ROOM_W / 2), y: ROOMS_Y[row] + Math.floor(ROOM_H / 2) };
}

/** Region 1-9 of a cell, from the 3x3 room grid (corridors count as nearest). */
export function regionAt(x, y) {
  const col = x < 24 ? 0 : x < 48 ? 1 : 2;
  const row = y < 10 ? 0 : y < 20 ? 1 : 2;
  return row * 3 + col + 1;
}

export function createWorld(random, seed) {
  const quest = QUESTS[((seed % 3) + 3) % 3];
  const tiles = [];
  const enemies = [];
  const items = []; // {x, y, kind: 'lantern'|'grapple'|'ward'|'oil'|'ration', glyph}
  let shrine = null;
  let target = null;
  let start = null;
  const state = {
    seed,
    quest,
    player: { x: 0, y: 0, hp: PLAYER_MAX_HP, oil: OIL_MAX, rations: RATIONS_START, gear: [] },
    enemies,
    items,
    turns: 0,
    kills: 0,
    questDone: false,
    changed: false,
    over: false,
    won: false,
    outcome: '',
    log: [],
    region: 1,
  };

  function inBounds(x, y) {
    return x >= 0 && x < MAP.cols && y >= 0 && y < MAP.rows;
  }
  function tile(x, y) {
    return inBounds(x, y) ? tiles[y][x] : '#';
  }
  function setTile(x, y, c) {
    if (inBounds(x, y)) tiles[y][x] = c;
  }
  function log(msg) {
    state.log.push(msg);
    if (state.log.length > 4) state.log.shift();
  }
  function hasGear(name) {
    return state.player.gear.includes(name);
  }
  function isDarkRegion(x, y) {
    return regionAt(x, y) === 8;
  }
  function enemyAt(x, y) {
    return enemies.find((e) => e.alive && e.x === x && e.y === y) || null;
  }
  function isChoke(x, y) {
    // 1-wide corridor: walls on both sides on one axis, open on the other.
    const wallL = tile(x - 1, y) === '#';
    const wallR = tile(x + 1, y) === '#';
    const wallU = tile(x, y - 1) === '#';
    const wallD = tile(x, y + 1) === '#';
    return (wallL && wallR && !wallU && !wallD) || (wallU && wallD && !wallL && !wallR);
  }
  function passableForPlayer(x, y) {
    const t = tile(x, y);
    if (t === '#') return false;
    if (t === '~' && !hasGear('grapple')) return false;
    if (isDarkRegion(x, y) && !hasGear('lantern')) return false;
    return true;
  }
  function passableForEnemy(x, y) {
    const t = tile(x, y);
    if (t === '#' || t === '~') return false;
    return true;
  }

  /** BFS path avoiding walls/chasm/dark-without-gear; traps cost extra so the pilot routes around them. */
  function findPath(sx, sy, tx, ty) {
    if (sx === tx && sy === ty) return [];
    const key = (x, y) => y * MAP.cols + x;
    const prev = new Map();
    const cost = new Map([[key(sx, sy), 0]]);
    const queue = [[sx, sy]];
    const seen = new Set([key(sx, sy)]);
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inBounds(nx, ny) || seen.has(key(nx, ny))) continue;
        if (!passableForPlayer(nx, ny) && !(nx === tx && ny === ty)) continue;
        // Foes in the way cost extra but never hard-block a corridor: the
        // pilot walks up and fights them instead of stalling forever.
        const stepCost = (cost.get(key(x, y)) || 0) + (tile(nx, ny) === '^' ? 12 : 1) + (enemyAt(nx, ny) ? 3 : 0);
        seen.add(key(nx, ny));
        prev.set(key(nx, ny), [x, y]);
        cost.set(key(nx, ny), stepCost);
        if (nx === tx && ny === ty) {
          const path = [];
          let cur = [tx, ty];
          while (!(cur[0] === sx && cur[1] === sy)) {
            path.unshift(cur);
            cur = prev.get(key(cur[0], cur[1]));
          }
          return path;
        }
        queue.push([nx, ny]);
      }
    }
    return null;
  }

  function carveRoom(n) {
    const col = (n - 1) % 3;
    const row = Math.floor((n - 1) / 3);
    for (let y = ROOMS_Y[row]; y < ROOMS_Y[row] + ROOM_H; y += 1) {
      for (let x = ROOMS_X[col]; x < ROOMS_X[col] + ROOM_W; x += 1) setTile(x, y, '.');
    }
  }
  function carveHCorridor(y, x1, x2) {
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x += 1) setTile(x, y, '.');
  }
  function carveVCorridor(x, y1, y2) {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y += 1) setTile(x, y, '.');
  }

  function freeSpotIn(region) {
    const c = roomCenter(region);
    for (let tries = 0; tries < 60; tries += 1) {
      const x = c.x + random.int(-8, 8);
      const y = c.y + random.int(-2, 2);
      if (tile(x, y) === '.' && !enemyAt(x, y) && !(start && start.x === x && start.y === y)) return { x, y };
    }
    return { x: c.x, y: c.y };
  }

  function build() {
    for (let y = 0; y < MAP.rows; y += 1) tiles.push(new Array(MAP.cols).fill('#'));
    for (let n = 1; n <= 9; n += 1) carveRoom(n);
    for (let row = 0; row < 3; row += 1) {
      const y = ROOMS_Y[row] + 3;
      carveHCorridor(y, ROOMS_X[0] + ROOM_W, ROOMS_X[1]);
      carveHCorridor(y, ROOMS_X[1] + ROOM_W, ROOMS_X[2]);
    }
    for (let col = 0; col < 3; col += 1) {
      const x = ROOMS_X[col] + 10;
      carveVCorridor(x, ROOMS_Y[0] + ROOM_H, ROOMS_Y[1]);
      carveVCorridor(x, ROOMS_Y[1] + ROOM_H, ROOMS_Y[2]);
    }
    // Chasm across the corridor from region 5 to region 6 (grapple gates it).
    const chasmY = ROOMS_Y[1] + 3;
    for (let x = 46; x <= 48; x += 1) setTile(x, chasmY, '~');
    // Spike traps on choke-points: corridors the player must cross.
    const traps = [
      { x: 24, y: ROOMS_Y[0] + 3 },
      { x: 36, y: 9 }, // vertical corridor region 2-5
      { x: 48, y: ROOMS_Y[2] + 3 },
      { x: 12, y: ROOMS_Y[1] + 3 },
      { x: 60, y: ROOMS_Y[1] + 3 },
      { x: 36, y: 19 },
    ];
    for (const t of traps) if (tile(t.x, t.y) === '.') setTile(t.x, t.y, '^');
    // Shrine in region 4, gear spread across the pass.
    shrine = freeSpotIn(4);
    setTile(shrine.x, shrine.y, 'S');
    const gearSpots = [
      { kind: 'lantern', region: 3 },
      { kind: 'grapple', region: 5 },
      { kind: 'ward', region: 6 },
    ];
    for (const g of gearSpots) {
      const spot = freeSpotIn(g.region);
      items.push({ x: spot.x, y: spot.y, kind: g.kind, glyph: GEAR[g.kind].glyph });
    }
    items.push({ ...freeSpotIn(2), kind: 'oil', glyph: 'o' });
    items.push({ ...freeSpotIn(7), kind: 'oil', glyph: 'o' });
    items.push({ ...freeSpotIn(5), kind: 'ration', glyph: 'r' });
    // Quest target in region 9.
    const t9 = roomCenter(9);
    target = { x: t9.x, y: t9.y, glyph: quest.target };
    // Enemies: two per region 2..8, plus the beast for its quest.
    const kinds = ['g', 'w', 's'];
    for (let region = 2; region <= 8; region += 1) {
      for (let i = 0; i < 2; i += 1) {
        const spot = freeSpotIn(region);
        const kind = kinds[random.int(0, 2)];
        enemies.push({ x: spot.x, y: spot.y, kind, hp: ENEMIES[kind].hp, alive: true });
      }
    }
    if (quest.id === 'beast') {
      enemies.push({ x: t9.x, y: t9.y + 1, kind: 'B', hp: ENEMIES.B.hp, alive: true });
    }
    start = roomCenter(1);
    state.player.x = start.x;
    state.player.y = start.y;
    state.region = 1;
    log(`Seed ${seed} — ${quest.name}. ${quest.clue}`);
  }

  function lightRadius() {
    if (state.player.oil <= 0) return 3;
    let r = hasGear('lantern') ? 8 : 5;
    if (state.changed) r -= 1;
    return r;
  }

  function damagePlayer(amount, source) {
    state.player.hp -= amount;
    log(`${source} hits you for ${amount}. HP ${Math.max(0, state.player.hp)}.`);
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.over = true;
      state.outcome = `You died in region ${state.region} — ${state.questDone ? 'so close to home, the relic unclaimed by the living.' : 'the mountain keeps its secret.'} Turns: ${state.turns}, foes slain: ${state.kills}.`;
      log('You have died. The run is over.');
      return EVENT_DEAD;
    }
    return 0;
  }

  function changePass() {
    state.changed = true;
    // Rockfall seals two side corridors (the grid still connects around them),
    // rubble spreads, and fresh foes wake in the lower regions.
    setTile(36, 9, '#');
    setTile(48, ROOMS_Y[2] + 3, '#');
    const rubble = [freeSpotIn(5), freeSpotIn(6), freeSpotIn(7), freeSpotIn(4)];
    for (const s of rubble) if (tile(s.x, s.y) === '.') setTile(s.x, s.y, '%');
    for (let i = 0; i < 3; i += 1) {
      const spot = freeSpotIn(random.pick([5, 6, 7]));
      enemies.push({ x: spot.x, y: spot.y, kind: random.pick(['g', 'w']), hp: ENEMIES[random.pick(['g', 'w'])].hp, alive: true });
    }
    log('THE PASS HAS CHANGED — rockfall seals the old road. Find another way down.');
  }

  function completeQuest() {
    state.questDone = true;
    log(state.quest.done);
    changePass();
    return EVENT_QUEST | EVENT_CHANGED;
  }

  function attackEnemy(enemy) {
    const p = state.player;
    let dmg = 4;
    let note = '';
    if (isChoke(p.x, p.y)) {
      dmg += 2;
      note = ' (choke-point +2)';
    }
    if (hasGear('ward') && enemy.kind === 'B') {
      dmg += 2;
      note += ' (ward +2)';
    }
    enemy.hp -= dmg;
    log(`You strike the ${ENEMIES[enemy.kind].name} for ${dmg}${note}.`);
    if (enemy.hp <= 0) {
      enemy.alive = false;
      state.kills += 1;
      log(`The ${ENEMIES[enemy.kind].name} falls.`);
      if (enemy.kind === 'B') return completeQuest();
    }
    return 0;
  }

  function enemyTurn() {
    let events = 0;
    const p = state.player;
    for (const e of enemies) {
      if (!e.alive || state.over) continue;
      const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      // Foes only hunt within 12 tiles — beyond that they hold their ground,
      // so the whole mountain never swarms the player at once.
      if (dist > 12) {
        if (random.chance(0.15)) {
          const [dx, dy] = random.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
          if (passableForEnemy(e.x + dx, e.y + dy) && !enemyAt(e.x + dx, e.y + dy) && !(e.x + dx === p.x && e.y + dy === p.y)) {
            e.x += dx;
            e.y += dy;
          }
        }
        continue;
      }
      if (dist === 1) {
        let dmg = ENEMIES[e.kind].dmg;
        const adjacent = enemies.filter((o) => o.alive && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) === 1).length;
        if (adjacent >= 2 && !isChoke(p.x, p.y)) {
          dmg += 1;
          events |= damagePlayer(dmg, `Flanked by ${ENEMIES[e.kind].name}`);
        } else {
          events |= damagePlayer(dmg, `The ${ENEMIES[e.kind].name}`);
        }
        if (state.over) break;
        continue;
      }
      // Greedy step toward the player; traps hurt anything that steps on them.
      const options = [];
      const dx = Math.sign(p.x - e.x);
      const dy = Math.sign(p.y - e.y);
      if (dx !== 0) options.push([e.x + dx, e.y]);
      if (dy !== 0) options.push([e.x, e.y + dy]);
      if (dx !== 0) options.push([e.x + dx, e.y + (dy !== 0 ? dy : 1)]);
      for (const [nx, ny] of options) {
        if (!passableForEnemy(nx, ny) || enemyAt(nx, ny) || (nx === p.x && ny === p.y)) continue;
        e.x = nx;
        e.y = ny;
        if (tile(nx, ny) === '^') {
          e.hp -= 6;
          log(`The ${ENEMIES[e.kind].name} stumbles onto spikes (-6)!`);
          if (e.hp <= 0) {
            e.alive = false;
            state.kills += 1;
            log(`The ${ENEMIES[e.kind].name} dies on the spikes.`);
          }
        }
        break;
      }
    }
    return events;
  }

  function endTurn() {
    state.turns += 1;
    // Oil burns slowly: one unit every five turns, so a run lasts the climb.
    if (state.turns % 5 === 0) state.player.oil = Math.max(0, state.player.oil - 1);
    state.region = regionAt(state.player.x, state.player.y);
    return enemyTurn();
  }

  /** One keyboard turn. dx/dy move or attack; action is 'wait'|'eat'|'flare'|'rest'|null. */
  function move(dx, dy, action) {
    if (state.over || state.won) return 0;
    const p = state.player;
    let events = 0;
    if (action === 'wait') {
      log('You wait, listening to the mountain.');
    } else if (action === 'eat') {
      if (p.rations <= 0) {
        log('No rations left.');
        return 0;
      }
      if (p.hp >= PLAYER_MAX_HP) {
        log('Already at full health.');
        return 0;
      }
      p.rations -= 1;
      p.hp = Math.min(PLAYER_MAX_HP, p.hp + 6);
      log(`You eat a ration. HP ${p.hp}.`);
    } else if (action === 'flare') {
      if (p.oil < 10) {
        log('Not enough oil to flare (needs 10).');
        return 0;
      }
      p.oil -= 10;
      let driven = 0;
      for (const e of enemies) {
        if (!e.alive) continue;
        if (Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 3) {
          const sx = Math.sign(e.x - p.x) || 1;
          const sy = Math.sign(e.y - p.y);
          if (passableForEnemy(e.x + sx, e.y) && !enemyAt(e.x + sx, e.y)) e.x += sx;
          else if (sy !== 0 && passableForEnemy(e.x, e.y + sy) && !enemyAt(e.x, e.y + sy)) e.y += sy;
          driven += 1;
        }
      }
      log(`Torch flare! ${driven} foe(s) driven back. Oil ${p.oil}.`);
    } else if (action === 'rest') {
      if (!(p.x === shrine.x && p.y === shrine.y)) {
        log('Rest only at the shrine (S).');
        return 0;
      }
      p.hp = PLAYER_MAX_HP;
      const spot = freeSpotIn(state.region);
      enemies.push({ x: spot.x, y: spot.y, kind: random.pick(['g', 's']), hp: ENEMIES.g.hp, alive: true });
      log('You rest at the shrine — healed, but something wakes nearby...');
    } else if (dx !== 0 || dy !== 0) {
      const nx = p.x + dx;
      const ny = p.y + dy;
      const foe = enemyAt(nx, ny);
      if (foe) {
        events |= attackEnemy(foe);
      } else if (!passableForPlayer(nx, ny)) {
        const t = tile(nx, ny);
        if (t === '~') log('A chasm yawns — you need the Grapple to cross.');
        else if (isDarkRegion(nx, ny)) log('Too dark to enter — you need the Lantern.');
        else log('Stone blocks the way.');
        return 0;
      } else {
        p.x = nx;
        p.y = ny;
        const t = tile(nx, ny);
        if (t === '^') {
          p.hp -= 2;
          log('Spikes! -2 HP. Lure foes onto them instead.');
          if (p.hp <= 0) {
            p.hp = 0;
            state.over = true;
            state.outcome = `You bled out on the spikes in region ${state.region}. Turns: ${state.turns}, foes slain: ${state.kills}.`;
            return EVENT_DEAD;
          }
        }
        if (t === '%') log('Rubble underfoot — the pass has changed.');
        const itemIndex = items.findIndex((it) => it.x === nx && it.y === ny);
        if (itemIndex >= 0) {
          const item = items[itemIndex];
          items.splice(itemIndex, 1);
          if (item.kind === 'oil') {
            p.oil = Math.min(OIL_MAX, p.oil + 40);
            log(`Oil cache! Torch oil ${p.oil}.`);
          } else if (item.kind === 'ration') {
            p.rations += 1;
            log(`Ration found. Rations ${p.rations}.`);
          } else {
            p.gear.push(item.kind);
            log(`Picked up the ${GEAR[item.kind].name} — ${GEAR[item.kind].note}.`);
          }
        }
        // Quest target: stand on it and the quest resolves.
        if (!state.questDone && target && nx === target.x && ny === target.y) {
          if (quest.id === 'curse' && !hasGear('ward')) {
            p.hp -= 5;
            log('The curse burns you (-5 HP). You need the Ward-charm.');
            if (p.hp <= 0) {
              p.hp = 0;
              state.over = true;
              state.outcome = `The curse took you in region 9. Turns: ${state.turns}, foes slain: ${state.kills}.`;
              return EVENT_DEAD;
            }
          } else {
            events |= completeQuest();
          }
        }
        // Victory: quest done and back at the trailhead (region 1 start).
        if (state.questDone && nx === start.x && ny === start.y) {
          state.won = true;
          state.outcome = `You made it down! ${quest.name} — complete. Turns: ${state.turns}, foes slain: ${state.kills}, gear: ${p.gear.join(', ') || 'none'}.`;
          log('You reach the trailhead. The mountain lets you go.');
          return EVENT_WIN;
        }
      }
    } else {
      return 0;
    }
    if (state.over || state.won) return events;
    events |= endTurn();
    return events;
  }

  function reset() {
    enemies.length = 0;
    items.length = 0;
    tiles.length = 0;
    state.player.hp = PLAYER_MAX_HP;
    state.player.oil = OIL_MAX;
    state.player.rations = RATIONS_START;
    state.player.gear = [];
    state.turns = 0;
    state.kills = 0;
    state.questDone = false;
    state.changed = false;
    state.over = false;
    state.won = false;
    state.outcome = '';
    state.log = [];
    build();
  }

  /** All 9 regions reachable from the start (BFS over player-passable tiles, gear assumed). */
  function reachableRegions() {
    const seen = new Set();
    const queue = [[start.x, start.y]];
    const key = (x, y) => y * MAP.cols + x;
    seen.add(key(start.x, start.y));
    const regions = new Set([1]);
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      regions.add(regionAt(x, y));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inBounds(nx, ny) || seen.has(key(nx, ny))) continue;
        const t = tile(nx, ny);
        if (t === '#') continue;
        seen.add(key(nx, ny));
        queue.push([nx, ny]);
      }
    }
    return regions;
  }

  build();
  return {
    state,
    tile,
    tiles,
    target: () => target,
    shrine: () => shrine,
    start: () => start,
    move,
    reset,
    findPath,
    passableForPlayer,
    regionAt,
    isChoke,
    lightRadius,
    reachableRegions,
    hasGear,
    enemyAt,
  };
}
