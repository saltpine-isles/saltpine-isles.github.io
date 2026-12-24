# Contributing

Bug reports and ideas are welcome as issues. For anything larger than a small fix, open an issue first.

**The base game** (everything outside `site/art/` and `tools/materials/`, except files whose first line says otherwise): what you contribute is licensed under the [Apache License 2.0](LICENSE), like the rest of it.

**The art part** (`site/art/`, `tools/materials/`, and files whose first line names the PolyForm license): what you contribute is licensed to everybody under the [PolyForm Noncommercial License 1.0.0](site/art/LICENSE.md). You also allow the project's owner, Mechanacor3, to license your contribution on other terms, commercial ones included. You keep your copyright.

Contribute only what you made yourself or may pass on under these terms, and say so when a tool made it for you. Recordings in `site/sound/` have to be CC0 and get a line in [CREDITS.md](CREDITS.md).

The base game never imports from `site/art/`; `test/base.mjs` checks that it plays without that folder. Files in the art part start with their license line.
