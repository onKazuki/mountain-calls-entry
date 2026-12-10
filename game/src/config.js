// Every tuning number, region, foe and gear definition in one place.
// The map is a fixed 64x20 ASCII grid; nothing here depends on the screen size.

export const MAP_W = 64;
export const MAP_H = 20;

export const PLAYER_MAX_HP = 20;
export const PACK_SLOTS = 6;
export const DEFAULT_SEED = 4177;

// One quest per seed: relic (region 9), curse (region 4), beast (region 7).
export const QUESTS = [
  {
    id: 'relic',
    verb: 'Recover the Sun Relic',
    target: 'The Peak',
    targetRegion: 9,
    clue: 'The Sun Relic sleeps on the Peak, past the Ice Shelf — the hermit saw its glint.',
  },
  {
    id: 'curse',
    verb: 'Break the curse at the Old Shrine',
    target: 'Old Shrine',
    targetRegion: 4,
    clue: 'The curse breaks only at the Old Shrine, with the charm in hand.',
  },
  {
    id: 'beast',
    verb: 'Drive out the Mountain Beast',
    target: 'Wind Gap',
    targetRegion: 7,
    clue: 'The Beast dens in the Wind Gap — it fears no blade, only a steady stance.',
  },
];

export const REGIONS = [
  { name: 'Pine Trail', terrain: ',', note: 'scented pines, soft ground' },
  { name: "Hermit's Hollow", terrain: '.', note: 'a hermit keeps the true clue' },
  { name: 'Scree Slope', terrain: ',', note: 'loose stone underfoot' },
  { name: 'Old Shrine', terrain: 'O', note: 'a cold shrine; the curse waits here' },
  { name: 'Dark Hollow', terrain: '.', note: 'no light reaches here — bring a lantern', dark: true },
  { name: 'Cliff Face', terrain: '^', note: 'a rope is the only way down', needsRope: true },
  { name: 'Wind Gap', terrain: '~', note: 'the Beast dens here; the wind cuts' },
  { name: 'Ice Shelf', terrain: '~', note: 'ice — crampons or you slide', ice: true },
  { name: 'The Peak', terrain: '*', note: 'the summit; the relic waits' },
];

// The 8 foe types. Every foe telegraphs its strike a full turn ahead: when it steps
// next to you it shows its intent and does NOT strike that turn.
export const FOES = {
  wolf: { glyph: 'w', name: 'Grey Wolf', hp: 6, dmg: 3, telegraph: 'crouches low — LUNGE next turn', counter: 'Slip to dodge, Guard to block' },
  bat: { glyph: 'b', name: 'Cave Bat', hp: 3, dmg: 2, telegraph: 'screeches — SWARM next turn', counter: 'Strike first; it is frail' },
  bandit: { glyph: 'r', name: 'Pass Bandit', hp: 8, dmg: 3, telegraph: 'raises a rusty blade — STRIKE next turn', counter: 'Guard, then Strike' },
  wraith: { glyph: 'W', name: 'Hollow Wraith', hp: 7, dmg: 4, telegraph: 'goes cold and still — CHILL next turn', counter: 'Strike breaks its stillness' },
  harpy: { glyph: 'h', name: 'Cliff Harpy', hp: 6, dmg: 3, telegraph: 'screams and dives — DIVE next turn', counter: 'Slip aside, then Strike' },
  sprite: { glyph: 's', name: 'Ice Sprite', hp: 5, dmg: 3, telegraph: 'glitters — FREEZE next turn', counter: 'Guard holds; Strike shatters' },
  golem: { glyph: 'G', name: 'Stone Golem', hp: 14, dmg: 5, telegraph: 'raises both fists — CRUSH next turn', counter: 'Slip the crush, Strike the cracks' },
  rockfall: { glyph: 'R', name: 'Rockfall', hp: 99, dmg: 4, telegraph: 'stones rattle overhead — FALL next turn', counter: 'step away; stone cannot be fought' },
};

// Which foes live in each region (by region index 0-8).
export const REGION_FOES = [
  ['wolf', 'bat'],
  ['bat'],
  ['bandit', 'rockfall'],
  ['wraith'],
  ['wraith', 'bat'],
  ['harpy'],
  ['wolf', 'harpy'],
  ['sprite'],
  ['golem'],
];

export const BEAST = { glyph: 'B', name: 'Mountain Beast', hp: 16, dmg: 5, telegraph: 'rears up — MAUL next turn', counter: 'Guard the maul, Strike the opening' };

// The 12 gear pieces. Exactly 6 pack slots: carrying is a choice.
export const GEAR = [
  { id: 'torch', name: 'Torch', glyph: '*', desc: 'light radius 11' },
  { id: 'rations', name: 'Rations', glyph: '%', desc: 'eat to heal 4 (u)' },
  { id: 'tinderbox', name: 'Tinderbox', glyph: '=', desc: 'relight a dropped torch (t)' },
  { id: 'potion', name: 'Potion', glyph: '!', desc: 'heal 8 (u)' },
  { id: 'pick', name: 'Pick', glyph: '/', desc: 'clears a rockfall-blocked stair' },
  { id: 'boots', name: 'Boots', glyph: '"', desc: 'no sliding on ice' },
  { id: 'lantern', name: 'Lantern', glyph: 'o', desc: 'light radius 15; lights the Dark Hollow' },
  { id: 'charm', name: 'Charm', glyph: '&', desc: 'breaks the curse at the shrine' },
  { id: 'rope', name: 'Rope', glyph: '~', desc: 'the only way down the Cliff Face' },
  { id: 'compass', name: 'Compass', glyph: '+', desc: 'points to the quest target region' },
  { id: 'cloak', name: 'Cloak', glyph: '[', desc: 'cold resist: chill hurts 1 less' },
  { id: 'crampons', name: 'Crampons', glyph: '^', desc: 'grip the Ice Shelf; no sliding' },
];

// Which gear lies in each region (by region index 0-8). Each piece appears once.
export const REGION_GEAR = [
  ['torch', 'rations'],
  ['tinderbox', 'potion'],
  ['pick', 'boots'],
  ['lantern', 'charm'],
  ['rope', 'compass'],
  ['cloak'],
  ['crampons'],
  ['potion'],
  [],
];

// False rumours: signposts lie; only the hermit's clue is true.
export const RUMOURS = [
  'A signpost claims the relic is buried in the Dark Hollow. (rumour)',
  'A carved stone swears the Beast dens on the Peak. (rumour)',
  'A frozen hiker’s note says the shrine moved to the Ice Shelf. (rumour)',
  'A trader’s map marks the quest in the Scree Slope. (rumour)',
];

export const STANCES = {
  guard: { name: 'Guard', key: '1', desc: 'block the next hit, lose the move' },
  strike: { name: 'Strike', key: '2', desc: 'hit twice as hard, exposed next turn' },
  slip: { name: 'Slip', key: '3', desc: 'dodge the next hit, drop the torch' },
};

export const PALETTE = {
  backdrop: '#0d1117',
  panel: '#161b22',
  border: '#30363d',
  text: '#e6edf3',
  muted: '#8b949e',
  gold: '#e3b341',
  player: '#ffd700',
  foe: '#ff7b72',
  item: '#7ee787',
  stairs: '#79c0ff',
  terrain: '#a371f7',
  danger: '#f85149',
};
