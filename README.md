[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Itachidor1/when-the-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Itachidor1/when-the-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — an ASCII roguelike

An original desktop-browser ASCII roguelike for the [make.fun "When the Mountain Calls: The ASCII Roguelike" bounty](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890). It runs offline in a desktop browser from static files — no build step, no network requests, no copied art, music or names.

## The game

You are `@`, one adventurer climbing a seeded mountain pass of **nine connected regions**, one keyboard turn at a time. Each seed sets exactly **one quest**: recover the Sun Relic, break the Stone Curse, or drive out the Pale Beast. A true clue in the HUD points the way; gear found in the pass gates the danger — the **Lantern** lights the dark hollow (region 8), the **Grapple** crosses the chasm (region 6), the **Ward-charm** shields you at the cursed ground. Finish the quest and the pass **changes on the way back**: rockfall seals the old road, rubble spreads, fresh foes wake. Make it back to the trailhead in region 1 to win. Death ends the run, and the run reports its outcome.

Ordinary encounters offer real tactical choices, not just the boss:

1. **Choke-point vs open ground** — fighting in a 1-wide corridor gives +2 damage; in open ground two adjacent foes flank you (+1 damage each).
2. **Lure foes onto spike traps** (`^`) — enemies path greedily, so you can kite them across a trap line instead of trading blows.
3. **Torch oil** — light shrinks as oil burns; flaring (`o`, 10 oil) drives nearby foes back. Oil caches refill it.
4. **Shrine gamble** — resting (`r`) at the shrine (`S`) heals you fully but wakes a foe nearby.
5. **Rations** — eat (`e`) to heal 6 HP; only a few per run.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Move with arrow keys, WASD, or HJKL. `.` waits, `e` eats a ration, `o` flares the torch, `r` rests at the shrine, `p` pauses. `?seed=N` fixes the pass; `?shot=cover|encounter|return|end&seed=7` stages a screenshot scene.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## Credits

Art: ASCII only, no external assets. Original roguelike by @itachidori — free itch.io packs: none used, all glyphs drawn in code.
