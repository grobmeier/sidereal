# Sidereal

[Explore the night sky](https://grobmeier.solutions/sidereal/) · [Download the offline edition](https://github.com/grobmeier/sidereal/releases/latest/download/Sidereal.html) · [Grobmeier Solutions](https://grobmeier.solutions/)

Spin Earth, choose a place and fly down through the clouds. Watch the sky turn until sunrise.
Sidereal draws 11,228 stars and 88 constellations. It calculates the Moon and planet positions for your location and time.

[![Betelgeuse and Orion over Munich in Sidereal](docs/orion.png)](https://grobmeier.solutions/sidereal/)

## Run offline

Save the offline edition and open it in a browser with WebGL 2. It contains the app, images, fonts and catalogues.
It needs no server. Location detection depends on browser permissions. City and coordinate search work offline.

## Explore

1. Drag the globe to rotate it. Scroll or pinch to zoom.
2. Select a point or select the city name to search. You can enter coordinates such as `48.14, 11.58`.
3. Select the date or time to change the evening and time zone. The night starts on the selected date.
4. Select **Explore night sky**. Select **Skip flight** for an immediate transition.
5. Drag the sky to look around. Select a star to highlight its constellation.
6. Select **Find in sky** to locate a star, planet or constellation. The results include directions and altitudes.
7. Select **Play** to watch the remaining night in 30 seconds. Use the slider to change time.
8. Select **Trails** and **Face celestial pole** to see two hours of stellar motion.

The sound control starts Parallax, an original 48-bar score for synthesised piano, strings and glass tones. The sky adds a second string part. The flight adds a six-note phrase. The music follows its own tempo when the sky speeds up. The browser's reduced motion setting skips the flight.

## Build from source

Use Node.js 22.12 or later and npm. Run these commands in the project directory.

```sh
npm ci
npm test
npm run build
npm start
```

The optional preview server binds to [127.0.0.1](http://127.0.0.1:4177). A build replaces the standalone file.
The build reads the prepared assets in `public/assets/`. It requires no catalogue downloads.
[Source and licence information](CREDITS.md) travels with the HTML file.

## Check the sky calculations

Run `npm test` to compare the sky positions with fixed reference values.
To reproduce the values independently, use Python with PyEphem 4.2.1. With [uv](https://docs.astral.sh/uv/), run this command.

```sh
uv run --with ephem==4.2.1 python tools/reference.py
```

The sample covers four stars, Jupiter and the Moon in Munich and Sydney at 21:00 UTC on 20 December 2026.
It includes objects below the horizon. Each altitude and azimuth must agree within 0.02 degrees.
This tolerance applies to the sample. It gives no accuracy guarantee for other dates or places.

## Static website

Run `npm run build:web` in a clean checkout. The command creates `dist/site/index.html` and files with content hashes under `dist/site/assets/`.
The site serves these files from `/sidereal/`. Only the generated site belongs under this public path.
Use the same path for a local web preview of this build.

## How it works

- [astronomy.js](src/astronomy.js) calculates the local horizon, positions of Solar System objects and night intervals.
- [projection.js](src/projection.js) converts screen coordinates to geographic coordinates. It also projects local directions onto the sky view.
- [world.glsl](src/world.glsl) renders Earth, clouds, atmosphere and the sky background. [world.js](src/world.js) supplies the camera and texture data.
- [sky.js](src/sky.js) draws stars, the Moon, planets, constellation lines and trails. The lines refer to the same star vectors as the points.
- [sky.test.js](test/sky.test.js) contains numerical references from PyEphem 4.2.1, calendar checks, projection checks and catalogue checks.

## Interpretation

The simulation assumes an observer at sea level with an open horizon. The star catalogue uses J2000 coordinates.
The rotation includes precession and nutation. The app omits individual stellar proper motion and atmospheric refraction for object positions.
Sunrise and sunset include standard refraction. At polar latitudes, the first available night can consist entirely of twilight.

The app exaggerates the Moon's apparent size and stellar brightness for legibility.
The landscape, weather, street patterns during descent and star field in the orbital view are illustrative.
Cloud cover, local terrain and light pollution can change what an observer sees.
The map can estimate the wrong zone near a boundary. The local time dialog lets you choose a different zone.

## Catalogue preparation

[tools/catalogues.py](tools/catalogues.py) prepares the three JSON extracts. It expects these files in `.cache/`.

- [HYG v4.1](https://github.com/astronexus/HYG-Database/blob/main/hyg/CURRENT/hygdata_v41.csv) as `hyg.csv`
- [Stellarium Modern](https://github.com/Stellarium/stellarium/blob/master/skycultures/modern/index.json) as `culture.json`
- [GeoNames cities15000](https://download.geonames.org/export/dump/cities15000.zip) as `cities.zip`

Run `python3 tools/catalogues.py` to replace the extracts. Upstream data can change. Run the tests after a refresh.

## Licence and credits

The original Sidereal code and the score in [score.js](src/score.js) use the [Apache License 2.0](LICENSE)
to the extent contributors hold rights in them. Christian Grobmeier directed the project. OpenAI Codex generated the code and music.

The assets and dependencies have separate terms. The HYG and Stellarium extracts retain CC BY-SA 4.0.
The Earth maps and GeoNames data use CC BY 4.0. See [credits and adaptations](CREDITS.md) and [NOTICE](NOTICE).
Both builds include licence texts under **Guide and credits → Data and credits**.
