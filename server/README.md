# A server for playing together

It serves the game and keeps one world that everybody on it shares. It is the same game and the same code as the standalone page.

```sh
docker compose up -d --build      # from the top folder
```

or, without Docker, `node server/server.mjs` with Node 22. Then open http://localhost:8742.

## Letting others in

At first only the machine it runs on can reach it. To open it, put a file named `.env` beside `compose.yaml`:

```sh
OPEN_ON=0.0.0.0                       # every network this machine is on, or one address of it
HOSTS=gamebox.local,10.0.0.20      # what people type to reach it, without the port
```

and run `docker compose up -d` again. Players open `http://gamebox.local:8742`, or type that address under **Play with others** in the standalone game.

| Setting | |
|---|---|
| `HOSTS` | Names and addresses it answers to, besides localhost. Anything else is turned away, which also keeps other websites from reaching it through a player's browser |
| `FROM` | Only these networks may come in, for example `10.0.0.0/24`. Empty: whoever can reach it |
| `WORD` | A word everybody has to enter once. Without one there is no login at all |
| `PROXY=1` | It stands behind a proxy of yours: take visitors' addresses from the last entry of `X-Forwarded-For` |
| `OFFER` | What there is besides the board: `above,walk,workshop,wardrobe`. Also `games` |
| `ART=0` | The base game alone, without the art part and its license |
| `BRING=0` | Nobody may bring worlds from files |
| `OPEN_PORT` | Another port than 8742 |

**On the internet**, put it behind a proxy that does https, such as Caddy, and set `WORD`, `PROXY=1` and `HOSTS`. Everybody who gets in can load, start and delete worlds and change any design, so share the word with friends only.

## What it keeps

Everything is JSON files in `/data` (the volume `world`): `world.json` is the world being played, `saves/` and `autosave/` the others, `designs/` and `people/` what was made in the workshop and the wardrobe. To back it up, copy the folder. The clock stands still while nobody is watching.

The game's files are read when it starts. After an update, build and start it again: open pages notice and reload.

Folders with extra art go into `packs/`: see [docs/ART-PACKS.md](../docs/ART-PACKS.md).
