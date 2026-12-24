# Five Stars, Please. · Pięć gwiazdek, proszę.

A night-shift taxi simulation set in Warsaw. Twelve passengers weigh in on the route while traffic, weather, waiting and fatigue change the economics of the shift.

[Play on GitHub Pages](https://olgaiv39.github.io/advent-of-slop-14-backseat-driver/)

Day 14 of [Advent of AI Slop](https://advent-of-slop.quesma.com/day/14/). Race the clock for passenger deadlines and control decisions by spoken option numbers and commands, keyboard or touch. Microphone support uses the browser's on-device speech recognition only. It may download a language pack with permission. English commands can be used if the chosen UI language has no available pack. The full loop is also playable with conventional controls. [On-device speech setup](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/install_static). Audio is opt-in and synthesized in the browser.

## Try a shift

Start at 17:00 and compare two routes in different weather. Watch how much of the shift goes to pickup and waiting, then check what you earned after costs. Distances and road access are approximate.

## Warsaw and art

- [Road geometry, landmark references and artwork](docs/warsaw.md)
- [Shift timing, passenger behaviour and finances](docs/simulation.md)

## Build and verification

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
```

The Chromium script in `tests/browser.cjs` uses Playwright and a production site at the GitHub Pages subpath, or a URL supplied via `PLAY_URL`.

## How it was made

Olga Ivanova directed the project. OpenAI Codex (GPT-6) implemented the browser application, wrote the three-language dialogue, and ran verification. ImageGen created the original visual assets. Session token usage was unavailable at publication.

## Docker

Run `docker compose up --build` to serve the production build locally. See the [Docker guide](docs/docker.md) for the port, development and validation commands.
