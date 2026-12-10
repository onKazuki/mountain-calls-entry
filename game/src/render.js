// Drawing only: the world's state and the current screen in, DOM out.
// The map is a <pre> of one-character spans, coloured by what stands there;
// the panels name the seed, region, quest, clue and gear at a glance.
import { BEAST, FOES, GEAR, MAP_H, MAP_W, PACK_SLOTS, PLAYER_MAX_HP, REGIONS, STANCES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function gearById(id) {
  return GEAR.find((g) => g.id === id);
}

function cellClass(ch, foe, item, isPlayer, seen) {
  if (!seen) return 'dark';
  if (isPlayer) return 'cell-player';
  if (foe) return 'cell-foe';
  if (item) return 'cell-item';
  switch (ch) {
    case '#': return 'cell-wall';
    case '>': case '<': return 'cell-stairs';
    case '$': case 'S': return 'cell-quest';
    case 'H': return 'cell-npc';
    case '~': return 'cell-ice';
    case '^': return 'cell-high';
    case 'O': return 'cell-shrine';
    case 'T': return 'cell-pine';
    case ',': return 'cell-scree';
    default: return 'cell-floor';
  }
}

export function createRenderer(doc) {
  const mapEl = doc.getElementById('map');
  const hudEl = doc.getElementById('hud');
  const questEl = doc.getElementById('quest');
  const clueEl = doc.getElementById('clue');
  const gearEl = doc.getElementById('gear');
  const foesEl = doc.getElementById('foes');
  const logEl = doc.getElementById('log');
  const stanceEl = doc.getElementById('stance');
  const overlayEl = doc.getElementById('overlay');

  function drawMap(world) {
    const { state } = world;
    const r = world.region();
    const radius = world.lightRadius();
    const p = state.player;
    const foeMap = new Map(r.foes.map((f) => [`${f.x},${f.y}`, f]));
    const itemMap = new Map(r.items.map((it) => [`${it.x},${it.y}`, it]));
    let html = '';
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const dist = Math.max(Math.abs(x - p.x), Math.abs(y - p.y));
        const seen = dist <= radius;
        const foe = foeMap.get(`${x},${y}`);
        const item = itemMap.get(`${x},${y}`);
        const isPlayer = x === p.x && y === p.y;
        let ch = r.grid[y][x];
        if (isPlayer) ch = '@';
        else if (foe) ch = foe.type === 'beast' ? BEAST.glyph : FOES[foe.type].glyph;
        else if (item) ch = gearById(item.gearId).glyph;
        if (!seen) ch = ' ';
        const cls = cellClass(r.grid[y][x], foe, item, isPlayer, seen);
        // Telegraph: a foe about to strike shows '!' above its glyph in the map's
        // row above — instead we mark the foe cell bold and the panel names it.
        html += `<span class="${cls}${foe && foe.intent ? ' cell-telegraph' : ''}">${ch === ' ' ? '&nbsp;' : ch}</span>`;
      }
      html += '\n';
    }
    mapEl.innerHTML = html;
  }

  function drawHud(world) {
    const { state } = world;
    const region = REGIONS[state.regionIndex];
    const hpBar = '♥'.repeat(Math.ceil((state.player.hp / PLAYER_MAX_HP) * 10)) + '·'.repeat(10 - Math.ceil((state.player.hp / PLAYER_MAX_HP) * 10));
    const stance = state.player.stance === 'ready' ? 'Ready' : STANCES[state.player.stance].name;
    hudEl.innerHTML =
      `<span class="hud-title">WHEN THE MOUNTAIN CALLS</span>` +
      `<span>Seed <b>${state.seed}</b></span>` +
      `<span>Region <b>${state.regionIndex + 1}/9</b> — ${region.name}</span>` +
      `<span>HP <b class="hp">${hpBar} ${state.player.hp}/${PLAYER_MAX_HP}</b></span>` +
      `<span>Turns <b>${state.turns}</b></span>` +
      `<span>Stance <b>${stance}${state.player.exposed ? ' (EXPOSED)' : ''}</b></span>` +
      (state.returnPhase ? `<span class="storm">⛈ STORM — THE PASS HAS CHANGED</span>` : '');
  }

  function drawPanels(world) {
    const { state } = world;
    questEl.innerHTML =
      `<h2>QUEST</h2><p>${state.quest.verb} — <b>${state.quest.target}</b></p>` +
      `<p>${state.questDone ? '<b class="done">✓ DONE — head back to the trailhead (region 1).</b>' : 'Not yet done.'}</p>` +
      (state.returnPhase ? '<p class="storm">Return: Dark Hollow + Wind Gap closed by rockfall. Detour via the Old Shrine → Cliff Face.</p>' : '');
    clueEl.innerHTML =
      `<h2>TRUE CLUE</h2>` +
      (state.clueFound
        ? `<p>“${state.quest.clue}” — the hermit, region 2.</p>`
        : '<p>Not yet found. Seek the hermit in region 2 — only the true clue can be trusted.</p>');
    const slots = [];
    for (let i = 0; i < PACK_SLOTS; i += 1) {
      const id = state.pack[i];
      slots.push(id ? `<li><b>${gearById(id).glyph}</b> ${gearById(id).name} <span>${gearById(id).desc}</span></li>` : '<li class="empty">— empty slot —</li>');
    }
    gearEl.innerHTML = `<h2>GEAR — ${state.pack.length}/${PACK_SLOTS} STONES</h2><ul>${slots.join('')}</ul>`;
    const foes = world.visibleFoes();
    foesEl.innerHTML = `<h2>FOES IN SIGHT</h2>` + (foes.length === 0
      ? '<p>None close. Listen for the mountain.</p>'
      : foes.map((f) => `<p><b class="foe-name">${f.def.glyph} ${f.def.name}</b> — ${f.hp} HP<br>` +
        (f.intent ? `<span class="telegraph">! ${f.intent}</span><br><span>Counter: ${f.def.counter}</span>` : '<span>Watching you…</span>')).join(''));
    logEl.innerHTML = `<h2>THE PASS SPEAKS</h2>` + state.log.slice(-6).map((line) => `<p>${line}</p>`).join('');
    stanceEl.innerHTML =
      `<span><b>1</b> Guard — block next hit, lose the move</span>` +
      `<span><b>2</b> Strike — hit ×2, exposed next turn</span>` +
      `<span><b>3</b> Slip — dodge next hit, drop torch</span>` +
      `<span><b>G</b> take gear &nbsp; <b>U</b> use potion/rations &nbsp; <b>T</b> relight torch &nbsp; <b>.</b> wait &nbsp; <b>Arrows/WASD</b> move</span>`;
  }

  function outcomeLines(world) {
    const { state } = world;
    const lines = [
      state.won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU',
      state.won ? 'You came down alive, quest done.' : state.cause,
      `Quest: ${state.quest.verb} — ${state.questDone ? 'DONE' : 'FAILED'}`,
      `Regions crossed: ${state.regionsCrossed.size}/9 &nbsp;·&nbsp; Foes faced: ${state.foesFaced} &nbsp;·&nbsp; Foes slain: ${state.foesSlain}`,
      `Turns taken: ${state.turns} &nbsp;·&nbsp; Seed ${state.seed}`,
      state.won ? 'The pass remembers your name.' : 'Permadeath. The mountain forgets no one — and forgives no one.',
    ];
    return lines;
  }

  function draw(world, screen) {
    drawHud(world);
    drawMap(world);
    drawPanels(world);
    if (screen === SCREEN_TITLE) {
      const { state } = world;
      overlayEl.className = 'overlay';
      overlayEl.innerHTML =
        `<div class="panel"><h1>WHEN THE MOUNTAIN CALLS</h1>` +
        `<p class="sub">An ASCII roguelike — 9 regions, 1 quest, 1 true clue, 12 gear, 6 stones.</p>` +
        `<p>Seed <b>${state.seed}</b> &nbsp;·&nbsp; Quest: <b>${state.quest.verb}</b> — ${state.quest.target}</p>` +
        `<p>Arrows / WASD to move. <b>1</b> Guard, <b>2</b> Strike, <b>3</b> Slip — every foe telegraphs its next strike; your stance and the ground decide how it ends.</p>` +
        `<p>Gear gates danger: lantern for the Dark Hollow, rope for the Cliff Face, crampons for the Ice Shelf. After the quest, the storm changes the pass — the way back is not the way up.</p>` +
        `<p class="prompt">Press Enter or click to begin the climb</p></div>`;
    } else if (screen === SCREEN_OVER) {
      const lines = outcomeLines(world);
      overlayEl.className = 'overlay';
      overlayEl.innerHTML =
        `<div class="panel"><h1>${lines[0]}</h1>` +
        lines.slice(1).map((l) => `<p>${l}</p>`).join('') +
        `<p class="credits">ASCII art original — no external assets. When the Mountain Calls, a make.fun entry.</p>` +
        `<p class="prompt">Press R for a new run (a new seed)</p></div>`;
    } else {
      overlayEl.className = 'overlay hidden';
      overlayEl.innerHTML = '';
    }
  }

  return { draw };
}
