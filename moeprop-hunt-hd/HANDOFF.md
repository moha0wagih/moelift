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

---
## MoeProp Hunt HD (v2.0 HD) — Dec 20, 2026
Separate copy of the classic game (classic stays untouched in /moeprop-hunt/).
- js/fx.js: post-processing (bloom at half res + colour grade + vignette), contact-shadow blobs under props/players/disguised hiders, 16 clouds, floating dust by day, fireflies at night, up to 6 real lamp lights near the player (High quality only). Low quality turns post-processing off.
- js/textures.js: HD generators (128px coral stone, cobbles, sand ripples, mud brick, wood grain, mashrabiya).
- js/world.js: baked ambient occlusion (wall bases darker), materials with vertexColors.
- Soft shadows (shadow.radius), arm swing on hunters.
- Network namespace 'moeprop-hd-v1-' so HD and classic rooms never mix.
- Debug: window.__dayT = 0..1 freezes the time of day.
