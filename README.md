# saltglass-warren

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ansunchiang/saltglass-warren/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ansunchiang/saltglass-warren/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Saltglass Warren is an original top-down subterranean maze game where you guide lamp-keeper Ila out of a flooded halite crystal mine across seven escalating Depths. Explore dark basalt corridors by warm lantern light, ink a live fog-of-war cartographer's map as you go, manage lantern oil and route-bending tools, and race par time and step counts to reach each glowing Sunstone Shaft.

## Design

### Concept & Visual Direction
- **World**: Abandoned crystalline salt-glass tunnels cut into deep slate-teal basalt, lit by Ila's warm amber lantern and pierced at each exit by a towering golden Sunstone Shaft.
- **Readability First**: Logical 1280x720 16:9 canvas with the main 2.5D crystal cavern view on the left (~70%), a live hand-inked parchment map panel with antique cartographic neatline and hatched uncharted fog-of-war on the right (~30%), and a bold top HUD bar (Depth, Timer `MM:SS.cc`, Steps, Wrong Turns, Lantern Oil, and custom vector tool icons) using large high-contrast typography (>= 18 px everywhere, >= 28 px for primary readouts).
- **Zero External Assets**: Every chiseled basalt masonry block, faceted salt-crystal cluster, parchment grain, radial lantern glow, undulating brine current, and WebAudio sound effect (including ambient cave drone, water drips, open vs. dead-end footsteps, and dynamic rising brine rumble) is synthesized deterministically in code with seeded PRNGs.

### The Seven Depths
1. **Depth 1 — Daylight Stair** (15x9): Plain crystalline maze introducing smooth movement, dead-end foreshadowing, lantern oil, the fog-of-war map, and par timing.
2. **Depth 2 — Keyed Doors** (19x11): Colored Salt-Keys (Ruby & Jade) placed off the direct route unlock matching crystal gates; solvability is proven by state-space BFS over `(cell, keyMask)`.
3. **Depth 3 — Cracked Seams** (21x13): Fractured halite seams can be shattered with a 3-charge Pickaxe to cut across loops; every layout remains provably solvable even without using the pickaxe.
4. **Depth 4 — Rising Brine** (23x13): Luminous mineral brine rises steadily from the southern corridors, slowing movement and accelerating oil drain in flooded cells so wrong turns into low dead ends carry real cost.
5. **Depth 5 — Echo Chutes** (25x15): Paired Resonance Rune Pads (two-way teleports) and One-Way Brine Chutes reshape pathing and appear linked on the parchment map once discovered.
6. **Depth 6 — Shifting Bulkheads** (27x15): Brass Salt-Levers toggle sliding basalt wall sets (A/B polarity) with smooth mechanical animation; the solver verifies zero trap states across `(cell, keyMask, leverMask)`.
7. **Depth 7 — The Grand Warren** (37x21): Expansive scrolling braided labyrinth combining keys, cracked seams, rising brine, echo runes, one-way chutes, and shifting bulkheads.

### Mechanics & Tools
- **Lantern Oil**: Drains gradually per step (faster in brine); refilled by amber Oil Flasks tucked off the main path. At zero oil, the lantern shrinks to a tight emergency ember glow without ever hard-locking the run.
- **Wrong Turns & Dead-End Foreshadowing**: Stepping into a dead-end pocket reveals subtle rubble and crystal cobwebs along with tighter short-echo footsteps; backing out records a Wrong Turn.
- **Pickaxe (`Space` or click adjacent cracked wall)**: 3 charges per Depth to break cracked halite seams for shortcuts.
- **Compass Shard (`C`)**: 2 per Depth; projects a 3-second golden bearing needle toward the Sunstone Shaft (+10s time penalty).
- **Chalk (`X` or Right-Click)**: Place or toggle glowing trail sigils in both the cavern view and parchment map.
- **Hint (`H`)**: Highlights the next 5 steps along the optimal route (+15s time penalty).

### Controls
- **Move**: `Arrow Keys` or `WASD` (smooth glide with input buffering)
- **Auto-Walk**: `Left-Click` any explored floor tile to walk the shortest known path (hover previews path & steps; any key or `Esc` cancels)
- **Pickaxe**: `Space` or `Left-Click` an adjacent cracked seam
- **Chalk**: `X` or `Right-Click` a floor tile
- **Compass Shard**: `C` | **Hint**: `H`
- **Full-Screen Map**: `M` | **Pause**: `P` or `Esc` | **Restart Depth**: `R` | **Mute Audio**: `N` (or `Shift+S` / HUD `♪`)
- **Zoom**: `Mouse Wheel` over the maze viewport

## Run it

```sh
node serve.ts
```

Then open `http://localhost:8080` in desktop Chrome (or open `game/index.html` directly from disk).

---

<sub>Entered on [make.fun](https://make.fun/?ref=m3asd97g&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
