// Independent in-memory playthrough. A scripted company goes from landfall to the Great Beacon
// using only act(), which checks the rules and that the economy reaches victory in one session.
// A second section checks the multiplayer rules: ownership, trade between companies, the shared beacon.
// Run: node test.mjs   (-q hides the build log). ONLY=fields, hills, realm, rules, looks or ai runs one part, so the
// four can run side by side; SEED=n plays another world.
import {compare,traderPays,charm,hullOf,waterside,heldBack,uses,needless,surplus,purse,KIT,kitPort,giveable,foot,unlocked,haulage,output,standing,reckoned,efficiency,strained,gradeAt,ROADS,spirits,wares,brandOf,relish,cellar,cargoRoom,cultures,join,fresh,islands,advance,act,canBuild,derive,census,dockedAt,route,near,side,xy,W,H,N,buildings,footprint,MINUTE,finance,BEACON,size,tiers,levels,suggestOrders,rates,suggestRoutes,quality,claims,coastal,docks,migrate,average,pierAt,fieldsFor,TRADER,costOf,canUpgrade,planRoad,areaOf,box,capOf,depotOf,dishes,cheer,mood,goodwill,shareOf,open as mayJoin,foods,GROW,goods,priceAt,traderAsks,trades,callings,settleIn,newLook,trail} from '../site/js/world/rules.mjs'
import {pics,frame} from '../site/art/js/board/pixelset.mjs'
import * as Flat from '../site/js/board/flat.mjs'
import {themes} from '../site/art/js/board/art.mjs'
import {Model,table,ink} from '../site/art/js/models/pixel.mjs'
import {things,patterns,faces,blank,clean,build,jobs,LIMIT,BOX,letter} from '../site/art/js/models/designs.mjs'
import {Solid} from '../site/art/js/models/stage.mjs'
import {bases} from '../site/art/js/models/bases.mjs'
import {shelf as shelf_,Clash} from '../site/js/host/shelf.mjs'
const shelf=(store,name,clock,o)=>shelf_(store,name,clock,{clean,...o})
import {Crowd} from '../site/art/js/walk/crowd.mjs'
import {isWalker} from '../site/js/host/host.mjs'
import {round as listen,voiceAt,changes} from '../site/js/sound/hear.mjs'
import {voices,titles as soundTitles,animals as soundAnimals} from '../site/js/sound/sound.mjs'
import {Games,kinds as gameKinds,levels as gameLevels,levelHow,ARENA,flown,GATHER,HEAD,CREAK,atSea,ROCKET} from '../site/art/js/games/games.mjs'
import {bouts,hurt,lost,bound,aimed} from '../site/art/js/games/serpent.mjs'
import {place as hallPlace,course} from '../site/art/js/walk/grounds.mjs'
import {clean as cleanWalker,plain as plainLook} from '../site/art/js/models/people.mjs'
import {veil} from '../site/art/js/board/motion.mjs'
import {Store} from '../site/js/host/store.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const quiet=process.argv.includes('-q')
let s=fresh(),me
const A=c=>act(s,{who:me,...c})
const minutes=()=>(s.tick/MINUTE).toFixed(1)
const say=m=>quiet||console.log(minutes().padStart(5)+'m  '+m)
const wait=sec=>{for(let i=0;i<sec*2;i++)advance(s)}
const PINE=0,SUN=2,IRON=3,WREN=6,THORN=7
let west=0,HOME=PINE,COLONY=SUN

// --- helpers -------------------------------------------------------------------
const free=j=>j>=0&&s.seen[j]&&derive(s).occ[j]<0&&!s.roads[j]&&s.t[j]=='.'
// where a new road could go: open grass, or a river, bridged
const way=j=>free(j)||j>=0&&s.seen[j]&&!s.roads[j]&&s.t[j]=='='&&(s.isles[s.isle[j]].stock.timber||0)>=3
const priceOf=path=>path.reduce((t,j)=>t+costOf(s,'road',j).coin,0)
// shortest strip of new road from a footprint to the island's road network
function link(tiles){
 const D=derive(s),k=Math.max(...tiles.map(j=>s.isle[j])),start=new Set(tiles)
 if(tiles.some(j=>side(j).some(n=>D.net[n])))return []
 const prev=new Map(),q=[]
 const visit=(n,from)=>{if(!start.has(n)&&way(n)&&s.isle[n]===k&&!prev.has(n)){prev.set(n,from);q.push(n)}}
 for(const j of tiles)for(const n of side(j))visit(n,-1)
 for(let h=0;h<q.length;h++){
 const j=q[h]
 if(side(j).some(n=>D.net[n])){const path=[];for(let x=j;x!==-1;x=prev.get(x))path.push(x);return path}
 for(const n of side(j))visit(n,j)
 }
 return null
}
// the middle of the widest open ground on island k, not too far from a tile
function open(k,from,r=4){
 const D=derive(s),ok=j=>s.isle[j]===k&&s.seen[j]&&s.t[j]=='.'&&D.occ[j]<0&&!s.roads[j]
 let best=from,most=-1e9
 for(let i=0;i<N;i++)if(ok(i)){const v=near(i,r).filter(ok).length-.8*Math.hypot(xy(i)[0]-xy(from)[0],xy(i)[1]-xy(from)[1]);if(v>most){most=v;best=i}}
 return best
}
// free tiles the road network of island k could still grow into, with some tiles taken
function reachable(k,taken){
 const D=derive(s),no=new Set(taken),seen=new Set(),q=[]
 for(let i=0;i<N;i++)if(D.net[i]&&s.isle[i]===k)q.push(i)
 for(const j of q)for(const n of side(j))if(!seen.has(n)&&!no.has(n)&&way(n)&&s.isle[n]===k){seen.add(n);q.push(n)}
 return seen.size
}
function place(name,k,center,{keep}={}){
 const [cx,cy]=xy(center),cand=[];let room=null
 for(let i=0;i<N;i++)if(s.isle[i]===k||buildings[name].site=='pier'&&side(i).some(j=>s.isle[j]===k)){const [x,y]=xy(i);cand.push([Math.hypot(x-cx,y-cy),i])}
 cand.sort((a,b)=>a[0]-b[0])
 for(const [,i] of cand)for(const r of [0,1]){
 const c=canBuild(s,me,name,i,r)
 if(c.err||keep&&!keep(c.tiles))continue
 // leave a ring around depots free for roads
 const D=derive(s)
 if(buildings[name].fields){
 const taken=new Set(Object.values(D.fields).flat()),[x,y]=xy(i),[w,h]=r?[2,2]:[2,2]
 let n=0
 for(let v=y-2;v<y+h+2;v++)for(let u=x-2;u<x+w+2;u++){const j=v*W+u;if(u>=0&&u<W&&free(j)&&s.isle[j]===k&&!taken.has(j)&&!c.tiles.includes(j))n++}
 if(n<buildings[name].fields+2)continue
 }
 if(c.tiles.some(j=>near(j,1).some(n=>D.occ[n]>=0&&buildings[s.b[D.occ[n]].n].depot)))continue
 const path=link(c.tiles)
 if(!path||path.length>(name=='house'?4:18))continue
 if(s.co[me].coin<(buildings[name].cost.coin||0)+priceOf(path)||path.filter(j=>s.t[j]=='=').length+(buildings[name].cost.timber||0)>(s.isles[k].stock.timber||0))continue
 if(reachable(k,[...c.tiles].filter(j=>!path.includes(j)))<.6*(room??=reachable(k,[])))continue
 for(const j of path)A({kind:'build',name:'road',i:j})
 A({kind:'build',name,i,rot:r})
 return i
 }
 return -1
}
// waits for funds, retrying every 10 s
function must(name,k,center,o,limit=900){
 if(name=='house'&&!o)o={keep:q=>reached(q,k,['market'])}
 for(let t=0;t<=limit;t+=10){if(t>=20&&t%20==0&&s.co[me].coin>(buildings[name].cost.coin||0)+90&&buildings[name].site=='land'&&!buildings[name].forest){
 clearing(k,center)
 // the first market's quarter is full: start another on open ground
 if(name=='house'&&t%60==0){const m=place('market',k,open(k,center));if(m>=0){center=m;say('built another Market on '+s.isles[k].name)}}
 }
 const i=place(name,k,center,o);if(i>=0){say('built '+buildings[name].name+' on '+s.isles[k].name);return i}wait(10)}
 report(k);assert.fail('could not place '+name+' by '+minutes()+'m · '+JSON.stringify(state()))
}
// on failure: island layout and every building's status
function report(k){
 const D=derive(s)
 if(k!=null)for(let y=0;y<H;y++){let r='';for(let x=0;x<W;x++){const i=y*W+x;r+=s.isle[i]!==k?' ':D.occ[i]>=0?s.b[D.occ[i]].n[0]:s.roads[i]?'#':!s.seen[i]?'?':s.t[i]}if(r.trim())console.log(r)}
 for(const [a,o] of Object.entries(s.b))if(o.st)console.log(s.isles[s.isle[a]].name,buildings[o.n].name,xy(+a).join(','),o.st)
 for(const p of s.ships)console.log('Ship',p.name,p.owner,p.st,JSON.stringify(p.cargo),p.route.on?'route stop '+p.route.k:'')
}
// a player answers houses that ask for a service by building it beside them
function serve(k){
 const asked=new Set()
 // houses whose people would be merchants are rebuilt in stone, a few at a time
 for(const [a,o] of Object.entries(s.b))if(o.n=='house'&&s.isle[a]==k&&/stone house/.test(o.st||'')&&!canUpgrade(s,me,+a).err&&stock(k,'stone')>=5)A({kind:'upgrade',i:+a})
 for(const [a,o] of Object.entries(s.b)){
 const m=o.n=='house'&&s.isle[a]==k&&o.st?.match(/(?:needs|Wants) (\w+)/)
 if(!m||!buildings[m[1]]?.serve||asked.has(m[1]))continue
 asked.add(m[1])
 if((buildings[m[1]].cost.coin||0)+150>s.co[me].coin)continue
 if(place(m[1],k,+a)>=0){say('built '+buildings[m[1]].name+' for a house on '+s.isles[k].name);continue}
 // no room in reach: the house makes way for the service (housing() rebuilds it where services reach)
 A({kind:'remove',i:+a})
 if(place(m[1],k,+a)>=0)say('built '+buildings[m[1]].name+' in place of a house on '+s.isles[k].name)
 }
}
// a player who sees a cart that never rests betters its road, a piece at a time, while coin and stone are plenty
function pave(){
 for(const k of islands(s,me)){
  if(s.co[me].level<1||s.co[me].coin<500||stock(k,'stone')<14)continue
  const h=strained(s,k).find(h=>!/full|Needs/.test(s.b[h.a].st||'')&&h.better);if(!h)continue
  const g=Math.min(...h.path.filter(j=>s.t[j]!='=').map(j=>gradeAt(s,j)));if(ROADS[g+1]?.lvl>s.co[me].level)continue
  for(const j of h.path.filter(j=>s.t[j]!='='&&gradeAt(s,j)==g).slice(0,8))if(s.co[me].coin>400&&stock(k,'stone')>=8)A({kind:'area',op:'pave',a:j,b:j})
 }
}
// is a footprint within reach of each named service on island k?
const reached=(tiles,k,names)=>names.every(n=>Object.entries(s.b).some(([b,o])=>{
 if(o.n!=n||s.isle[b]!=k)return false
 const [u,v]=xy(+b),[w,h]=size(o.n,o.rot),cx=tiles.reduce((t,j)=>t+xy(j)[0],0)/tiles.length,cy=tiles.reduce((t,j)=>t+xy(j)[1],0)/tiles.length
 return Math.hypot(u+(w-1)/2-cx,v+(h-1)/2-cy)<=buildings[n].serve
}))
// until there is room for enough townsfolk, add houses where a market and chapel reach
function housing(k,need){
 const able=Object.entries(s.b).filter(([a,o])=>o.n=='house'&&s.isle[a]==k&&reached(footprint(+a,'house',o.rot),k,['market','chapel'])).length
 if(able*tiers[1].cap>=need)return
 const keep=t=>reached(t,k,['market','chapel'])
 const chapels=Object.entries(s.b).filter(([a,o])=>o.n=='chapel'&&s.isle[a]==k).map(([a])=>+a)
 for(const c of [west,...chapels])if(place('house',k,c,{keep})>=0)return say('built House on '+s.isles[k].name)
 for(const c of [west,...chapels])clearing(k,c,keep)
 // the quarters are full: a new one on open ground
 if(s.tick%1200==0&&coin()>700){const c=open(k,west);if(place('market',k,c)>=0&&place('chapel',k,c)>=0)say('built another quarter on '+s.isles[k].name)}
}
// make room by clearing the four forest tiles nearest center (optionally only those keep accepts)
function clearing(k,center,keep=()=>true){
 const [cx,cy]=xy(center),d=i=>Math.hypot(xy(i)[0]-cx,xy(i)[1]-cy)
 // spare the groves loggers work (forest within 2 tiles of each logger)
 const groves=new Set(Object.entries(s.b).filter(([a,o])=>buildings[o.n].forest).flatMap(([a])=>near(+a,2)))
 const trees=s.isle.flatMap((v,i)=>v===k&&s.t[i]=='T'&&!groves.has(i)&&keep([i])?[i]:[]).sort((a,b)=>d(a)-d(b))
 for(const j of trees.slice(0,4))try{A({kind:'remove',i:j})}catch{}
}
// place a building, clearing forest near center while there is no site
function make(name,k,center){
 for(let n=0;n<6;n++){const i=place(name,k,center);if(i>=0){say('built '+buildings[name].name+' on '+s.isles[k].name);return i}clearing(k,center)}
 return must(name,k,center)
}
// a player uses the Suggest button on trade orders now and then
const trade=()=>{for(const k of [HOME,COLONY]){const o=suggestOrders(s,k);A({kind:'orders',isle:k,sell:o.sell,buy:{...o.buy,...(k==HOME?{tools:16,stone:24}:{})}})}}
const among=k=>{const l=Object.keys(s.b).filter(a=>s.b[a].n=='house'&&s.isle[a]==k).map(Number);return Math.round(l.reduce((t,a)=>t+xy(a)[1],0)/l.length)*W+Math.round(l.reduce((t,a)=>t+xy(a)[0],0)/l.length)}
const gapTo=(a,b)=>Math.hypot(xy(a)[0]-xy(b)[0],xy(a)[1]-xy(b)[1])
function until(cond,limit,what){
 // meanwhile, answer houses that lack a service, as a player would
 for(let t=0;t<limit*2&&!cond();t++){if(t%60==59&&s.co[me].level&&s.co[me].coin>450&&!/coin|funds/.test(what))serve(HOME);if(t%60==29&&!/coin|funds/.test(what))pave();advance(s)}
 if(!cond())report()
 assert.ok(cond(),what+' not reached by '+minutes()+'m · '+JSON.stringify(state()))
}
const round=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,Math.round(v)]))
const state=()=>({coin:Math.round(s.co[me].coin),pop:census(s,me).by,level:s.co[me].level,home:round(s.isles[HOME].stock),colony:round(s.isles[COLONY].stock)})
const stock=(k,g)=>s.isles[k].stock[g]||0
const coin=()=>s.co[me].coin
function sailTo(p,targets){
 const path=route(s,s.ships[p].at,targets,true)
 assert.ok(path,'no route');A({kind:'sail',ship:p,i:path.at(-1)??s.ships[p].at})
 while(s.ships[p].path.length)advance(s)
}
// explore toward an island until a founding site is in reach, then claim it
function settle(p,k,name='outpost'){
 const tiles=s.isle.flatMap((v,i)=>v===k?[i]:[])
 for(let leg=0;leg<20;leg++){
 for(const i of tiles){
 if(!s.seen[i])continue
 for(const r of [0,1]){
 const f=footprint(i,name,r)
 if(!f||f.some(j=>!s.seen[j]||s.isle[j]!==k||s.t[j]!='.'||derive(s).occ[j]>=0)||!f.some(j=>side(j).some(q=>s.t[q]=='~')))continue
 const water=new Set(f.flatMap(j=>near(j,3)).filter(j=>s.t[j]=='~'&&s.seen[j]))
 if(!water.size||!route(s,s.ships[p].at,water,true))continue
 sailTo(p,water)
 try{A({kind:'build',name,i,rot:r})}catch{continue}
 say(buildings[name].name+' on '+s.isles[k].name);return i
 }
 }
 // as a player would: sail for a part of the island still in the haze, nearest the ship first
 const [px,py]=xy(s.ships[p].at),haze=tiles.filter(i=>!s.seen[i]).sort((a,b)=>Math.hypot(xy(a)[0]-px,xy(a)[1]-py)-Math.hypot(xy(b)[0]-px,xy(b)[1]-py))
 if(!haze.length)break
 try{A({kind:'sail',ship:p,i:haze[leg%2?haze.length>>1:0]})}catch{continue}
 for(let n=0;s.ships[p].path.length&&n<2400;n++)advance(s)
 }
 assert.fail('could not reach '+s.isles[k].name)
}
// a street grid for a colony: a spine column beside the depot and a road on every third row
function grid(k,depot){
 const [x0,y0]=xy(depot),tiles=s.isle.flatMap((v,i)=>v===k?[i]:[])
 const want=tiles.filter(j=>{const [x,y]=xy(j);return x==x0+2||x==x0-1||(y-y0+300)%3==2}).sort((a,b)=>Math.abs(xy(a)[0]-x0)-Math.abs(xy(b)[0]-x0))
 until(()=>coin()>want.length*5+200,900,'road coin')
 for(let pass=0;pass<3;pass++)for(const j of want)if(free(j)&&side(j).some(q=>derive(s).net[q]))A({kind:'build',name:'road',i:j})
}
const load=(p,g,n)=>A({kind:'cargo',ship:p,good:g,n})
const unloadAll=p=>{for(const g of Object.keys(s.ships[p].cargo))A({kind:'cargo',ship:p,good:g,n:-999})}

// --- rule checks before joining -------------------------------------------------
assert.throws(()=>act(s,{kind:'build',name:'house',i:0}),/Join/)
me=act(s,{kind:'join',name:'Test Company'})
assert.equal(s.ships[0].owner,me)
assert.throws(()=>A({kind:'build',name:'house',i:1000}),/hall first/)
A({kind:'sail',ship:0,i:0});assert.equal(s.ships[0].st,'Exploring');A({kind:'sail',ship:0,i:s.ships[0].at})

// --- the two ways up: the same scripted player on each big start island ------------------
// Warm fields: grain at home, cotton and cane on the tropical island. Hills and woods: goats at
// home, sheep and bees on the wooded island. Both fetch iron from the mountain. The times should
// stay close, near an hour.
const middle=k=>{const l=s.isle.flatMap((v,i)=>v===k?[i]:[]);return Math.round(l.reduce((t,i)=>t+xy(i)[1],0)/l.length)*W+Math.round(l.reduce((t,i)=>t+xy(i)[0],0)/l.length)}
const paths={
 fields:{home:PINE,colony:SUN,fibre:'cottonfarm',cloth:'weaver',food:'grainfarm',kitchen:['mill','bakery'],sweets:['canefarm',3],sugarworks:2,fine:'artisan',g:['cloth','sugar','finery']},
 hills:{home:THORN,colony:WREN,fibre:'sheepfarm',cloth:'knitter',food:'goatfarm',kitchen:['dairy'],sweets:['apiary',5],sugarworks:0,fine:'cabinet',g:['woollens','honey','furniture']}
}
function play(P,seed){
s=fresh(seed);HOME=P.home;COLONY=P.colony
if(HOME!=PINE)act(s,{kind:'join',name:'Neighbour'})
me=act(s,{kind:'join',name:'Test Company'})
let HULL=s.ships.findIndex(p=>p.owner===me),MINER
P.west=()=>middle(HOME)
const hall=settle(HULL,HOME,'hall')
unloadAll(HULL)
assert.throws(()=>A({kind:'remove',i:hall}),/permanent/)
assert.throws(()=>A({kind:'build',name:'chapel',i:hall+5}),/Unlocks/)
const hub=open(HOME,hall)
const market=must('market',HOME,hub)
must('fishery',HOME,hall-2*W)
must('logger',HOME,hub);must('logger',HOME,hub)
for(let n=0;n<4;n++)must('house',HOME,market)
must('fishery',HOME,hall+4*W)
for(let n=0;n<5;n++)must('house',HOME,market)
until(()=>s.co[me].level>=1,600,'Village')
say('Village · '+JSON.stringify(state()))

// --- Village: stone, worship, and a cotton colony on Sunreach ---------------------
must('quarry',HOME,hub)
must('logger',HOME,hub)
must('chapel',HOME,among(HOME))
until(()=>stock(HOME,'timber')>=24,900,'colony timber')
load(HULL,'timber',24);load(HULL,'tools',4);load(HULL,'fish',6)
until(()=>coin()>=400,900,'outpost coin')
const sun=settle(HULL,COLONY)
unloadAll(HULL);grid(COLONY,sun)
must(P.fibre,COLONY,sun);must(P.fibre,COLONY,sun)
must(P.cloth,COLONY,sun)
A({kind:'route',ship:HULL,on:true,stops:[{isle:HOME,load:{timber:20,fish:10},unload:{[P.g[0]]:999}},{isle:COLONY,load:{[P.g[0]]:30},unload:{timber:40,fish:20}}]})
must(P.cloth,COLONY,sun)
for(let n=0;n<4;n++)must('house',HOME,market)
must('fishery',HOME,hall-4*W)
until(()=>s.co[me].level>=2,1800,'Town')
say('Town · '+JSON.stringify(state()))

// --- Town: bread, tools and a second ship --------------------------------------
const farms=open(HOME,market)
A({kind:'orders',isle:HOME,sell:{},buy:{tools:16}})
must(P.food,HOME,farms);for(const n of P.kitchen)must(n,HOME,farms)
const yard=must('shipyard',HOME,hall+3*W)
// houses eat the cloth the ship needs: a player short of it adds a farm and a workshop
let more=0
until(()=>{if(s.tick%40==0&&more<2&&stock(HOME,P.g[0])<8&&coin()>900&&stock(COLONY,'timber')>14&&place([P.fibre,P.cloth][more],COLONY,sun)>=0)more++;return stock(HOME,P.g[0])>=8&&stock(HOME,'timber')>=20&&stock(HOME,'tools')>=6&&coin()>700},900,'ship funds')
A({kind:'launch',i:yard});MINER=s.ships.length-1;say('launched '+s.ships[MINER].name)
until(()=>stock(HOME,'timber')>=30&&stock(HOME,'tools')>=8,900,'mine kit')
// the new ship sails from the yard to the hall dock before loading
sailTo(MINER,derive(s).dock[HOME]);load(MINER,'timber',30);load(MINER,'tools',8)
until(()=>coin()>=400,900,'outpost coin')
const iron=settle(MINER,IRON)
unloadAll(MINER);grid(IRON,iron)
must('mine',IRON,iron);must('mine',IRON,iron)
must('smelter',HOME,farms);must('toolsmith',HOME,farms)
A({kind:'route',ship:MINER,on:true,stops:[{isle:IRON,load:{ore:30},unload:{timber:999}},{isle:HOME,load:{timber:10},unload:{ore:999}}]})
west=open(HOME,middle(HOME))
must('market',HOME,west)
must('chapel',HOME,west);for(let n=0;n<7;n++)place('house',HOME,west,{keep:q=>reached(q,HOME,['market','chapel'])})
until(()=>{if(s.tick%40==0){serve(HOME);housing(HOME,levels[3].n+16)}return s.co[me].level>=3},2400,'Port town')
trade();say('Port town · '+JSON.stringify(state()))

// --- Port town: sugar, finery and merchants -------------------------------------
make('tavern',HOME,market)
must('quarry',HOME,hub)
make('warehouse',COLONY,open(COLONY,sun))
// six kinds of goods for the colony are too many for the boat: she goes for the ore, the big ship takes over here
;[HULL,MINER]=[MINER,HULL]
A({kind:'route',ship:MINER,on:true,stops:[{isle:IRON,load:{ore:30},unload:{timber:999}},{isle:HOME,load:{timber:10},unload:{ore:999,fish:999,[P.g[0]]:999}}]})
A({kind:'route',ship:HULL,on:true,stops:[{isle:HOME,load:{timber:12,stone:8,tools:3},unload:{ore:999,[P.g[0]]:999,[P.g[1]]:999,[P.g[2]]:999}},{isle:COLONY,load:{[P.g[0]]:30,[P.g[1]]:30,[P.g[2]]:30},unload:{timber:40,stone:30,tools:10}}]})
for(let n=0;n<P.sweets[1];n++)must(P.sweets[0],COLONY,sun,P.sweets[0]=='apiary'?{keep:q=>near(q[0],2).filter(j=>s.t[j]=='T').length>=4}:undefined)
for(let n=0;n<2;n++)must(P.fibre,COLONY,sun)
must(P.cloth,COLONY,sun);for(let n=0;n<P.sugarworks;n++)must('refinery',COLONY,sun)
make(P.fine,HOME,farms)
for(let n=0;n<4;n++)place('house',HOME,west,{keep:q=>reached(q,HOME,['market','chapel'])})
{
 // a tavern in the middle of the houses, making room by reclaiming one house if needed
 const hs=Object.keys(s.b).filter(a=>s.b[a].n=='house'&&s.isle[a]==HOME).map(Number)
 const mid=Math.round(hs.reduce((t,a)=>t+xy(a)[1],0)/hs.length)*W+Math.round(hs.reduce((t,a)=>t+xy(a)[0],0)/hs.length)
 if(place('tavern',HOME,mid)<0){
 const h=hs.sort((a,b)=>{const [x,y]=xy(a),[u,v]=xy(b),[m,n]=xy(mid);return Math.hypot(x-m,y-n)-Math.hypot(u-m,v-n)})[0]
 A({kind:'remove',i:h});must('tavern',HOME,h)
 }
}
until(()=>{if(s.tick%40==0)serve(HOME);return census(s).by[2]>=BEACON.merchants},3600,'100 merchants')
trade();say('Beacon opens · '+JSON.stringify(state()))
A({kind:'route',ship:MINER,on:true,stops:[{isle:IRON,unload:{stone:999,tools:999,[P.g[2]]:999}},{isle:HOME,load:{stone:30,tools:30,[P.g[2]]:25},unload:{ore:999,timber:999}}]})
const beacon=must('beacon',IRON,iron)
{const spot=open(HOME,middle(HOME));for(let n=0,got=0;n<12&&got<2;n++)if(place(P.fine,HOME,spot)>=0)got++;else{clearing(HOME,spot);wait(10)}}
until(()=>coin()>=7,600,'coin for a gift')
{const c0=coin();A({kind:'give',i:beacon,good:'coin',n:7});assert.equal(Math.round(c0-coin()),7);assert.equal(s.b[beacon].by[me].coin,7)}
until(()=>{if(s.tick%20==0)for(const g of Object.keys(BEACON.goal))try{const spare=Math.floor(coin()-300);if(g!='coin'||spare>0)A({kind:'give',i:beacon,good:g,...(g=='coin'?{n:spare}:{})})}catch{};return s.won},2400,'beacon')
assert.ok(s.won)
// DUMP=/path/world.json saves the finished world, handy for UI work on a developed settlement
if(process.env.DUMP)fs.writeFileSync(process.env.DUMP,JSON.stringify(s))
{const h=average(s,HOME,'fish',5);assert.ok(h&&h.n==5&&Number.isFinite(h.rate)&&Number.isFinite(h.change)&&s.isles[HOME].hist.s.fish.length<=30)}
console.log('Victory after',minutes(),'minutes · '+P.food+' · seed '+seed+' ·',JSON.stringify(state()),'· net',Math.round(finance(s,me).net),'/ min')
return +minutes()
}
const SEED=+process.env.SEED||1,only=process.env.ONLY
const hills=!only||only=='hills'?play(paths.hills,SEED):0,fields=!only||only=='fields'?play(paths.fields,SEED):0
if(hills&&fields)console.log('Two ways up · fields '+fields+' min · hills '+hills+' min')
if(!process.env.SEED)for(const m of [hills,fields])assert.ok(m<85,'a way up took '+m+' minutes')

if(hills||fields){
// --- trade order suggestions on the finished world --------------------------------
{
 const sug=suggestOrders(s,HOME),flow=rates(s,HOME),cap=derive(s).cap[HOME],routed={in:new Set(),out:new Set()}
 for(const p of s.ships)if(p.owner===me&&p.route.on)for(const st of p.route.stops)if(st.isle==HOME){Object.keys(st.unload).forEach(g=>routed.in.add(g));Object.keys(st.load).forEach(g=>routed.out.add(g))}
 for(const g of routed.out)assert.ok(!(g in sug.sell),'suggested selling '+g+', which a route takes away')
 for(const g of routed.in)if(!['timber','stone','tools'].includes(g))assert.ok(!(g in sug.buy),'suggested buying '+g+', which a route brings')
 // food is food: a dish that runs down needs no buying while all of them together keep up
 const dish=g=>foods[g]&&!['grain','milk'].includes(g),fed=Object.keys(foods).filter(dish).reduce((n,g)=>n+(flow[g]||0)*foods[g],0)>=-.05
 for(const [g,f] of Object.entries(flow))if(f<-.05&&!(fed&&dish(g))&&!routed.in.has(g)&&!['timber','stone','tools'].includes(g))assert.ok(sug.buy[g]>0,'no buy order for '+g+' ('+f.toFixed(1)+'/min)')
 for(const o of [sug.sell,sug.buy])for(const v of Object.values(o))assert.ok(Number.isInteger(v)&&v>=0&&v<=cap)
 if(fed)for(const g of Object.keys(sug.buy))assert.ok(!dish(g),'suggested buying '+g+' though food keeps up')
 A({kind:'orders',isle:HOME,sell:sug.sell,buy:sug.buy})
 console.log('Suggested orders ok · '+sug.notes.length+' notes')
}
// --- a suggested trade route, and workplace quality, on the finished world ------------
{
 const R_=suggestRoutes(s,me);assert.ok(!R_.err,R_.err);const r=R_.ideas[0],bulk=g=>['timber','stone','tools'].includes(g)
 assert.ok(R_.ideas.length>1&&R_.ideas.length<=5);assert.equal(new Set(R_.ideas.map(x=>JSON.stringify(x.stops))).size,R_.ideas.length)
 // supplies never travel beside wares, only on the way that has none
 for(const x of R_.ideas)for(const st of x.stops){const l=Object.keys(st.load);assert.ok(l.every(bulk)||!l.some(bulk),'supplies crowd in: '+l)}
 // a boat: four kinds of goods, two harbors
 {
  const b=s.ships.findIndex(p=>p.owner===me&&p.boat),p=s.ships[b],stop={isle:HOME,load:{},unload:{}};assert.ok(b>=0,'the first ship is a boat')
  assert.throws(()=>A({kind:'route',ship:b,on:true,stops:[stop,stop,stop]}),/2 harbors/)
  const v={boat:true,cargo:{}},w={cargo:{}},all=Object.keys(goods)
  for(const [q,n] of [[v,4],[w,6]]){for(const g of all.slice(0,n)){assert.ok(cargoRoom(q,g)>0);q.cargo[g]=1}assert.equal(cargoRoom(q,all[n]),0);assert.ok(cargoRoom(q,all[0])>0)}
  const few=suggestRoutes(s,me,p).ideas[0];assert.ok(new Set(few.stops.flatMap(st=>Object.keys(st.load))).size<=4)
 }
 assert.equal(r.stops.length,2);assert.notEqual(r.stops[0].isle,r.stops[1].isle)
 const kinds=new Set(r.stops.flatMap(st=>[...Object.keys(st.load),...Object.keys(st.unload)]))
 assert.ok(kinds.size>0&&kinds.size<=6)
 for(const st of r.stops)for(const o of [st.load,st.unload])for(const v of Object.values(o))assert.ok(Number.isInteger(v)&&v>=1&&v<=999)
 const free=s.ships.findIndex(p=>p.owner===me&&!p.route.on)
 if(free>=0)A({kind:'route',ship:free,on:true,stops:r.stops})
 const qs=Object.keys(s.b).filter(a=>buildings[s.b[a].n].make).map(a=>quality(s,+a).q)
 assert.ok(qs.every(q=>q>=.8&&q<=1.2+3*.05))
 assert.ok(qs.some(q=>q!=1),'every workplace at plain quality')
 console.log('Suggested route ok · '+r.notes[0]+' · quality '+Math.min(...qs).toFixed(2)+'–'+Math.max(...qs).toFixed(2))
}

}
if(!only||only=='realm'){
// --- food of any kind, stone houses, warehouse levels ----------------------------------------
const site=(n,k=PINE,ok=()=>true)=>[...Array(N).keys()].find(i=>s.isle[i]===k&&!canBuild(s,me,n,i).err&&ok(i))
// a place on the road for a building, the nearest to a tile
const linked=(n,from=0,k=PINE)=>[...Array(N).keys()].filter(i=>s.isle[i]===k&&!canBuild(s,me,n,i).err&&footprint(i,n).some(j=>side(j).some(q=>derive(s).net[q])))
 .sort((a,b)=>Math.hypot(xy(a)[0]-xy(from)[0],xy(a)[1]-xy(from)[1])-Math.hypot(xy(b)[0]-xy(from)[0],xy(b)[1]-xy(from)[1]))[0]
{
 s=fresh(SEED);s.noai=s.nofolk=true;me=act(s,{kind:'join',name:'Bitterns'});const hall=settle(0,PINE,'hall');unloadAll(0)
 const I=s.isles[PINE];s.co[me].coin=9000;s.co[me].level=3
 const fill=()=>Object.assign(I.stock,{timber:60,stone:60,tools:40});fill()
 // the longest road from the hall that the land allows gives everything below its place
 const door=footprint(hall,'hall').flatMap(side).find(j=>!canBuild(s,me,'road',j).err)
 const end=[...Array(N).keys()].filter(i=>s.isle[i]===PINE&&s.t[i]=='.'&&derive(s).occ[i]<0).map(i=>[planRoad(s,me,door,i),i]).filter(([p])=>!p.err).sort((p,q)=>q[0].tiles.length-p[0].tiles.length)[0]
 A({kind:'road',a:door,b:end[1]});fill()
 const mk=linked('market',hall);A({kind:'build',name:'market',i:mk})
 const h=linked('house',mk);A({kind:'build',name:'house',i:h})
 // a road drawn from a loose house to a market that has one joins the market's road; between two
 // that are linked already it takes the short way
 const lone=near(mk,7).filter(i=>{const r=canBuild(s,me,'house',i,0);return !r.err&&!r.tiles.some(j=>side(j).some(n=>derive(s).net[n]))}).sort((p,q)=>gapTo(p,mk)-gapTo(q,mk))[0]
 if(lone!=null){A({kind:'build',name:'house',i:lone});assert.ok(!derive(s).conn.has(lone));A({kind:'road',a:lone,b:mk});assert.ok(derive(s).conn.has(lone),'a road to a linked market led nowhere');A({kind:'remove',i:lone})}
 // meat alone feeds them as well as fish, and nothing but a food does
 for(const g of ['meat','bread','cheese','fish','grain','milk']){
 for(const f of Object.keys(foods))I.stock[f]=0
 I.stock[g]=20;s.b[h].bad=0;s.b[h].pop=2;wait(20);assert.equal(s.b[h].bad,0,g+' did not feed them');assert.ok(I.stock[g]<20)
 }
 for(const f of Object.keys(foods))I.stock[f]=0;I.stock.honey=20;wait(20);assert.ok(s.b[h].bad>0)
 // raw grain waits until the dishes are gone; a varied table raises the taxes
 Object.assign(I.stock,{grain:20,fish:20,meat:20,bread:20});wait(20);assert.equal(I.stock.grain,20)
 assert.equal(dishes(I).length,3);assert.equal(cheer(I),.1)
 const t3=finance(s,me).tax;I.stock.meat=I.stock.bread=0;assert.ok(t3>finance(s,me).tax*1.09)
 // ornaments near a house: different kinds count, a row of one kind does not, and five are enough
 {const l=near(h,3).filter(i=>s.t[i]=='.'&&derive(s).occ[i]<0&&!s.roads[i]),coin=s.co[me].coin;assert.ok(l.length>6);s.co[me].coin=5000;const t0=finance(s,me);A({kind:'build',name:'hedge',i:l[0]});const t1=finance(s,me).tax;assert.ok(t1>t0.tax);assert.equal(finance(s,me).upkeep,t0.upkeep);A({kind:'build',name:'hedge',i:l[1]});assert.equal(finance(s,me).tax,t1)
  const o={};for(const [q,n] of ['flowers','bench','crates','wall','bunting','statue'].entries())s.b[l[q+2]]={n,rot:0};s.ver++;assert.equal(charm(s,h),.05);for(const i of l.slice(0,8)){delete s.b[i];o[i]=1}s.ver++;assert.equal(charm(s,h),0);s.co[me].coin=coin}
 // a wooden house is rebuilt in stone with everyone inside, by the button or by placing one on it
 const pop=s.b[h].pop,was=capOf(s.b[h]),st=I.stock.stone;A({kind:'build',name:'stonehouse',i:h})
 assert.equal(s.b[h].lv,2);assert.equal(s.b[h].pop,pop);assert.equal(I.stock.stone,st-3);assert.ok(capOf(s.b[h])>was)
 assert.throws(()=>A({kind:'upgrade',i:h}),/further/)
 const h2=linked('stonehouse',h);A({kind:'build',name:'stonehouse',i:h2});assert.equal(s.b[h2].n,'house');assert.equal(s.b[h2].lv,2)
 // only stone houses take merchants
 for(const [a,lv] of [[h,2],[h2,1]])Object.assign(s.b[a],{tier:1,pop:9,lv,bad:0})
 fill();for(const n of ['chapel','tavern'])A({kind:'build',name:n,i:linked(n,h)})
 for(let k=0;k<60;k++){fill();Object.assign(I.stock,{fish:40,cloth:40,sugar:40,finery:40});wait(5)}
 assert.equal(s.b[h].tier,2);assert.equal(s.b[h2].tier,1);assert.match(s.b[h2].st,/stone house/)
 // a warehouse is raised twice, and holds more each time
 fill();const w=linked('warehouse');A({kind:'build',name:'warehouse',i:w});const c1=derive(s).cap[PINE]
 fill();A({kind:'upgrade',i:w});const c2=derive(s).cap[PINE];fill();A({kind:'upgrade',i:w});const c3=derive(s).cap[PINE]
 assert.deepEqual([c2-c1,c3-c2],[50,70]);assert.throws(()=>A({kind:'upgrade',i:w}),/further/)
 console.log('Food, stone houses and warehouses ok')

 // --- roads by the drag, bridges, areas ---------------------------------------------------
 const net=()=>[...Array(N).keys()].filter(i=>s.roads[i]),water=[...Array(N).keys()].filter(i=>s.isle[i]===PINE&&s.t[i]=='=');assert.ok(water.length>5,'no river on the home island')
 fill();s.co[me].coin=9000
 // straight over the river, from one bank to the other
 const over=water.map(i=>[i-W,i+W]).concat(water.map(i=>[i-1,i+1])).find(q=>q.every(j=>s.t[j]=='.'&&s.seen[j]&&derive(s).occ[j]<0&&!s.roads[j]))
 const plan=planRoad(s,me,...over);assert.equal(plan.bridges,1);assert.equal(plan.cost.coin,30);assert.equal(plan.cost.timber,1)
 const n0=net().length,coin0=s.co[me].coin;A({kind:'road',a:over[0],b:over[1]});assert.equal(net().length,n0+3);assert.equal(s.co[me].coin,coin0-30)
 assert.throws(()=>A({kind:'build',name:'house',i:water.find(i=>!s.roads[i])}),/grass|occupied|island/)
 // a long drag goes round what stands in the way, and never through a building
 const far_=[...Array(N).keys()].filter(i=>s.isle[i]===PINE&&s.t[i]=='.'&&derive(s).occ[i]<0&&!s.roads[i]).map(i=>[planRoad(s,me,door,i),i]).filter(([p])=>!p.err&&p.tiles.length>8)[0]
 assert.ok(far_,'no long road');for(let q=1;q<far_[0].path.length;q++)assert.ok(side(far_[0].path[q]).includes(far_[0].path[q-1]))
 for(const j of far_[0].tiles)assert.ok(derive(s).occ[j]<0)
 A({kind:'road',a:door,b:far_[1]});assert.ok(derive(s).net[far_[1]])
 // lift it again by the box, and no building goes with it
 const count=Object.keys(s.b).length,[x0,x1,y0,y1]=[0,W-1,0,H-1]
 A({kind:'area',op:'unroad',a:y0*W+x0,b:y1*W+x1});assert.equal(net().length,0);assert.equal(Object.keys(s.b).length,count)
 // plant a wood, wait for it to grow, fell it
 const open_=[...Array(N).keys()].find(i=>s.isle[i]===PINE&&box(i,i+2+2*W).every(j=>s.t[j]=='.'&&derive(s).occ[j]<0))
 A({kind:'area',op:'plant',a:open_+2+2*W,b:open_});assert.equal(box(open_,open_+2+2*W).filter(j=>s.t[j]=='T').length,9);assert.equal(Object.keys(s.young).length,9)
 // felled too young they give nothing
 {const had=I.stock.timber;A({kind:'area',op:'clear',a:open_,b:open_});assert.equal(I.stock.timber,had);A({kind:'area',op:'plant',a:open_,b:open_})}
 for(let k=0;k<GROW+40;k++)advance(s);assert.equal(Object.keys(s.young).length,0)
 I.stock.timber=0;const felled=A({kind:'area',op:'clear',a:open_,b:open_+2+2*W});assert.equal(felled.n,9);assert.ok(I.stock.timber>=18)
 assert.throws(()=>A({kind:'area',op:'clear',a:open_,b:open_}),/No trees/)
 // the raise tool rebuilds every wooden house in the box it can pay for
 fill();for(let k=0;k<3;k++)A({kind:'build',name:'house',i:site('house')})
 A({kind:'area',op:'upgrade',a:0,b:N-1});assert.ok(Object.values(s.b).every(o=>o.n!='house'||o.lv==2))
 console.log('Roads, bridges, woods and areas ok')
}

// --- islands with several owners ----------------------------------------------------------------
{
 s=fresh(SEED);s.noai=s.nofolk=true
 const a=act(s,{kind:'join',name:'Gulls'}),b=act(s,{kind:'join',name:'Terns'}),great=s.isles.findIndex(I=>I.shared);assert.ok(great>=0)
 s.seen.fill(true);for(const c of [a,b])s.co[c].coin=9000
 me=a;settle(0,PINE,'hall');unloadAll(0);me=b;settle(1,THORN,'hall');unloadAll(1)
 const go=(p,k,far)=>{ // found an outpost on k, as far from everyone else there as it can
 s.ships[p].cargo={timber:8,tools:3}
 const there=Object.keys(s.b).filter(q=>s.isle[q]==k).map(q=>xy(+q)),d=i=>Math.min(99,...there.map(([x,y])=>Math.hypot(x-xy(i)[0],y-xy(i)[1])))
 const list=[...Array(N).keys()].filter(i=>s.isle[i]===k&&footprint(i,'outpost').every(j=>s.isle[j]===k&&s.t[j]=='.'&&derive(s).occ[j]<0)&&footprint(i,'outpost').some(j=>side(j).some(q=>s.t[q]=='~'))).sort((p,q)=>d(q)-d(p))
 const i=far?list[0]:list.at(-1),sea=near(i,4).find(j=>s.t[j]=='~');s.ships[p].at=sea;s.ships[p].path=[];s.ver++
 A({kind:'build',name:'outpost',i});return i
 }
 me=a;const first=go(0,great,true),land=s.isle.filter(k=>k===great).length
 assert.equal(s.isles[great].owner,a)
 me=b;assert.throws(()=>go(1,great,false),/Too close/)
 const second=go(1,great,true),part=s.isle[second]
 assert.notEqual(part,great);assert.equal(s.isles[part].owner,b);assert.equal(s.isles[great].owner,a);assert.equal(s.isles[part].of,great)
 assert.equal(s.isle.filter(k=>k===great||k===part).length,land);assert.ok(s.isle.filter(k=>k===part).length>=30&&s.isle.filter(k=>k===great).length>=30)
 assert.ok(!s.isles[part].stock.timber);assert.throws(()=>A({kind:'build',name:'road',i:near(first,3).find(j=>s.isle[j]===great&&s.t[j]=='.'&&derive(s).occ[j]<0)}),/belongs to Gulls/)
 // a home island is closed until its owner opens it
 assert.throws(()=>go(1,PINE,true),/belongs to Gulls/)
 me=a;A({kind:'welcome',isle:PINE,on:true});me=b;const guest=go(1,PINE,true);assert.equal(s.isles[s.isle[guest]].owner,b);assert.equal(s.isles[PINE].owner,a)
 for(let t=0;t<600;t++)advance(s)
 assert.equal(migrate(JSON.parse(JSON.stringify(s))).isles.length,s.isles.length)
 console.log('Shared islands ok')
}

// --- the big island of four corners: a corner each, never the game's own companies -------------------
{
 for(const seed of [1,2,3,4,5,6]){
  const w=fresh(seed),C=w.isles.flatMap((I,k)=>I.four?[k]:[]);assert.equal(C.length,4);assert.equal(new Set(C.map(k=>w.isles[k].four)).size,1);assert.equal(new Set(C.map(k=>w.isles[k].name)).size,4)
  const land=k=>w.isle.filter(v=>v===k).length,most=Math.max(...w.isles.map((I,k)=>I.four?0:land(k)));assert.ok(C.reduce((t,k)=>t+land(k),0)>2*most,'the big island is not big')
  for(const k of C)assert.ok(land(k)>=520&&w.t.filter((g,i)=>g=='.'&&w.isle[i]===k).length>=330,'a corner is small: seed '+seed+' '+land(k))
  // the rock lets a road through in four places, one between each two corners side by side, and each is three tiles wide
  const walk=i=>C.includes(w.isle[i])&&'.T='.includes(w.t[i]),over=[];for(let i=0;i<N;i++)if(walk(i))for(const j of [i+1,i+W])if(walk(j)&&w.isle[j]!==w.isle[i])over.push([i,[w.isle[i],w.isle[j]].sort().join()])
  const pairs={};for(const [,p] of over)pairs[p]=(pairs[p]||0)+1
  assert.equal(Object.keys(pairs).length,4,'seed '+seed+' '+JSON.stringify(pairs));for(const p in pairs){const l=over.filter(o=>o[1]==p).map(([i])=>xy(i));assert.ok(pairs[p]>=3&&l.every(a=>l.every(b=>Math.hypot(a[0]-b[0],a[1]-b[1])<=6)),'seed '+seed+' pass '+p+' '+JSON.stringify(l))}
 }
 s=fresh(SEED);s.rivals=3;me=act(s,{kind:'join',name:'Gulls',where:'corner'});const a=me,b=act(s,{kind:'join',name:'Terns',where:'corner'}),C=s.isles.flatMap((I,k)=>I.four?[k]:[])
 const at_=c=>s.isles[s.isle[near(s.ships.find(p=>p.owner===c).at,4).find(j=>s.isle[j]>=0)]];assert.ok(at_(a).four&&at_(b).four&&at_(a)!==at_(b),'they start off two corners')
 s.seen.fill(true);for(const c of [a,b])s.co[c].coin=9000
 const found=(c,k,name)=>{const p=s.ships.find(q=>q.owner===c);p.cargo={timber:8,tools:3};let e;for(let i=0;i<N;i++){const f=s.isle[i]===k&&footprint(i,name);if(!f||!f.every(j=>s.isle[j]===k&&s.t[j]=='.'&&derive(s).occ[j]<0)||!f.some(j=>side(j).some(q=>s.t[q]=='~')))continue;p.at=near(i,4).find(j=>s.t[j]=='~');p.path=[];act(s,{who:c,kind:'build',name,i});return i}assert.fail('no site')}
 const kA=s.isles.indexOf(at_(a)),kB=s.isles.indexOf(at_(b)),hA=found(a,kA,'hall'),hB=found(b,kB,'hall'),spare=C.find(k=>k!=kA&&k!=kB)
 assert.throws(()=>found(a,spare,'outpost'),/One corner each/);assert.throws(()=>found(a,kB,'outpost'),/One corner each/);assert.throws(()=>act(s,{who:a,kind:'welcome',isle:kA,on:true}),/alone/)
 const far=s.isles.findIndex(I=>!I.four&&!I.owner&&!I.folk);found(a,far,'outpost');assert.throws(()=>found(a,spare,'outpost'),/One corner each/)
 // a company from another island may take one of those left; the game's own may not
 const d=act(s,{kind:'join',name:'Skuas'});s.co[d].coin=9000;found(d,s.isles.findIndex(I=>I.start&&!I.owner),'hall');found(d,spare,'outpost');assert.equal(s.isles[spare].owner,d)
 const last=C.find(k=>!s.isles[k].owner),ai=Object.keys(s.co).find(c=>s.co[c].ai&&!s.co[c].folk);assert.throws(()=>{s.co[ai].coin=9000;found(ai,last,'outpost')},/for the players/)
 for(let t=0;t<1500;t++)advance(s);assert.ok(C.every(k=>!s.co[s.isles[k].owner]?.ai)&&!s.isles[last].owner)
 assert.equal(migrate(JSON.parse(JSON.stringify(s))).isles.filter(I=>I.four).length,4)
 console.log('Four corners ok')
}

// --- carts: built at a cartwright's, by road to a neighbor's door, in the fleet with the ships ----------
{
 s=fresh(SEED);s.noai=s.nofolk=true;const a=act(s,{kind:'join',name:'Gulls'}),b=act(s,{kind:'join',name:'Terns'}),C=s.isles.flatMap((I,k)=>I.four?[k]:[]),[kA,kB]=C;me=a
 // a strip of grass over the pass, a hall at each end of it and one road between them
 const T=(x,y)=>y*W+x,X=80,Y=70;s.seen.fill(true);for(let y=Y-3;y<=Y+6;y++)for(let x=X-12;x<=X+14;x++){s.t[T(x,y)]='.';s.isle[T(x,y)]=x<X?kA:kB}
 for(const [k,c,i] of [[kA,a,T(X-10,Y)],[kB,b,T(X+9,Y)]]){s.isles[k].owner=c;s.co[c].coin=5000;s.co[c].level=1;s.b[i]={n:k==kA?'hall':'outpost',rot:0};s.isles[k].stock={timber:30}}
 for(let x=X-7;x<X+9;x++)s.roads[T(x,Y+1)]=1;s.ver++
 A({kind:'build',name:'cartwright',i:T(X-5,Y+2)});const shop=T(X-5,Y+2)
 A({kind:'launch',i:shop});const n=s.ships.length-1,p=s.ships[n],coin=s.co[a].coin;assert.ok(p.cart&&s.roads[p.at]&&p.owner===a);assert.equal(finance(s,a).ships,12+4)
 // two kinds of goods, twenty of each; it takes no room in the count of ships, and founds nothing
 s.isles[kA].stock={cloth:40,fish:40,stone:40,timber:40}
 A({kind:'sail',ship:n,i:T(X-10,Y)});while(p.path.length)advance(s);assert.equal(dockedAt(s,p.at),kA);assert.equal(p.st,'Standing by')
 A({kind:'cargo',ship:n,good:'cloth',n:99});assert.equal(p.cargo.cloth,20);A({kind:'cargo',ship:n,good:'fish',n:5});assert.throws(()=>A({kind:'cargo',ship:n,good:'stone',n:5}),/full/);A({kind:'cargo',ship:n,good:'fish',n:-5})
 assert.throws(()=>A({kind:'sail',ship:n,i:s.t.indexOf('~')}),/keeps to the roads/)
 // over the border to the neighbor's door, and trade by their orders
 s.isles[kB].buy={cloth:30};s.isles[kB].sell={timber:5};A({kind:'sail',ship:n,i:T(X+9,Y)});assert.match(p.st,/^Bound for/);let t=0;while(p.path.length&&t++<99){advance(s);assert.ok(s.roads[p.at])}
 assert.equal(dockedAt(s,p.at),kB);const was=s.co[a].coin;A({kind:'cargo',ship:n,good:'cloth',n:-20});assert.equal(Math.round(s.co[a].coin-was),20*goods.cloth.price);assert.equal(s.isles[kB].stock.cloth,20)
 // a route of its own idea, there and back
 s.isles[kB].stock={timber:30};s.isles[kB].buy={cloth:40};s.isles[kA].stock={cloth:60};const R_=suggestRoutes(s,a,p);assert.ok(!R_.err,R_.err);assert.deepEqual(new Set(R_.ideas[0].stops.map(q=>q.isle)),new Set([kA,kB]));assert.ok(R_.ideas[0].stops.every(q=>Object.values(q.load).every(v=>v<=20)))
 assert.throws(()=>A({kind:'route',ship:n,on:true,stops:[...R_.ideas[0].stops,R_.ideas[0].stops[0]]}),/2 stops/)
 A({kind:'route',ship:n,on:true,stops:R_.ideas[0].stops});for(let t=0;t<200;t++)advance(s);assert.ok(s.isles[kB].stock.cloth>=20,JSON.stringify([p,s.isles[kB].stock]))
 // the road goes: it waits and says so, and goes on when the road is back
 A({kind:'remove',i:T(X-1,Y+1)});for(let t=0;t<120;t++)advance(s);assert.match(p.st,/No road to|gone|Waiting/);assert.ok(!('path' in p&&p.path.length))
 assert.ok(suggestRoutes(s,a,p).err);s.isles[kB].stock.cloth=0;s.isles[kA].stock.cloth=60;s.roads[T(X-1,Y+1)]=1;s.ver++;for(let t=0;t<200;t++)advance(s);assert.ok(s.isles[kB].stock.cloth>0||p.cargo.cloth>0)
 A({kind:'anchor',ship:n});assert.ok(!p.path.length&&!p.route.on)
 // its road taken up under it, it goes to the nearest; four and no more; a saved world keeps them on land
 const under=p.at;if(s.isles[s.isle[under]].owner===a){A({kind:'remove',i:under});advance(s);assert.ok(s.roads[p.at])}
 s.co[a].coin=5000;s.isles[kA].stock.timber=60;for(let q=0;q<3;q++)A({kind:'launch',i:shop});assert.throws(()=>A({kind:'launch',i:shop}),/4 carts/);assert.equal(new Set(s.ships.filter(q=>q.cart).map(q=>q.name)).size,4)
 const back=migrate(JSON.parse(JSON.stringify(s)));assert.ok(back.ships.filter(q=>q.cart).every((q,k)=>back.roads[q.at]))
 // a cart with timber and tools aboard is no ship: it cannot settle
 const near_=s.ships.filter(q=>q.owner===a&&!q.cart);for(const q of near_)q.at=T(1,1);p.cargo={timber:8,tools:3};s.co[a].level=1;assert.ok(near_.length);for(let i=0;i<N;i++){if(s.isle[i]===C[2]){const e=canBuild(s,a,'outpost',i).err;assert.ok(e)}}
 // to the Great Beacon on the neighbor's land, by the road at its foot, and what it carries counts
 s.co[a].level=0;p.route.on=false;const lamp=T(X+3,Y-3);s.b[lamp]={n:'beacon',rot:0,fund:{}};s.ver++;p.cargo={stone:15}
 assert.equal(giveable(s,a,lamp,'stone').n,0);assert.throws(()=>A({kind:'sail',ship:n,i:lamp}),/No road touches/)
 const low=Math.max(...footprint(lamp,'beacon').map(j=>xy(j)[1]));for(let y=low+1;y<=Y;y++)s.roads[T(X+3,y)]=1;s.ver++
 A({kind:'sail',ship:n,i:lamp});assert.match(p.st,/Great Beacon/);for(let t=0;t<200;t++)advance(s);assert.ok(foot(s,lamp).has(p.at));assert.match(giveable(s,a,lamp,'stone').from,/cart/)
 A({kind:'give',i:lamp,good:'stone',n:10});assert.equal(s.b[lamp].fund.stone,10);assert.equal(p.cargo.stone,5)
 console.log('Carts ok')
}

// --- ships' errands: the outpost kit, everything home; and orders that cost money for nothing ---------------------
{
 s=fresh(SEED);s.noai=s.nofolk=true;me=act(s,{kind:'join',name:'Gulls'});s.seen.fill(true)
 const free=k=>[...Array(N).keys()].find(i=>{const f=footprint(i,'hall');return f&&f.every(j=>s.isle[j]==k&&s.t[j]=='.')&&near(i,3).some(j=>s.t[j]=='~')})
 const [kA,kB]=s.isles.map((I,k)=>k).filter(k=>!s.isles[k].four&&!s.isles[k].folk&&free(k)!=null),n=s.ships.findIndex(p=>p.owner===me),p=s.ships[n];assert.ok(kB!=null)
 for(const [k,b] of [[kA,'hall'],[kB,'outpost']]){s.isles[k].owner=me;s.b[free(k)]={n:b,rot:0};s.isles[k].stock={}}
 s.co[me].coin=9000;s.ver++;const lie=[...docks(s,kB)].find(j=>!claims(s,p).has(j));p.at=lie;p.path=[];p.cargo={}
 // nowhere has a kit; then the one port that does, there and back, with room made in a boat's four places
 assert.throws(()=>A({kind:'kit',ship:n,i:lie}),/No outpost kit/);s.isles[kA].stock={timber:50,tools:9,fish:30};p.boat=true;p.cargo={cloth:3,wool:3,ore:3}
 assert.equal(kitPort(s,me,p),kA);A({kind:'kit',ship:n,i:lie});assert.match(p.st,/Fetching/);let t=0;while((p.errand||p.path.length)&&t++<2000)advance(s)
 assert.equal(p.cargo.timber,KIT.timber);assert.equal(p.cargo.tools,KIT.tools);assert.equal(p.cargo.fish,KIT.food);assert.ok(near(lie,3).includes(p.at));assert.ok(Object.keys(p.cargo).length<=4)
 // a new order calls it off
 p.cargo={};A({kind:'kit',ship:n,i:lie});A({kind:'anchor',ship:n});assert.ok(!p.errand)
 // everything home: what an island can spare, never what it needs, and nothing home has no room for
 assert.throws(()=>A({kind:'route',ship:n,on:true,stops:[{isle:s.isles.findIndex(I=>!I.owner),all:'take'}]}))
 const cap=derive(s).cap[kA];p.cargo={};s.isles[kA].stock={ore:cap};s.isles[kB].stock={ore:40,cloth:25,wool:20,timber:cap,fish:12};s.isles[kB].buy={wool:15}
 const spare=surplus(s,kB);assert.equal(spare.wool,5);assert.equal(spare.cloth,25);assert.ok(spare.timber<cap)
 A({kind:'route',ship:n,on:true,stops:[{isle:kB,all:'take'},{isle:kA,all:'give'}]});for(let t=0;t<3000;t++){advance(s);assert.ok(!p.cargo.ore)}
 assert.ok(s.isles[kA].stock.cloth>=25);assert.equal(s.isles[kB].stock.ore,40);assert.equal(s.isles[kB].stock.wool,15);assert.ok(s.isles[kA].stock.timber>0)
 // it takes only what sits idle: the houses there keep what lets their people rise
 const h=[...Array(N).keys()].find(i=>s.isle[i]==kB&&s.t[i]=='.'&&derive(s).occ[i]<0);s.b[h]={n:'house',rot:0,tier:0,pop:4,bad:0};s.co[me].level=1;s.ver++;assert.ok(uses(s,kB).has('cloth'));s.isles[kB].stock.cloth=10;assert.ok(!surplus(s,kB).cloth)
 // orders for nothing: what nobody uses, and what a ship takes away again
 const no=needless(s,kB);assert.match(no.ore,/carries it away/);assert.ok(!no.cloth&&!no.tools)
 A({kind:'route',ship:n,on:true,stops:[{isle:kB,load:{cloth:30}},{isle:kA,unload:{cloth:90}}]});assert.match(needless(s,kB).cloth,/carries it away/);assert.match(needless(s,kB).glass,/Nobody/)
 // upgrades paused: nobody rises and nothing is spent on it, but the one house picked does, one step
 s.b[h].pop=4;s.co[me].level=1;const two=[...Array(N).keys()].find(i=>s.isle[i]==kB&&s.t[i]=='.'&&derive(s).occ[i]<0&&i!=h);s.b[two]={n:'house',rot:0,tier:0,pop:4,bad:0}
 A({kind:'hold',isle:kB,on:true});assert.ok(s.isles[kB].held&&heldBack(s,h)&&!uses(s,kB).has('cloth'));A({kind:'rise',i:h,on:true});assert.ok(!heldBack(s,h)&&heldBack(s,two)&&uses(s,kB).has('cloth'))
 assert.throws(()=>A({kind:'rise',i:free(kA)??0,on:true}));A({kind:'hold',isle:kB,on:false});assert.ok(!s.b[h].rise&&!s.isles[kB].held);assert.throws(()=>A({kind:'hold',isle:s.isles.findIndex(I=>!I.owner),on:true}))
 // selling a ship: at a port of one's own, empty, and never the only one; the others keep their numbers
 {const u=structuredClone(s),n=u.ships.findIndex(p=>p.owner===me&&!p.cart),p=u.ships[n],port=Object.keys(u.b).find(a=>u.b[a].n=='hall'&&u.isles[u.isle[a]].owner===me),sell=()=>act(u,{kind:'sell',who:me,ship:n})
 assert.ok(port);p.path=[];p.route.on=false;p.at=[...docks(u,u.isle[port])][0];p.cargo={};for(const q of u.ships)if(q!==p&&q.owner===me)q.owner='x'
 assert.throws(sell,/only ship/);u.ships.push({...structuredClone(p),name:'Second'});p.cargo={timber:3};assert.throws(sell,/Unload/);p.cargo={}
 const coin=u.co[me].coin,len=u.ships.length;sell();assert.equal(u.co[me].coin,coin+hullOf(p).sale);assert.ok(p.sold&&p.owner!==me);assert.equal(u.ships.length,len);assert.throws(sell);assert.throws(()=>act(u,{kind:'sail',who:me,ship:n,i:p.at}))
 for(let q=0;q<400;q++)advance(u);const back=migrate(JSON.parse(JSON.stringify(u)));assert.ok(back.ships[n].sold&&back.ships.length==len)}
 // a company that begins with a village pays for it, and its checklist ticks as things are done
 {const {steps}=await import('../site/js/world/guide.mjs');for(const seed of [7919,31676]){const u=fresh(seed),id=act(u,{kind:'join',name:'Ann',village:true}),g=u.co[id].guide,done=()=>steps(u,id).filter(x=>x.done).map(x=>x.id),worth=()=>u.co[id].coin
 assert.ok(g&&worth()<2500&&worth()>2000,'coin '+worth());const kinds=Object.values(u.b).filter((o,n)=>u.isles[u.isle[Object.keys(u.b)[n]]].owner===id).map(o=>o.n);for(const n of ['hall','fishery','logger','house'])assert.ok(kinds.includes(n));assert.ok(!kinds.includes('market'))
 if(g.loose!=null){assert.ok(!derive(u).conn.has(g.loose));assert.ok(!done().includes('road'))}assert.ok(!done().includes('market'))
 for(let q=0;q<1200;q++)advance(u);assert.ok(census(u,id).all>=4,'patient')
 act(u,{who:id,kind:'build',name:'market',i:g.market[0],rot:g.market[1]});assert.ok(done().includes('market'),'the spot kept for the market is a good one')
 const p=u.ships.find(p=>p.owner===id);assert.ok(!done().includes('sail'));act(u,{who:id,kind:'sail',ship:u.ships.indexOf(p),i:near(p.at,9).find(j=>u.t[j]=='~'&&u.seen[j]&&Math.hypot(j%W-p.at%W,Math.floor(j/W)-Math.floor(p.at/W))>6)});for(let q=0;q<60;q++)advance(u);assert.ok(done().includes('sail'))
 assert.ok(steps(u,id,new Set(['look'])).find(x=>x.id=='look').done);const v=migrate(JSON.parse(JSON.stringify(u)));assert.deepEqual(v.co[id].guide,g)}
 const u=fresh(5),id=act(u,{kind:'join',name:'Bo'});assert.ok(!u.co[id].guide&&steps(u,id).length==0)}
 // merchants who go without leave their house to those below, and it remembers why until they are back
 {const u=structuredClone(s);u.ver++;const a=Object.keys(u.b).find(a=>u.b[a].n=='house'&&derive(u).conn.has(+a));assert.ok(a);const o=u.b[a];Object.assign(o,{tier:2,lv:2,pop:3,bad:0});delete o.fell
 const I=u.isles[u.isle[a]];for(let q=0;q<800&&o.tier==2;q++){I.stock={};advance(u)}
 assert.equal(o.tier,1);assert.equal(o.fell.from,2);assert.ok(o.fell.why.length);for(let q=0;q<1600&&o.tier;q++){I.stock={};advance(u)}assert.equal(o.tier,0);assert.equal(o.fell.from,2);assert.ok(migrate(JSON.parse(JSON.stringify(u))).b[a].fell)}
 // a gift of coin from player to player
 {const u=structuredClone(s);const him=act(u,{kind:'join',name:'Friend'})??Object.keys(u.co).find(c=>u.co[c].name=='Friend');u.co[me].coin=300;const had=u.co[him].coin
 act(u,{kind:'present',who:me,to:him,n:100});assert.equal(u.co[me].coin,200);assert.equal(u.co[him].coin,had+100);assert.equal(u.co[him].fin.cur.gifts,100);assert.equal(u.co[me].fin.cur.gifts,-100)
 for(const [to,n] of [[him,201],[him,-5],[him,1.5],[me,10],['ai',10],['toString',10]])assert.throws(()=>act(u,{kind:'present',who:me,to,n}),undefined,to+n);assert.equal(u.co[me].coin,200)}
 // coin kept back is out of the traders' reach
 s.co[me].coin=9000;A({kind:'purse',n:8990});assert.equal(purse(s.co[me]),s.co[me].coin-8990);assert.throws(()=>A({kind:'purse',n:-1}));A({kind:'purse',n:0});assert.ok(!('keep' in s.co[me]))
 // the water that counts: beyond a fishery's pier whichever way it lies, and beside a shipyard or a glassworks
 const T=(x,y)=>y*W+x;for(let y=2;y<22;y++)for(let x=2;x<22;x++){s.t[T(x,y)]=x>=8&&x<14&&y>=8&&y<14?'.':'~';s.isle[T(x,y)]=s.t[T(x,y)]=='.'?kB:-1}
 for(const i in s.b)if(i%W<24&&i/W<24)delete s.b[i];s.ver++
 for(const [n,x,y,rot,i,q] of [['fishery',13,9,0,T(15,9),0],['fishery',7,9,0,T(6,9),2],['fishery',9,13,1,T(9,15),1],['fishery',9,7,1,T(9,6),3],['glassworks',12,9,0,T(14,9),0],['shipyard',9,12,0,T(10,14),1]]){
 s.b[T(x,y)]={n,rot};s.ver++;assert.deepEqual(waterside(s,T(x,y)),{i,side:q},n+x+','+y);delete s.b[T(x,y)]}
 s.b[T(10,10)]={n:'glassworks',rot:0};s.ver++;assert.equal(waterside(s,T(10,10)),null);assert.equal(waterside(s,Object.keys(s.b).find(a=>s.b[a].n=='hall')),null)
 const {landings}=await import("../site/js/world/town.mjs"),{turned,table}=await import("../site/js/world/turn.mjs") // and it stays the water beside its building when the camera turns
 s.b[T(13,9)]={n:'fishery',rot:0};s.b[T(9,7)]={n:'fishery',rot:1};s.b[T(9,12)]={n:'shipyard',rot:0};s.ver++
 for(let q=0;q<4;q++){const u=turned(s,q),M=landings(u),mine=[T(15,9),T(9,6),T(10,14)].map(i=>table(q).to[i]);
  for(const j of mine){const L=M.get(j),[x,y]=xy(j),[a,b]=[[1,0],[0,1],[-1,0],[0,-1]][L.side];assert.equal(u.t[j],'~');assert.ok(derive(u).occ[(y-b)*W+x-a]>=0,'turn '+q)}}
 console.log('Errands and orders ok')
}

// --- better roads: gravel, then cobbles, a grade at a time, and quicker for carts -----------------------------
{
 s=fresh(SEED);s.noai=s.nofolk=true;const a=act(s,{kind:'join',name:'Gulls'}),k=s.isles.findIndex(I=>I.four);me=a
 const T=(x,y)=>y*W+x,X=60,Y=60;s.seen.fill(true);for(let y=Y-3;y<=Y+6;y++)for(let x=X-3;x<=X+40;x++){s.t[T(x,y)]='.';s.isle[T(x,y)]=k}
 s.isles[k].owner=a;s.co[a].coin=5000;s.b[T(X-3,Y-3)]={n:'hall',rot:0};s.isles[k].stock={stone:30};for(let x=X-1;x<X+40;x++)s.roads[T(x,Y)]=1;s.t[T(X+5,Y)]='=';s.ver++
 const box=(x,u)=>({kind:'area',op:'pave',a:T(x,Y-1),b:T(u,Y+1)}),g=x=>s.roads[T(x,Y)]
 assert.throws(()=>A(box(X,X+9)),/to pave there yet/) // not before the Village charter
 s.co[a].level=1;assert.equal(A(box(X,X+9)).n,9);assert.equal(g(X),2);assert.equal(g(X+5),1,'bridges stay planks');assert.equal(s.isles[k].stock.stone,21);assert.equal(s.co[a].coin,5000-45)
 assert.throws(()=>A(box(X,X+9)),/to pave/);s.co[a].level=2
 assert.equal(A(box(X,X+12)).n,3);assert.equal(g(X+12),2);assert.equal(g(X),2,'the poorest go first') // three of dirt, the rest waits
 const r=A(box(X,X+12));assert.equal(r.n,9);assert.match(r.why,/No stone left/);assert.equal(s.isles[k].stock.stone,0);assert.equal(Object.values(s.roads).filter(v=>v==3).length,9)
 // a cart: 40 tiles of dirt, gravel and cobbles
 const time=v=>{for(let x=X-1;x<X+40;x++)s.roads[T(x,Y)]=v;s.t[T(X+5,Y)]='.';s.ver++;s.ships=[{name:'Sorrel',owner:a,cart:true,at:T(X,Y),path:[],cargo:{},route:{on:false,stops:[]}}];A({kind:'sail',ship:0,i:T(X+36,Y)});let n=0;while(s.ships[0].path.length&&n++<200)advance(s);assert.equal(s.ships[0].at,T(X+36,Y));assert.ok(!('run' in s.ships[0]));return n}
 const [d,v,c]=[1,2,3].map(time);assert.deepEqual([d,v,c].map(n=>Math.round(n/6)),[10,8,6]);assert.ok(d>v&&v>c)
 // it takes the longer way when that is the quicker one
 for(let x=X;x<X+31;x++)s.roads[T(x,Y+2)]=3;for(const x of [X,X+30])s.roads[T(x,Y+1)]=3;for(let x=X-1;x<X+40;x++)s.roads[T(x,Y)]=1;s.ver++;assert.ok(trail(s,T(X,Y),new Set([T(X+30,Y)])).includes(T(X+9,Y+2)))
 console.log('Better roads ok')
}
// --- who lives in a house: numbers that differ on an island, and stay --------------------------------------------
{
 const l=Object.values(s.b);for(let q=0;q<5;q++)s.b[20*W+20+q*3]={n:'house',rot:0,tier:0,pop:2,bad:0};const kk=s.isle[20*W+20];for(let q=0;q<5;q++)s.isle[20*W+20+q*3]=0
 settleIn(s);const who=()=>[0,1,2,3,4].map(q=>s.b[20*W+20+q*3]?.who);assert.deepEqual([...who()].sort(),[0,1,2,3,4]);const was=who();delete s.b[20*W+23];settleIn(s);assert.equal(who()[4],was[4]);s.b[20*W+23]={n:'house',rot:0,tier:2,pop:2,bad:0};settleIn(s);assert.equal(who()[1],was[1],'the free number goes to the next house')
 console.log('People at home ok')
}

// --- the island people: found, traded with, befriended, lived beside --------------------------------
{
 s=fresh(SEED);me=act(s,{kind:'join',name:'Plovers'});const k=s.isles.findIndex(I=>I.owner=='folk'),f=s.co.folk
 assert.ok(k>=0&&s.isles[k].folk);assert.ok(!s.seen.some((on,j)=>on&&s.isle[j]===k),'their island is charted from the start')
 settle(0,PINE,'hall');s.co[me].level=2;s.co[me].coin=9000
 for(let t=0;t<120*12;t++)advance(s)
 assert.equal(f.level,1);assert.ok(f.coin>=0);assert.ok(census(s,'folk').all>0);assert.equal(census(s).all,census(s,me).all)
 assert.ok((s.isles[k].stock.pearls||0)>0,'no pearls');assert.ok(!canBuild(s,me,'pearler',0).tiles)
 assert.ok(!s.merchant.calls.includes(k))
 // strangers may not settle there; gifts and trade make friends, and friends may
 const P=s.ships[s.ships.findIndex(p=>p.owner===me)],n=s.ships.indexOf(P);s.seen.fill(true)
 assert.equal(mayJoin(s,me,k),false);P.at=[...docks(s,k)].find(j=>!claims(s,P).has(j));P.path=[];P.cargo={bread:20}
 A({kind:'gift',ship:n,good:'bread',n:20});assert.ok(goodwill(s,me)>=300);assert.equal(mood(s,me),1);assert.equal(mayJoin(s,me,k),true)
 const c0=s.co[me].coin;A({kind:'cargo',ship:n,good:'pearls',n:3});assert.equal(P.cargo.pearls,3);assert.equal(s.co[me].coin,c0-225)
 P.cargo={timber:8,tools:3}
 const spot=[...Array(N).keys()].find(i=>{const c0=footprint(i,'outpost');if(!c0||s.isle[i]!==k)return false;const sea=near(i,3).find(j=>s.t[j]=='~');if(sea==null)return false;P.at=sea;return !canBuild(s,me,'outpost',i).err})
 assert.ok(spot!=null,'no room to live beside them');A({kind:'build',name:'outpost',i:spot});assert.equal(s.isles[s.isle[spot]].owner,me)
 for(let t=0;t<120*4;t++)advance(s);assert.equal(s.isles[k].owner,'folk');assert.ok(census(s,'folk').all>0)
 console.log('Island people ok · '+f.name+' · '+JSON.stringify(census(s,'folk').by))
}
}
// --- glass, and spirits named after the island they are made on --------------------------------------
if(!only||only=='rules'){
 const s=fresh(SEED),me=join(s,'Stills'),kinds={},has=(I,...l)=>l.some(c=>I.crops.includes(c))
 for(const I of s.isles)if(!I.folk)I.owner=me
 s.co[me].level=3;s.co[me].coin=1e5;s.seen.fill(true)
 const plot=(k,n,ok=()=>true)=>{for(let i=0;i<N;i++)if(s.isle[i]==k){const c=footprint(i,n);if(c&&c.every(j=>s.isle[j]==k&&s.t[j]=='.'&&derive(s).occ[j]<0)&&ok(i))return i}}
 for(const [kind,fits] of [['rum',I=>has(I,'cane')],['brandy',I=>has(I,'apple')&&!has(I,'cane')],['mead',I=>!has(I,'apple','cane')]]){
  const room_=k=>plot(k,'warehouse',i=>near(i,3).every(j=>s.t[j]=='.')),k=s.isles.findIndex((I,k)=>!I.folk&&fits(I)&&room_(k)!=null),I=s.isles[k],d=room_(k);assert.ok(d!=null)
  s.b[d]={n:'warehouse',rot:0,since:0};s.ver++;I.stock={timber:30,stone:30,tools:10,glass:5,apple:5}
  const i=plot(k,'distillery',i=>footprint(i,'distillery').some(j=>side(j).some(q=>derive(s).occ[q]===d)));act(s,{who:me,kind:'build',name:'distillery',i,rot:0});assert.ok(derive(s).conn.has(i))
  const g=kinds[kind]=brandOf(s,k);assert.equal(goods[g].name,I.name+' '+spirits[kind]);assert.ok(wares(s).includes(g)&&!Object.keys(goods).includes(g))
  for(let t=0;t<240&&!(I.stock[g]>=1);t++)advance(s)
  assert.ok(I.stock[g]>=1,'nothing came of it: '+s.b[i].st);assert.ok([0,2.5].some(n=>Math.abs(I.stock.apple-n)<1e-6),'two and a half baskets a bottle')
  // out of anything sweet it says so, and honey will do
  I.stock.apple=0;s.b[i].p=0;advance(s);assert.match(s.b[i].st,/Needs sugar or honey or apples/);I.stock.honey=1;advance(s);assert.ok(I.stock.honey<1e-9)
 }
 const [a,b,c]=Object.values(kinds),I=s.isles[+c.slice(6)];I.stock={};assert.equal(relish(s,I),0)
 for(const [g,v] of [[a,.1],[b,.15],[c,.2]]){I.stock[g]=5;assert.ok(Math.abs(relish(s,I)-v)<1e-9)}
 assert.equal(cellar(s,I).length,3);assert.ok(cargoRoom({cargo:{}},a)>0)
 // an old world learns its brands' names again when it is loaded
 goods[a].name='?';migrate(JSON.parse(JSON.stringify(s)));assert.notEqual(goods[a].name,'?')
 console.log('Spirits ok · '+[a,b,c].map(g=>goods[g].name).join(', '))
}
// --- the computer companies: they grow, keep behind the players, and can fill a player's chair -----
if(!only||only=='ai'){
 const {sit,check}=await import('../tools/soak.mjs')
 s=fresh(SEED);s.rivals=2;me=act(s,{kind:'join',name:'Curlews'})
 const people=id=>census(s,id).all
 for(let t=1;t<=120*24;t++){
 advance(s);check(s);if(t%10==5)sit(s,me)
 for(const id of ['ai','ai2'])if(s.co[id]){
 assert.ok(s.co[id].level<=Math.max(0,s.co[me].level-1),id+' is ahead')
 // it stops building houses near three quarters of the leader's people; those under a roof may still fill
 if(t%1200==0)assert.ok(people(id)<=Math.max(40,people(me)*.75)+60,id+' has '+people(id)+' people, the player '+people(me))
 }
 for(const [a,o] of Object.entries(s.b))if(o.n=='beacon')assert.ok(!s.co[s.isles[s.isle[a]].owner].ai)
 }
 assert.ok(s.co.ai&&s.co.ai2&&!s.co.ai3,'two neighbours were asked for')
 assert.ok(s.co[me].level>=2,'the chair only reached '+s.co[me].level);assert.ok(people(me)>=100)
 assert.equal(islands(s,'folk').length,1);assert.ok(islands(s,'ai').length<=2)
 assert.ok(s.isles.filter(I=>!I.owner&&!I.folk).length>=4,'no room left for players')
 console.log('Chair ok · '+JSON.stringify(census(s,me).by)+' · neighbours '+people('ai')+' and '+people('ai2'))
 // at their own pace they earn charters themselves
 s=fresh(SEED+1);s.rivals=1;s.pace=true;me=act(s,{kind:'join',name:'Idlers'})
 for(let t=1;t<=120*20;t++){advance(s);check(s)}
 assert.ok(s.co.ai.own&&s.co.ai.level>=1,'it never earned a charter');assert.equal(s.co[me].level,0)
 // none at all
 s=fresh(SEED);s.rivals=0;act(s,{kind:'join',name:'Hermits'});for(let t=0;t<30;t++)advance(s);assert.ok(!s.co.ai&&s.co.folk)
 console.log('Computer companies ok')
}
if(!only||only=='looks'){
// --- those out walking see each other: told of comings, goings and steps, and of nothing when nothing happens
{
 const line=()=>({l:[],say(e,d){this.l.push(JSON.parse(d))}}),C=new Crowd(cleanWalker),a=line(),b=line(),c=line(),who={name:'Ada <b>',look:plainLook()}
 assert.ok(isWalker('wabc12345')&&!isWalker('w')&&!isWalker('wab/../12345')&&!isWalker('__proto__'))
 C.enter('waaaaaaaa',a);C.enter('wbbbbbbbb',b);C.take({id:'waaaaaaaa',at:[1,2,0,0,0],who});C.take({id:'wbbbbbbbb',who});C.tell();assert.deepEqual(Object.keys(b.l.at(-1).who),['waaaaaaaa'])
 C.take({id:'wbbbbbbbb',at:[3,4,0,0,1]});C.tell();assert.equal(Object.keys(a.l.at(-1).who).length,2);const n=a.l.length;C.tell();C.tell();assert.equal(a.l.length,n)
 C.take({id:'waaaaaaaa',at:[1.5,2,0,0,1]});C.tell();assert.equal(b.l.at(-1).at.waaaaaaaa[0],1.5);assert.ok(!b.l.at(-1).who)
 for(const bad of [{id:'wzzzzzzzz',at:[1,1,0,0,0]},{id:'waaaaaaaa',at:[NaN,1,0,0,0]},{id:'waaaaaaaa',at:[1,900,0,0,0]},{id:'waaaaaaaa',at:'x'},{id:'waaaaaaaa',who:{name:'x',look:{hat:'<script>'}}}])assert.throws(()=>C.take(bad))
 C.enter('wbbbbbbbb',c);C.leave('wbbbbbbbb',b);assert.equal(C.all.size,2);C.leave('wbbbbbbbb',c);C.tell();assert.deepEqual(Object.keys(a.l.at(-1).who),['waaaaaaaa'])
 console.log('Walking together ok')
}
// --- games on a walk: the server is the referee
{
 const who=n=>({name:n,look:plainLook()}),line={say(){}},ids={a:'waaaaaaaa',b:'wbbbbbbbb',c:'wcccccccc'}
 const field=reach=>({hall:{a:1,x:50,y:50,name:'Isle'},x:50,y:50,spots:Array.from({length:40},(_,k)=>[45+k%8,45+Math.floor(k/8),1])})
 const begin=(kind,level='easy',n=3)=>{const C=new Crowd(cleanWalker);let dice=1;C.games=new Games(()=>kind=='hunt'?(dice=dice*16807%2147483647)/2147483647:.01);let t=1e6
  Object.values(ids).slice(0,n).forEach((id,k)=>{C.enter(id,line);C.take({id,at:[50+k*3,50,0,0,0],who:who('ABC'[k])})})
  const go=(id,x,y=50,how=0)=>C.take({id,at:[x,y,0,0,how]}),run=(s=.1)=>{for(let q=0;q<s*10;q++)C.games.step(C.all,t+=100)},G=()=>C.games.g,roles=()=>Object.values(ids).map(id=>G().players[id]?.role).join()
  C.play(ids.a,{do:'start',kind,level,hall:1},field,t);if(n>1){C.play(ids.b,{do:'join'},null,t);if(n>2)C.play(ids.c,{do:'join'},null,t)}
  return {C,go,run,G,roles,play:(id,m)=>C.play(id,m,field,t),now:()=>t}}
 { // tag: a head start, then a touch passes it on, and no touching straight back
  const {C,go,run,G,roles,play}=begin('tag');assert.throws(()=>play(ids.b,{do:'start',kind:'hunt',level:'easy',hall:1}),/on already/);play(ids.a,{do:'begin'});assert.equal(roles(),'it,run,run')
  go(ids.b,50.2);run(HEAD-1);assert.equal(roles(),'it,run,run');run(2);assert.equal(roles(),'run,it,run');run(1.5);assert.equal(roles(),'run,it,run');go(ids.a,60);run(3)
  C.all.delete(ids.b);run(3);assert.equal(roles(),'run,it,run');run(3);assert.ok(!G().players[ids.b]&&roles().includes('it'));run(130);assert.equal(G()?.phase??'over','over')
 }
 { // hide-and-seek: nobody is found while the seeker counts; the found help to seek; the last one out wins
  const {go,run,G,roles,play}=begin('hide');assert.equal(G().eyes,true);run(GATHER+1);assert.equal(G().phase,'hide');assert.equal(roles(),'seek,hide,hide');go(ids.b,50.1);run(5);assert.equal(roles(),'seek,hide,hide');go(ids.b,58,50,3);run(gameLevels.easy.hide)
  assert.equal(G().phase,'play');run(gameLevels.easy.glow-4.5);assert.ok(G().lit);run(6);assert.ok(!G().lit);go(ids.a,57.8);run(.2);assert.equal(roles(),'seek,seek,hide');go(ids.b,56);run(.2);assert.equal(G().phase,'over');assert.match(G().said,/^C held out longest/)
  play(ids.c,{do:'start',kind:'tag',level:'hard',hall:1});assert.equal(G().eyes,false);assert.equal(G().phase,'gather');run(GATHER+1);assert.equal(G().phase,'over');run(16);assert.equal(G(),null)
 }
 { // hiding the pig: put down by hand, or wherever they stand when the time is up
  const {go,run,G,play}=begin('stash');play(ids.a,{do:'begin'});assert.throws(()=>play(ids.b,{do:'put'}));go(ids.a,54);play(ids.a,{do:'put'});assert.deepEqual(G().pigs,[[54,50,0]]);go(ids.b,54.2);run(.2);assert.match(G().said,/^B found the pig/)
  const q=begin('stash');q.play(ids.a,{do:'begin'});q.run(gameLevels.easy.hide+1);assert.equal(q.G().pigs.length,1);q.run(gameLevels.easy.time+1);assert.match(q.G().said,/A wins/)
 }
 { // a hunt alone starts at once, and ends with the last pig
  const {go,run,G,C,now}=begin('hunt','easy',1);assert.equal(G().phase,'play');assert.equal(G().pigs.length,3);for(const p of [...G().pigs]){go(ids.a,p[0],p[1]);run(.2)}assert.match(G().said,/^3 of 3 pigs found in/)
  const v=JSON.parse(JSON.stringify(C.games.view(now())));assert.equal(v.players[ids.a].score,3);assert.ok(v.left<=15e3);assert.throws(()=>C.play(ids.b,{do:'join'},field))
  for(const m of [{do:'start',kind:'__proto__',level:'easy'},{do:'start',kind:'tag',level:'constructor'},{do:'start',kind:'tag',level:'easy',eyes:'no'},{do:'x'},{},null])assert.throws(()=>C.play(ids.a,m,field))
 }
 { // a race: gates in turn, back for whoever crosses the flags, half a minute for the rest, and a time to beat
  const open=new Set();for(let y=20;y<80;y++)for(let x=20;x<80;x++)open.add(y*W+x);const spots=[...open].map(i=>[...xy(i).map(v=>v+.5),1,false]),ground={x:50,y:50,open,spots},inside=r=>({...ground,hall:{a:1,x:50,y:50,name:'Isle'},spots:spots.filter(q=>Math.hypot(q[0]-50,q[1]-50)<(r||28)-1)})
  for(const [k,L] of Object.entries(gameLevels))for(let n=1;n<30;n++){let d=n*77;const w=course(inside(L.reach),L,()=>(d=d*16807%2147483647)/2147483647);assert.equal(w.points.length,L.gates+1);assert.ok(w.flags.length>=1,k+' '+n);assert.equal(new Set(w.points.map(String)).size,w.points.length)}
  const C=new Crowd(cleanWalker),G=()=>C.games.g;let t=1e6;for(const [n,id] of [['Ada',ids.a],['Ben',ids.b]]){C.enter(id,line);C.take({id,at:[50,50,0,0,0],who:who(n)})}
  const go=(id,x,y)=>C.take({id,at:[x,y,0,0,1]}),run=s=>{for(let q=0;q<s*10;q++)C.games.step(C.all,t+=100)},start=()=>{C.play(ids.a,{do:'start',kind:'race',level:'easy',hall:1},inside,t);if(!G().players[ids.b])C.play(ids.b,{do:'join'},null,t);C.play(ids.a,{do:'begin'},null,t);return G().way}
  const w=start(),[g,...rest]=w.points;go(ids.a,...g);run(HEAD-1);assert.equal(G().players[ids.a].gate,0);run(1.5);assert.equal(G().players[ids.a].gate,1)
  const [a,b,c,d]=w.flags[0],m=[(a+c)/2,(b+d)/2],l=Math.hypot(c-a,d-b),u=[(d-b)/l*.3,(a-c)/l*.3];go(ids.b,m[0]-u[0],m[1]-u[1]);run(.1);go(ids.b,m[0]+u[0],m[1]+u[1]);run(.1);assert.equal(G().players[ids.b].back,1);go(ids.b,50,50);run(.3);assert.equal(G().players[ids.b].back,1)
  for(const p of rest){go(ids.a,...p);run(.1)}run(.2);assert.equal(G().players[ids.a].role,'home');assert.match(G().said,/30 s for the rest/);run(31);assert.equal(G().phase,'over');assert.match(G().said,/^Ada wins in .*time to beat/)
  assert.deepEqual(start(),w);run(HEAD+5);for(const id of [ids.a,ids.b])for(const p of w.points){go(id,...p);run(.1)}assert.match(G().said,/^Ada wins .*Best so far: Ada/)
 }
 { // sardines: whoever finds the hiding one hides too, and stays with them; the last one looking loses
  const {go,run,G,roles,play}=begin('sardines');play(ids.a,{do:'begin'});assert.equal(roles(),'hide,seek,seek');go(ids.a,58);run(gameLevels.easy.hide+1);assert.equal(G().phase,'play');assert.deepEqual(G().den,[58,50])
  go(ids.c,57.8);run(.2);assert.equal(roles(),'hide,seek,hide');run(2);go(ids.b,57.5);run(.2);assert.equal(roles(),'hide,hide,hide');assert.match(G().said,/^C found the hiding place first, B last/);assert.match(G().tally,/^C \d+ s · B \d+ s · A hid$/)
  const q=begin('sardines');q.play(ids.a,{do:'begin'});q.go(ids.a,58);q.run(gameLevels.easy.hide+gameLevels.easy.time+2);assert.equal(q.G().said,'Nobody found A')
  const p=begin('sardines');p.play(ids.a,{do:'begin'});p.play(ids.a,{do:'leave'});assert.equal(p.G().phase,'over')
 }
 { // the rest is played on real ground: a town with a hall in it, grass and roads, and sea all round
  const at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:y*W+x,s=fresh(SEED),me=join(s,'Ann'),k=0;s.isles[k].owner=me;s.won=true;s.seen=null
  const x0=60,y0=60;s.b={};s.roads={};const g=[...s.t].fill('~');for(let y=52;y<82;y++)for(let x=50;x<82;x++){g[y*W+x]=(x*7+y*3)%23?'.':'T';s.isle[y*W+x]=k}s.t=g.join('')
  for(let x=54;x<78;x++)s.roads[62*W+x]=1;s.b[at(x0,y0)]={n:'gamehall',rot:0,isle:k};s.b[at(66,60)]={n:'hall',rot:0};for(const x of [56,63,70,73])s.b[at(x,63)]={n:'house',rot:0,tier:0};s.ver=(s.ver||0)+1
  let dice=7;const rand=()=>(dice=dice*16807%2147483647)/2147483647,hall=r=>hallPlace(s,at(x0,y0),r)
  const table=(kind,level,n,where)=>{const C=new Crowd(cleanWalker);C.games=new Games(rand);let t=1e6;const l=Object.values(ids).slice(0,n);l.forEach((id,q)=>{C.enter(id,line);C.take({id,at:[61+q,62.5,0,0,0],who:who('ABC'[q])})});C.play(ids.a,{do:'start',kind,level,hall:at(x0,y0),...(where?{place:where}:{})},hall,t);for(const id of l.slice(1))C.play(id,{do:'join'},null,t);if(n>1)C.play(ids.a,{do:'begin'},null,t)
   return {C,G:()=>C.games.g,go:(id,x,y,z=0,how=0)=>C.take({id,at:[x,y,z,0,how]}),run:(sec,f)=>{for(let q=0;q<sec*10&&C.games.g?.phase=='play';q++){f?.();C.games.step(C.all,t+=100)}},view:()=>JSON.parse(JSON.stringify(C.games.view(t)))}}
  for(const [level,L] of Object.entries(gameLevels)){
   // a photo hunt: whoever stands there has it, by nobody's leave the browsers learn what is in it
   {const {C,G,go,run,view}=table('photo',level,2);assert.ok(!view().pic.by);for(let n=1;n<=L.pics&&G().phase=='play';n++){assert.equal(G().pic.n,n);const [x,y]=G().pic.at;assert.ok(derive(s).occ[at(Math.floor(x),Math.floor(y))]<0);if(n==2)run(L.each+.5);else{go(ids.b,x,y+L.spot*.8);run(.3)}}assert.equal(G().phase,'over');assert.match(G().said,/B wins with/)}
   // sheep: a walker who gets behind them has them all home in time
   {const {C,G,go,run}=table('flock',level,1),S=C.games;assert.equal(S.herd.length,L.sheep);run(L.time,()=>{const p=C.all.get(ids.a).at,b=S.herd.filter(b=>!b.home).sort((u,v)=>Math.hypot(u.x-p[0],u.y-p[1])-Math.hypot(v.x-p[0],v.y-p[1]))[0];if(!b)return;assert.ok(S.ground.has(at(Math.floor(b.x),Math.floor(b.y))))
     const [hx,hy]=S.home(b.x,b.y),D=Math.hypot(hx,hy)||1,ux=-hx/D,uy=-hy/D;let dx=b.x+ux-p[0],dy=b.y+uy-p[1];if(Math.hypot(b.x-p[0],b.y-p[1])<2.2&&dx*ux+dy*uy>.4){const e=(p[0]-b.x)*-uy+(p[1]-b.y)*ux>0?1:-1;dx=ux*.7-uy*e;dy=uy*.7+ux*e}const l=Math.hypot(dx,dy)||1,v=Math.min(l,.21)/l;go(ids.a,p[0]+dx*v,p[1]+dy*v)});assert.match(G().said,/^All \d+ sheep are home/,level)
    assert.ok(S.herd.every(b=>Math.hypot(b.x-G().fold[0],b.y-G().fold[1])<L.fold))}
   // boats: every buoy lies in open water, and so does the start
   {const {G,go,run}=table('sail',level,1),w=G().way;for(const [x,y] of [w.start,...w.points])for(const [a,b] of [[0,0],[2,2],[-2,-2]])assert.equal(s.t[at(Math.floor(x)+a,Math.floor(y)+b)],'~');assert.equal(G().ring,0);run(HEAD+1);for(const p of w.points){go(ids.a,p[0]+1,p[1]);run(.2)}assert.match(G().said,/^Home in/)}
   // lava: the ground left hangs together, a house goes down once somebody is on it and its roof holds longer than its yard, and in the end all has sunk
   {const {C,G,go,run,view}=table('lava',level,2),S=C.games,mid=i=>xy(i).map(v=>v+.5),A=()=>G().players[ids.a],stay=id=>{const l=[...S.safe].filter(i=>!S.soon.has(i));if(l.length)go(id,...mid(l[0]))};const all=new Set(S.safe),q=[[...all][0]],got=new Set(q);for(const i of q){const [x,y]=xy(i);for(const j of all)if(!got.has(j)){const [a,b]=xy(j);if(Math.hypot(a-x,b-y)<2.3){got.add(j);q.push(j)}}}assert.equal(got.size,all.size,level)
    const both=()=>{stay(ids.a);stay(ids.b)};run(HEAD+3,both);assert.equal(A().back,0);assert.ok(!(at(66,60) in G().sunk))
    const hall_=(z,how=0)=>()=>{go(ids.a,66.5,60.5,z,how);stay(ids.b)};run(CREAK-.2,hall_(0));assert.equal(A().back,0);assert.ok(at(66,60) in view().sunk);run(6,hall_(1.4));assert.equal(A().back,0);run(1.2,hall_(0));assert.equal(A().back,1)
    if(L.lava.lives>1){run(3,both);run(1.7,hall_(0,2));assert.equal(A().back,1);run(.6,hall_(0,2));assert.equal(A().back,2)}
    run(200,both);assert.equal(G().phase,'over');assert.match(G().said,/last one standing|left standing/);assert.ok(G().tally.startsWith('B ')||L.lava.lives>1)}
  }
  for(const [level,L] of Object.entries(gameLevels)){
   // in the arena nobody has to go farther than its edge, at any level, and boats go to sea all the same
   for(const kind of Object.keys(gameKinds)){const {G,view}=table(kind,level,2,'arena'),g=G();assert.equal(g.ring,atSea(kind)?0:Math.min(ARENA,kind=='lava'?L.lava.ring:ARENA),kind);assert.equal(view().place,atSea(kind)?'town':'arena')
    const l=[...kind=='race'?g.way.points:[],...g.pigs,...g.pic?[g.pic.at]:[],...g.fold?[g.fold]:[],...(g.safe||[]).map(xy)];assert.ok(l.every(([x,y])=>Math.hypot(x-61,y-61)<=ARENA+1),kind+' '+level)}
  }
  { // fireworks: nobody fires before the start or faster than they can load; a hit must lie on the rocket's way; big ones take two
   const {C,G,go,run,view}=table('boom','easy',2),t0=1e6,hut=at(63,63),big=at(66,60);const say=(id,m,t)=>C.play(id,m,null,t);let now=t0+200;const fire=(id,way)=>say(id,{do:'fire',way},now)
   assert.throws(()=>fire(ids.a,[61,62.5,.3,.7,0]),/Not now/);run(HEAD+.5);now=G().from+1000;assert.throws(()=>fire(ids.a,[75,62.5,.3,.7,0]),/way to fire/);assert.throws(()=>say(ids.a,{do:'fire',way:'x'},now),/way to fire/)
   const shoot=(id,x,y,a,at_)=>{const p=C.all.get(id).at,yaw=Math.atan2(y-p[1],x-p[0]);fire(id,[p[0],p[1],.3,yaw,.1]);say(id,{do:'burst',a,at:at_||[x,y],yaw},now+400);now+=2500}
   shoot(ids.a,64,64,hut);assert.equal(G().players[ids.a].score,1);assert.ok(hut in view().sunk);shoot(ids.a,64,64,hut);assert.equal(G().players[ids.a].score,1,'the same house twice')
   shoot(ids.b,70.5,63.5,at(73,63),[73.5,63.5]);shoot(ids.b,74,70,at(56,63),[56.5,63.5]);assert.equal(G().players[ids.b].score,1,'a hit off the way');shoot(ids.b,67.5,61.5,big);assert.equal(G().players[ids.b].score,1);assert.ok(!(big in G().sunk));shoot(ids.b,67.5,61.5,big);assert.equal(G().players[ids.b].score,3)
   const n=G().shots.length;fire(ids.a,[61,62.5,.3,1,0]);fire(ids.a,[61,62.5,.3,1.1,0]);assert.equal(G().shots.length,n+1,'loading takes a while');assert.ok(view().shots.every(q=>!('when' in q)))
   const tall=JSON.stringify(s.b);run(200);assert.equal(G().phase,'over');assert.match(G().said,/B wins with 3/);assert.equal(JSON.stringify(s.b),tall,'the town itself is never touched')
   for(const l of Object.keys(gameLevels))for(const p of ['arena','town'])assert.ok(table('boom',l,1,p).G().phase=='play')
   const [x,y,z]=flown([10,10,1,0,.5],1,[2,0]);assert.ok(x>18&&x<19&&y==10&&z>3&&z<4)}
  { // the sea serpent: it stays in open water, comes up beside the town, and only the players finish a wave; a hit in its open mouth spoils the jet
   const shacks=[at(51,53),at(51,56),at(51,59),at(51,66),at(51,69),at(55,53),at(58,53),at(62,53)];for(const i of shacks)s.b[i]={n:'house',rot:0,tier:0};s.ver++
   const {C,G,run,view}=table('serpent','easy',2),J=C.games,b=G().beast,L=bouts.easy,wet=([x,y])=>s.t[at(Math.floor(x),Math.floor(y))]=='~';assert.equal(b.wave,1);assert.ok(J.places.length&&J.places.every(wet)&&b.way.every(wet))
   const until=(f,n=900)=>{for(let k=0;k<n&&!f();k++)run(.1);assert.ok(f(),'waited in vain')},town=JSON.stringify(s.b),now=()=>J.last
   until(()=>b.mode=='up');for(let k=0;k<200;k++)hurt(J,now());assert.equal(b.wave,1);assert.equal(b.heart,b.full-Math.floor(b.full/2),'towers and townspeople do half at most')
   until(()=>b.spits.some(q=>!q.out));assert.equal(hurt(J,now(),true),1);assert.ok(b.spits.some(q=>!q.out),'only a hit in the face stops the water');assert.equal(hurt(J,now(),true,true),2);assert.ok(!b.spits.some(q=>!q.out));assert.match(G().said,/in the face/);assert.equal(hurt(J,now(),true,true),1,'its mouth is shut')
   until(()=>Object.keys(G().sunk).length>0);assert.ok(view().beast.spits.every(q=>!('when' in q)));assert.ok(lost(J)<=bound(J))
   while(b.wave==1)if(!hurt(J,now(),true))run(.1);assert.equal(b.mode,'dive');assert.ok(!hurt(J,now(),true),'under water');until(()=>b.mode=='up');while(b.mode!='calm')if(!hurt(J,now(),true))run(.1);run(.1);assert.equal(G().phase,'over');assert.match(G().said,/Friends at last/);assert.equal(JSON.stringify(s.b),town,'the town itself is never touched')
   // left alone it wins; a rocket at it counts only if it flew by; a palisade takes the jet meant for the house behind it
   const T=table('serpent','hard',1),B=T.G().beast;for(let k=0;k<9000&&T.G().phase=='play';k++)T.run(.1);assert.equal(T.G().phase,'over');assert.match(T.G().said,/the serpent has won/);assert.equal(T.G().beast.mood,0);assert.ok(B.wave==1)
   const p=[20,20,.3],w=aimed(p,[29,24,1.7],ROCKET),t=Math.hypot(9,4)/(Math.cos(w[4])*ROCKET.speed),q=flown(w,t);assert.ok(Math.hypot(q[0]-29,q[1]-24,q[2]-1.7)<.01);assert.equal(aimed(p,[90,20,1],ROCKET),null);for(const i of shacks)delete s.b[i];s.ver++}
  assert.ok(Object.keys(gameKinds).every(k=>typeof levelHow(k,'easy')=='string'&&levelHow(k,'easy').length>10))
  for(const k of Object.keys(gameKinds))for(const l of Object.keys(gameLevels))assert.ok(atSea(k)||!/town|anywhere|all over|half the/i.test(levelHow(k,l,'arena')),levelHow(k,l,'arena'))
  assert.throws(()=>table('tag','easy',2,'moon'),/No such place/)
 }
 { // a game that breaks is called off, and nothing else
  const {C,G}=begin('tag'),err=console.error;C.games.step=()=>{throw Error('x')};console.error=()=>{};try{C.tell(1e6)}finally{console.error=err}assert.equal(G(),null)
 }
 { // the hall itself: only once the beacon is lit, never for the companies the game plays; its open ground can be walked to
  const s=fresh(SEED),me=join(s,'Ann');s.co[me].level=3;assert.ok(!unlocked(s,me,'gamehall'));s.won=true;assert.ok(unlocked(s,me,'gamehall'));s.co[me].ai=true;assert.ok(!unlocked(s,me,'gamehall'));delete s.co[me].ai
  assert.throws(()=>hallPlace(s,5,9),/not a Game hall/)
 }
 console.log('Games ok · '+Object.keys(gameKinds).length+' games, '+Object.keys(gameLevels).length+' levels')
}
// --- what one hears: the right animal answers, news makes a sound once, and nothing sounds from out of earshot
{
 for(const k in soundTitles)assert.ok(voices[k],k);for(const q of Object.values(soundAnimals)){assert.ok(q.takes.some(t=>voices[t[1]]),q.name+' has no made voice to fall back on');for(const t of q.takes)assert.ok(voices[t[1]]||fs.existsSync('site/sound/'+t[1]),t[1])}
 for(const f of fs.readdirSync('site/sound'))if(f.endsWith('.ogg'))assert.ok(fs.readFileSync('CREDITS.md','utf8').includes('`'+f+'`'),f+' has no source in CREDITS.md')
 const s=fresh(SEED),me=join(s,'Ann'),i=[...s.t].findIndex((g,i)=>g=='.'&&near(i,4).every(j=>s.t[j]=='.')),k=s.isle[i];s.isles[k].owner=me;s.b[i]={n:'sheepfarm',rot:0,since:1};s.b[i+3]={n:'pigfarm',rot:0,since:2};s.ver++
 const D=derive(s);assert.equal(voiceAt(s,i).beast,'sheep');assert.equal(voiceAt(s,D.fields[i][0]).beast,'sheep');assert.equal(voiceAt(s,i+3).beast,'pig');assert.equal(voiceAt(s,[...s.t].indexOf('~')).name,'splash')
 const [x,y]=xy(i),q={x:x+4,y:y+1,r:6,pan:u=>Math.sign(u-x-3)},n=listen(s,{...q,close:1}),far=listen(s,{...q,close:0});assert.deepEqual(n.beasts.map(b=>b.kind).sort(),['pig','sheep']);assert.equal(n.near.kind,'pig');assert.ok(!far.near&&!far.beasts.length&&far.high==1)
 const old=structuredClone(s);s.b[i+W*3]={n:'chapel',rot:0,since:3};s.roads[i-1]=1;s.ver++;s.tick++;const here=()=>({v:1,pan:0}),l=changes(old,s,me,here).map(e=>e[0]).sort();assert.deepEqual(l,['plop','road']);assert.deepEqual(changes(s,s,me,here),[]);assert.deepEqual(changes(old,s,me,()=>null),[]);assert.deepEqual(changes({...old,id:'x'},s,me,here),[])
 assert.deepEqual(changes(s,{...old,tick:s.tick+1},me,here).map(e=>e[0]),['down','down'])
 console.log('Sounds ok · '+Object.keys(voices).length+' voices')
}
// --- a building can stand half in sight, its own tile still uncharted and so on no island: the panels must bear that
for(const f of ['js/board/ui.mjs','js/board/view.mjs','art/js/board/island.mjs','js/board/flat.mjs','js/board/life.mjs','art/js/walk/walk.mjs','js/world/town.mjs'])assert.ok(!/isles\[s\.isle\[[^\]]+\]\]\.owner/.test(fs.readFileSync('site/'+f,'utf8')),f+' asks the owner of an island that may be uncharted: use ?.owner')
// --- every company has a color of its own, however many join, and an old save that ran out of them is put right
{
 const s=fresh(SEED);for(let k=0;k<30;k++)act(s,{kind:'join',name:'C'+k});const all=()=>Object.values(s.co).map(c=>c.color);assert.equal(new Set(all()).size,all().length);assert.ok(all().every(c=>/^#[0-9a-f]{6}$/.test(c)))
 const first=all()[0];s.co.c7.color=s.co.c8.color=first;const m=migrate(JSON.parse(JSON.stringify(s))),l=Object.values(m.co).map(c=>c.color);assert.equal(new Set(l).size,l.length);assert.equal(l[0],first);assert.deepEqual(migrate(JSON.parse(JSON.stringify(m))).co,m.co)
 console.log('Colors ok · thirty companies, thirty colors')
}
// --- a ship at rest: others go round her and berth with water between; the sea round a settled island is charted
{
 const s=fresh(SEED),me=join(s,'Ann'),you=join(s,'Bob'),p=s.ships.find(q=>q.owner==me),q=s.ships.find(q=>q.owner==you),[x,y]=xy([...s.t].findIndex((g,i)=>xy(i)[0]>8&&xy(i)[0]<W-12&&xy(i)[1]>8&&xy(i)[1]<H-8&&near(i,8).every(j=>s.t[j]=='~')))
 const P=(u,v)=>(y+v)*W+x+u;p.at=P(0,0);p.path=[];q.at=P(-5,0);q.path=[]
 const way=route(s,q.at,new Set([P(5,0)]),false);assert.ok(way.length&&!way.includes(p.at)&&way.length<=12,String(way.length))
 assert.ok(!near(p.at,1).includes(route(s,q.at,new Set([P(-1,0),P(-2,1),P(-2,0)]),false).at(-1)))
 const k=s.isles.findIndex(I=>I.start);s.isles[k].owner=me;const m=migrate(JSON.parse(JSON.stringify(s)));for(let i=0;i<N;i++)if(m.isle[i]==k)assert.ok(near(i,3).every(j=>m.seen[j]))
 console.log('Harbor ok · room for a ship at rest')
}
// --- people on the roads keep their face and clothes until they are indoors again, whatever is built meanwhile
{
 const {Life}=await import('../site/js/board/life.mjs'),s=fresh(SEED),k=s.isles.findIndex(I=>I.start),land=[...s.isle.keys()].filter(i=>s.isle[i]==k),[x0,y0]=xy(land.find(i=>near(i,6).every(j=>s.isle[j]==k)))
 for(let v=0;v<6;v++)for(let u=-6;u<6;u++)s.t[(y0+v)*W+x0+u]='.'
 for(let u=-6;u<6;u++)s.roads[(y0+2)*W+x0+u]=1;for(let u=-6;u<6;u+=2)s.b[y0*W+x0+u]={n:'house',rot:0,tier:u%4?1:0,pop:10,bad:0,who:u+6};s.ver++
 const life=new Life(),was=new Map();let changed=0,home=0,seen=0
 for(let n=0;n<6000;n++){
  if(n%150==0){const o=Object.values(s.b)[n/150%6];o.tier=(o.tier+1)%3;s.ver++}
  life.sync(s);life.step(s,.1)
  for(const w of life.walkers){const p=was.get(w.id),now=w.seed+w.kind;if(w.in)home++;else{seen++;if(p&&!p.in&&p.now!=now)changed++}was.set(w.id,{now,in:w.in})}
 }
 assert.equal(changed,0);assert.ok(life.walkers.length>=4&&home>0&&seen>home,life.walkers.length+' '+home+' '+seen);assert.ok(was.size<=life.walkers.length+1);assert.ok(new Set(life.walkers.map(w=>w.seed)).size>2)
 // nobody is out before they can be drawn, everyone starts and ends at their own house, and one house has one person
 const shy=new Life();for(let n=0;n<600;n++){shy.sync(s);shy.step(s,.1,()=>false)}assert.ok(shy.walkers.every(w=>w.in))
 const D=derive(s);for(let n=0,out=new Set();n<3000;n++){shy.step(s,.1,w=>w.home%2==shy.walkers[0].home%2);for(const w of shy.walkers){if(!w.in&&!out.has(w.id)){out.add(w.id);assert.equal(D.occ[w.from],w.home)}if(w.in&&out.delete(w.id))assert.equal(D.occ[w.to],w.home)}}
 assert.equal(new Set(life.walkers.map(w=>w.home)).size,life.walkers.length)
 // a better road shows: the same walk covers more ground
 const far=g=>{for(const i in s.roads)s.roads[i]=g;const l=new Life();l.sync(s);let d=0;for(let n=0;n<4000;n++)l.step(s,.1);for(const w of l.walkers)d+=w.go;return d}
 assert.ok(far(3)>far(1)*1.08)
 console.log('Walkers ok · the same person all the way home')
}
// --- where two grades of road meet, both tiles agree at the edge they share, and the finer runs out into the coarser
{
 const {cover}=await import('../site/art/js/board/paving.mjs')
 for(const g of [2,3])for(let k=-3;k<=3;k++){
  const v=k/10;assert.equal(cover(g,g,[0,0,0,1],-.5,v),1);assert.equal(cover(g,1,[0,g,0,0],.5,v),1);assert.equal(cover(g,1,[0,g,0,0],-.25,v),0);const m=cover(g,1,[0,g,0,0],.3,v);assert.ok(m>0&&m<1)
  assert.equal(cover(g,1,[0,1,0,0],.5,v),0)
 }
 assert.equal(cover(2,1,[3,0,0,0],0,-.5),1) // gravel lies under the cobbles' edge
 console.log('Paving ok · no line where roads meet')
}
// --- hauling: one batch a trip. The road decides how far is too far, neighbors help however far it is; the clerks
{
 const s=fresh(SEED),me=join(s,'Ann'),k=s.isles.findIndex(I=>I.start);s.isles[k].owner=me;Object.assign(s.co[me],{level:3,coin:9000});const y0=40,T=(u,v=0)=>(y0+v)*W+40+u
 for(let v=-8;v<9;v++)for(let u=-6;u<36;u++){const j=T(u,v);s.t[j]='.';s.isle[j]=k;s.seen[j]=true;delete s.roads[j]}
 for(let u=2;u<34;u++)s.roads[T(u)]=1
 s.b[T(0)]={n:'warehouse',rot:0};s.b[T(29,1)]={n:'weaver',rot:0};s.b[T(9,1)]={n:'weaver',rot:0};s.b[T(2,1)]={n:'weaver',rot:0};s.b[T(0,2)]={n:'weaver',rot:0};s.ver++
 const f=u=>haulage(s,T(u,1)).f,grade=g=>{for(let u=2;u<34;u++)s.roads[T(u)]=g;s.ver++}
 assert.equal(haulage(s,T(0,2)).trip,0);assert.equal(f(2),1);assert.equal(haulage(s,T(9,1)).tiles,8);assert.equal(f(9),1)
 const far=[1,2,3].map(g=>{grade(g);return f(29)});assert.ok(far[0]<far[1]&&far[1]<far[2]&&far[2]<1);assert.ok(Math.abs(far[0]-15/(28/.6))<.01,far.join())
 assert.deepEqual(strained(s,k).map(h=>h.a),[T(29,1)])
 // the path the carts take runs from the door to the store
 const p=haulage(s,T(29,1)).path;assert.equal(p.length,28);assert.ok(p.every((j,n)=>!n||side(j).includes(p[n-1]))&&side(p.at(-1)).some(j=>derive(s).occ[j]===T(0)))
 // good neighbors show through a long road, and the island makes what the reasons add up to
 const e0=efficiency(s,T(29,1));for(let u=0;u<4;u+=2)s.b[T(27+u,-3)]={n:'house',rot:0,tier:0,pop:4,bad:0};s.ver++
 const O=output(s,T(29,1));assert.ok(O.e>e0*1.1);assert.ok(O.why.some(([m,v])=>/tiles to the store/.test(m)&&v<0));assert.equal(standing(O.e),'less than average')
 s.isles[k].stock={cotton:40};const w=s.b[T(29,1)];w.p=0;let n=0;while(n++<9000&&!(s.isles[k].stock.cloth>0&&w.p<=.01)){const c=s.b[T(9,1)],d=s.b[T(2,1)],e=s.b[T(0,2)];c.off=d.off=e.off=true;advance(s)}
 assert.ok(Math.abs(n-30/O.e)<=30/O.e*.12+3,n+' ticks, not '+30/O.e);assert.match(w.st,/^Working/);assert.ok(!/%/.test(w.st))
 // a closer store mends it
 A2({kind:'build',name:'warehouse',i:T(31,-2)});assert.equal(f(29),1)
 // one clerk of each to an island, at work once a road leads there
 assert.ok(!reckoned(s,k));A2({kind:'build',name:'bookkeeper',i:T(12,-2)});assert.ok(reckoned(s,k));assert.match(canBuild(s,me,'bookkeeper',T(16,-2),0).err,/already/)
 const tax=()=>finance(s,me).tax,t0=tax();A2({kind:'build',name:'taxkeeper',i:T(16,-2)});assert.ok(Math.abs(tax()/t0-1.05/1)<.02,tax()+' '+t0)
 function A2(c){s.isles[k].stock={...s.isles[k].stock,timber:30,stone:30};s.co[me].coin=9000;return act(s,{who:me,...c})}
 console.log('Hauling ok · on dirt, gravel, cobbles: '+far.map(v=>Math.round(v*100)+'%').join(' '))
}
// --- the Flat board has a shape for every building and every kind of tile, at any size --------
{
 // these are drawn by lines of their own in flat.mjs, the others from its LOOK
 const own='house stonehouse logger fishery pearler quarry mine mill shipyard apiary beacon'.split(' ')
 let calls=0;const c=new Proxy({},{get:(o,k)=>o[k]??((...a)=>{calls++;for(const n of a)assert.ok(typeof n!='number'||Number.isFinite(n),String(k)+' '+a)}),set:(o,k,x)=>{assert.ok(x!=null&&!String(x).includes('NaN'),String(k)+' '+x);o[k]=x;return true}})
 for(const n of Object.keys(buildings))if(n!='road'){
  assert.ok(Flat.LOOK[n]||Flat.DECO[n]||own.includes(n),'no flat shape of '+n)
  for(const st of [null,'nordic','eastern','reed'])for(const q of [5,30])for(let rot=0;rot<4;rot++){const [w,h]=size(n,rot);calls=0;Flat.building(c,{n,rot,tier:1,pop:3,lv:2},0,0,w,h,q,'#cc3333',()=>false,st);assert.ok(calls>3,n)}
 }
 const s=fresh(SEED),i=s.t.indexOf('.');s.b[i]={n:'house',rot:0,tier:0,pop:1,bad:0};s.roads[i+2]=1;s.ver++;const crop=new Map([[i+3,'grain'],[i+4,'cotton']]);for(const q of [4,30]){calls=0;Flat.board(c,s,[...s.t].map((_,k)=>k),(x,y)=>[x*q,y*q],q,{D:derive(s),crop,herd:new Map(),tree:()=>'oak',depth:()=>1,color:()=>'#cc3333',people:()=>null});assert.ok(calls>N)}
 console.log('Flat ok · every building seen from above')
}
// --- the simple style has a picture of everything, whole and inside its cell -----------------
{
 const have=n=>assert.ok(pics[n],'no pixel picture of '+n)
 for(const n of Object.keys(buildings))if(!['road','fishery','pearler','house','stonehouse','logger'].includes(n))for(const p of buildings[n].joins?[1,5,10,15].map(k=>n+'-'+k):[n])have(p)
 for(const n of ['fishery-pier','house-0','house-0-b','house-1','house-1-b','house-2','house-2-b','logger-pine','logger-oak','logger-birch','logger-palm','beacon-lit','warehouse-2','warehouse-3','boat','boat-furled','ship','ship-furled','trader','canoe'])have(n)
 for(const g of [...Object.keys(goods),'sweet','spirit',...Object.keys(spirits)])have('goods-'+g)
 for(const p of Object.values(pics))if(!p.of)for(let k=0;k<p.n;k++){
  const f=frame(p.name,k,{whole:true});let some=0;assert.deepEqual([f.w,f.h],[p.w,p.h])
  for(let q=3,x=0,y=0;q<f.data.length;q+=4){if(f.data[q]){some++;assert.ok(p.kind=='ground'||x&&y&&x<f.w-1&&y<f.h-1,p.name+' is cut off, frame '+k)}if(++x==f.w){x=0;y++}}
  assert.ok(some>20,p.name+' is empty, frame '+k)
 }
 for(const [k,v] of Object.entries(themes))assert.ok(pics['house-0-'+k]&&v.from.length)
 console.log('Pixel pictures ok · '+Object.keys(pics).length)
}
// --- the modelled style: every building the board can ask for has a model, in every people's towns --------
{
 // what one browser module takes from another is there: a slip here is a game that does not open
 const text=Object.fromEntries(fs.readdirSync('site',{recursive:true}).filter(f=>f.endsWith('.mjs')).map(f=>[f,fs.readFileSync('site/'+f,'utf8')])),browser=Object.keys(text)
 let links=0
 for(const f of browser)for(const [,names,path] of text[f].matchAll(/import \{([^}]+)\} from '(\.[^']+\.mjs)'/g)){
  const from=new URL(path,'file:///'+f).pathname.slice(1);links++
  assert.ok(browser.includes(from),f+' needs '+from+', which is not there')
  assert.ok(f.startsWith('art/')||!from.startsWith('art/'),f+' is of the base game and must not lean on '+from)
  for(const n of names.split(',').map(x=>x.trim().split(' as ')[0]))assert.ok(text[from].split('\n').some(l=>/^export |; ?export /.test(l)&&new RegExp('\\b'+n+'\\b').test(l)),f+' wants '+n+' of '+from)
 }
 assert.ok(links>100,'only '+links+' imports were looked at')
 const {model}=await import('../site/art/js/models/models.mjs'),{buildings:all}=await import('../site/art/js/models/scenes.mjs'),seen=new Set()
 for(const town of [null,...Object.keys(cultures).filter(k=>k!='european'),'reed'])for(const base in all)for(const v of [0,1,2,3,4,5,6])for(const trade of base.startsWith('house-')?[null,...Object.keys(callings)]:[null]){
  const r=model(base,town,v,trade);assert.equal(model(base,town,v,trade),r);if(seen.has(r.id))continue;seen.add(r.id)
  const [w,h]=all[base],m=new Solid(...r.plot);assert.deepEqual(r.plot,[w,h],r.id+' has another plot than '+base);r.make(m)
  assert.ok(m.tris.length>(/^(wall|hedge)(-|$)/.test(base)?8:30)&&m.verts.every(Number.isFinite),r.id)
 }
 console.log('Models ok · '+seen.size)
}
// --- a walk: every kind of building can be bumped into, and none of them lets anybody through its walls -----
{
 const {Town,Shape,start,towns,heights,modelOf:look,sideOf:way,STEP,WATER}=await import('../site/js/world/town.mjs'),{model}=await import('../site/art/js/models/models.mjs'),F=await import('../site/art/js/models/folk3d.mjs')
 const s=fresh(4),c=join(s,'Walker','#e0703a'),P=(x,y)=>y*W+x;s.t=[...s.t].map(()=>'~');s.isle.fill(-1);s.b={};s.roads={}
 for(let y=10;y<60;y++)for(let x=10;x<60;x++){s.t[P(x,y)]='.';s.isle[P(x,y)]=0};s.isles[0].owner=c
 // one of each, far apart, with every turn among them
 const spots=[];let n=0;for(const k of Object.keys(buildings).filter(k=>k!='road'&&k!='fishery'&&k!='pearler')){const a=P(13+n%7*7,13+Math.floor(n/7)*7);s.b[a]={n:k,rot:n%4,since:0,v:0,...(k=='house'?{tier:0,pop:1}:{}),...(k=='beacon'?{fund:{}}:{})};spots.push(a);n++}
 for(let y=52;y<57;y++)for(let x=50;x<55;x++)s.t[P(x,y)]='^';s.t[P(12,56)]='T';for(let y=10;y<60;y++)s.t[P(48,y)]=y>50?'=':s.t[P(48,y)];s.roads[P(48,54)]=1;s.ver++
 const shapes=new Map(),T=new Town(s,a=>{if(!shapes.has(a)){const r=model(look(s,a),null,0,null),m=new Solid(...r.plot);r.make(m);shapes.set(a,new Shape(m))}return shapes.get(a)})
 assert.ok(T.ground(9.2,30)<WATER&&T.ground(30.5,58.5)===0&&T.ground(52.5,54.5)>1&&T.ground(48.5,57.5)<WATER,'sea, meadow, mountain, river');assert.ok(T.floor(48.5,54.5,.1)>0,'a bridge carries')
 assert.ok(!T.room(T.wood(P(12,56))[0].x,T.wood(P(12,56))[0].y,0),'a tree is in the way')
 let shut=0;for(const a of spots){
  const o=s.b[a],[w,h]=size(o.n,o.rot),x0=a%W,y0=Math.floor(a/W);let hit=0
  // straight at it from every side, at a run, and never through
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])for(const f of [.3,.5,.7]){
   const p={x:dx?x0+(dx>0?-.6:w+.6):x0+w*f,y:dy?y0+(dy>0?-.6:h+.6):y0+h*f,z:0};let stopped=false
   for(let k=0;k<Math.ceil((Math.max(w,h)+1.2)/.05);k++){const x=p.x,y=p.y;T.move(p,dx*.05,dy*.05);p.z=T.floor(p.x,p.y,p.z+.02);if(Math.hypot(p.x-x,p.y-y)<.02){stopped=true;break}}
   if(stopped)hit++
  }
  if(hit)shut++;else assert.ok(['apiary','market','flowers','bunting'].includes(o.n),'walked right through the '+o.n)
 }
 const i=start(s,spots[0]);assert.ok(T.D.occ[i]<0);assert.equal(way(s,spots[1]),1)
 // people: every outfit in every pose, and whatever the dice come up with, is whole, in reach and light enough to crowd a street
 const Q=await import('../site/art/js/models/people.mjs'),each=(L,q)=>{const m=new Solid(0,0);Q.person(L,q)(m);assert.ok(m.verts.every(Number.isFinite),'a hole in somebody');const z=m.tris.flatMap(t=>t.p.map(v=>v[2])),n=m.verts.length/16;assert.ok(Math.max(...z)>8.5&&Math.max(...z)<19&&Math.min(...z)>-.6,'somebody '+Math.max(...z)+' high');assert.ok(n<6000,n+' corners');assert.ok(!m.fine&&!Object.hasOwn(m,'at'),'the model is left as it was')}
 for(const k of Q.slots){const [a,b,c]=k.split('/'),L=Q.outfits[a+'/'+b][c];assert.deepEqual(Q.clean({look:L}).look,L,k);for(let q=-1;q<=Q.POSES;q++)each(L,q)}
 let roll=7;const dice=()=>(roll=roll*16807%2147483647)/2147483647;for(let k=0;k<60;k++){const L=Q.random(dice);assert.deepEqual(Q.clean({look:L}).look,L);each(L,k%10-1)}
 for(const bad of [{},{look:{hat:'constructor'}},{look:{skin:'clay'}},{look:{topC:'fair'}}])assert.throws(()=>Q.clean(bad));assert.ok(!('x' in Q.clean({look:{x:1}}).look))
 assert.equal(Q.worn('nordic','settler',2.7),Q.outfits['nordic/settler'][2]);assert.equal(Q.worn('nobody','merchant',0),Q.outfits['common/merchant'][0]);assert.equal(Q.worn(null,'settler',1,k=>k=='common/settler/1'?'mine':null),'mine')
 console.log('A walk ok · '+shut+' of '+spots.length+' kinds of building stand firm')
}
// --- the house workshop: every pattern and thing, from every side, inside the picture's cell -----------
{
 for(const k of Object.keys(themes))assert.ok(jobs[k],'the workshop makes no house for a '+k)
 const whole=(d,what)=>{for(let v=0;v<4;v++){
  const m=new Model(2,2,v,80,6);build(d)(m);const f=m.done({crop:false});let some=0
  for(let q=3,x=0,y=0;q<f.data.length;q+=4){if(f.data[q]){some++;assert.ok(x&&y&&x<f.w-1&&y<f.h-1,what+' is cut off, side '+v)}if(++x==f.w){x=0;y++}}
  assert.ok(some>1500,what+' is hardly there')
 }const s=new Solid();build(d)(s);assert.ok(s.tris.length>50&&s.verts.every(Number.isFinite),what)}
 const bare=clean(blank())
 whole(bare,'the bare cottage')
 for(const [id,P] of Object.entries(patterns))whole(clean({...bare,faces:Object.fromEntries(Object.keys(faces).map(k=>[k,{pat:id,mat:'plum'}]))}),P.name)
 for(const [id,T] of Object.entries(things)){
  const list=T.on=='wall'?['s','n','e','w'].flatMap(side=>[0,1].map(f=>({k:id,side,f,z:99}))):[[0,0],[2,0],[0,2],[2,2]].map(([x,y],t)=>({k:id,x,y,t:t*2+1}))
  whole(clean({...bare,things:[...bare.things,...list]}),T.name)
 }
 const full=Object.keys(things).filter(k=>k!='net');whole(clean({...bare,things:Array.from({length:LIMIT},(_,k)=>({k:full[k%full.length],x:k*.31%2,y:k*.17%2,t:k,side:'snew'[k%4],f:k*.13%1,z:k%9}))}),'a full house')
 // what comes over the network is checked, and cleaning twice changes nothing
 const d=clean({...bare,name:'  A \u202e<b>hut</b>  ',by:'x'.repeat(99),job:'king',extra:1,faces:{s:{pat:'brick',paint:'AAA...'},zz:{pat:'brick'}}})
 assert.equal(d.name,'A <b>hut</b>');assert.equal(d.by.length,24);assert.equal(d.job,'any');assert.deepEqual(d.faces,{s:{pat:'brick',paint:'AAA'}});assert.ok(!('extra' in d));assert.deepEqual(clean(d),d)
 for(const bad of [null,{},{...bare,base:'castle'},{...bare,base:'constructor'},{...bare,things:[{k:'cannon',x:1,y:1}]},{...bare,things:[{k:'constructor',x:1,y:1}]},{...bare,things:[{k:'hen',x:'a',y:1}]},{...bare,things:Array(LIMIT+1).fill({k:'hen',x:1,y:1})},{...bare,faces:{s:{pat:'__proto__'}}},{...bare,faces:{s:{paint:'\\'}}}])assert.throws(()=>clean(bad))
 // every building of the workshop: bare, and as the towns have it
 for(const id in bases){const b=clean(blank(id));assert.deepEqual(clean(b),b);assert.equal(b.base,id);assert.ok(bases[id].of.every(n=>buildings[n]))}
 // the shelf: nothing anybody saved is ever written over
 const dir=new Store();let now=1000
 const S=shelf(dir,'designs',()=>++now),hut=n=>({...bare,name:"Blacksmith's hut",by:n,job:'smith'}),n0=S.n
 const joe=S.act({op:'new',design:hut('Joe')}),jane=S.act({op:'new',design:hut('Jane')})
 assert.notEqual(joe.id,jane.id);assert.equal(S.list().length,2);assert.ok(S.n>n0)
 S.act({op:'save',id:joe.id,from:1,design:{...hut('Jane'),name:'Bigger hut'},editor:'Jane'})
 assert.equal(S.get(joe.id).v,2);assert.equal(S.get(joe.id).design.by,'Joe');assert.equal(S.get(joe.id).editor,'Jane')
 assert.throws(()=>S.act({op:'save',id:joe.id,from:1,design:hut('Joe')}),e=>e instanceof Clash&&e.now.v==2&&e.now.editor=='Jane')
 assert.equal(S.version(joe.id,1).design.name,"Blacksmith's hut");assert.equal(S.get(jane.id).v,1)
 S.act({op:'out',id:jane.id});assert.ok(S.get(jane.id).out);S.act({op:'back',id:jane.id});S.act({op:'use',id:jane.id,use:false});assert.ok(!S.get(jane.id).out&&!S.get(jane.id).use)
 for(const bad of [{op:'new',design:bare},{op:'save',id:'../world',from:1,design:hut('x')},{op:'out',id:'hnobody'},{op:'burn',id:joe.id}])assert.throws(()=>S.act(bad))
 assert.equal(S.version('../'+joe.id,1),null);assert.equal(S.version(joe.id,'1/../1'),null)
 for(let v=2;v<75;v++)S.act({op:'save',id:joe.id,from:v,design:hut('Joe')})
 // a design in place of one of the game's own looks, and the game's own back again
 {const d2=new Store(),fits=(k,d)=>k=='common/house-0/1'&&d.base=='house-0'||'no',T=shelf(d2,'designs',()=>++now,{fits}),a=T.act({op:'new',design:hut('Ann')});assert.deepEqual(T.slots,{})
 T.act({op:'stand',slot:'common/house-0/1',id:a.id});assert.deepEqual(T.slots,{'common/house-0/1':{id:a.id,v:1}});assert.throws(()=>T.act({op:'stand',slot:'common/hall/0',id:a.id}),/no/);assert.throws(()=>T.act({op:'stand',slot:'common/house-0/1',id:'hnobody'}),/not on the shelf/)
 T.act({op:'out',id:a.id});assert.deepEqual(T.slots,{},'thrown out, it stands nowhere');T.act({op:'back',id:a.id});assert.equal(shelf(d2,'designs',undefined,{fits}).slots['common/house-0/1'].id,a.id)
 T.act({op:'stand',slot:'common/house-0/1',id:null});assert.deepEqual(T.slots,{});assert.throws(()=>T.act({op:'stand',slot:'common/house-0/1',id:null}))
 const {model,stand}=await import('../site/art/js/models/models.mjs'),m0=model('house-0',null,1),h={design:clean(hut('Ann')),v:1};assert.ok(stand({'common/house-0/1':{id:'habcd',v:1}},new Map([['habcd',h]])));const m1=model('house-0',null,1,'smith')
 assert.ok(m1.id.startsWith('model-common/house-0/1-habcd-1'));assert.notEqual(model('house-0',null,1),m0);assert.equal(model('house-0',null,0).id,'model-common/house-0/0');assert.ok(stand({},new Map()));assert.equal(model('house-0',null,1),m0,'the original is back')
 const {clean:cp}=await import('../site/art/js/models/people.mjs'),Q=shelf(d2,'people',()=>++now,{clean:cp,fits:()=>true,what:'person'});assert.throws(()=>Q.act({op:'new',design:hut('Ann')}));const p=Q.act({op:'new',design:{look:{hat:'crown'},name:'Queen',by:'Ann'}});assert.equal(Q.get(p.id).design.look.hat,'crown')
 }
 const again=shelf(dir,'designs');assert.deepEqual(again.list(),S.list());assert.ok(again.version(joe.id,1),'the first version went')
 // the brush: a dab on any face is in the picture where it is on the bench, from every side
 for(const [k,F] of Object.entries(faces)){
  const A=[3,F.w-5],mark=letter('plum',0),dab=[...Array(F.w*F.h).fill('.')];let seen=0
  const [a,b]=[A[1],3];for(let j=0;j<3;j++)for(let i=0;i<3;i++)dab[(b+j)*F.w+a+i]=mark
  const d=clean({...bare,things:[],faces:{[k]:{pat:'lime',paint:dab.join('')}}}),s=new Solid();build(d)(s)
  // the dab's middle as the bench has it: from face pixels to the model
  let at=null;for(const T of s.tris){if(T.surf!=k)continue;const [p,q,r]=T.ab,D=(q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1]),u=((a+1.5-p[0])*(r[1]-p[1])-(r[0]-p[0])*(b+1.5-p[1]))/D,v=((q[0]-p[0])*(b+1.5-p[1])-(a+1.5-p[0])*(q[1]-p[1]))/D;if(u>-1e-6&&v>-1e-6&&u+v<1.000001)at=T.p[0].map((c,j)=>c+(T.p[1][j]-c)*u+(T.p[2][j]-c)*v)}
  assert.ok(at,'no place for a dab on '+k)
  for(let v=0;v<4;v++){
   const m=new Model(2,2,v,80,6);build(d)(m);const f=m.done({crop:false}),plum=[0,1,2].map(l=>table[ink('plum',l)].join());let n=0,X=0,Y=0
   for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){const q=(y*f.w+x)*4;if(f.data[q+3]&&plum.includes([...f.data.slice(q,q+3)].join())){n++;X+=x+.5;Y+=y+.5}}
   if(n<5)continue // out of sight, or all but
   const [sx,sy]=m.to(m.at(at));seen++;assert.ok(Math.hypot(X/n-sx,Y/n-sy)<2.6,'a dab on '+k+' is out of place, side '+v+': '+[X/n-sx,Y/n-sy].map(q=>q.toFixed(1)))
  }
  assert.ok(seen,'a dab on '+k+' is never seen')
 }
 // the chimney: on the roof as it always was, out in the yard beside a wall, turned, in brick
 const at=o=>clean({...bare,things:[{k:'chimney',...o}]}).things[0]
 assert.deepEqual(at({x:1.296875,y:.796875}),{k:'chimney',x:1.296875,y:.796875})
 for(const [x,y] of [[1,1.45],[.2,1],[1.9,.9],[1,.3]]){const o=at({x,y,t:1,pat:'brick',mat:'plum'});assert.ok(o.x<BOX.x0||o.x>BOX.x1||o.y<BOX.y0||o.y>BOX.y1);assert.deepEqual([o.t,o.pat,o.mat],[1,'brick','plum']);whole(clean({...bare,things:[o]}),'a chimney in the yard')}
 assert.throws(()=>at({x:1,y:1,pat:'gold'}));assert.ok(!('pat' in clean({...bare,things:[{k:'hen',x:.2,y:.2,pat:'brick'}]}).things[0]))
 console.log('House workshop ok · '+Object.keys(patterns).length+' patterns, '+Object.keys(things).length+' things')
}
}

if(only&&only!='rules')process.exit()

// --- a house keeps its face, and its people may take up a trade ----------------------------------------
{
 for(const [k,v] of Object.entries(themes))for(const n of v.from)assert.equal(trades[n],k)
 for(const [n,d] of Object.entries(buildings))if(d.make)assert.ok(callings[trades[n]],n+' has nobody to work there')
 assert.deepEqual(Object.keys(jobs),['any',...Object.keys(callings)])
 const w=fresh(SEED);w.noai=w.nofolk=true;const me=act(w,{kind:'join',name:'Homes'}),you=act(w,{kind:'join',name:'Others'})
 // a clean patch of ground of one's own
 const i0=[...Array(N).keys()].find(i=>{const [x,y]=xy(i);if(x>W-14||y>H-10)return false;for(let v=0;v<8;v++)for(let u=0;u<12;u++)if(w.isle[i+u+v*W]<0||w.isle[i+u+v*W]!=w.isle[i])return false;return true}),k=w.isle[i0],P=(u,v)=>i0+u+v*W
 for(let v=0;v<8;v++)for(let u=0;u<12;u++)w.t[P(u,v)]='.'
 w.isles[k].owner=me;w.co[me].level=4;w.co[me].coin=1e5
 const put=(i,n,o={})=>{w.b[i]={n,rot:0,since:w.tick,...(n=='house'?{tier:0,pop:4,bad:0}:{p:0}),...o};w.ver++}
 put(P(4,3),'smelter');for(const [u,v] of [[0,0],[2,0],[4,0],[6,0]])put(P(u,v),'house')
 settleIn(w);assert.ok(Object.values(w.b).every(o=>o.v>=0&&o.v<70));assert.ok(!Object.values(w.b).some(o=>o.trade),'a player’s homes choose for themselves')
 const face=()=>JSON.stringify(Object.entries(w.b).filter(([,o])=>o.n=='house').map(([a,o])=>[a,o.v,o.trade,o.look])),was=face()
 put(P(8,3),'toolsmith');put(P(8,0),'house');settleIn(w);assert.ok(face().startsWith(was.slice(0,-1)),'building beside a house changed it')
 // three homes of the trade work at one place, each worth 5 % on top of the cap; a fourth finds work next door or none
 const f0=quality(w,P(4,3)).f;assert.ok(f0<=.2)
 for(const [j,u] of [2,4,0].entries()){act(w,{who:me,kind:'trade',i:P(u,1),trade:'smith'});assert.ok(Math.abs(quality(w,P(4,3)).f-f0-.05*(j+1))<1e-9)}
 assert.ok(quality(w,P(4,3)).f>.2)
 act(w,{who:me,kind:'trade',i:P(6,0),trade:'smith'});const C=derive(w).crew;assert.ok([...C.values()].every(l=>l.length<=3));assert.equal([...C.values()].flat().length,4)
 w.b[P(2,0)].bad=1;assert.ok(quality(w,P(4,3)).why.some(([m])=>/smith/.test(m)));w.b[P(2,0)].bad=0
 act(w,{who:me,kind:'trade',i:P(0,0),trade:'baker'});assert.ok(![...derive(w).crew.values()].flat().includes(P(0,0)))
 act(w,{who:me,kind:'trade',i:P(0,0),trade:null});assert.ok(!w.b[P(0,0)].trade)
 assert.throws(()=>act(w,{who:you,kind:'trade',i:P(0,0),trade:'smith'}),/belongs to/);assert.throws(()=>act(w,{who:me,kind:'trade',i:P(0,0),trade:'king'}));assert.throws(()=>act(w,{who:me,kind:'trade',i:P(4,3),trade:'smith'}))
 // a look from the workshop: anyone may put it on, it outlasts the years, and only a person takes it off
 act(w,{who:you,kind:'dress',i:P(1,1),look:'habcde1',world:w.id});assert.equal(w.b[P(0,0)].look,'habcde1')
 const list=[{id:'habcde2',job:'any'},{id:'habcde3',job:'smith'}]
 act(w,{who:me,kind:'trade',i:P(0,0),trade:'smith'});newLook(w,P(0,0),list);assert.equal(w.b[P(0,0)].look,'habcde1','a trade changed the house somebody made')
 newLook(w,P(2,0),list);assert.equal(w.b[P(2,0)].look,'habcde3');act(w,{who:me,kind:'trade',i:P(2,0),trade:null});newLook(w,P(2,0),list);assert.ok(!w.b[P(2,0)].look)
 for(let t=0;t<200;t++)advance(w);assert.equal(w.b[P(0,0)].look,'habcde1');assert.equal(migrate(structuredClone(w)).b[P(0,0)].look,'habcde1')
 act(w,{who:me,kind:'dress',i:P(0,0),look:null});assert.ok(!w.b[P(0,0)].look&&!w.b[P(0,0)].set)
 for(const bad of [{look:'../x'},{look:'habcde1',world:'elsewhere'},{look:'habcde1',i:P(11,7)},{look:7}])assert.throws(()=>act(w,{who:me,kind:'dress',i:P(0,0),...bad}))
 w.co[me].folk=true;assert.throws(()=>act(w,{who:you,kind:'dress',i:P(0,0),look:'habcde1'}),/own way/)
 // houses built from now on: some wear one of the shelf's, never the same one side by side
 const v2=fresh(SEED);v2.noai=v2.nofolk=true;act(v2,{kind:'join',name:'Row'});v2.isles[k].owner='c1';for(let v=0;v<8;v++)for(let u=0;u<12;u++)v2.t[P(u,v)]='.'
 for(let v=0;v<8;v+=2)for(let u=0;u<12;u+=2){v2.b[P(u,v)]={n:'house',rot:0,since:v2.tick,tier:0,pop:0,bad:0};v2.ver++;settleIn(v2);newLook(v2,P(u,v),list)}
 const L=Object.values(v2.b).filter(o=>o.look);assert.ok(L.length>=1&&L.length<=6&&L.every(o=>o.look=='habcde2'),L.length+' of 24')
 // a list of looks that grew changes nobody's standing house, only those built afterwards
 const {turnOf}=await import('../site/js/world/town.mjs'),old=fresh(SEED);act(old,{kind:'join',name:'Ulf',style:'nordic'});old.isles[k].owner='c1';const jarl=(i,v)=>old.b[i]={n:'house',rot:0,since:0,tier:2,lv:2,pop:9,bad:0,v}
 jarl(P(0,0),13);delete old.pins;const kept=migrate(JSON.parse(JSON.stringify(old)));assert.equal(turnOf(kept,P(0,0)),0);assert.deepEqual(migrate(JSON.parse(JSON.stringify(kept))).b,kept.b)
 old.b=kept.b;jarl(P(4,0),13);assert.equal(turnOf({...kept,b:old.b},P(4,0)),13);kept.b[P(0,0)].tier=1;assert.equal(turnOf(kept,P(0,0)),13);assert.ok(fresh(SEED).pins.length)
 console.log('Homes ok · trades, crews and looks that stay')
}

// --- a mountain in the way fades, and never jumps -----------------------------------------------------
{
 const q={};let t=0,last=0,most=0;const go=(n,...a)=>{let k;for(let j=0;j<n;j++){t+=.05;k=veil(q,t,...a);most=Math.max(most,Math.abs(k-last));last=k}return k}
 assert.equal(go(20,1,false),0,'nothing there worth seeing');assert.equal(go(10,1,true),1);assert.equal(go(40,1,false),1,'it stays away while you look about behind it')
 assert.equal(go(12,0,false),1,'it waits before it comes back');const mid=go(12,0,false);assert.ok(mid>0&&mid<1,'it fades in');assert.equal(go(20,0,false),0)
 go(10,1,true);for(let j=0;j<30;j++)assert.equal(go(1,j%2,true),1,'the pointer slipping over its edge made it flicker')
 assert.equal(go(100,0,false,true),1,'it came back while the map was dragged');go(60,0,false);assert.equal(last,0);assert.ok(most<.36,'a jump of '+most)
 go(20,.5,true);assert.ok(Math.abs(last-.5)<.01,'half way at its soft edge')
}

// --- multiplayer rules ----------------------------------------------------------
s=fresh(SEED);s.noai=s.nofolk=true
const a=act(s,{kind:'join',name:'Gulls'}),b=act(s,{kind:'join',name:'Terns'})
assert.notEqual(s.ships[0].at,s.ships[1].at)
me=a;settle(0,PINE,'hall');unloadAll(0)
me=b;const thorn=settle(1,THORN,'hall');unloadAll(1)
assert.equal(s.isles[THORN].owner,b)
me=a
assert.throws(()=>A({kind:'build',name:'road',i:[...Array(N).keys()].find(i=>s.isle[i]===THORN&&s.seen[i]&&s.t[i]=='.'&&derive(s).occ[i]<0)}),/belongs to Terns/)
assert.throws(()=>A({kind:'remove',i:thorn}),/belongs to Terns/)
assert.throws(()=>A({kind:'sail',ship:1,i:s.ships[1].at}),/your ships/)
// Gulls sail to Thornbay and try to buy timber
// a charted port beyond uncharted water: she feels her way there, and charts as she goes
{
 const w=structuredClone(s);for(const j of [thorn,...derive(w).dock[THORN]])w.seen[j]=true
 assert.equal(route(w,w.ships[0].at,derive(w).dock[THORN],true),null,'the way is not charted yet')
 act(w,{who:a,kind:'sail',ship:0,i:thorn})
 for(let t=0;t<900&&w.ships[0].path.length;t++)advance(w)
 assert.equal(dockedAt(w,w.ships[0].at),THORN);assert.ok(!('across' in w.ships[0]))
}
s.seen.fill(true) // the two home islands lie far apart: chart the way
sailTo(0,derive(s).dock[THORN])
assert.equal(dockedAt(s,s.ships[0].at),THORN)
assert.throws(()=>load(0,'timber',5),/not selling/)
me=b;A({kind:'orders',isle:THORN,sell:{timber:10},buy:{fish:20}})
me=a
const before=[s.co[a].coin,s.co[b].coin],have=stock(THORN,'timber')
load(0,'timber',99)
assert.equal(s.ships[0].cargo.timber,have-10)
assert.equal(s.co[a].coin,before[0]-(have-10)*12)
assert.equal(s.co[b].coin,before[1]+(have-10)*12)
// a route stop with nothing to carry keeps the ship waiting where it is
A({kind:'route',ship:0,on:true,stops:[{isle:PINE,unload:{timber:999}},{isle:THORN,load:{cloth:30}}]})
for(let t=0;t<400&&!s.ships[0].st.startsWith('Waiting');t++)advance(s)
const moored=s.ships[0].at
for(let t=0;t<60;t++)advance(s)
assert.equal(dockedAt(s,s.ships[0].at),PINE);assert.equal(s.ships[0].at,moored);assert.ok(!s.ships[0].cargo.timber)
assert.equal(s.ships[0].st,'Waiting for cargo at '+s.isles[PINE].name)
console.log('Multiplayer rules ok')
// --- the chart: what is sailed round is charted, and a short cut through the haze ---------------------
{
 const s=fresh(SEED);join(s,'Rounders');s.seen.fill(false);s.t=Array(N).fill('~');s.isle=Array(N).fill(-1);s.b={};s.roads={};s.ver++;s.merchant.at=0;s.merchant.path=[];s.merchant.wait=1e9
 const p=s.ships.find(p=>p.owner!='ai'&&p.owner!='folk'),who=p.owner,T=(x,y)=>y*W+x;for(const c in s.co)if(c!=who)delete s.co[c];for(const I of s.isles)I.owner=null;s.rivals=0;s.ships=[p]
 const sail=(x,y)=>{act(s,{who,kind:'sail',ship:s.ships.indexOf(p),i:T(x,y)});for(let k=0;k<400&&p.path.length;k++)advance(s);assert.equal(p.at,T(x,y))}
 p.at=T(40,40);p.path=[]
 for(const [x,y] of [[80,40],[80,80],[40,80]])sail(x,y)
 // three sides of a square: still dark inside; the hypotenuse home is dark too, and she takes it
 assert.ok(!s.seen[T(60,60)]&&!s.seen[T(52,68)]);p.at=T(80,80);p.path=[];s.seen[T(45,45)]=false
 act(s,{who,kind:'sail',ship:s.ships.indexOf(p),i:T(40,40)});assert.ok(p.across&&p.path.length<45,'she went the long way: '+p.path.length)
 // land she could not know of lies across: she goes round it and still arrives
 for(let y=52;y<69;y++)for(let x=55;x<62;x++)s.t[T(x,y)]='.';s.ver++
 for(let k=0;k<400&&p.path.length;k++)advance(s);assert.equal(p.at,T(40,40));assert.ok(!p.across)
 // a way only a little shorter is not worth the risk
 s.t.fill('~');s.seen.fill(false);for(let x=20;x<=60;x++)for(let y=20;y<31;y++)s.seen[T(x,y)]=Math.abs(x-40)>6||y>26;s.ver++
 p.at=T(24,22);act(s,{who,kind:'sail',ship:s.ships.indexOf(p),i:T(56,22)});assert.ok(!p.across&&p.path.every(i=>s.seen[i]))
 // all the way round: the middle clears, but only the middle
 s.seen.fill(false);p.at=T(40,40);p.path=[];for(const [x,y] of [[75,40],[75,75],[40,75]]){assert.ok(!s.seen[T(57,57)]);sail(x,y)}
 act(s,{who,kind:'route',ship:s.ships.indexOf(p),on:false,stops:[]});for(let y=75;y>=40&&!s.seen[T(57,57)];y--){p.at=T(40,y);p.path=[T(40,y-1)];advance(s)}
 assert.ok(s.seen[T(57,57)],'sailed round and still dark');assert.ok(!s.seen[T(100,57)]&&!s.seen[T(5,5)])
 console.log('Chart ok')
}

// --- sea routes take diagonals through open water --------------------------------
{
 const w=fresh(),open=i=>{const [x,y]=xy(i);for(let v=y;v<=y+8;v++)for(let u=x;u<=x+8;u++)if(u>=W||v>=H||w.t[v*W+u]!='~')return false;return true}
 const i=[...Array(N).keys()].find(open)
 assert.ok(i!=null,'no open water block')
 assert.equal(route(w,i,new Set([i+8+8*W]),false).length,8)
 console.log('Sea routes ok')
}

// --- exploring: sail into uncharted sea ---------------------------------------------
{
 s=fresh();s.noai=s.nofolk=true;me=act(s,{kind:'join',name:'Petrels'})
 const p=s.ships[0],[x0,y0]=xy(p.at),far=i=>Math.hypot(xy(i)[0]-x0,xy(i)[1]-y0)
 const pick=want=>[...Array(N).keys()].filter(i=>!s.seen[i]&&s.t[i]==want&&far(i)>15&&(want=='~'||side(i).some(j=>s.t[j]=='~'))).sort((a,b)=>far(a)-far(b))[0]
 for(const [want,end] of [['~','At anchor'],['.',null]]){
 const goal=pick(want)
 // the first plan uses only the chart: the same as on a map where every uncharted tile is water
 const blank={...s,t:s.t.split?s.t.split('').map((g,i)=>s.seen[i]?g:'~').join(''):s.t.map((g,i)=>s.seen[i]?g:'~')}
 const plan=route(blank,p.at,new Set([goal]),'explore')
 A({kind:'sail',ship:0,i:goal})
 assert.deepEqual(p.path,plan)
 for(let t=0;t<600&&p.path.length;t++)advance(s)
 assert.ok(s.seen[goal],'goal never charted')
 if(end)assert.equal(p.at,goal),assert.equal(p.st,end)
 else assert.ok(Math.hypot(xy(goal)[0]-xy(p.at)[0],xy(goal)[1]-xy(p.at)[1])<=3.5,'stopped '+p.st+' far from the coast')
 }
 console.log('Exploring ok')
}

// --- ships: one to a tile, anchoring in place, sailing for a port ---------------------
{
 s=fresh();s.noai=s.nofolk=true;me=act(s,{kind:'join',name:'Auks'})
 const run=(n=400)=>{for(let t=0;t<n&&s.ships.some(p=>p.path.length);t++)advance(s)}
 settle(0,PINE,'hall');unloadAll(0)
 // a second ship for the same company, launched by hand at a free tile
 s.ships.push({...structuredClone(s.ships[0]),name:'Tern',at:s.ships[0].at,path:[],cargo:{}});s.ships[1].at=[...near(s.ships[0].at,3)].find(j=>s.t[j]=='~'&&!coastal(s,j)&&j!==s.ships[0].at)
 // both sent to the same water: they end on different tiles
 const spot=[...Array(N).keys()].find(i=>s.seen[i]&&s.t[i]=='~'&&!coastal(s,i)&&Math.hypot(xy(i)[0]-xy(s.ships[0].at)[0],xy(i)[1]-xy(s.ships[0].at)[1])>6)
 A({kind:'sail',ship:0,i:spot});A({kind:'sail',ship:1,i:spot});run()
 assert.notEqual(s.ships[0].at,s.ships[1].at);assert.equal(s.ships[0].at,spot)
 // drop anchor under way: she stops where she is, and does not turn back
 A({kind:'sail',ship:1,i:s.ships[0].at===spot?[...Array(N).keys()].find(i=>s.seen[i]&&s.t[i]=='~'&&!coastal(s,i)&&Math.hypot(xy(i)[0]-xy(spot)[0],xy(i)[1]-xy(spot)[1])>8):spot})
 for(let t=0;t<4;t++)advance(s)
 const here=s.ships[1].at;A({kind:'anchor',ship:1});run(20)
 assert.equal(s.ships[1].at,here);assert.equal(s.ships[1].st,'At anchor')
 // sailing to an island's land moors at its port, one ship to a tile
 const hall=+Object.keys(s.b).find(a=>s.b[a].n=='hall')
 A({kind:'sail',ship:0,i:hall});A({kind:'sail',ship:1,i:hall});run()
 for(const p of s.ships)assert.equal(dockedAt(s,p.at),PINE),assert.ok(!coastal(s,p.at))
 assert.notEqual(s.ships[0].at,s.ships[1].at)
 // charted land with no port: off that coast
 const land=[...Array(N).keys()].find(i=>s.seen[i]&&s.t[i]=='.'&&s.isle[i]!==PINE)
 if(land!=null){A({kind:'sail',ship:0,i:land});run();assert.ok(Math.hypot(xy(land)[0]-xy(s.ships[0].at)[0],xy(land)[1]-xy(s.ships[0].at)[1])<=4.3)}
 // an old save with the trader and a ship on the beach by the hall: both are moved to free water
 const beach=[...docks(s,PINE)].find(i=>coastal(s,i)),old=migrate(JSON.parse(JSON.stringify({...s,ver:s.ver+1,merchant:{...s.merchant,at:beach,path:[]},ships:[{...s.ships[0],at:beach,path:[]}]})))
 for(const p of [old.merchant,old.ships[0]])assert.ok(!coastal(old,p.at)),assert.equal(dockedAt(old,p.at),PINE)
 assert.notEqual(old.merchant.at,old.ships[0].at)
 console.log('Ships ok')
}

// --- every world its own archipelago ---------------------------------------------------
{
 const seen=new Set()
 for(let seed=1;seed<=12;seed++){
 const w=fresh(seed*7919),names=w.isles.map(I=>I.name)
 assert.equal(new Set(names).size,names.length,'a name twice in one world');seen.add(names.join())
 // open sea between any two islands, and room to start on
 const coast=w.isles.map((_,k)=>[...Array(N).keys()].filter(i=>w.isle[i]===k&&side(i).some(j=>w.t[j]=='~')))
 for(let p=0;p<coast.length;p++)for(let q=p+1;q<coast.length;q++)if(!w.isles[p].four||!w.isles[q].four)for(const i of coast[p]){const [x,y]=xy(i);for(const j of coast[q]){const [u,v]=xy(j);assert.ok(Math.hypot(x-u,y-v)>=6,w.isles[p].name+' and '+w.isles[q].name+' nearly touch')}}
 for(const crop of ['cotton','cane','grain','wool','milk'])assert.ok(w.isles.some(I=>I.crops.includes(crop)))
 assert.ok(w.t.includes('*'))
 }
 assert.equal(seen.size,12);assert.deepEqual(fresh(5).t,fresh(5).t)
 console.log('Worlds ok')
}

// --- the shoreline fishery, free houses and poor quarters, matching preview -----------------
{
 s=fresh(SEED);me=act(s,{kind:'join',name:'Knots'});settle(0,PINE,'hall');unloadAll(0)
 const spot=[...Array(N).keys()].filter(i=>s.isle[i]===PINE&&s.t[i]=='.'&&s.seen[i]).map(i=>pierAt(s,i)).find(q=>q&&!canBuild(s,me,'fishery',q.i,q.rot).err),f=footprint(spot.i,'fishery',spot.rot)
 assert.deepEqual(f.map(j=>s.t[j]).sort(),['.','~'])
 const water=f.find(j=>s.t[j]=='~')
 // browsers know where the trader is but not her course: this once stopped the board of whoever chose a fishery
 assert.ok(!canBuild({...s,merchant:{at:s.merchant.at,cargo:{},st:''}},me,'fishery',spot.i,spot.rot).err)
 const inland=[...Array(N).keys()].find(i=>!canBuild(s,me,'house',i).err&&near(i,3).every(j=>s.t[j]=='.'));assert.match(canBuild(s,me,'fishery',inland).err,/sea/)
 A({kind:'build',name:'fishery',i:spot.i,rot:spot.rot})
 assert.equal(s.isle[water],PINE);assert.ok(!docks(s,PINE).has(water));assert.equal(route(s,s.ships[0].at,new Set([water]),true),null)
 A({kind:'remove',i:water});assert.equal(s.isle[water],-1)
 // a farm works exactly the fields its preview shows
 s.co[me].level=3;s.isles[PINE].stock.timber=60
 const g=[...Array(N).keys()].find(i=>!canBuild(s,me,'grainfarm',i).err),shown=fieldsFor(s,derive(s).occ,new Uint8Array(N),g,'grainfarm',0)
 A({kind:'build',name:'grainfarm',i:g});assert.deepEqual(derive(s).fields[g],shown)
 // with an empty treasury and two timber a house can still go up; two settlers come, pay a
 // little, and dwindle slowly when nothing feeds them
 s.co[me].coin=0;s.isles[PINE].stock={timber:2}
 const h=[...Array(N).keys()].find(i=>!canBuild(s,me,'house',i).err&&footprint(i,'house').some(j=>side(j).some(q=>derive(s).net[q])));assert.ok(h!=null,'no house without coin');A({kind:'build',name:'house',i:h})
 wait(10);assert.equal(s.b[h].pop,2);assert.ok(finance(s,me).tax>0);wait(60);assert.equal(s.b[h].pop,2);wait(300);assert.equal(s.b[h].pop,0)
 console.log('Fishery, fields and poor quarters ok')
}

// --- a version 2 world moves to the larger chart ----------------------------------------
{
 const w=64,h=60,i=(x,y)=>y*w+x,t=Array(w*h).fill('~'),isle=Array(w*h).fill(-1)
 for(let y=20;y<30;y++)for(let x=20;x<32;x++){t[i(x,y)]='.';isle[i(x,y)]=0}
 const old={v:2,ver:9,t:t.join(''),isle,seen:Array(w*h).fill(true),isles:[{name:'Pinehaven',kind:'Temperate',crops:['grain'],owner:'c1',stock:{fish:3},sell:{},buy:{},warn:{}},{name:'Thornbay',kind:'Temperate',crops:['grain'],owner:null,stock:{},sell:{},buy:{},warn:{}}],
 b:{[i(20,22)]:{n:'hall',rot:0},[i(20,25)]:{n:'fishery',rot:0}},roads:{[i(22,25)]:1,[i(23,25)]:1,[i(23,24)]:1},co:{c1:{name:'Old',color:'#fff',coin:5,level:1,fin:{cur:{},last:{}}}},
 ships:[{name:'Tern',owner:'c1',at:i(17,23),path:[],cargo:{},route:{stops:[],on:false,k:0},wait:0,st:'At anchor'}],tick:50,won:false,merchant:{at:i(4,30),path:[],wait:0},log:[]}
 s=migrate(structuredClone(old));me='c1'
 assert.equal(s.v,4);assert.equal(s.t.length,N);assert.equal(s.isles[0].stock.fish,3)
 const f=+Object.keys(s.b).find(a=>s.b[a].n=='fishery'),D=derive(s)
 assert.deepEqual(footprint(f,'fishery',s.b[f].rot).map(j=>s.t[j]).sort(),['.','~']);assert.equal(dockedAt(s,s.ships[0].at),0)
 assert.ok(s.isles[1].crops.includes('milk')&&!s.isles[0].crops.includes('milk'))
 for(let k=0;k<200;k++)advance(s)
 assert.ok(!migrate(null,4).b.length&&migrate({v:1},4).isles.length==19)
 console.log('Old worlds ok')
}

// --- prices: the owner's tag, the trader's double -----------------------------------------
{
 s=fresh(SEED);const seller=act(s,{kind:'join',name:'Sellers'}),buyer=act(s,{kind:'join',name:'Buyers'})
 me=seller;settle(0,PINE,'hall');const I=s.isles[PINE],n=s.ships.findIndex(p=>p.owner===buyer),P=s.ships[n];s.seen.fill(true)
 P.at=[...docks(s,PINE)].find(j=>!claims(s,P).has(j));P.path=[];P.cargo={}
 const buys=(tag,each)=>{
 me=seller;I.stock={cloth:40,pearls:20};A({kind:'orders',isle:PINE,sell:{cloth:0,pearls:0},buy:{tools:40},tag})
 me=buyer;const b0=s.co[buyer].coin,s0=s.co[seller].coin;P.cargo={};A({kind:'cargo',ship:n,good:'pearls',n:2})
 assert.equal(b0-s.co[buyer].coin,2*each);assert.equal(s.co[seller].coin-s0,2*each);assert.equal(priceAt(s,PINE,'pearls'),each)
 }
 buys({},75);buys({pearls:'cheap'},60);buys({pearls:'dear',cloth:'nonsense',x:'dear'},113);assert.deepEqual(I.tag,{pearls:'dear'})
 // orders sent without prices keep them; the trader brings tools at double price and leaves what is expensive
 me=seller;A({kind:'orders',isle:PINE,sell:{cloth:0,pearls:0},buy:{tools:40}});assert.deepEqual(I.tag,{pearls:'dear'})
 for(const c in s.co)if(s.co[c].ai)for(const p of s.ships)if(p.owner==c)p.wait=1e9
 s.co[seller].coin=3000;let paid=null,sold=0
 for(let t=0;t<120*30&&!(paid!=null&&sold);t++){
 I.stock.pearls=20;I.stock.cloth=40;I.stock.tools=0;const c0=s.co[seller].fin.cur.imports||0,m0=s.merchant.cargo.tools||0;advance(s)
 const got=m0-(s.merchant.cargo.tools||0);if(dockedAt(s,s.merchant.at)===PINE&&got>0&&I.stock.tools>0)paid=Math.abs((s.co[seller].fin.cur.imports||0)-c0)/got
 if(s.merchant.cargo.cloth)sold=s.merchant.cargo.cloth;assert.ok(!s.merchant.cargo.pearls,'the trader bought what is expensive')
 }
 assert.equal(paid,traderAsks('tools'));assert.ok(sold);assert.equal(traderAsks('tools'),2*goods.tools.price)
 // wood from nothing: a logger takes coin alone
 assert.deepEqual(buildings.logger.cost,{coin:50});assert.deepEqual(buildings.house.cost,{timber:2})
 // whoever is far behind gets a better price and a present, from the first merchants on, and what it asks stays double
 {
 const lead=act(s,{kind:'join',name:'Leaders'}),L=s.isles.findIndex((I,k)=>!I.owner&&!I.four&&s.t.some((t,i)=>t=='.'&&s.isle[i]==k)),spots=s.isle.flatMap((v,i)=>v==L?[i]:[]).slice(0,12)
 s.isles[L].owner=lead;compare(s);assert.ok(!s.co[seller].help&&!s.co[lead].help,'help before the first merchants')
 for(const i of spots)s.b[i]={n:'house',tier:2,lv:2,pop:16,bad:0};s.ver++
 compare(s);assert.ok(s.co[seller].help>0&&!s.co[lead].help);for(const c in s.co)if(s.co[c].ai)assert.ok(!s.co[c].help,'a computer company was helped')
 assert.equal(traderPays('cloth',0),Math.round(goods.cloth.price*.8));assert.equal(traderPays('cloth',1),goods.cloth.price)
 let told=null;for(let t=0;t<120*30&&!told;t++){I.stock.cloth=0;I.stock.tools=0;I.stock.timber=0;I.stock.stone=0;for(const i of spots)s.b[i].pop=16;advance(s);told=s.log.find(l=>/left a present/.test(l.m))}
 assert.ok(told,'no present came');assert.equal(told.c,seller)
 for(const i of spots)delete s.b[i];s.ver++;compare(s);assert.ok(!s.co[seller].help,'help goes on without a leader')
 }
 console.log('Prices ok')
}

// --- the neighbour and the trader: real stock, real holds ---------------------------------
{
 s=fresh(SEED);me=act(s,{kind:'join',name:'Dunlins'})
 const k=s.isles.findIndex(I=>I.owner=='ai'),boat=s.ships.find(p=>p.owner=='ai')
 assert.ok(k>=0&&boat,'no neighbour');assert.equal(s.isles[k].kind,'Small coastal')
 settle(0,PINE,'hall');unloadAll(0)
 const I=s.isles[PINE];s.co[me].coin=5000;s.co[me].level=2
 A({kind:'orders',isle:PINE,sell:{bread:0,iron:0},buy:{timber:40,woollens:40,tools:50}})
 let called=0,most=0,fetched=0
 for(let t=0;t<120*25;t++){
 I.stock.bread=40;I.stock.timber=0;I.stock.woollens=0;I.stock.tools=0
 const aboard=s.merchant.cargo.tools||0,here=dockedAt(s,s.merchant.at)
 advance(s)
 // the trader sells no more tools than it had aboard, and only fills its hold at the mainland
 if(I.stock.tools>0&&here===PINE)most=Math.max(most,I.stock.tools),assert.ok(I.stock.tools<=aboard+1+(boat.cargo.tools||0)+40)
 if((s.merchant.cargo.tools||0)>aboard)assert.ok(here<0||s.isles[here].sell.tools!=null,'tools from nowhere'),fetched++
 assert.ok(Object.values(s.merchant.cargo).every(n=>n<=TRADER.cap))
 if(dockedAt(s,boat.at)===PINE)called++
 for(const [g,n] of Object.entries(s.isles[k].stock))assert.ok(n>=-1e-6,'the neighbour owes '+g)
 }
 assert.ok(called>0,'the neighbour never called');assert.ok(fetched>1&&most<=TRADER.cap)
 assert.equal(s.co.ai.level,1);assert.ok(s.co.ai.coin>=0);assert.ok((s.isles[k].hist.s.bread||[]).some(Boolean),'it bought no bread')
 // the beacon is the players' own: its people do not count and it gives nothing
 const all=census(s).all;assert.equal(all,census(s,me).all);assert.ok(census(s,'ai').all>0)
 assert.throws(()=>act(s,{who:'ai',kind:'give',i:0,good:'coin'}))
 assert.ok(canBuild(s,'ai','beacon',0).err)
 console.log('Neighbour ok · '+called+' ticks in port · '+JSON.stringify(census(s,'ai').by))
}
