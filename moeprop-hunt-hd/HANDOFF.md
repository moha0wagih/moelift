# فين راح؟ — Where'd He Go? · Handoff (v1.2, 19 Dec 2026)

Browser 3D prop hunt game for Moe and up to 5 friends. Designed by Mohammed Wagih.

## What exists
- `index.html`, `style.css`: Arabic RTL UI (menu, room, practice, help, settings, HUD, pause, end screen)
- `js/game.js`: renderer, lighting, round logic, host authority, client sync, input, HUD
- `js/maps.js`: 3 maps (Al-Balad Alley, Desert Camp, Old Majlis House), with floors, stairs, rooftops, entrances and exits
- `js/props.js`: 157 disguise props (balad 53 / camp 50 / majlis 54). No prop is shared between maps
- `js/world.js`, `js/physics.js`: merged static geometry, AABB colliders, step-up stairs, terrain
- `js/net.js`: PeerJS (WebRTC) star network, host = room creator; `?net=local` uses BroadcastChannel for same-browser testing
- `js/textures.js`: procedural PS1-style pixel textures. Any texture can be swapped for a PNG with no code change (see below)
- Preview artifact: https://claude.ai/artifact/6FXVJ9ncPC7sYiywD9x4V6 (WebRTC is blocked there, so solo practice only)

## Phone first (v1.1)
Moe said the phone is the main platform. Touch controls: left-side joystick (push to the edge to sprint), drag anywhere else to look, and a button cluster on the right (hider: تحوّل · نط · نسخة · استفزاز · تثبيت · لف · اقلب · رجّع; hunter: طلّق · نط). The ☰ button opens the menu and «النتائج» opens the scoreboard. Phones default to mid graphics quality. Portrait shows a «لف الجوال بالعرض» screen. Tested at 844×390 with touch emulation.

## v1.2: bots, day cycle, life, sound (applies to solo and online)
- `js/bots.js`: host-side bots. Solo practice gets 2 bot hunters (if you hide) or 3 bot hiders (if you hunt). In online rooms the host can add bots with «+ صياد بوت» / «+ متخفّي بوت» and remove them with ✕. Bot hiders hide next to a real prop of the same type and taunt; bot hunters roam, react to taunts, suspect movers and out-of-place props, and sometimes shoot real props
- `js/life.js`: the day runs across the round (dawn → morning → noon → afternoon → sunset → evening → night) from the shared round clock, so every player sees the same sky. Lamps glow at night and stars come out. Pigeons fly by day, bats and owls come out at night, and townspeople walk the streets. Shooting a townsperson costs the hunter 5 HP, the same as a real prop
- `js/audio.js`: click/tap sounds, ambience (birds, crowd, desert wind, crickets, owl) and a music player that plays REAL recorded tracks from `audio/` listed in `audio/manifest.json` as `{"tracks":{"menu":"menu.mp3","day":"day.mp3","night":"night.mp3"}}`. Moe decided (19 Dec): reuse the free Pixabay/Freesound tracks we already agreed on for the KAIA Passenger Experience presentation. They are on his Mac in `~/Downloads/Claude Download/KAIA Passenger Experience/06 Presentation/audio/`: the rawasheen oud (use only its calm opening phrase, looped seamlessly, as approved there), the piano/strings cover track, the desert wind, plus the souk ambience (`sifawin-ambiance-souk-rman-01-432714.mp3`), `freesound_community-market-walk-24834.mp3` and `the_mountain-oud-310094.mp3`. Plan: menu = oud loop, day/night music = oud and piano at low volume, real souk/market ambience for Al-Balad by day, desert wind for the camp. Copy them to `audio/` and fill the manifest. They're not in this workspace yet; the Mac was offline
- Real timer in solo play too

## Gameplay (decided)
- Max 6 players; each picks hider or hunter in the room. You need at least 1 of each to start
- Hide phase 30/45/60s (hunters blind + frozen), round 3/4/5 min
- Hider HP scales with prop size (50–200); hunters 100. A shot does 25 damage. Shooting a real prop or a decoy costs the hunter 5 HP
- Hider keys: E transform, Q lock direction, R/wheel rotate, Z/X tip over, C reset, G decoy (3), T taunt (6s cooldown, +10)
- Scores: kill +100, surviving hider +150, hunter win +50

## Tested (headless Chrome, two clients on the local transport)
Create room → join by code → team pick → start → blind phase → transform sync → decoy → taunt → shots/damage/kill → end screen → back to room → player leave. Stairs to the upper floors, aim-and-transform, tip-over and lock all work. No console errors.

## Next steps (once Moe's Mac is online)
1. Save to `~/Downloads/Claude Download/Prop Hunt Game/v1/`
2. Put it on GitHub Pages (same way as Moeingo) so friends get one link. The preview artifact can't run online rooms
3. Run a real online test with a friend. If people on different networks can't connect, add a TURN server to the `Peer` config in `net.js`
4. ChatGPT textures (Moe asked for this): make seamless square tiles, downscale to 128px (keep the pixel look), save them in `textures/` and list them in `textures/manifest.json` as `{"files":{"coral":"coral.png", ...}}`. Keys: coral, plaster, mud, wood, lattice, door, cobble, sand, rock, tent, sadu, carpet, fabric, metal, brass, plastic, rubber, burlap, leaves, trunk, tiles, marble, concrete, clay, books. Then tune light per map in `maps.js` (`W.env`)
5. Optional: map card art from ChatGPT (`img/map_*.jpg`, 640×400)

## HD v2.3 (26 Dec 2026)
- **Players no longer freeze when they bump:** network delay put bodies inside each other and the solid boxes then blocked every direction. `physics.js` now treats players and decoys as soft: teammates never block sideways, opponents block only the direction that goes deeper, hunters are eased out, hiders are never shoved
- **Host is the admin:** only the host changes map, round time and hide time. Guests see them read-only. Any change clears everyone's ready
- **Ready check:** no start button. When the last player presses ready there is a 3 s countdown, then a `load` phase: every client sends `loaded` after its first drawn frames and the host starts the clock for all (25 s limit)
- **Stillness rule (seek phase):** within 2.5 m for 45 s, or the same shape for 90 s → shake, +10 s glow, +20 s revealed (red beam + edge flash for hunters). Warning 10 s before. Constants at the top of `game.js`; logic in `hostStill`, visuals in `updateStill`. Bot hiders relocate and reshape by themselves
- **Phone bars:** real full screen + landscape lock where the browser allows it (Android, iPad). iPhone: home-screen icon (`manifest.json`) and a swipe-up hint in the room
- Round ends at once if the last hider or hunter leaves. Network namespace is now `moeprop-hd-v2-`, so old cached pages can't join new rooms
- The classic copy in `/moeprop-hunt/` is untouched

## HD v2.4 (29 Dec 2026) — visuals and sound only; rules, controls and gameplay unchanged
1. **Textures:** Poly Haven (CC0) scans in `textures/ph/`, albedo recoloured to the game palette; packed map = normal XY + roughness B. Shared `wear.jpg` adds scratches (R), dust (G), scuffs (B). Shader in `materials.js` (`addPBR`). `material.clone()` drops shader edits: use `cloneMat`
2. **Light:** `light.js`. HDRIs in `env/` (quarry_01, venice_sunset, moonless_golf) blended by time of day, one mip per frame. `bakeAO` builds a distance field of walls/floors at map load. Real props are left out of it on purpose, so a real prop and a disguised player are shaded the same. Contact shadows (`fx.js` blobs) are identical for both
3. **ACES + light bloom** (`fx.js` grade and bloom values follow the day)
4. **Haze** (in `light.js` FOG), GPU dust motes, glowing lamps, TV screens (`getScreen`); ovens and windscreens use `darkglass`
5. **Sound:** `audio/sfx.mp3` + `sfx.json` sprite (CC0). 3D panner + wall muffling + room tail indoors. Footsteps by floor (`World.floorAt`), impact by prop material (`propTex`), sent to others as `mt` in the `fx` message. Music drops during rounds. Everything goes through gain nodes because iPhones ignore `audio.volume`
- Phones: shadows refresh every second frame; `governor` lowers resolution in small steps if frames run long

## HD v2.5 (30 Dec 2026)
- Moe's phone showed a plain brown page (nothing drawn). Not reproducible in Chromium; no WebKit or real GPU was available. `safe.js` detects lost context, shader errors, script errors, an empty picture or a start that never finished, steps features down (level 1: no HDRI/3D AO/haze; level 2: also no relief/post), reloads, and prints the reason in the menu. `?safe=0|1|2` forces a level
