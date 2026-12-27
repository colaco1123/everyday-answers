# Everyday Answers

Four free tools for questions people ask all the time. They run in the browser on a phone or a computer, with nothing to install and no account.

**[Open the site](https://colaco1123.github.io/everyday-answers/)**

| Question | What you do | What you get |
|---|---|---|
| [What was that light in the sky?](https://colaco1123.github.io/everyday-answers/sky/) | Say where, when and which way you looked | The satellites, Starlink trains, planets and stars that fit, ranked, on a sky map you can share |
| [Will solar work on my roof?](https://colaco1123.github.io/everyday-answers/roof/) | Set your roof size and drag the tanks, trees and buildings around it | Moving shadows, energy by month, savings and payback |
| [Is my machine wearing out?](https://colaco1123.github.io/everyday-answers/machine/) | Record a fan, pump or washing machine now and again later | New tones, knocks, hiss or rumble compared with when it was healthy |
| [Which cable is the slow one?](https://colaco1123.github.io/everyday-answers/cable/) | Charge for a few minutes with each cable and charger | The weak link, and the most useful test to run next |

![The sky tool naming a Starlink train](docs/sky.png)
![The roof tool showing shadows and panel layout](docs/roof.png)

The satellites in the first screenshot are made up test orbits, and so is the sunshine in the second.

## How each one works

**Sky.** Orbits come from [CelesTrak](https://celestrak.org) once a day and the last ten days are kept, so an older sighting is checked against orbits from its own day. Each object is moved forward with SGP4, checked against the Earth's shadow, given an estimated brightness, and scored against the description. Recently launched Starlinks that still fly together are reported as one train. Working Starlinks are only counted, since they are normally too dim to notice.

**Roof.** For a typical day in each month, the page splits NASA POWER sunshine into direct and scattered light (Erbs, Collares-Pereira and Rabl), follows the Sun in half hour steps, and traces five points on every panel against each object and the panels nearby. Shade costs a panel twice the area it covers.

**Machine.** Each recording becomes a small fingerprint: 46 loudness bands, narrow tones, and how often sharp sounds repeat. Three healthy recordings set the normal range. The audio itself is never stored.

**Cable.** Charging runs at the speed of its slowest part, so cables are compared only on the same charger and chargers only with the same cable. Chrome and Edge on Android can read the battery directly, and other browsers ask you to type the percentage.

## Privacy

There is no server, no tracking and no cookies. Two things to know:

- The roof tool sends your location, rounded to half a degree, to NASA to look up average sunshine.
- A shared sky link contains the place, rounded to about 10 km, and the time.

## What they cannot do

- **Sky:** it cannot confirm planes, meteors, drones or balloons. A match means the object was there, not that it is certainly what you saw.
- **Roof:** it is a first estimate. Trees count as solid, hills are left out, and the prices it starts with need replacing with yours. If NASA cannot be reached, it says so and uses a rougher guess.
- **Machine:** it hears change, not causes. It has been tested on generated sounds, not yet on a collection of real failing machines.
- **Cable:** it measures speed on your phone. It cannot tell if a cable is fake or safe.

## Run it yourself

There is no build step.

```bash
npm start   # serves the folder at http://localhost:8080
npm test    # needs Node 20 or later
```

To get orbits locally, run `node scripts/fetch-orbits.mjs sky/data`. CelesTrak asks people not to download the same data more than once every two hours, and the script waits at least six.

The tests check the orbit maths against the published SGP4 verification case, the Sun's position against astronomy-engine, solar radiation against textbook tables, and each tool against made up cases with known answers.

## Credits

[satellite.js](https://github.com/shashwatak/satellite-js) and [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT), city list from [city-timezones](https://github.com/kevinroberts/city-timezones) (MIT), [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) by the Braille Institute (OFL). Orbits from CelesTrak. Sunshine data from the NASA Langley Research Center POWER Project.

MIT licence. Built by Shay Colaco.
