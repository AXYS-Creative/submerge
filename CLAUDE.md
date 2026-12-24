# Submerge

Canvas 2D submarine game (Vite + TypeScript). Zone data is in `src/data/zones.ts`, upgrades in `src/data/upgrades.ts`. Shop descriptions for upgrades are built from the numbers in `STATS` there, so change a number once and the shop updates.

## Players

Up to 3 players per device (`src/game/players.ts`, screens in `src/ui/players.ts`), each with a name, an avatar (a submarine, fish, shark, ship, turtle or whale outline, picked from a carousel showing three) and their own save. Slot 1 uses the original `SAVE_KEY`, so a save from before players existed shows up as "Player 1". The "Who's playing?" screen appears at launch once there are two players, and from "Manage profiles" on the title screen or "Add player" / "Switch player" in the pause menu. Switching reloads the page so no session state carries between players; the save slot is fixed for the life of the page. Deleting a player takes a held press and then a confirm. Sound and interface settings are shared by the device.

## Onboarding

One-time pauses that dim the screen around part of the interface and explain it (`showTip` in `src/ui/ui.ts`, which takes a list of pages: with more than one it shows page tabs and a Next button, ending on Got it; Esc also advances), each shown once per save: the trash tracker on the first trash picked up (`save.trashTip`), and the air and battery gauges the first time oxygen falls to half (`save.airTip`). Saves from before `airTip` that have dived count as having seen it.

## Routes

How zones connect is in `src/data/routes.ts`. Frozen Expanse is reached by the buoy at the east end of Abyssal Plains and is open to anyone; setting `FROZEN_GATED` there makes it require the upgrades in `FROZEN_REQUIRES` instead.

The route map's background (`src/ui/routeScenery.ts`) is scenery only, in the map's 360 x 200 view box: a small coast in the top left only, off the left edge above zone 1, water deepening eastward, drifting wave lines, small islands and an icy south east corner behind Frozen Expanse. Keep it clear of the zone nodes (`map` in `src/data/zones.ts`), their names and the "You are here" tag.

Clouds cover the parts of the map not yet reached (`FOG` and `CLEARINGS` in `src/ui/routeScenery.ts`; set `FOG` false to show the whole map). The west is always clear, each other zone clears its surroundings once visited, and the icebergs and cold corner are drawn only once Frozen Expanse has been. Zone nodes and routes sit above the clouds. Dev mode clears everything.

## Island palms

Ten plants traced from a flat-art sheet (`src/art/palms.ts`, drawn by `drawPalm` from `drawIsland`): a coconut palm, a torn broad-leaf palm, a starburst palm, a feather palm, a rounded broad-leaf palm, a light feather palm, a banana tree, a spiky yucca-like palm and two bulbous scaly-trunked ones (broad leaves, and fans). Trunks have short alternating bark marks, never rings. Each island picks its plants from its name (`pv` in `drawIsland`), so every island looks the same each visit. The route map's palms (`src/ui/routeScenery.ts`) are separate.

## Arrival hint

Shop and buoy names show small over the island or buoy. Once the ship is in reach (`dockSpot`) the name grows, rises and bobs with Enter / E keys above it (`drawArrivalHint` in `src/render/scene.ts`), in place of the bottom prompt. Touch screens get the bigger name without keys and keep the bottom prompt. Portals are unchanged.

## Difficulty

`save.difficulty` is `kid`, `casual` or `challenge` (the default, and what older saves load as; `challenge` is shown to players as "Classic"). It is picked after Start diving or New game on the title screen. Casual and Classic can be swapped in the pause menu at any time; Kid can only be picked for a new game and stays for that game, since it hands out free gear. Classic is the base game.

Kid mode is Casual plus:

- Starts with two bumpers (Full Fenders), the Fusion Core, CO₂ Scrubbers and the RO Electrolysis Unit (`newSave` in `src/game/save.ts`). The third bumper is still bought.
- The sub stops at its depth rating instead of taking pressure damage, and asks for more plating.
- A wreck keeps the haul in the hold.

Casual changes one thing:

- Loot never returns in either mode. Only seaweed, simple shells and conch shells grow back, and only when the player re-enters the zone (`REGROW_KINDS` in `src/data/items.ts`, applied in `enterZone`), never while they are in it, and never from a sale. Everything else stays taken in the save for good.
- Air pockets: `airPocket` on a cave in `src/data/zones.ts` is a shaft and room carved only in Casual (`World.setAirPockets`), so the other walls, loot and scenery are the same in both modes. Water inside it ends at `level` m, and the sub floats and refills air there as at the sea surface (`World.waterline`). While it floats there, the sub's glow throws a drifting web of water reflections on the wall above the water (`drawCaustics` in `src/render/scene.ts`) and lifts the dark a little; both fade out as it dives away (`pocketGlow`). Breaking or leaving the water there splashes, with ripples while afloat (`updatePocketWater`), and the splash and gasp echo (the `echo` flag on `AudioManager.play`). So far Sunny Shallows has two, one in Sunken Vaults and one topping the upward dead end in Echo Caverns (kept at x 7800 so a wall always separates it from the entrance shaft); they are being added one at a time.

## Shop stock

Each upgrade has `stock` slots in `src/data/upgrades.ts`, one per purchasable level. A slot names the shop that holds it (it can name two, which then share the one unit of stock; none do now), so every shop sells at most one level of an upgrade and at most 3 kinds, except Last Light Atoll with 4. Buying any level uses up the first unused slot that matches the shop, so the player can take the first level from a late shop and the last from an early one. Shops hide upgrades they have no slot for, and gray out ones that are sold out or maxed. Players are expected to sail back to earlier zones to shop.

| Zone | Shop | Sells |
|---|---|---|
| 1 Sunny Shallows | Coral Cove | Plating, Tank |
| 1 Sunny Shallows | Gull Rock | Battery, Propeller, Bumpers |
| 2 Coral Gardens | Pearl Atoll | Battery, Cargo Hold, Spotlight |
| 3 Kelp Canyons | Driftwood Dock | Plating, Sonar, CO₂ Scrubbers |
| 3 Kelp Canyons | Lantern Isle | Tank, Bumpers, Spotlight |
| 4 Midnight Trench | Last Light Atoll | Tank, Spotlight, Sonar, Propeller |
| 5 Abyssal Plains | Palm Atoll | Plating, Battery, RO Electrolysis Unit |
| 5 Abyssal Plains | Trench Pier | Bumpers, Sonar, dive weights |

Abyssal Plains is 65,100 px wide (the minimap scrolls), the last 10,200 being bare plateau east of the rig (`layoutWidth` keeps loot, scenery, trash and animals spread over the first 44,100 of the original layout, so use it for any later extension at the east end; `stretch` is the 10,800 px inserted into the east trench, which that spread skips): a flat shelf 1150 m down at the far west edge, a 1500 m mountain with a peak about 60 m down under Palm Atoll and a second one about 110 m down between the two islands (the pair 1950 px apart, each with a broad crown), both with coral and seagrass on their slopes (`beds`; coral only on even floor, `coralGround`), and the Trench Pocket cave on its east side, a wide flat plain about 3800 m deep with the Titanic wreck (`titanic`, x 20000), then two bumpy trenches in the east (about 4400 m and 4900 m), then east of those a Hadal slot down to about 10,900 m (`HADAL_DEPTH`; below any plating sold, so it takes Hadal Titanium (test panel only) or the Challenger, Ulysses or shark skin; empty apart from rocks and the portal stone at the bottom), then a steep rise to a flat plateau 2320 m down (`ABYSSAL_PLATEAU`) at the far east end. The floor is `ABYSSAL_FLOOR` in `src/data/zones.ts`.

A floating oil rig (`rig` in `src/data/zones.ts`, drawn by `drawRig` in `src/art/rig.ts`) floats over the plateau at the far east end, x 57900 (the west anchors need to rest on the flat, not the slope). Underwater it is drawn in front of the parallax ridges and behind the sea floor. The platform is laid out in the units of a flat-art reference picture, 4.4 world px each (`S`), about 2300 px wide and 1760 px tall: three lattice legs the ship sails under, a red hull with white braces, a process level and a window block, then a flare tower, a lattice crane, scrubber towers, silos, tanks and pipework on top. The dusk shading mutes it at night, so `drawRigGlow` redraws the flare, windows, beacons and work lights over it. Underwater the legs go down to a pontoon about 25 m deep, with mooring lines to anchors on the plateau and a riser column to a wellhead. The riser has a rectangular guard frame down its first 500 m and a lamp every 50 m down to 750 m (`RIG_LAMPS`, which also light the dark water). It is scenery only, with no collision. The sonar outlines its underwater structure (`strokeRigOutline`, drawn in `SonarOutline`), and one of the zone's bigfin squid always spawns 25 to 70 m to one side of the riser.

While the docked ship is within `rig.near` px of it (`Game.rigNear`, with 200 px of give), the camera eases out to `rig.zoom` (further on very wide screens, so the flame stays in view) and lowers the waterline to fit the whole platform (`rigZoom` and `updateCamera` in `src/game/game.ts`). Pulling back in mirrors the pull-out (it eases the view's size, not the zoom factor). Anywhere in that zone the docked waterline never rises above its normal-zoom height, so boosting doesn't shift the view down into the water before the pull-out. Diving zoom is unchanged. In that zone the sky gradient, sun and clouds keep a fixed size above the horizon at any zoom, and 12 higher clouds are always there to be revealed; nothing in the sky moves up or stretches with the zoom. Stars, rain and snow repeat to fill whatever is in view in every zone. Its sounds follow whoever the player is controlling (the sub while diving, the ship while docked), not where the ship was left (`rigSounds` in `src/game/game.ts`, `rigTick` in `src/game/audio.ts`). `sound-oil-rig-reveal` needs the ship: it plays once each time the player is aboard it in that area after arriving from outside, rising over 2 s, at full level at the default sound effects volume and scaling with that slider from there (silent at 0); it plays through unless the sub goes under or the ship gets far from the rig. `sound-oil-rig` loops under it from 5 s later and fades out when the sub goes under or the ship leaves the area. Underwater, `sound-oil-rig-drilling-hum-pipe` loops from 410 m (`RIG_HUM_EARSHOT`) sideways of the riser, and `sound-oil-rig-drilling-hum-end` from the same distance around the wellhead on the floor; as that one rises, the pipe hum drops to half (`RIG_PIPE_AT_BIT`). While the sub is near, the wellhead throws up grit (`drillDust`). The zone music turns down from 1200 m to 1000 m west of the rig (`RIG_MUSIC_SILENT`, `RIG_MUSIC_FADE`), and from there to the east end of the zone is silent at the surface and at 30% underwater (`RIG_MUSIC_DIVE_GAIN`). Everything else about the rig works the same approached from either side. The ocean waves, ship motor, boost splashes and surface rain are quieter there (see Scenery pull-outs).

Trash on the floor gives off three wavy murky-green stink lines (`drawStink` in `src/art/items.ts`), so it reads as something to pick up without looking like treasure.

Clearing a zone's trash earns a free gift in its shops (`TRASH_GIFTS` in `src/data/upgrades.ts`: three oxygen candles and the ship radio). Taking the last of the four also deposits `CLEANUP_BONUS` ($2,500), in whatever order they are taken; that gift card says so (`lastGift` in `src/game/game.ts`).

Each shop's owner is set by `keeper` on the island in `src/data/zones.ts`, and is the same on every visit; every shop has its own. Five are drawn: the ukulele player (`shopkeeper.svg`, the default: Coral Cove), `curls` (Gull Rock), `violet` with a conch (Pearl Atoll), `aloha` in a Hawaiian shirt (Driftwood Dock) and `mustache` in a leaf shirt (Trench Pier). Three more are color swaps of those pictures (`src/art/keeperVariants.ts`, no SVG of their own, so art fixes carry over; a color added to a base SVG may need a swap too): `redcurls` (auburn, Lantern Isle), `blonde` (Last Light Atoll) and `blueshirt` (black hair, Palm Atoll). The five drawings are SVGs in `src/assets/svgs/` (the others are `keeper-*.svg`), traced from flat-art references in each picture's own pixels. Each `viewBox` is 0.625 wide to tall with the feet 97% of the way down, so they share a floor line; `mustache` is framed with more headroom to stand shorter, and its `short` class lowers the speech bubble to match.

Shop owners are five characters, each voiced and named, with the color swaps being the same person at a second shop: man 1 Uncle Lele (the ukulele player), man 2 Dex (Hawaiian shirt and its blue-shirt swap), man 3 Walt (mustache), woman 1 Carly (curls and its auburn swap) and woman 2 Pearl (conch and its blonde swap); `KEEPER_VOICE` and `KEEPER_VOICES` in `src/game/audio.ts` list them and their lines. Each says a greeting 1 s after the door sound (the ukulele player then strums 0.5 s after it ends) a thank-you on each upgrade bought (`buy`, over any greeting still going) and a goodbye on leaving. Where an owner has several lines for a moment they take turns, and a moment with none stays silent. A shop already entered in this save (`save.shopsVisited`) also adds the owner's `back` line ("welcome back", so far woman 2's `greet-return`) to the greetings in turn. Leaving early cuts the greeting off. Files are `sound-shop-<man|woman>-<n>-greet|bye-<n>.m4a` and `-greet-return`.

In any shop, music, ocean, gulls and other background sound drop to a quarter (`SHOP_DUCK` in `src/game/audio.ts`). Files named `sound-shop-*` stay at full level, as do the purchase chime and button sounds (`SHOP_KEPT`), so name new shop sounds that way.

Air gear is set by `gear` on the island in `src/data/zones.ts`, and the dive weights by `weights`. While the electrolysis unit is running underwater, it vents one bubble every 2 to 3 s for as long as it runs (`emitVentBubble` in `src/game/game.ts`), apart from the propeller bubbles, which fade out.

## Night sky

Drawn by `src/render/nightSky.ts`: fine star dust, small four-point diamonds, a few stars with glare rays and a faint milky way (star shapes and the milky way are painted once and reused). A rare shooting star (`SHOOT_EVERY`, `SHOOT_CHANCE`) and a distant airplane with blinking lights (`PLANE_*`, none over Frozen Expanse) cross it. The moon moves one phase per night through eight phases (`moonPhase` in `src/render/daylight.ts`, from `save.days`, so it is the same in every zone); the first night is a waxing crescent, and the moonlight rays underwater are fainter on thinner moons. Looks only. The airless Crimson Sea gets just a few diamonds. The Moon row in the test panel jumps to midnight of another phase.

## Choppy sea

`chop` on a zone (`src/data/zones.ts`) builds the waves from calm at `from` to choppy at `full` and keeps them so eastward: so far only Abyssal Plains (x 25,000 to 34,000). `swellY` in `src/util.ts` is the extra swell, included in `waveY`, so the sub, buoys, foam and rain follow it; the ship floats on it with weight of its own (`floatShip` in `src/game/game.ts`, `SHIP_*` constants): it leaves the water off crests when sailing fast, hangs briefly at the top (`SHIP_HANG`), digs in and splashes on landing, and its nose eases down while it falls and up while it rises (`shipDip`), whatever the slope under it. Crests get whitecaps (`drawWhitecaps`). It is looks only: sailing, battery and sounds are unchanged.

## Open ocean sky

`clearSky` on a zone (`src/data/zones.ts`) thins the clouds between its two x positions and keeps them lighter eastward, leaving about 60% of them (`CLEAR_SKY_CLOUDS` in `src/render/scene.ts`), rig zone included. So far only Abyssal Plains (x 21,000 to 24,000, just before the choppy sea). Rain brings the full cloud cover back.

## Scenery pull-outs

The docked camera pulls back for the ice shelf (`polar.shipZoom`) and the oil rig (`rig.zoom`). Both go through `pullOut` in `src/game/game.ts`; add any new one there. The ocean waves, ship motor, boost splashes and surface rain get quieter in step with how far it pulls out (`distanceGain` in `src/game/audio.ts`): full at normal zoom, 50% at the rig's 0.31, about 64% at the ice shelf's 0.5. Boost zoom and dive zoom don't count. The sub at the surface near the rig also gets the rig's 50%.

## Hadal Titanium plating and tank

The fifth plating level (indigo with gold bands, safe to 11,050 m, enough for the Hadal slot) has no shop slot and is not yet obtainable in-game: only the test panel's Plating row gives it (the All upgrades row stops below it). It is marked `found` and `testOnly` in `src/data/upgrades.ts`; `topLevel` there is the highest level a player can get, which Fully Loaded, the upgrade counts and the max-everything skins go by. The Hadal Tank (same colors, 960 s of air) is the matching fifth oxygen level, marked the same way; with both, the ship is painted to match. Drop `testOnly` once they have a way to be earned.

## Fusion Core battery

The fifth battery level is not sold: Battery has 3 shop slots (Gull Rock, Pearl Atoll, Palm Atoll) for levels 1 to 3. Shops never mention Fusion Core (no card text and no pip for it until it is owned): once level 3 is owned, the Battery card stays, marked sold out. Fusion Core (level 4, `found` in `src/data/upgrades.ts`) is given by docking on the research vessel in Frozen Expanse. The vessel (`polar.vessel` in `src/data/zones.ts`, `drawVessel` in `src/art/vessel.ts`) is moored east of the ice shelf's far wall, so the player has to dive under the shelf to reach it. Floating up to its crane runs a short hook-and-hoist stop (`checkVessel` and `tickVessel` in `src/game/game.ts`) that recharges the sub and sets `save.upgrades.battery` to 4 whatever the player owned before; later stops only recharge. The sub never enters docked mode there, and the player's own ship stays west of the shelf.

The vessel starts frozen in: `VESSEL_ICE` (`src/data/zones.ts`) are chunks around its hull that the claw breaks loose (`updateClaw`, `freeIce`); freed ones are in `save.vesselIce`, and with all of them gone the vessel thanks the player and the hook-and-hoist docking works, with a "NEW BATTERY UNLOCKED" card on the first one. Before that the vessel calls "Help, we're stuck!" every 3.5 s while on screen. While the ship sails across the zone (`tickDistress`) it remarks on the ice, then once near the shelf gets a distress call from the right edge of the screen with radio static, answered by the player, every 16 s while docked until the vessel is freed. Bubbles from other speakers use `from` on `Game.speech`. After the rescue there are no calls; the vessel just greets the sub ("Ahoy there!") on each approach and stays as a recharge stop.

## Shells

`shell` is the small scalloped Common Limpet Shell ($12), which grows back like seaweed. `conch` is the Conch Shell ($20), drawn in `src/art/conch.ts` after a flat-art reference at about the simple shell's size: rarer, in the same 0 to 220 m band, and it grows back like the simple shell. Gold Coins are $45. Every sparkling item has the same size of glint (`SPARKLE_SIZE` in `src/render/scene.ts`), whatever scale the item is drawn at. The `shell` id was the old "Conch Shell", kept so saves carry over.

## Barrels

Rusted steel barrels are scenery only, scattered around a wreck by `barrels` on its entry in `src/data/zones.ts`: 5 around the freighter in Kelp Canyons and 6 around the Titanic in Abyssal Plains.

## Ship graveyard

Abyssal Plains has a ship graveyard on its first flat, about 1500 m down at x 7050 to 10900: a galleon at each end, two sloops between them and 16 scattered planks in the gaps (`wrecks` and `debris` in `src/data/zones.ts`, wrecks after the Titanic so older saves keep their slots). The floor there is flattened (`yard` in `ABYSSAL_FLOOR`) so the wrecks sit level. Each galleon has a Treasure Chest and 2 barrels.

Trench Pocket (about 3000 m down, x 10450 to 13850) has an upper branch that climbs from x 12750, continues up and west as a thick tunnel and drops into a small thin loop round a pillar near x 11100 to 11600; a thin tunnel runs back east below it to rejoin the branch. Its west branch carries on from the gem room as a thick tunnel into a long cavern of five overlapping rooms (x 7750 to 10570, rooms 40 to 48 m across), with a low thin arch in its ceiling, a thin loop under its east end, a thin loop at its west end and a loot room beyond that (x 7300); `x0` is 7000 to cover it. Rooms with `formations` ([hanging, standing]) get a few stalactites and stalagmites (`buildFormations`, `Formation` in `src/game/world.ts`, drawn dimmed inside the cave clip in `renderScene` by `drawFormation` in `src/art/scenery.ts`, lumpy and blunt like the vent spires, and only placed where the wall under them is flat, so no bare base shows at a corner): backdrop only, with no collision, so treasure is never blocked. Its down branch continues from the pearl room as a thick tunnel that curves east, then turns back west in a thin loop that rejoins it at x 12350 (it no longer has any link to the main tunnel's east end), with a second thin loop hanging below it and a loot room at its bottom (x 12400, about 3690 m). Cave loot slots count on through every cave in the zone, so loot added to Trench Pocket after Graveyard Loop existed is marked `late` (`CavePassage` in `src/data/zones.ts`) and numbered after everything else, leaving the other slots in saves where they were. Use `late` for any new loot in an older cave.

Graveyard Loop (`caves` in the same file, after Trench Pocket so its loot slots stay put) is a looping cave under the western mountain: an east mouth in the cliff at 1200 m (x 5330), a tunnel west to a west mouth on the shelf near 1150 m (x 450), a lower tunnel curving down and back east at about 1700 m that climbs to a mouth on the flat at x 6350, and a ring room with a pillar (x 3350) joining the two levels, with four side rooms holding loot: a curving nook up and to the left off the upper tunnel (x 4300 to 3880), a small loop round a rock pillar below it (x 1400 to 1850) that a thin tunnel joins to the ring room's shaft (a thin tunnel is a listed radius of 95 px, the thick ones 190), and two pockets off the lower tunnel (x 950 and 2750) joined at their rooms by a thin arching tunnel, and a thin tunnel running west and a little south from the ring room to a small loot pocket (x 2150). It is `fixed`, so it never shifts.

## Portal stone

The ruby that opens the way to Crimson Sea lies at the bottom of the Hadal slot (`portalStone` in `src/data/zones.ts`), taken with the claw or by bumping it. It only appears with every achievement: the four trash cleanups, Fully Loaded (which includes Fusion Core), Marine Biologist and Just Keep Swimming (`allAchievementsEarned` in `src/game/save.ts`).

## Starfish

Starfish lie in every zone but the Catalog: on gentle open floor (`starfish` on a zone, laid by `layStarfish` in `src/game/world.ts` with a seed of its own so other scenery doesn't move, and in `beds`, which gives the Hadal slot some) and on cave floors (`starfish` on a cave, beside `stones`). Slopes over `STARFISH_SLOPE` are skipped and each tilts to the floor. Counts are scaled by `SCENERY_DENSITY` like rocks.

## Rare loot

Diamonds lie on the sea floor of Midnight Trench, Abyssal Plains and Frozen Expanse, two in each (`floorLoot` in `src/data/zones.ts`). Midnight Trench and Abyssal Plains also have one diamond in a cave chamber (`kinds` on the passage). Sea Sapphires (`gem`) are never rolled in Sunny Shallows (`where` in `src/data/items.ts`).

Only 60% of the gold coins rolled for the floor and caves are laid (`COIN_KEEP` in `src/game/world.ts`); the other spots stay empty so pricier treasure doesn't take their place. Wreck coins, coins beside chests and passages listing `kinds` are unaffected.

Gold coins never lie alone in a cave below 1,200 m (`COIN_CAVE_LIMIT` in `src/game/world.ts`): a fixed `coin` or random roll in a passage that deep becomes another treasure. Coins on the open sea floor at any depth and coins beside a chest are unaffected.

The crack between Abyssal Plains' two western peaks is a bumpy flat about 65 m wide at about 550 m (`valley` in `ABYSSAL_FLOOR`), not a sharp V, and `valleyLoot` gives it a 70% chance each game of a Sea Sapphire or Giant Pearl Clam on the floor there (`placeValleyLoot`, slot `VALLEY_SLOT`).

Midnight Trench and Abyssal Plains also have `caveIdol`: each game, each zone has a 50% chance (`CAVE_IDOL_CHANCE` in `src/game/world.ts`) of a Sunken Idol in one of its cave chambers.

## Floor climbing

Driving along the bottom, the sub keeps full speed on rises up to 15°, slows steadily to half speed from there to 30°, and stops at anything steeper (`climbPace` and `MAX_SLOPE` in `src/game/world.ts`, judged over `CLIMB_PROBE` px so small bumps don't count). Same on open floor (`World.floorPace`) and over and inside caves (`caveClimb` in `src/game/game.ts`).

## Plants and light

Kelp, giant kelp, seagrass and coral are never laid on floor deeper than 250 m (`PLANT_DEPTH` in `src/game/world.ts`), whatever placed them (scatter, meadows, forests or beds), since there is no sunlight below it.

## Mountain guard

`shy` on a zone (`src/data/zones.ts`) keeps listed kinds from spawning or swimming west of `from`: Abyssal Plains keeps whales (sperm, white, blue), orcas (calves too), whale sharks and giant, colossal and bigfin squid east of x 7700, 200 m clear of the western mountains (`MOUNTAIN_CLEAR`).

`shy` can also set `to`, an east limit: Frozen Expanse keeps whales, orcas and squid west of x 30000, where the floor has climbed too shallow for them.

## Frozen Expanse shore

The zone is 38000 px wide (`FROZEN_KEYS` in `src/data/zones.ts`): about 3200 m deep at the west end, 1300 m under the ice shelf, then a steep climb to a 15 m shallows. `land` on the zone makes the floor rise out of the water from x 36200 to the east edge (`World.floorAt`), the ship stops 200 px past `from` (`World.shipEast`), and penguin families stand on the snow (`drawLandPenguins` in `src/art/polar.ts`). The sub can go up to the shoreline (`World.subEast`, where the sub's propeller leaves the water; loot, scenery and animals are laid no closer than `SHORE_LOOT_GAP` to it) and is pushed back like a spring past it (`SHORE_SLIDE` in `src/game/game.ts`), so it can't climb onto the land. Seaweed, limpet, conch shells and pearl clams (both sizes) are never laid in this zone (`where` in `src/data/items.ts`, which the catalog text follows).

## Turning

A swimming animal can't flip the way it faces more than once every 2 seconds (`TURN_COOLDOWN` in `src/game/creatures.ts`), and doesn't drift backwards while it waits. Lunges and dead animals are exempt. One that hits a steep wall reverses its heading as well as its facing, so it swims away.

## Sharks

Great whites and hammerheads are drawn at `SHARK_SCALE`; the hammerhead skin has its own `SKIN_SHARK_SCALE` so resizing the creatures never changes it. Hammerhead creatures come in three sizes (`HAMMERHEAD_SIZES`, the middle one the usual size), picked by thirds of the tint like the great whites' (`hammerheadSize`), and their hit radius follows (`creatureRadius`). The same third picks a subtle shade (`HAMMERHEAD_LOOKS` in `src/art/creatures.ts`: lighter, the usual grey, darker), so the smallest is the palest; the skin always wears the middle one. The size third also sets the pace (`sharkPace`): the smallest swims at full speed, the middle 10% slower, the biggest 20% slower, for great whites too, both cruising and chasing, and their tail beat slows by the same amount (the skin is compensated so it keeps the original beat).

## Spotting remarks

The sub only remarks on first sighting (`SPOT_NOTES` in `src/game/game.ts`) for dangerous animals; harmless ones (reef fish, crabs, narwhal, blue whale, whale shark, bigfin squid) get none.

## Reef fish

`bluetang` and `clownfish` are harmless schooling fish in zones 1 to 5 (hidden everywhere until Dory and Marlin are spotted), each traced from a flat-art reference (`blueTang` and `clownfish` in `src/art/creatures.ts`, drawn in the picture's own pixels). Unlike the small fish, a school stays together: each fish holds an offset from a point that patrols back and forth (`school` on `Creature`, kinds listed in `isReefFish`).

## Humpback whale

`humpback` is a harmless baleen whale in Midnight Trench (3), Abyssal Plains and Frozen Expanse (2 each, 25 to 300 m, listed last so other spawns keep their places), drawn behind the sea floor like the blue whale (`BACKGROUND_KINDS`). It is traced from a flat-art reference (`humpback` in `src/art/creatures.ts`, shapes in `src/art/humpbackShapes.ts`, in the picture's own pixels, mirrored by the caller) at `HUMPBACK_SCALE`, about 690 px long, with a muted darker blue than the reference, a smaller eye, and shaded like the blue whale: darker back, a lighter flank sheen, a pale pleated throat and belly. The rear half bends up and down (`HUMP_BEND`, `HUMP_SWING`) so the flukes beat as a mammal's do, and the two flippers sway a little.

Blue whales and humpbacks each have a calf (`bluecalf` at 0.4 and `humpbackcalf` at 0.5 of the adult's size, same drawing), one in every zone the adult lives in (Frozen Expanse's humpback pair has one too), laid last in the list so other spawns keep their places. Like the orca calf, each follows the nearest adult of its kind, is left out of the creature catalog (`UNLISTED`), is harmless and stands under the adult in the Catalog zone. Humpbacks live in zones 4 to 6 and blue whales in zones 5 and 6 only. The blue whale is the mottled V3 drawing traced from a reference (`src/art/blueWhaleShapes.ts`).

## Penguins

Emperor penguins (`src/art/penguin.ts`, drawn in code from flat-art references). `penguin` is a harmless swimming adult (`drawPenguinSwim`: the standing adult laid flat with its head tipped up and flippers held out, darting at 170 px/s) in Frozen Expanse, two groups of 2 to 3 near the giant iceberg (`range`), and a bestiary entry. Standing adults and chicks (`drawPenguinStand`, `colony`, `drawColony`) are scenery, not creatures: families on the giant iceberg's flat top (`drawBergPenguins`, riding its bob), along the ice shelf's top (`drawShelfPenguins`, `shelfTopAt`) and on a small floe in the Catalog zone (`drawPenguinPerch`, `CATALOG.perches`), after the narwhal and before the leviathan. Standing penguins tilt to the slope and now and then bow their heads. No swimming chick yet.

## Leopard seal

`leopardseal` is a harmless swimming seal in Frozen Expanse, a pair near the penguins (`range` on the spawn, listed last so other spawns keep their places). It is drawn in code (`src/art/leopardSeal.ts`, 1000 units long at `LEOPARD_SEAL_SCALE`) after a flat-art reference, but straightened for swimming: the mouth hangs open with teeth, and the body sways in a wave that runs from the head to the tail while the fore-flipper paddles and the tail fan sweeps. The reference's curved body is kept for a future seal resting on the ice shelf or a floe.

## Whales surfacing

Sperm, white, blue and humpback whales, orcas and narwhals (calves follow their mother) come up to breathe on their own schedule: the first within 1 to 6 minutes of a zone loading, then every 3 to 6 minutes (`src/game/surfacing.ts`, `surfaceCourse`, called from `moveCreature` in `src/game/creatures.ts`), wherever they are in the zone, seen or not. It climbs at 125% of its cruise speed along an arc (`arcPitch`): as steep as 70° from deep water (a sperm whale from 900 m climbs nearly straight up), curving flat as it nears the surface (`Creature.surf`, drawn with `pitchOf` in `src/data/creatures.ts`, which lifts the usual tilt limit). It holds at the surface for about 5 s at 75% speed with two blows (a spout of spray and `AudioManager.blow`, a synthesized placeholder until a recording exists), then curves back down at normal speed to its cruising depth. Hunting orcas, chasing or dead animals, whales mid-dive, the Catalog zone and surfacing spots under ice wait or skip. The direction is picked to surface well clear of the ship (`SHIP_CLEAR`), and any ship still in the way is eased aside (`clearShip`), but only once some part of the body has actually broken the surface (`atSurface`, judged from points along the body). Each such part makes a splash, scaled to the whale's size, every time it goes in or out of the water (`splashPieces`, with a per-part cooldown so waves don't make it flicker). Whales keep their normal collisions and damage. The blow comes from the blowhole: for sperm and white whales the one drawn in `whale` (`blowhole` in `surfacing.ts`), for orcas just behind the eye (47% of the way along, ahead of the dorsal fin), for the others about a third of the way along. Sperm whales settle in the midnight zone three times in four and the twilight zone otherwise (`SPERM_MIDNIGHT`, `SPERM_TWILIGHT`), choosing again after each surfacing, so they are only in the sunlit zone while coming up to breathe. The spray and splashes are made in `Game.updateWhaleFx` from `World.surfFx`.

## Narwhal

`narwhal` is a harmless whale found only in Frozen Expanse: a single pair near the surface east of the ice shelf and the research vessel (`range` on the spawn keeps them there), so sighting them doesn't compete with the rescue calls. It is traced from a flat-art reference (`narwhal` in `src/art/creatures.ts`). As a mammal its flukes beat up and down.

## Deep giants

Giant squid live in zones 4 to 6 (1000 to 1450 m in zones 5 and 6), and colossal squid and sperm whales in zones 5 and 6.

## Viperfish

`viperfish` is a dangerous deep fish in Midnight Trench and Abyssal Plains. It migrates with the time of day (`VIPER_NIGHT` 200 to 600 m after dark, `VIPER_DAY` 500 to 2500 m by day, each fish keeping its own depth in the band, drifting there at 25 px/s; `World.night`), so spawns cover 200 to 2600 m and the floor limits Midnight Trench. It is drawn after two flat-art references (`viperfish` in `src/art/creatures.ts`): a long wavy body, needle fangs, a lure ray swept back from the dorsal fin and glowing belly dots, in three sizes and two shades (slate teal and deep blue), both with solid white eyes. It cruises slowly and has a faint glow of its own. When the sub is within 420 px it drifts slowly toward it (72 px/s, following open routes in caves), for as long as the sub stays that near, and a hit kills it like an anglerfish: it flips belly-up, its glow dims and it fades. The sub warns "A viperfish! Those fangs are coming for us." on spotting one.

## Stingray

`stingray` is traced from a flat-art reference (`stingray` in `src/art/creatures.ts`), seen from above: a brown diamond disc with lighter wing margins, two creases, small pelvic fins and a long tapered tail, in three browns (the reference's, a sandier and a darker one). Its wing tips beat and its tail sways.

## Crabs

`crab` is a harmless sea floor walker in every zone but the Crimson Sea, from the shallows down to the bottom of the midnight zone (3999 m), traced from a flat-art reference (`src/art/crab.ts`, left side mirrored). `walkCrab` and `standCrab` in `src/game/creatures.ts` move it: it strolls and pauses, tilts to the slope, bends each leg to the ground under that foot, raises and snaps its claws when the sub is near and scuttles away when it is close. Out on the sea floor it stays off steep ground and cave mouths (`World.crabGround`); the ones in caves are described under Clinging crabs. There are three sizes (`CRAB_SCALES`), drawn about 40% into the floor (`ground` in `WALKERS`) so the lower legs look like they are crawling. Walking animals go in `WALKER_KINDS` in `src/data/catalog.ts`: their catalog columns come first, over a raised floor, with one walking on it. `spidercrab` (`src/art/spiderCrab.ts`, both sides traced separately) is a much bigger, slower walker in three sizes (`SPIDER_CRAB_SCALES`) in Midnight Trench and Abyssal Plains (there only on the western mountain, a random 0 to 3 each game via `upTo`), 60 to 600 m down; its pincer arms lift and clack near the sub, and its long legs stretch and shear to reach the floor, drawn well into it (`ground` in `WALKERS`). How each walker stands and moves is in `WALKERS` in `src/data/creatures.ts`.

## Clinging crabs

Every difficulty (`src/game/clingers.ts`). A crab or spider crab the sub touches climbs on, crawls about the hull for 5 to 10 s in Classic and 3 s in Casual and Kid, then sinks to the floor with a puff of grit and can't grab again for 2.5 s. Each crab takes 10% of the sub's speed and each spider crab 20% (`DRAG`), never leaving less than 30% (`MIN_PACE`). Docking or a wreck shakes them off. A falling crab can be caught again by running into it, once it has first dropped clear of the hull. The claw can also pinch one (on the ground, in a cave or falling); it rides in the jaws while the arm comes in, then climbs aboard like any other. Riders are taken out of `world.creatures` until they land. Crabs on the hull block the sub's lights: the pixels under them are saved before the darkness layer, then put back after the glows, shaded by the lit spotlight's glow around the hull but not its beams or window glows (`src/render/frontLayer.ts`). Crabs in the claw or fallen clear are lit like anything else. One landing on open, walkable sea floor strolls there again; one landing on cave rock or ground too steep to walk clings to it and crawls.

Crabs also live in the caves, in every difficulty (`caveCrabs` in `src/data/zones.ts`), crawling over floors, walls and ceilings (`src/game/crawl.ts`, `Creature.crawl`). Those in a hidden cave are not drawn or marked by sonar until the cave shows, and ones far from the sub hold still.

Kelp Canyons, Midnight Trench and Abyssal Plains each have a dense patch of crabs (`crabPocket` in `src/data/zones.ts`), present in every difficulty, whose crabs stay within it. Abyssal Plains' patch (x 17500) also has 5 whale rib cages lying among the crabs (`ribs` on `crabPocket`, floor only); the shark jaw bone has been removed.

## Color shades

Crabs and spider crabs come in three sizes with one color each (orange, brown, then the reference's red on the largest), picked by the same third of the tint, like the anglerfish. Blue tang and clownfish come in three shades (`SHADE_COUNT`), picked by `shadeOf` in `src/data/creatures.ts` apart from size; a school wears one shade, and the catalog gives each shade its own row.

## Blue tang and clownfish Easter egg

Midnight Trench (`fishFriends` in `src/data/zones.ts`) has one blue tang and one clownfish (Dory and Marlin), in their reference colors, who swim together from one end of the zone to the other and back, about twice as fast as the schools, 20 to 70 m down. The tang leads and darts from the sub; the clownfish follows it. The hammerhead skin can't eat them. The sub says "Wait, is that those two? Just keep swimming!" the first time it gets near. Spotting them earns the Just Keep Swimming achievement (`'friends'` in `save.achievements`), which unlocks the Blue Sub skin; until then the blue tang and clownfish schools are removed from every zone (`enterZone`), and then appear from the next zone entered, with no announcement of that.

## Catalog zone

The last zone, Catalog, is a test zone reached with the zone stepper in the test panel (hidden from the route map). It is always daytime with no creature movement, the dive camera is zoomed out (`baseZoom` 0.7) and the docked one a little (`dockZoom` 0.75). The eight shop owners stand on a deck above the water where the ship arrives, each tagged with their shops and zone numbers (`src/art/keepers.ts`, which also gives the shop screen its SVG). The ten island palms stand in a row on their own deck after the stage (`palms` in `src/data/catalog.ts`), each with a name tag. Column headings sit just above the animals, a column with a tall one raising its own heading. Next to the ship it lays out every plant, rock, bone, item and wreck on a shallow floor, then every animal in open water, each with a name tag. The layout is in `src/data/catalog.ts`; new creatures, items and scenery kinds should be added there so they show up.

## Creature catalog

The Catalog section of the pause menu holds the Upgrades list and a Creatures list. `BESTIARY` in `src/data/bestiary.ts` is every animal that spawns in a zone's `creatures` (the leviathan, the white whale and the orca calf are left out: the white whale is a lone Easter egg in Abyssal Plains), in order of first appearance, so new spawns are tracked automatically. `save.seen` records them. In `renderScene` (`src/render/scene.ts`) an animal counts as seen once it is on screen and either in water still bright from the sun or inside the sub's own lights (the spotlight, not the sonar); `noteSeen` in `src/game/game.ts` toasts and awards Marine Biologist (`'bestiary'` in `save.achievements`) when all are seen. The Catalog test zone never records sightings. Unseen entries show as "?".

## Depth meter labels

Clicking a zone label on the depth meter cycles three modes (`zoneMode` in `src/ui/ui.ts`, saved per device): exact distances, "above / below" only, and exact distances plus dashed lines across the screen (`drawDepthLines` in `src/render/scene.ts`, `Game.depthLines`). White dashes mark each zone's top with its name; gold dots mark familiar heights (`LANDMARKS` in `src/data/depthZones.ts`) as if stood on end in the water. Lines hide with Zen mode and when not diving. The bottom label collapses in the deepest zone, as the top one does in the first.

## Hull creaks

`depthCreaks` in `src/game/audio.ts` plays by meters left above the depth rating (`CREAK_MARKS`). The subtle `sound-depth-1` plays once 100 m above the depth meter's yellow band and once halfway down to it. The sharp `sound-depth-2` plays twice on entering the yellow band (`DEPTH_WARN_RANGE`) and once on crossing into the red. Nothing plays on the way up. The red creak plays again on each new entry after rising 5 m above the red; the others re-arm after rising 20 m above the first mark.

## Sonar levels

What a ping marks (`markSonarContacts` in `src/game/game.ts`): every level marks dangerous animals, treasure and trash, and outlines rock in dark water. Level 2 adds wrecks, bones, the lost sub, dropped dive weights and harmless animals (green dots). Dots come in three sizes by animal (`sonarDot`): medium for orcas, large for sperm, white and blue whales and whale sharks, base for the rest (orca calves and narwhals included). Level 3 draws animals as their shapes.

The ship uses the sonar too, with numbers in `STATS`. From level 1 it calls out valuable treasure below (nothing without sonar) and pings downward while docked (`drawShipPing`, silent; more rings and reach per level). Level 2 adds a depth readout above the mast (`Game.sounding`, under the crane) as a range, `???` past 3,000 m; level 3 shows the range while sailing and the exact meter once the ship has been stopped 3 s (`soundingSettle`), `???` past 6,000 m (only the Hadal slot). Floors under 30 m (`shallowSounding`) read at once: exact at level 3, `≈` to the nearest 5 m at level 2. Boosting hides the readout and the treasure bubble and sends no new pings; one already going finishes. It warns when the floor is below the hull's rating. Clicking it shrinks it to an icon and back (saved per device), Zen mode hides it, and while open it carries the treasure call in place of the speech bubble, which otherwise stacks above it. The mast antenna (no dish or dome, which looked excessive) and keel pod grow with the level (`src/art/shipSonar.ts`, both ship styles).

## Ship switches

While docked, L turns the ship's two spotlights off and on (once a spotlight is owned, and only while they are lit: at night or in Crimson Sea), and O cycles the ship sonar: off (no pings, readout or treasure call), readout as an icon, readout in full; at sonar level 1, which has no readout, just off and on. Off lasts until the next dive (`shipLampOff`, `shipSonarOff` in `src/game/game.ts`); the icon or full choice is remembered. Separate from the sub's own switches, and there is no touch control for turning either off.

## Dive camera zoom

Zones 3 to 5 and Frozen Expanse have a slight `baseZoom` (0.95, 0.92, 0.9, 0.9) that multiplies the rest; the others have none (the Catalog test zone has its own 0.7). Diving is at that zoom until the sonar is on (auto, on, or any mode that has it running), then it eases out to `STATS.sonarZoom` for the sonar level, and switching it off zooms back in. So does a battery too low for a ping, once the last ping has faded; the spotlight zoom does not depend on the battery. The lit spotlight zooms out a little too (`STATS.lampZoom`); it doesn't stack, the wider of the two wins. Inside a headland cave while zoomed out, it comes `STATS.caveZoomPull` of the way back toward 1 (`diveZoomBase` in `src/game/game.ts`). The Abyss cavern, boost and fast-test zooms still override.

## Title screen water

The Submerge title is drawn into a texture and rippled by a small WebGL shader (`src/ui/liquidTitle.ts`, after Blotter.js's LiquidDistortMaterial, no library). `RIPPLE` is the resting strength; `SURGE` and `SETTLE` are the stronger wobble as it first appears. With reduced motion or no WebGL the plain CSS heading shows instead.

The title screens (including the player screens) have no music or seagulls (`setMenu` in `src/game/audio.ts`); the zone themes first start once the player is in a zone.

## Design guidelines

- Caves should feel open, big and majestic, never confined. Follow Echo Caverns in Sunny Shallows (`cave` in `src/data/zones.ts`): tunnels around 190 px in radius as listed (drawn at that size; `TUNNEL_WIDEN` in `src/game/world.ts` scales them, 1.5 before they were trimmed by a third), some side tunnels half that at 95 px, chambers 250 px or more, no tight squeezes.
- The exception is a few thin side tunnels (listed radius around 105 px) kept as deliberate tight squeezes, like the one running west from Echo Caverns.
- Cave bends alternate between diagonal cuts and smooth curves, and walls waver. This is automatic in `buildCave` (`src/game/world.ts`).
- Keep the headland above a cave tall enough that wide tunnels do not break through the sea floor.
- Items are sparse: each zone has about half the items it once did. Most rest on the floor; only bottles float, sometimes.

## Ideas / to-do

Planned, not built yet. Details are open for discussion.

### Submarine skins

Built so far: `SkinId` in `src/data/skins.ts`, `save.skin`, a Skin row in the test panel, and five skins, all in `drawSub` (`src/art/sub.ts`). Skins are cosmetic only and never change what the upgrades do.

- Standard: the original sub.
- Expedition Capsule (`capsule`): a white tube with a half-round stern (the standard hull shape, so bumpers follow `STOCK_HULL` in `src/art/hullOutline.ts`), a metal dome nose with a long viewport, a top fairing and a side thruster. It drops the tower and antenna but keeps the tank and battery pod, and still shows the other upgrades' looks.
- OceanGate (`oceangate`): a plain white rectangle with a swept tail, a brass dome nose and black landing gear. It ignores the upgrades' looks entirely.
- Deepsea Challenger (`challenger`): the tall green research sub from the Mariana Trench dive, drawn from a reference image in `src/art/challenger.ts` (a window onto its batteries, flood lights and a sampling arm on the front side, two stabilizing fins on the back, a camera dome with antenna rods). Cosmetic except for depth: while worn its safe depth is `CHALLENGER_DEPTH_RATING` (11,050 m, from its 16,500 psi hull: the 11,000 m Challenger Deep plus 50 m) instead of the plating's. It lies on its side while hooked to the ship and rights itself slowly once the tether has gone back up after launch (`subPose` in `src/game/game.ts`, 0 lying to 1 upright), then lies down again as soon as the tether drops near the surface on the way back. The sprite is mirrored for the water (utility arm leads) but not on the ship (fins down), so it launches facing opposite the ship, which keeps what's on screen the same, and turns when the player steers. The spotlight sits on its flood lights (`lampFor`) and the crane hooks onto its upward side (`anchorFor`). Its collision is the same as the other skins' and ignores its height. It unlocks with the Fully Loaded achievement (every upgrade maxed and all gear owned, set in `persist` in `src/game/game.ts`), which also counts toward the portal stone's achievements.
- SM-13 (`sm13`): the lost submarine from the Crimson Sea abyss, upright and without its bite marks, shrunk to the sub's size (`src/art/lostSub.ts`). It ignores the upgrades' looks. Unlocks the first time the sub arrives in the Crimson Sea through the portal (`updateTravel` in `src/game/game.ts`); the "unlocked" toast waits until 5 seconds into the next dive.
- Blue Sub (`blue`): a recolor (`RECOLORS` in `src/art/sub.ts`), second in `SKIN_ORDER`, that wears one hull, tank and propeller color whatever plating and tank level is owned, keeping the other upgrades' looks. Blue is blue with black trim and a blue tank, and the cargo tanks on the ship's deck match it.
- Ulysses (`ulysses`): the long dark ribbed submarine from Atlantis, with a swept tail and an orange caged glass dome nose (`src/art/ulysses.ts`). It is drawn four times the usual size (`ULYSSES_SCALE`, with its own hit box in `ULYSSES_REACH`), and while it is worn the dive camera zooms out to at most `ULYSSES_DIVE_ZOOM` (0.5) in every zone. While worn it has every upgrade at max level and all the air gear (candles, scrubbers, electrolysis, dive weights) in effect, through `Game.up` and `Game.gear` (what was actually bought stays in `save.upgrades` and `Game.owned`, which the shop uses, so unequipping goes back to it). Its safe depth is `ULYSSES_DEPTH_RATING` (11,050 m), and creature hits only knock it back and never cost hull or sink it (pressure, suffocation and the Crimson Sea leviathan's swallow still can). It ignores the upgrades' looks and keeps the standard ship. Unlocks on arriving in Abyssal Plains (`ULYSSES_ZONE`) with `save.stats.deaths` at 0 (`updateTravel` in `src/game/game.ts`), so any wreck rules it out until a new game.

Unlocking: the first time the sub implodes from pressure (`wreck('pressure')` in `src/game/game.ts`), OceanGate is added to `save.skins` and the death screen shows an "unlocked" note. Skins are picked in the Skins section of the pause menu (settings), where locked ones show as "Locked". "Show skins shortcut" under General > Interface (off by default, shared by the device) puts a coat hanger button left of the money panel that opens the menu on that section. The Skin row in the test panel bypasses all of this. Once the dev testing tools are removed for the real game, that is the only way to get and change skins. The Expedition Capsule unlocks after the sub is wrecked 3 times in one game (`save.stats.deaths`, `CAPSULE_DEATHS` in `src/data/skins.ts`), for any cause; the count resets on a new game.

### Craftable mechanical arm

- The claw stops being a default part of the sub and becomes an upgrade.
- Crafting needs two kinds of parts: one found out in the ocean, one bought with money from selling hauls.
- Uses: reach treasure that is stuck or hard to reach, and clear moss-covered caves that block the way.
- Moss-covered cave routes would gate parts of the cave systems (see Echo Caverns in Sunny Shallows) until the arm is built.

### Fishing net

- A net the sub can deploy to catch fish, which can then be sold.
- Drawbacks: while the net is out, bumping into anything (sea floor, walls, not just creatures) breaks it. It also drags below the sub.
- Keeps the net a deliberate, risky choice rather than something left out all the time.
