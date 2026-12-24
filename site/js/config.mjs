// Where this copy of the game plays and what it offers. A Saltpine server (server/) hands out its own version of this file.
// server: null plays alone, in this browser; a server says where it answers orders, 'api/'
// art: where the art part is, with the models and all that is built on them; null for the base game alone
// packs: folders with extra art, each with a pack.json (see art.mjs); none come with the game
// offer: what there is besides the board: above (the plain boards seen from above), walk, wardrobe, workshop. Also: games (on the walk, at the Game hall)
// build: which version this is; publishing fills it in (tools/publish.mjs)
// pages: where the addresses people see are, from this folder's subfolders
export const server=null
export const art='art/js/'
export const packs=[]
export const offer=['above','walk','wardrobe','workshop']
export const build='dev'
export const pages='../../'
export const offers=k=>art?offer.includes(k):k=='above' // the base game has the plain charts and nothing else
