# Five Stars, Please. · Pięć gwiazdek, proszę.

A night-shift taxi simulation set in Warsaw. Twelve passengers weigh in on the route while traffic, weather, waiting and fatigue change the economics of the shift.

[Play on GitHub Pages](https://olgaiv39.github.io/advent-of-slop-14-backseat-driver/)

Day 14 of [Advent of AI Slop](https://advent-of-slop.quesma.com/day/14/). Race the clock for passenger deadlines and control decisions by spoken option numbers and commands, keyboard or touch. Microphone support uses the browser's on-device speech recognition only. It may download a language pack with permission. English commands can be used if the chosen UI language has no available pack. The full loop is also playable with conventional controls. [On-device speech setup](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/install_static). Audio is opt-in and synthesized in the browser.

## Warsaw and art

- The route map uses hand-traced junctions and approximate distances from [OpenStreetMap contributors](https://www.openstreetmap.org/#map=13/52.2460/21.0450) and the [Warsaw Tourism Office city map](https://go2warsaw.pl/wp-content/uploads/Mapa-Warszawy.pdf). The six road crossings are Poniatowski, Świętokrzyski, Łazienkowski, Gdański, Śląsko-Dąbrowski and Siekierkowski. Gdański routes use the upper road deck. The rail bridge, riverside footbridge and lower tram deck are drawn separately. The W–Z tunnel opens at 19:00 in the model and Nowy Zjazd is a one-way approach toward Praga. The graph omits the Koneser courtyard, the westernmost block of Ząbkowska and the central pedestrian-priority segment of Nowy Świat. This is a simplified access policy for a fictional shift. [ZDM street register](https://zdm.waw.pl/dzialania/ulice/), [ZDM on Nowy Zjazd](https://zdm.waw.pl/aktualnosci/nowy-zjazd-otwarty-wyremontowalismy-lacznice-w-kierunku-pragi/), [Gdański upper and lower decks](https://dominikgehl.com/poland/warsaw/gdanski-bridge), [Koneser access plan](https://koneser.eu/plan-kontakt/).
- Dworzec Wileński uses its rounded retail block, blue metro entrances and the onion domes of St Mary Magdalene. Targowa, Ząbkowska and the former Koneser distillery have separate scenes. [Galeria Wileńska photograph](https://commons.wikimedia.org/wiki/File:Warszawa-Galeria_Wile%C5%84ska.jpg), [metro junction](https://otwartawarszawa.pl/przewodnik/dworzec-wilenski-stacja-metra), [Muzeum Warszawy Praga streets and shops map](https://muzeumwarszawy.pl/wp-content/uploads/2023/01/Mapa-Rzemieslnikow-Praga-Polnoc_B2.pdf), [Koneser street photography](https://commons.wikimedia.org/wiki/Category:Plac_Konesera_in_Warsaw).
- At Plac Wileński the camera faces north-northwest from an inner through lane on Targowa, alongside the tram median. The cathedral and westbound tram branch sit to the left, with Galeria Wileńska and the metro entrance to the right. Cars, buses, opposing trams and people use separate paths controlled by an illustrative signal cycle, including station stops and a protected crossing. The approach shows the taxi before the intersection. [OSM northbound lane assignments](https://www.openstreetmap.org/way/318127752), [Targowa night drive](https://www.youtube.com/watch?v=D4N_HQLSQig). [OpenStreetMap track plan](https://www.openstreetmap.org/#map=19/52.25457/21.03483), [Plac Wileński street photography](https://commons.wikimedia.org/wiki/Category:Wile%C5%84ski_Square_in_Warsaw), [Targowa platform photograph](https://commons.wikimedia.org/wiki/File:Tram_stop_in_Warsaw_(29339358343).jpg), [street-level tram approach](https://www.youtube.com/watch?v=v5PCHD4p0q8), [current Dw. Wileński platform names](https://rozkladztm.pl/warszawa/przystanek/dw-wilenski), [PESA Jazz tram reference](https://pesa.pl/content/uploads/2020/04/tramwaje_PL.pdf#page=6).
- Francuska, Wiatraczna and the stadium render distinct streetscapes of Praga-Południe. West-bank references include Rondo ONZ, Plac Narutowicza and Królikarnia. The northern scene shows the tram corridor along Światowida in Tarchomin. [Francuska photographs](https://commons.wikimedia.org/wiki/Category:Francuska_Street_in_Warsaw), [Wiatraczna architecture](https://unibep.pl/en/media-en/2663-the-rondo-wiatraczna-investment-is-open.html), [PGE Narodowy](https://www.pgenarodowy.pl/), [Rondo ONZ photographs](https://hardenfelt.com/home/learn-more-about-warsaw/by-metro-in-warsaw/rondo-onz/), [Plac Narutowicza](https://zzw.waw.pl/wp-content/uploads/2019/10/Gr%C3%B3jecka_prezentacja.pdf#page=16), [Królikarnia park](https://zabytek.pl/pl/obiekty/g-235314), [Białołęka tram corridor](https://inwestycjebialoleka.um.warszawa.pl/inwestycja-opis-292-budowa_linii_tramwajowej_na_tarchomin.html).
- The cockpit, Warsaw environments and passenger paintings are original ImageGen illustrations. Canvas loads the current and upcoming street plates on demand and draws traffic, reflections, wipers, snow, fog and windscreen water separately. Driving moves along the map edges, with a deck view during each river crossing. The illustrations combine visible landmarks and use one viewing direction for each crossing.
- Fictional events and passenger situations include a station exit mix-up, a pin in the Koneser courtyard, a suggested Vistula shortcut, concert traffic and a late ride to Tarchomin. Existing saves preserve the passenger itinerary, elapsed time, fares and ledger. Pending routes can be recalculated on the expanded network. Weather comparisons of older saves use the updated graph, so identical-weather results can differ from the original history.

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
