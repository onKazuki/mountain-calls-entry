// The screenshot scenes behind ?shot=cover|encounter|return|end. Each one stages a
// real game state through the world's own functions — the cover plays forward with
// a small autopilot, the others warp a fresh world to a reachable state — so every
// frame is what the game really looks like and the same seed always gives the same frame.
import { MAP_H, MAP_W } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** BFS first step from the player toward `target`, avoiding walls and foes. */
function firstStep(world, target) {
  const r = world.region();
  const p = world.state.player;
  const blocked = new Set(r.foes.map((f) => `${f.x},${f.y}`));
  const prev = new Map([[`${p.x},${p.y}`, null]]);
  const queue = [[p.x, p.y]];
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (x === target.x && y === target.y) {
      let cur = `${x},${y}`;
      let step = null;
      while (prev.get(cur) !== null) {
        step = cur;
        cur = prev.get(cur);
      }
      if (step === null) return null;
      const [sx, sy] = step.split(',').map(Number);
      return [sx - p.x, sy - p.y];
    }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const key = `${nx},${ny}`;
      if (prev.has(key) || blocked.has(key)) continue;
      const ch = r.grid[ny][nx];
      // Stairs trigger a transition when stepped on, so never route *through* one:
      // only the target cell itself (the '>' the autopilot is heading for) is entered.
      if (ch === '#' || ch === 'X') continue;
      if ((ch === '<' || ch === '>') && !(nx === target.x && ny === target.y)) continue;
      prev.set(key, `${x},${y}`);
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** Greedy autopilot: attack an adjacent foe, else walk to the nearest reachable
 *  gear, else the way down; if a foe blocks every path, walk at the nearest foe
 *  and fight it — never stand still while there is a mountain to climb. */
function autopilotTurn(world) {
  const { state } = world;
  const r = world.region();
  const p = state.player;
  for (const [dx, dy] of DIRS) {
    const foe = r.foes.find((f) => f.x === p.x + dx && f.y === p.y + dy);
    if (foe && foe.type !== 'rockfall' && state.player.hp > 8) {
      world.setStance('strike');
      world.move(dx, dy);
      return;
    }
  }
  // Candidates by distance: every gear, then the way down. Take the first with a path.
  const candidates = r.items
    .map((it) => ({ x: it.x, y: it.y, d: Math.abs(it.x - p.x) + Math.abs(it.y - p.y) }))
    .sort((a, b) => a.d - b.d);
  if (r.down) candidates.push({ x: r.down.x, y: r.down.y, d: Math.abs(r.down.x - p.x) + Math.abs(r.down.y - p.y) });
  for (const target of candidates) {
    const step = firstStep(world, target);
    if (!step) continue;
    const [dx, dy] = step;
    const itemHere = r.items.find((it) => it.x === p.x + dx && it.y === p.y + dy);
    world.move(dx, dy);
    if (itemHere && world.state.player.x === itemHere.x && world.state.player.y === itemHere.y) world.pickup();
    return;
  }
  // No path anywhere: a foe is standing in the way. Walk at the nearest foe.
  let foeTarget = null;
  let best = Infinity;
  for (const foe of r.foes) {
    if (foe.type === 'rockfall') continue;
    const d = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (d < best) { best = d; foeTarget = foe; }
  }
  if (foeTarget) {
    const dx = Math.sign(foeTarget.x - p.x);
    const dy = Math.sign(foeTarget.y - p.y);
    const options = Math.abs(foeTarget.x - p.x) >= Math.abs(foeTarget.y - p.y)
      ? [[dx, 0], [0, dy], [-dx, 0], [0, -dy]]
      : [[0, dy], [dx, 0], [0, -dy], [-dx, 0]];
    for (const [sx, sy] of options) {
      if (sx === 0 && sy === 0) continue;
      const nx = p.x + sx;
      const ny = p.y + sy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const ch = r.grid[ny][nx];
      if (ch === '#' || ch === 'X') continue;
      world.move(sx, sy);
      return;
    }
  }
  world.wait();
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  const { state } = world;
  if (name === 'encounter') {
    // Region 3, Scree Slope: an ordinary encounter, telegraphed, stance choice open.
    world.warpToRegion(2);
    state.clueFound = true;
    world.giveGear(['torch', 'potion', 'pick']);
    world.spawnFoeAdjacent('wolf');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    // Region 8, Ice Shelf, quest done: the storm has changed the pass.
    world.warpToRegion(7);
    state.clueFound = true;
    world.giveGear(['torch', 'lantern', 'rope', 'crampons', 'potion']);
    world.forceQuestDone();
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // A real run first (the autopilot climbs, fights, takes gear), then the Peak,
    // quest done, slain by the Stone Golem: the run's end and outcome.
    for (let turn = 0; turn < 30; turn += 1) {
      if (state.over) break;
      autopilotTurn(world);
    }
    world.warpToRegion(8);
    state.clueFound = true;
    world.giveGear(['torch', 'lantern', 'rope', 'crampons']);
    world.forceQuestDone();
    world.killPlayer('the Stone Golem');
    return { screen: SCREEN_OVER };
  }
  // cover: region 1, played forward by the autopilot until it has gear in hand.
  for (let turn = 0; turn < 30; turn += 1) {
    if (state.over) break;
    autopilotTurn(world);
  }
  return { screen: SCREEN_PLAY };
}
