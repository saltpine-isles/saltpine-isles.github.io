# Saltpine Isles

A cozy island-building game that runs entirely in your browser. Found a company, claim an island, lay the roads by hand, feed a town, sail your goods between harbors, and light the Great Beacon. Then go for a walk through the streets you built.

The base game is open source (Apache-2.0). The art part, `site/art/`, is for noncommercial use only (PolyForm Noncommercial): see [License](#license).

- **Nothing to install, no account.** Open the page and play. Worlds are kept in your browser, and you can save any of them as a file.
- **Drawn by code.** Every house, ship, tree and person is a small 3D model painted in your browser. No image-generated art. See [CREDITS.md](CREDITS.md).
- **Several ways to see it.** A modelled view, pixel art, and two light boards seen from above, Flat and Facts, all with the same game underneath.
- **Make it yours.** Design houses in the workshop, and see them in your town.

## Run your own copy

The game is the `site/` folder: plain files with no build step. Any static host will do, over https or from localhost. To try it here, with Node 22 or later:

```sh
node tools/serve.mjs      # http://localhost:8000
```

## Your worlds

They live in the browser's own storage on your device and are sent nowhere. Clearing the browser's data removes them, and some browsers clear sites you have not visited for a while, so use **World → File** to keep a copy of one you care about. The names of those who made its houses and people are left out unless you tick the box.

## How it works

The world runs in a worker beside the page. The first tab you open hosts it, other tabs (the walk, the workshop) join in, and when the hosting tab closes another takes over.

| | |
|---|---|
| `site/js/` | **The base game**, whole without the art |
| `site/js/config.mjs` | What this copy offers, where its art is, and the server it plays on, if any |
| `site/js/world/` | The game itself: goods, buildings, ships, how islands are made, the first steps, and the companies the computer plays. Knows no screen and no browser |
| `site/js/host/` | `host.mjs` keeps the clock, judges orders and tells pages what changed. Beside it: the worker it runs in, its storage, and how a page speaks to it |
| `site/js/board/` | Drawing the map, and the panels. `looks.mjs` is where the art part puts its pictures |
| `site/js/pages/`, `site/js/sound/` | The window that holds the pages; what you hear |
| `site/art/js/` | **The art part.** `page.mjs` and `kit.mjs` are its two doors: one for the board, one for the host |
| `site/art/js/models/` | Every building and person, made in code: shapes, patterns, variants, designs |
| `site/art/js/board/`, `walk/`, `pages/`, `games/` | Pictures for the board; the same world on foot; the workshop and the wardrobe; games set in the world, not offered yet |

## Playing together

`docker compose up -d --build` starts a server that hands out the game and keeps one world for everybody on it, run by the same `host.mjs`. It is open to nobody but your own machine until you say so: see [server/README.md](server/README.md). A world begun alone comes along as a file, with the houses and people made for it.

Extra art can be added by whoever runs a copy: see [docs/ART-PACKS.md](docs/ART-PACKS.md).

## Tests

```sh
node test/host.mjs                                     # orders, saves, shelves, files
node test/server.mjs                                   # who gets in, and what is kept
node test/base.mjs                                     # the base game without the art, and whose license is where
for n in 1 2 3 4; do PART=$n/4 node test/harm.mjs & done; wait   # world files that mean harm
for p in rules looks realm fields hills ai; do ONLY=$p node test/test.mjs -q & done; wait
```

`fields` and `hills` each play a whole game, from landfall to the Great Beacon. `test/tabs.mjs` checks two tabs in a real browser.

## License

The base game is open source. The art, the walk and the workshop are free for any noncommercial use, source included.

| | |
|---|---|
| **The base game**: rules, islands, companies, host, server, and the two boards seen from above. Everything not named below | [Apache License 2.0](LICENSE) |
| **The art part**: the models and patterns, the Modelled and Simple looks, the walk, the wardrobe, the workshop, the games. `site/art/`, and `tools/materials/` which paints the patterns | [PolyForm Noncommercial 1.0.0](LICENSE-ART.md): play it, host it, change it and share it, but not for money |
| **Four files of the board**, `view`, `life`, `terrain` and `motion` in `site/js/board/`, which still hold both the plain boards and the slanted one. They will be taken apart, and the plain half goes to Apache | PolyForm Noncommercial 1.0.0, for now |
| **The recordings** in `site/sound/` | CC0, see [CREDITS.md](CREDITS.md) |

The base game runs without the art: delete `site/art/`, set `art=null` in `site/js/config.mjs`, and play on the Flat and Facts boards. A server does it with `ART=0`.

The worlds, houses and people you make in the game are yours.

Contributions: see [CONTRIBUTING.md](CONTRIBUTING.md).
