# Stowbtsy in 3D

![The town from above](public/cover.jpg)

The whole town of Stowbtsy (Стоўбцы, Belarus) in the browser, to explore on foot, by bicycle or motorcycle, by car or by tractor, alone or together.

**Open it: https://alexgolikov.space/stowbtsy/**

Pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

The page is Vite, TypeScript and three.js; a small server carries the shared town. Without the server the page works alone. The way it plays is inspired by bikenyc.netlify.app; no code or assets come from there.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:5188
pnpm town       # the shared town for `pnpm dev`, port 5190 (needs one `pnpm build` first)
pnpm build      # typecheck and build into dist/
node --test tools/*.test.ts  # vehicle handling, crossings, paving, signs and bridge approaches
pnpm preview    # the built site, http://localhost:5189
```

Add `?low` to the address for the lightest picture.

## Where the town comes from

| What | Source | Licence |
| --- | --- | --- |
| Streets, buildings, water, woods, names | OpenStreetMap, through Overpass | ODbL, must be credited on screen |
| Heights of the land | [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) with trees and houses taken off by `tools/terrain.py` | free with credit: © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA |
| Corrections to the heights | [GEDTM30](https://zenodo.org/records/18887460), a model of the bare ground, and laser heights of [ICESat-2](https://nsidc.org/data/atl03) through [OpenAltimetry](https://openaltimetry.earthdatacloud.nasa.gov/) | CC BY 4.0 (OpenGeoHub); NASA data, free to use |
| Where trees stand and how tall they are | [Canopy height map v2, Meta and WRI](https://registry.opendata.aws/dataforgood-fb-forestsv2/) | CC BY 4.0 |
| Where the stand of the stadium is | [Microsoft building footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) | ODbL |
| Surface textures, sky | Poly Haven | CC0 |
| Weather | [Open-Meteo](https://open-meteo.com/) | CC BY 4.0 |
| Photographs in the windows | [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Sto%C5%ADbcy), loaded from there, author and licence under each | CC BY-SA 2.0 to 4.0 |
| Flags | [flag-icons](https://github.com/lipis/flag-icons) | MIT |

No map data, picture or texture here comes from Google or Yandex. Publicly shown street photographs, those on Yandex Maps among them, are only looked at, to see what a house is like: its storeys, walls, roof and colours. Where a house stands and its outline come from OpenStreetMap.

The sightseeing walk on the start screen shows the town by itself in about seven minutes: sixteen stops seen through the eyes of somebody on foot, a short walk at each, and straight on to the next. Space pauses it, the arrow keys go to the stop before or after, and a movement key lets you walk about in between.

Six tours lead from sight to sight, two each on foot, by bicycle or motorcycle, and by car: press L. Your progress stays in your own browser and can be reset there.

The car radio plays stations of Minsk from their own servers (`src/stations.ts`), and shows the song where the station tells it, with a link to a search for its lyrics; it was not confirmed which of them the town receives over the air.

Real: positions and outlines of streets, buildings, rails and water, street names, the lie of the land, most trees outside closed woods, the places on the map.
Landmarks, schools, public buildings and the main street are modelled one by one from photographs, Tsentralnaya and Ivyanetskaya also from a drive filmed in 2020. School No. 4 and its stadium are not on OpenStreetMap yet, so their spot in the grounds is a guess, and so is the exact place of some street furniture. Storeys of the flats are counted in photographs or judged by their shadows.
Private houses along some streets have their storeys, walls, roofs, front fences and trees after photographs taken from the road; where a fence or a tree stands is worked out from the map; [STREETS.md](STREETS.md) says which are done.
Filled in: most other wall colours, windows, roofs, fences, parked cars, traffic and people. The painted walls carry our own simple pictures, not the real murals.

## Rebuild the town

`public/world` and `public/tex` are committed, so this is only needed for fresh map data.

1. Save four Overpass answers in `data/osm`, box `B=(53.440,26.680,53.530,26.830)`, each with `out body geom` (nodes: `out body`):
   `b.json` buildings; `r.json` highway, railway, barrier, power; `l.json` landuse, natural, leisure, waterway, amenity, man_made, place, bridge; `n.json` every node with a tag.
2. `python3 -m venv .venv && .venv/bin/pip install numpy scipy pillow shapely mapbox_earcut rasterio pyproj`
3. `.venv/bin/python tools/fetch.py`, then `tools/terrain.py`, `tools/build_assets.py` and `tools/build_world.py`, then `node tools/yards.ts` for the fences and trees of the front yards and `node tools/pavements.ts` for the net of pavements that people walk on.

## Alone or together

- **Alone**: any season, hour and weather, or the real ones (key T). This is also what happens when no server answers, so `dist/` can be put on any static host.
- **Together**: names over heads, messages heard within 40 m (Enter), cars anyone can take, one real weather for all. The cover says how many are in town.

- **Pull-ups**: three bars beside the pitch of School No. 2. F to hang, W or Space to pull up; the arms tire, and the best number stays in the browser. The others in town see it.
- **Races** (key K): three circuits, 2.3 km × 3, 5.5 km × 2 and 10.4 km, and three sprints, 3, 4.5 and 6.2 km, along the real streets; the sprints can be driven either way. The track is closed, or has light or heavy traffic: the cars go by the clock of the race, so friends meet the same ones at the same spot. Every direction and every level of traffic has its own best runs. Alone, against one, two or three rivals of the town, or with up to three friends in the same car: one calls, the others press Join (Y). A race runs apart from the town: those riding around neither see nor hear it. Unseen walls keep the car on the track; they can be switched off. The ten best runs of every car stay in the browser and open under each track. Alone you race against them: a table on the left shows your place among your own runs at every moment, and a sector faster than ever turns violet.
- **I** hides the minimap, labels and hints. Press it again to bring them back. On a computer the right mouse button temporarily shows the controls. The pause menu offers the same setting. Touch controls and race directions stay available.
- **Easy handling** is on from the start: the cars grip more, answer the wheel at once, brake harder, forgive snow and grass, and turn along a wall by themselves. The menu switches to the realistic one. Friends in one race all drive the easy way; the autopilot always drives the real car.
- **Views** (Q): from the seat with the wheel in sight, from inside without the wheel and the hands, over the bonnet, from the bumper, from behind and from afar; on foot and on two wheels two views. The car remembers the last one. Hold **E** to look behind (on a gamepad press the left stick, in a car).
- **On foot, bicycle, car**: 3, 4 and 5; **F** gets in and out.
- **Key hints** stand on the right of the screen and change with the way you move; **H** or the cross hides them for good.
- **Start screen**: the pause menu leads back to it, to change looks, vehicle or company. The next start goes on from the same place.
- **Road grip** changes with the weather and the ground. Braking hard leaves less grip for turning. The hand brake lets the rear slide, and the tyres leave marks on the road. On snow, look back for footprints and tyre tracks.
- **The next visit** begins where the last one ended; the place is kept in your own browser.
- **Z** turns the camera straight ahead (on a gamepad: press the right stick). The camera stays where the mouse left it; a small button at the bottom reminds of the key and works by a click or a tap. **Space** is the hand brake at the wheel and a jump on foot.
- **Drift** in the Bimmer, whose rear wheels are driven: turn the wheel and tap the hand brake at more than 20 km/h, then keep the throttle on. The wheel sets the angle, the other way swings the car over, letting go of the throttle ends it. Without the easy handling the throttle alone sends it sideways in a tight bend. The Lambo keeps its line, and its hand brake grips all four wheels.
- **Pictures**: P or the camera button takes the street without the buttons over it. All pictures are in the menu and at the finish of a race, to look at, download and delete. They are kept in the browser (IndexedDB, at most 100) and are sent nowhere.
- **New Year lights**: from 18 December to 14 January Tsentralnaya, Leninskaya and the middle of Sotsialisticheskaya are hung with figures, strings of bulbs and curtains of light, lit from dusk. `?tree=1` shows them and the tree on any day.
- **Radio**: every car has its own. Somebody else's car plays another station, your own keeps yours. **U** shows all stations as buttons (digits choose one while they are open), **1** and **2** go back and forward, **G** switches it on and off. In the street the nearest car is heard, and nobody can switch it off from there.
- **Mouse**: a right click (or Ctrl and a click on a Mac) lets the cursor out to press the buttons on the screen; another one, or a click on the street, takes it back. In a window a right click returns to the street.
- **Drive to a point**: click any place on the map (key M) and choose “Drive here”. The way is drawn on both maps, arrows on the street and a panel at the top lead there, on foot, by bicycle or by car. In the electric car the button is “By autopilot”: the car goes there by itself, and if you take the wheel, O gives it back.
- **Autopilot** (key O, in the electric car): drives round the town by itself, to a point chosen on the map, or along a tour with a pause at every stop. It keeps to its lane and the speed of the street, lets others go first and waits at level crossings. The steering wheel or the brake gives the car back to you.
- **Gamepad**: the left stick and the triggers drive, the menu button opens the menu. In every window A chooses, B or the menu button goes back, the cross or the stick moves. On the map the right stick moves it and the triggers zoom.
- **Steering wheel**: plug it in, press any button on it so that the browser sees it, and set it up in the menu. It was tried only with an imitated wheel so far.

The server keeps everything in memory: no accounts, no database, no log of messages. Traffic and passers-by are each visitor's own. People keep to the pavements and cross at the zebras, where cars give way to them.

Against robots: only pages of the same address may connect, a small sum to solve before entering, limits per address and per person, checked positions,
and Cloudflare Turnstile when both of its keys are set. A visitor silent for two minutes or still for fifteen is let go.

| Variable | Meaning |
| --- | --- |
| `CAP` | how many may be in town at once, 250 |
| `ORIGINS` | other page addresses allowed to connect, with commas, as `https://example.org` |
| `TURNSTILE_SITEKEY`, `TURNSTILE_SECRET` | keys of Cloudflare Turnstile; without both the check is off |
| `PORT`, `TRUST_PROXY` | Node only. `TRUST_PROXY=0` when no proxy stands in front |

## Deploy

**Windows**: `pnpm windows` makes a program and its installer in `src-tauri/target/release/bundle/nsis` (needs Rust and `cargo install tauri-cli`). The town is inside it; the weather, radio and photographs still come from the net, and one walks there alone.

**Any server with Docker**: build the `Dockerfile`: one Node process on port 3000, health at `/healthz`.

**Cloudflare** serves https://alexgolikov.space/stowbtsy/: `pnpm web` builds and deploys (`wrangler.jsonc`; `server/worker.ts` with one Durable Object).
It takes only `/stowbtsy` of the site, so its front page is not touched. The first time on a computer: `npx wrangler login`.
The shared town (a Durable Object) needs the account to have a `workers.dev` name; this one has it. On another account make it once by opening Workers in the dashboard; until then `pnpm web:solo` deploys the page alone.
For Turnstile, make a widget for that address in the Cloudflare dashboard, put its site key into `vars.TURNSTILE_SITEKEY` in `wrangler.jsonc`,
run `npx wrangler secret put TURNSTILE_SECRET` and deploy again. The secret never goes into a file here.

Each address has a shared town of its own: people at one do not see people at the other.

The free plan has a daily limit on requests and on the time the shared town is open; when it is used up, the page goes on alone.

## How many people it carries

A page looks at its own visitor eight times a second but sends only the corners of the way (`src/pack.ts`); between them the others draw a straight line. The server passes movements on to those within 500 m and tells the rest of the town one position every two seconds, for the map.

Measured on 2026-12-26 on a Mac with `node tools/crowd.ts 150`, a made-up crowd of 150, half of them on one square and six in ten moving: 0.7 messages a second from each (4.9 before), 4 kB a second to each (28 before), about 1 % of one core. A page with 77 others within 330 m keeps 60 frames a second.
On Cloudflare one Durable Object takes about 1,000 messages a second, far more than `CAP` lets in.

The free plan counts 20 messages as one request and gives 100,000 requests a day. With 0.7 to 1.5 messages a second from each, that is between 370 and 790 hours of walking in company a day, added up over everybody: 100 people at once for about four to eight hours. Then the shared town closes until midnight UTC. The paid plan gives a million requests a month and sells the next million for $0.15.

## Statistics

The public address counts visits with PostHog, in the same project as the front page of the site: `$pageview`, `town_start` (on foot, bicycle or car, language, together or alone), `town_online` (`online`: how many were in town), `town_here` (every five minutes) and `town_photo`. PostHog adds the country itself.
The peak is the largest `online` of `town_online` by hour or day. No names and no messages are sent. Any other address sends nothing.

## Licence

The code is under the [MIT licence](LICENSE). The town itself (`data/osm`, `public/world`) derives from OpenStreetMap and is under the ODbL; see [LICENSE-DATA.md](LICENSE-DATA.md) for it and for the credits that must stay on the screen.
