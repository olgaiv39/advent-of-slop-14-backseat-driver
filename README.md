# Five Stars, Please. · Pięć gwiazdek, proszę.

A night-shift taxi simulation set in Warsaw. Twelve passengers weigh in on the route while traffic, weather, waiting and fatigue change the economics of the shift.

[Play on GitHub Pages](https://olgaiv39.github.io/advent-of-slop-14-backseat-driver/)

Day 14 of [Advent of AI Slop](https://advent-of-slop.quesma.com/day/14/). Race the clock for passenger deadlines and control decisions by spoken option numbers and commands, keyboard or touch. Microphone support uses the browser's on-device speech recognition only. It may download a language pack with permission. English commands can be used if the chosen UI language has no available pack. The full loop is also playable with conventional controls. [On-device speech setup](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/install_static). Audio is opt-in and synthesized in the browser.

## Warsaw and art

- The road graph and map are an illustration based on [OpenStreetMap contributors](https://www.openstreetmap.org/#map=12/52.2299/21.0117) and the [Warsaw Tourism Office city map](https://go2warsaw.pl/wp-content/uploads/Mapa-Warszawy.pdf). The graph uses simplified road lengths and travel times. The named bridge links are the graph's cross-river connections.
- The city events, passenger identities, conversations, and ride-hailing platform are fictional. There is no live navigation or traffic feed.
- The cockpit, Warsaw environments and passenger paintings are original ImageGen assets. Canvas draws traffic, reflections, wipers, snow, fog, and windscreen water separately from the artwork.

## Simulation

- The clock starts at 17:00. Search, deadheading, waiting, paid driving and rest all consume shift time. The clock moves when a decision is resolved. Each animated drive depicts the route already calculated by the model.
- Fares, demand, journey time, energy consumption, impatience and fatigue use six editable weather coefficients. The desk quote applies the fare coefficient once. The price is re-quoted using the same coefficient for a confirmed destination change. The rates are fictional.
- Operating earnings equal fares, tips and cancellation payments minus commission, energy costs, per-kilometre vehicle costs and optional rental. Fuel or electricity and wear apply to both paid and unpaid kilometres. Commission applies to gross fares. The hourly denominator includes all elapsed shift time. These are illustrative operating results before personal taxes.
- The weather comparison keeps the seed, origin, passenger pool and fictional city-event schedule. Indexed random streams independently drive passengers, demand, weather, events and reactions. Automatic replay applies decisions by phase and request index. It lists substitutions and recorded decisions that did not recur. A manual replay compares both changed weather and changed decisions.
- The environment uses illustrated street plates and vehicle silhouettes. Route timing is aggregated over each leg, and arrival deadlines allow ordinary safe choices only. This is a decision-driven simulation.

## Build and verification

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
```

The Chromium script in `tests/browser.cjs` uses Playwright and a production site at the GitHub Pages subpath, or a URL supplied via `PLAY_URL`.

## How it was made

Olga Ivanova directed the project. OpenAI Codex (GPT-6) implemented the browser application, wrote the three-language dialogue, and ran verification. ImageGen created the original visual assets. Session token usage was unavailable at publication.
