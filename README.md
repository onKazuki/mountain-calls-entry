# When the Mountain Calls — an ASCII roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/onKazuki/mountain-calls-entry/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/onKazuki/mountain-calls-entry/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An entry for the make.fun bounty [When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

A seeded ASCII roguelike of **9 connected regions**, one `@` adventurer on keyboard
turns, one quest per seed (recover a relic / break a curse / drive out a beast) with
**one true clue** from the hermit, **8 telegraphed foe types**, stance + terrain
tactics, **12 gear** in a **6-stone pack**, a pass **changed by the storm** on the
return journey, and permadeath with an outcome screen.

## Play

Serve `game/` and open it in desktop Chrome (no network, no build step):

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly from a static server of your choice.

- **Move:** arrows / WASD — one keypress is one turn.
- **Stances:** `1` Guard (block the next hit, lose the move), `2` Strike (hit twice
  as hard, exposed next turn), `3` Slip (dodge the next hit, drop the torch).
  Every foe telegraphs its next strike a full turn ahead — your stance and the
  ground (high ground +1, ice slides, dark needs light) decide how it ends.
- **Gear:** `G` take, `U` use potion/rations, `T` relight the torch. Gear gates
  danger: lantern for the Dark Hollow, rope for the Cliff Face, crampons for the
  Ice Shelf. Your pack holds 6 stones — carrying is a choice.
- **Quest:** find the hermit in region 2 for the true clue (signposts lie), do
  the quest, then come back down: the storm seals the Dark Hollow and the Wind
  Gap, so the way home is not the way up. Step on the trailhead in region 1 to win.
- **Death** ends the run and reports its outcome: quest done or failed, regions
  crossed, foes faced and slain, turns taken, cause of death.

`?seed=N` fixes the mountain (default 4177). `?shot=cover|encounter|return|end`
stages a screenshot scene.

## Structure

- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` with the kit library.
- `game/index.html` — the page and its layout.
- `game/src/config.js` — tuning, regions, foes, gear.
- `game/src/random.js` — the seeded RNG.
- `game/src/world.js` — the rules: generation, turns, combat, quest, return.
- `game/src/render.js` — drawing only.
- `game/src/input.js` — keyboard input.
- `game/src/shots.js` — the staged screenshot scenes.
- `game/src/main.js` — boot and the one loop.

ASCII art original — no external assets.
