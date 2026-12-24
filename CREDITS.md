# Credits

Saltpine Isles is made by [Mechanacor3](https://github.com/Mechanacor3) together with AI coding agents. This page says who made what.

## Pictures

The game ships with no painted or image-generated art. Everything on screen is drawn by code, in your browser, from the models and patterns below.

| What | Made by | How |
|---|---|---|
| The 31 patterns in `site/art/workshop/` (roofs, walls, ground, materials) | Codex, OpenAI's coding agent | Programs that paint them with NumPy, SciPy and Pillow, all in [`tools/materials/`](tools/materials). The game uses 512-pixel WebP copies |
| Buildings, people, animals, ships, trees and other 3D models; the pixel art; land, sea and sky | Claude, Anthropic's coding agent | Code in [`site/art/js/`](site/art/js); the two plain boards in [`site/js/board/`](site/js/board) |

## Sound

Most of what you hear is made in the browser by `site/js/sound/sound.mjs`, written by Claude. These recordings in `site/sound/` were published by their makers under CC0, free of rights. Thank you.

| File | What | By | Source |
|---|---|---|---|
| `sheep.ogg` | A sheep | AntumDeluge, from a recording by mikewest | https://opengameart.org/content/sheep-baa |
| `boar.ogg` | A man being a boar | fvcalderan | https://opengameart.org/content/boar-0 |
| `baa.ogg` | A lamb and its mother | swiftoid (freesound 182509) | https://opengameart.org/content/baby-animals-sounds-pack, put together by Technopeasant |
| `bleat.ogg` | A kid | jsbarrett (freesound 200333) | the same pack |
| `moo.ogg` | A calf | felix.blume (freesound 391026) | the same pack |
| `squeal.ogg` | A piglet | wwstudioswastaken (freesound 618483) | the same pack |

Only CC0 recordings go in there, each with a line in this table.

Which part is under which license is in the [README](README.md#license).
