// The board begins here: first the art part, when this copy has one (config.mjs), then the board itself.
import {art} from '../config.mjs'
import {asset} from '../host/link.mjs'
if(art)await import(asset(art+'page.mjs'))
await import('./ui.mjs')
