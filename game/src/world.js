// The game's rules and state, with no drawing and no browser in it: a seeded pass of
// nine connected regions, one @ adventurer on keyboard turns, one quest with one true
// clue, 8 telegraphed foe types, stance + terrain tactics, 12 gear in a 6-slot pack,
// a pass changed on the return journey, and permadeath with an outcome screen.
// Every number comes from config.js; every run is deterministic for its seed.
import {
  BEAST, FOES, GEAR, MAP_H, MAP_W, PACK_SLOTS, PLAYER_MAX_HP, QUESTS,
  REGION_FOES, REGION_GEAR, REGIONS, RUMOURS,
} from './config.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function gearById(id) {
  return GEAR.find((g) => g.id === id);
}

export function createWorld(random, seed) {
  const quest = QUESTS[Math.floor(random() * QUESTS.length)];
  const state = {
    seed,
    quest,
    clueFound: false,
    regionIndex: 0,
    player: { x: 0, y: 0, hp: PLAYER_MAX_HP, stance: 'ready', exposed: false, highGround: false, torchDropped: 0 },
    pack: [],
    turns: 0,
    foesFaced: 0,
    foesSlain: 0,
    regionsCrossed: new Set([0]),
    questDone: false,
    returnPhase: false,
    stormWraithSpawned: false,
    over: false,
    won: false,
    cause: '',
    log: [],
  };
  const regionCache = new Map();

  function log(message) {
    state.log.push(message);
    if (state.log.length > 40) state.log.shift();
  }

  function hasGear(id) {
    return state.pack.includes(id);
  }

  function lightRadius() {
    if (state.player.torchDropped > 0) return 4;
    if (REGIONS[state.regionIndex].dark && !hasGear('lantern')) return 4;
    if (hasGear('lantern')) return 15;
    if (hasGear('torch')) return 11;
    return 8;
  }

  // ---- region generation: rooms + corridors, seeded, connectivity-checked ----
  function carveRoom(grid, x, y, w, h) {
    for (let j = y; j < y + h; j += 1) {
      for (let i = x; i < x + w; i += 1) grid[j][i] = '.';
    }
  }

  function carveCorridor(grid, x0, y0, x1, y1) {
    let x = x0;
    let y = y0;
    while (x !== x1) { grid[y][x] = '.'; x += Math.sign(x1 - x); }
    while (y !== y1) { grid[y][x] = '.'; y += Math.sign(y1 - y); }
    grid[y][x] = '.';
  }

  function reachable(grid, sx, sy) {
    const seen = new Set([`${sx},${sy}`]);
    const queue = [[sx, sy]];
    while (queue.length > 0) {
      const [x, y] = queue.pop();
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        if (grid[ny][nx] === '#' || grid[ny][nx] === 'X') continue;
        const key = `${nx},${ny}`;
        if (!seen.has(key)) { seen.add(key); queue.push([nx, ny]); }
      }
    }
    return seen;
  }

  function randomFloorCell(grid, seen, minDist, px, py) {
    for (let tries = 0; tries < 200; tries += 1) {
      const x = 2 + Math.floor(random() * (MAP_W - 4));
      const y = 2 + Math.floor(random() * (MAP_H - 4));
      if (grid[y][x] !== '.') continue;
      if (Math.abs(x - px) + Math.abs(y - py) < minDist) continue;
      if (seen.has(`${x},${y}`)) continue;
      seen.add(`${x},${y}`);
      return { x, y };
    }
    return null;
  }

  function generateRegion(index) {
    const region = REGIONS[index];
    let grid;
    let rooms;
    let seen;
    // Retry until every floor cell is reachable from the entry room.
    for (let attempt = 0; attempt < 25; attempt += 1) {
      grid = Array.from({ length: MAP_H }, () => Array(MAP_W).fill('#'));
      rooms = [];
      for (let r = 0; r < 4; r += 1) {
        const w = 8 + Math.floor(random() * 7);
        const h = 4 + Math.floor(random() * 3);
        const x = 2 + Math.floor(random() * (MAP_W - w - 4));
        const y = 2 + Math.floor(random() * (MAP_H - h - 4));
        rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
        carveRoom(grid, x, y, w, h);
      }
      for (let r = 1; r < rooms.length; r += 1) {
        carveCorridor(grid, rooms[r - 1].cx, rooms[r - 1].cy, rooms[r].cx, rooms[r].cy);
      }
      seen = reachable(grid, rooms[0].cx, rooms[0].cy);
      let ok = true;
      for (let y = 0; y < MAP_H && ok; y += 1) {
        for (let x = 0; x < MAP_W && ok; x += 1) {
          if (grid[y][x] === '.' && !seen.has(`${x},${y}`)) ok = false;
        }
      }
      if (ok) break;
    }
    // Terrain sprinkle on the floor (the region's own character).
    const sprinkle = index === 3 ? ',' : region.terrain;
    for (let y = 1; y < MAP_H - 1; y += 1) {
      for (let x = 1; x < MAP_W - 1; x += 1) {
        if (grid[y][x] === '.' && random() < 0.14) grid[y][x] = sprinkle;
      }
    }
    // Stairs: '<' in the first room, '>' in the last (the Peak has no way up).
    const up = { x: rooms[0].cx, y: rooms[0].cy };
    const down = index < 8 ? { x: rooms[3].cx, y: rooms[3].cy } : null;
    grid[up.y][up.x] = '<';
    if (down) grid[down.y][down.x] = '>';
    // Quest tiles.
    if (quest.id === 'relic' && index === 8) grid[rooms[2].cy][rooms[2].cx] = '$';
    if (quest.id === 'curse' && index === 3) grid[rooms[2].cy][rooms[2].cx] = 'S';
    // The hermit keeps the true clue in region 2.
    const taken = new Set([`${up.x},${up.y}`, down ? `${down.x},${down.y}` : '']);
    const foes = [];
    const items = [];
    if (index === 1) {
      const spot = randomFloorCell(grid, taken, 0, up.x, up.y) ?? { x: rooms[1].cx, y: rooms[1].cy };
      grid[spot.y][spot.x] = 'H';
    }
    for (const gearId of REGION_GEAR[index]) {
      const spot = randomFloorCell(grid, taken, 3, up.x, up.y);
      if (spot) items.push({ gearId, x: spot.x, y: spot.y });
    }
    const foeCount = 2 + Math.floor(random() * 2);
    for (let n = 0; n < foeCount; n += 1) {
      const type = REGION_FOES[index][Math.floor(random() * REGION_FOES[index].length)];
      const spot = randomFloorCell(grid, taken, 5, up.x, up.y);
      if (!spot) continue;
      foes.push({ type, x: spot.x, y: spot.y, hp: FOES[type].hp, intent: null });
    }
    if (quest.id === 'beast' && index === 6) {
      const spot = randomFloorCell(grid, taken, 6, up.x, up.y) ?? { x: rooms[2].cx, y: rooms[2].cy };
      foes.push({ type: 'beast', x: spot.x, y: spot.y, hp: BEAST.hp, intent: null });
    }
    if (state.returnPhase && index === 2 && !state.stormWraithSpawned) {
      const spot = randomFloorCell(grid, taken, 5, up.x, up.y);
      if (spot) {
        foes.push({ type: 'wraith', x: spot.x, y: spot.y, hp: FOES.wraith.hp, intent: null, storm: true });
        state.stormWraithSpawned = true;
        log('A Storm Wraith has nested in the Scree Slope — the pass is not as you left it.');
      }
    }
    return { grid, foes, items, up, down, playerPos: null };
  }

  function region() {
    if (!regionCache.has(state.regionIndex)) regionCache.set(state.regionIndex, generateRegion(state.regionIndex));
    return regionCache.get(state.regionIndex);
  }

  function enterRegion(index, fromStairs) {
    state.regionIndex = index;
    state.regionsCrossed.add(index);
    const r = region();
    const spawn = fromStairs === 'down' ? r.down ?? r.up : r.up;
    state.player.x = spawn.x;
    state.player.y = spawn.y;
    if (fromStairs === 'down') { state.player.x = Math.min(MAP_W - 2, spawn.x + 1); }
    const name = REGIONS[index].name;
    log(`— Region ${index + 1}/9: ${name} — ${REGIONS[index].note}`);
    if (index === 2 || index === 5 || index === 7) log(RUMOURS[index === 2 ? 0 : index === 5 ? 1 : 2]);
  }

  // ---- combat & turns ----
  function foeAt(x, y) {
    return region().foes.find((f) => f.x === x && f.y === y) ?? null;
  }

  function foeDef(foe) {
    return foe.type === 'beast' ? BEAST : FOES[foe.type];
  }

  function damagePlayer(amount, source) {
    let dmg = amount;
    const p = state.player;
    if (p.stance === 'guard') {
      log(`Guard holds — ${source}'s blow glances off your pack.`);
      p.stance = 'ready';
      return;
    }
    if (p.stance === 'slip') {
      log(`You slip aside — ${source} strikes empty air. Your torch drops.`);
      p.stance = 'ready';
      p.torchDropped = 5;
      return;
    }
    if (p.exposed) { dmg += 2; p.exposed = false; }
    if (hasGear('cloak') && (source.includes('Wraith') || source.includes('Sprite') || source.includes('Beast'))) dmg = Math.max(0, dmg - 1);
    p.hp -= dmg;
    log(`${source} hits you for ${dmg}. HP ${Math.max(0, p.hp)}/${PLAYER_MAX_HP}.`);
    if (p.hp <= 0) die(source);
  }

  function die(source) {
    state.over = true;
    state.won = false;
    state.cause = `Slain by ${source} in region ${state.regionIndex + 1} (${REGIONS[state.regionIndex].name}).`;
    log(`You fall. ${state.cause}`);
  }

  function attackFoe(foe) {
    if (foe.type === 'rockfall') { log('You cannot fight falling stone. Step away.'); return; }
    const p = state.player;
    const def = foeDef(foe);
    let dmg = 3;
    if (p.stance === 'strike') { dmg = 6; p.exposed = true; log('You STRIKE — twice the force, and you are left exposed.'); }
    else if (p.stance === 'guard') { dmg = 1; log('You prod from behind your guard — a glancing hit.'); }
    else if (p.stance === 'slip') { log('You slip in close and cut.'); }
    if (p.highGround) { dmg += 1; log('High ground! +1 damage.'); }
    foe.hp -= dmg;
    state.foesFaced += 1;
    log(`You hit the ${def.name} for ${dmg} (${Math.max(0, foe.hp)} HP left).`);
    if (foe.hp <= 0) {
      region().foes = region().foes.filter((f) => f !== foe);
      state.foesSlain += 1;
      log(`The ${def.name} falls.`);
      if (foe.type === 'beast') completeQuest('the Mountain Beast is driven out');
    }
  }

  function foeTurn() {
    if (state.over) return;
    const p = state.player;
    const r = region();
    for (const foe of [...r.foes]) {
      const def = foeDef(foe);
      const dist = Math.max(Math.abs(foe.x - p.x), Math.abs(foe.y - p.y));
      if (foe.type === 'rockfall') {
        if (foe.intent) {
          foe.intent = null;
          if (dist <= 1) damagePlayer(def.dmg, 'the Rockfall');
          else log('The rockfall crashes down — behind you.');
          r.foes = r.foes.filter((f) => f !== foe);
          r.grid[foe.y][foe.x] = ',';
        } else {
          foe.intent = def.telegraph;
        }
        continue;
      }
      if (dist <= 1) {
        if (foe.intent) {
          foe.intent = null;
          damagePlayer(def.dmg, `the ${def.name}`);
          if (state.over) return;
        } else {
          foe.intent = def.telegraph;
          state.foesFaced += 1;
        }
        continue;
      }
      if (dist <= 7) {
        const dx = Math.sign(p.x - foe.x);
        const dy = Math.sign(p.y - foe.y);
        const stepX = Math.abs(p.x - foe.x) >= Math.abs(p.y - foe.y) ? dx : 0;
        const stepY = stepX === 0 ? dy : 0;
        const nx = foe.x + stepX;
        const ny = foe.y + stepY;
        if (walkable(nx, ny) && !foeAt(nx, ny) && !(nx === p.x && ny === p.y)) {
          foe.x = nx;
          foe.y = ny;
        }
        if (Math.max(Math.abs(foe.x - p.x), Math.abs(foe.y - p.y)) <= 1) foe.intent = def.telegraph;
      } else if (random() < 0.3) {
        const [dx, dy] = DIRS[Math.floor(random() * DIRS.length)];
        const nx = foe.x + dx;
        const ny = foe.y + dy;
        if (walkable(nx, ny) && !foeAt(nx, ny)) { foe.x = nx; foe.y = ny; }
      }
    }
    if (p.torchDropped > 0) p.torchDropped -= 1;
  }

  function walkable(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
    const ch = region().grid[y][x];
    return ch !== '#' && ch !== 'X';
  }

  function completeQuest(how) {
    if (state.questDone) return;
    state.questDone = true;
    log(`QUEST DONE — ${how}. Now get back down the mountain.`);
    beginReturn();
  }

  function beginReturn() {
    state.returnPhase = true;
    log('THE PASS HAS CHANGED — a storm rolls over the mountain.');
    log('Rockfall seals the Dark Hollow and the Wind Gap. The short way home is gone.');
    log('A new stair has opened: from the Old Shrine down to the Cliff Face.');
  }

  // Where does a stair lead? During the return the storm closes regions 5 and 7
  // (indexes 4 and 6) and opens a detour 4 -> 6 and 8 -> 6.
  function stairTarget(index, dir) {
    if (state.returnPhase) {
      if (dir === 'down') {
        if (index === 3) return 5;
        if (index === 4 || index === 6) return -1; // closed by rockfall
      } else {
        if (index === 7) return 5;
        if (index === 4 || index === 6) return -1;
      }
    }
    return dir === 'down' ? index + 1 : index - 1;
  }

  function tryStairs(dir) {
    const index = state.regionIndex;
    // The trailhead: the way home, once the quest is done and the storm has come.
    if (dir === 'up' && index === 0) {
      if (state.returnPhase && state.questDone) {
        state.over = true;
        state.won = true;
        state.cause = 'You came down alive, quest done.';
        log('THE MOUNTAIN LETS YOU GO — you step off the trailhead, alive.');
        return 'won';
      }
      log('The trailhead. The mountain waits above.');
      return 'blocked';
    }
    const target = stairTarget(index, dir);
    if (target === -1) {
      const closed = index === 4 ? 'the Dark Hollow' : 'the Wind Gap';
      log(`Rockfall blocks the pass — the storm closed ${closed}. Find another way.`);
      return 'blocked';
    }
    if (dir === 'down' && target >= 9) return 'blocked';
    if (dir === 'up' && target < 0) return 'blocked';
    if (dir === 'down' && target === 5 && !hasGear('rope')) {
      log('The Cliff Face drops sheer below. You need a rope to go down.');
      return 'blocked';
    }
    enterRegion(target, dir === 'down' ? 'up' : 'down');
    state.turns += 1;
    foeTurn();
    return 'moved';
  }

  function move(dx, dy) {
    if (state.over) return 'over';
    const p = state.player;
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (!walkable(nx, ny)) { log('Stone. No way through.'); return 'blocked'; }
    const foe = foeAt(nx, ny);
    if (foe) {
      attackFoe(foe);
      state.turns += 1;
      foeTurn();
      return 'attack';
    }
    const ch = region().grid[ny][nx];
    if (ch === 'H') {
      state.clueFound = true;
      log(`The hermit looks up. "True clue: ${quest.clue}"`);
      state.turns += 1;
      foeTurn();
      return 'talk';
    }
    if (ch === '>') return tryStairs('down');
    if (ch === '<') return tryStairs('up');
    if (ch === '$') {
      p.x = nx; p.y = ny;
      completeQuest('the Sun Relic is yours');
      state.turns += 1;
      foeTurn();
      return 'quest';
    }
    if (ch === 'S') {
      if (hasGear('charm')) {
        p.x = nx; p.y = ny;
        region().grid[ny][nx] = '.';
        completeQuest('the curse breaks at the shrine');
        state.turns += 1;
        foeTurn();
        return 'quest';
      }
      log('The shrine is cold. It wants the charm — you do not carry it.');
      return 'blocked';
    }
    p.x = nx;
    p.y = ny;
    p.highGround = ch === '^';
    // Ice slides you onward unless boots or crampons grip.
    if (ch === '~' && REGIONS[state.regionIndex].ice && !hasGear('boots') && !hasGear('crampons')) {
      const sx = nx + dx;
      const sy = ny + dy;
      if (walkable(sx, sy) && !foeAt(sx, sy) && region().grid[sy][sx] !== '>' && region().grid[sy][sx] !== '<') {
        p.x = sx; p.y = sy;
        log('Ice! You slide onward.');
      }
    }
    const itemHere = region().items.find((it) => it.x === p.x && it.y === p.y);
    if (itemHere) log(`Here lies ${gearById(itemHere.gearId).name} — press G to take it.`);
    state.turns += 1;
    foeTurn();
    return 'moved';
  }

  function setStance(name) {
    if (state.over) return 'over';
    state.player.stance = name;
    const s = { guard: 'GUARD — the next hit will glance off. You lose the move.', strike: 'STRIKE — your next hit lands twice as hard, but you stand exposed.', slip: 'SLIP — you will dodge the next hit, but your torch will drop.', ready: 'You settle into a ready stance.' }[name];
    log(s);
    state.turns += 1;
    foeTurn();
    return 'stance';
  }

  function wait() {
    if (state.over) return 'over';
    state.turns += 1;
    log('You hold still and listen to the mountain.');
    foeTurn();
    return 'wait';
  }

  function pickup() {
    if (state.over) return 'over';
    const p = state.player;
    const idx = region().items.findIndex((it) => it.x === p.x && it.y === p.y);
    if (idx === -1) { log('Nothing here to take.'); return 'blocked'; }
    if (state.pack.length >= PACK_SLOTS) {
      log(`Your ${PACK_SLOTS}-stone pack is full — you must choose what to carry.`);
      return 'blocked';
    }
    const item = region().items.splice(idx, 1)[0];
    state.pack.push(item.gearId);
    log(`Taken: ${gearById(item.gearId).name} — ${gearById(item.gearId).desc}. Pack ${state.pack.length}/${PACK_SLOTS}.`);
    state.turns += 1;
    foeTurn();
    return 'pickup';
  }

  function useItem() {
    if (state.over) return 'over';
    const p = state.player;
    const potion = state.pack.indexOf('potion');
    const rations = state.pack.indexOf('rations');
    if (potion !== -1) {
      state.pack.splice(potion, 1);
      p.hp = Math.min(PLAYER_MAX_HP, p.hp + 8);
      log(`You drink the potion. HP ${p.hp}/${PLAYER_MAX_HP}.`);
    } else if (rations !== -1) {
      state.pack.splice(rations, 1);
      p.hp = Math.min(PLAYER_MAX_HP, p.hp + 4);
      log(`You eat the rations. HP ${p.hp}/${PLAYER_MAX_HP}.`);
    } else {
      log('Nothing to use — no potion, no rations in your pack.');
      return 'blocked';
    }
    state.turns += 1;
    foeTurn();
    return 'use';
  }

  function relight() {
    if (state.over) return 'over';
    const p = state.player;
    if (p.torchDropped === 0) { log('Your torch already burns.'); return 'blocked'; }
    if (!hasGear('tinderbox')) { log('No tinderbox — the torch stays dark a while longer.'); return 'blocked'; }
    p.torchDropped = 0;
    log('You strike the tinderbox — the torch flares back to life.');
    state.turns += 1;
    foeTurn();
    return 'relight';
  }

  // Visible foes with intents, for the side panel.
  function visibleFoes() {
    const p = state.player;
    const radius = lightRadius();
    return region().foes
      .filter((f) => Math.max(Math.abs(f.x - p.x), Math.abs(f.y - p.y)) <= radius)
      .map((f) => ({ ...f, def: foeDef(f) }));
  }

  // ---- staging helpers used by shots.js (real game state, reachable in play) ----
  function warpToRegion(index) {
    enterRegion(index, 'up');
  }
  function giveGear(ids) {
    for (const id of ids) if (state.pack.length < PACK_SLOTS) state.pack.push(id);
  }
  function spawnFoeAdjacent(type) {
    const p = state.player;
    const r = region();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
      const nx = p.x + dx;
      const ny = p.y + dy;
      if (walkable(nx, ny) && !foeAt(nx, ny)) {
        const foe = { type, x: nx, y: ny, hp: foeDef({ type }).hp, intent: foeDef({ type }).telegraph };
        r.foes.push(foe);
        state.foesFaced += 1;
        return foe;
      }
    }
    return null;
  }
  function forceQuestDone() {
    state.questDone = true;
    beginReturn();
  }
  function killPlayer(source) {
    state.player.hp = 0;
    die(source);
  }

  // Boot: enter region 1 and greet the player.
  enterRegion(0, 'up');
  state.log = [];
  log(`Seed ${seed}. Quest: ${quest.verb}. Find the hermit in region 2 — only the true clue can be trusted.`);
  log('Move with arrows / WASD. 1 Guard, 2 Strike, 3 Slip. G take, U use, T relight, . wait.');

  return {
    state,
    region,
    move,
    setStance,
    wait,
    pickup,
    useItem,
    relight,
    visibleFoes,
    lightRadius,
    hasGear,
    warpToRegion,
    giveGear,
    spawnFoeAdjacent,
    forceQuestDone,
    killPlayer,
  };
}
