// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0 · Copyright 2026 Mechanacor3 (https://github.com/saltpine-isles)
// The art part, for the board: what js/board/looks.mjs asks for.
import {wear} from '../../js/board/looks.mjs'
import * as A from './board/art.mjs'
import {sprite as pixel,iconURL,treeSize,headings,own as crafted,coming as making,wearing} from './board/pixelset.mjs'
import {paved,pixelPaved,onSkins} from './board/paving.mjs'
import {bases,SAILS} from './models/bases.mjs'
wear({...A,pixel,iconURL,treeSize,headings,crafted,making,wearing,paved,pixelPaved,onSkins,bases,SAILS})
