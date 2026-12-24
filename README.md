# Saltpine Isles

**Play it here: [saltpine-isles.github.io](https://saltpine-isles.github.io/)**

Saltpine Isles is a family project, made for the joy of making things.

Free to play, free to share, and free to tinker with. The complete game may not be sold: its art is for noncommercial use only.

If you paid for this game, someone owes you a refund.

*That is the short version. The licenses [below](#license) are the ones that count.*

## The game

A cozy island-building game that runs entirely in your browser. Found a company, claim an island, lay the roads by hand, feed a town, sail your goods between harbors, and light the Great Beacon. Then go for a walk through the streets you built, dress up in the wardrobe, or design a house in the workshop and see it in your town.

Nothing to install and no account. Your worlds are kept in your own browser and sent nowhere, so use **World → File** to keep a copy of one you care about.

## Where things are

This repository only puts the public site together. The game itself lives in these:

| Repository | |
|---|---|
| [saltpine](https://github.com/saltpine-isles/saltpine) | The engine: rules, islands, companies, boards. **Start here to run or change the game** |
| [saltpine-art](https://github.com/saltpine-isles/saltpine-art) | Models, patterns, the walk, the wardrobe, the workshop |
| [saltpine-server](https://github.com/saltpine-isles/saltpine-server) | To play together, on a machine of your own |
| [vr](https://github.com/saltpine-isles/vr) | A small test for VR headsets, [here](https://saltpine-isles.github.io/vr/) |

`engine/` and `art/` are submodules: they name the exact versions the site shows. To show newer ones, run `git submodule update --remote`, commit and push. The workflow tests both together and publishes them.

## License

| | |
|---|---|
| The engine, the server, and what is in this repository | [Apache License 2.0](LICENSE), open source |
| The art part | [PolyForm Noncommercial License 1.0.0](https://github.com/saltpine-isles/saltpine-art/blob/main/LICENSE.md): play it, host it, change it and share it, but not for money |
| The recordings | CC0, free of rights: [credits](https://github.com/saltpine-isles/saltpine/blob/main/CREDITS.md) |

The worlds, houses and people you make in the game are yours.
