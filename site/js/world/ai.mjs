// The companies the server plays, both of them there for trade and company, a charter level behind
// the leading player so what they make and want fits what players have just outgrown or begun to
// make. They play by the players' rules: they pay for their buildings and roads, their people eat,
// their goods come out of their workshops, and their ships carry them. act() does everything they do
// except choosing. They take no part in the Great Beacon. Each opens with a village drafted before it
// lands (draft, build); when that stands, the company brain takes over (brain.mjs), up to a size below
// the leading player's. In worlds with s.pace they earn their charters themselves and grow as they can.
//  ai    the neighbour: a trading post on the small coastal island.
//  ai2, ai3  more neighbours, in worlds that ask for them (s.rivals), on middling free islands.
//  folk  the island people, who were here first, on their own lagoon island. They deal only with
//        players' ships, make pearls nobody else can, and share their island with friends
//        (rules.mjs: mood, mayShare).
import {random} from './mapgen.mjs'
import {N,W,xy,near,side,census,homes,buildings,goods,SHIP,hullOf,levels,footprint,derive,fieldRing,act,note,launch,route,docks,moorings,claims,unclaimed,dockedAt,offer,finance,flows,islands,shore,pierAt,either,foods,wares,mood,woodsAround,costOf,priceAt,tagOf,MINUTE} from './rules.mjs'
import {play,trading} from './brain.mjs'
export const AI='ai',FOLK='folk'
export const isAI=(s,c)=>!!s.co[c]?.ai

// village: what it builds, in order: [building, charter level that allows it, worth to a plan].
// wants: what it keeps in store before it sells, and buys up to, at each level; things its people
// and workshops use are added from the island's own flows. sites, drafts: how hard it plans;
// reach: how far from the hall it builds. kit: more aboard than a player's founding kit (the island
// people have their store already).
export const sides={
 ai:{
 color:'#cfc6ad',sites:4,drafts:7,reach:99,
 names:['Marrow & Finch','Old Pellam Stores','Quayside & Daughters','Hobb & Sorrel','The Lantern Company','Tidewright & Co','Brindle Brothers','Nettle & Oakum'],
 home:s=>I=>I.kind=='Small coastal'&&!I.folk,fallback:true,
 greet:(n,i)=>n+' keeps a small trading post on '+i+' and is glad of customers',
 village:[['market',0,9],['logger',0,6],['fishery',0,8],['house',0,8],['house',0,7],['house',0,6],['house',0,5],
 ['quarry',1,4],['chapel',1,9],['house',1,4],['sheepfarm',1,6],['knitter',1,7],['house',1,4],['house',1,3],
 ['toolsmith',2,8],['fishery',2,3],['house',2,2],['warehouse',2,2]],
 wants:[{tools:6,stone:12},{tools:10,stone:20,timber:20,cloth:12},{iron:24,stone:20,timber:24,cloth:12}]
 },
 folk:{
 color:'#4fb6a8',style:'reed',kit:{timber:60},sites:3,drafts:4,reach:9,edge:true,
 names:['The Heronfolk','The Lagoon People','The Tidereaders','The Shellwater Clans','The Driftwood People'],
 home:s=>I=>!!I.folk,
 greet:(n,i)=>n+' have always lived on '+i,
 village:[['market',0,9],['fishery',0,8],['logger',0,6],['house',0,8],['house',0,8],['house',0,7],['house',0,6],['pigfarm',0,5],
 ['pearler',1,9],['chapel',1,8],['quarry',1,4],['house',1,5],['house',1,5],['pearler',1,6],
 ['fishery',2,4],['ranch',2,5],['pearler',2,5],['house',2,4],['house',2,3]],
 wants:[{tools:6,stone:10,cloth:8},{tools:10,stone:20,cloth:16},{tools:16,stone:20,cloth:20,sugar:10}]
 }
}

const rival=(color,shift)=>({...sides.ai,color,shift,reach:9,sites:3,drafts:4,kit:{timber:30},home:s=>I=>!I.start&&!I.folk&&I.kind!='Small coastal',fallback:false})
sides.ai2=rival('#c98bb0',3);sides.ai3=rival('#93a7d6',5)
// how many neighbours this world has: one unless it says otherwise
export const rivals=s=>s.noai?0:s.rivals??1
const wanted=(s,id)=>id==FOLK?!s.nofolk:['ai','ai2','ai3'].indexOf(id)<rivals(s)

// --- founding ---------------------------------------------------------------------------
// The first player to arrive finds both already ashore: the neighbour on the small coastal island,
// or on the smallest free island when that one is taken. Worlds can opt out (s.noai, s.nofolk).
// More neighbours follow one at a time, a little later, so that no single step takes long.
export function settle(s){
 for(const id of [AI,FOLK])found(s,id)
 if(s.tick>0)for(const id of ['ai2','ai3'])if(wanted(s,id)&&!s.co[id]&&!(s.late?.[id]>s.tick)){if(found(s,id)==null)(s.late??={})[id]=s.tick+MINUTE*5;return}
}
function found(s,id){
 const T=sides[id];if(!wanted(s,id)||s.co[id])return
 const land=s.isles.map(()=>0);for(const k of s.isle)if(k>=0)land[k]++
 const near_=new Set(s.ships.flatMap(p=>near(p.at,5).map(j=>s.isle[j]).filter(k=>k>=0))),fit=T.home(s)
 const free=s.isles.map((_,k)=>k).filter(k=>!s.isles[k].owner&&!s.isles[k].four&&!near_.has(k)&&land[k]>(T.shift?150:40)&&(fit(s.isles[k])||T.fallback&&!s.isles[k].folk))
 .sort((a,b)=>fit(s.isles[b])-fit(s.isles[a])||land[a]-land[b])
 for(const k of free){
 const at=survey(s,k,T);if(!at)continue
 const name=T.names[((s.seed||s.tick||0)+(T.shift||0))%T.names.length]
 s.co[id]={name,ai:true,...(id==FOLK?{folk:true,mood:{}}:s.pace?{own:true}:{}),color:T.color,...(T.style?{style:T.style}:{}),coin:SHIP.coin,level:0,plan:at.plan,fin:{cur:{},last:{}}}
 launch(s,id,at.ship,{...SHIP.kit,...T.kit},true)
 act(s,{who:id,kind:'build',name:'hall',i:at.i,rot:0})
 // the neighbour is on every chart; the island people are for the players to find
 if(id!=FOLK)note(s,T.greet(name,s.isles[k].name))
 return k
 }
}
// --- the village plan ----------------------------------------------------------------------
// A small island has no room to build as it comes. So before it lands it drafts whole villages, from
// a few hall sites and with a little chance in every choice, and keeps the draft that fits most.
export function survey(s,k,T){
 const taken=claims(s),halls=[]
 for(let i=0;i<N;i++){
 if(s.isle[i]!==k)continue
 const f=footprint(i,'hall',0)
 if(!f||f.some(j=>s.isle[j]!==k||s.t[j]!='.'||derive(s).occ[j]>=0)||!f.some(j=>side(j).some(q=>s.t[q]=='~')))continue
 const ship=f.flatMap(j=>near(j,3)).find(j=>s.t[j]=='~'&&!taken.has(j)&&near(j,1).every(q=>s.t[q]=='~'));if(ship==null)continue
 const own=new Set(f);halls.push({i,ship,open:near(i+1+W,5).filter(j=>s.isle[j]===k&&'.T'.includes(s.t[j])&&!own.has(j)).length})
 }
 // the island people keep to one end, so that friends have room
 if(T.edge){const l=s.isle.flatMap((v,j)=>v===k?[xy(j)]:[]),mx=l.reduce((a,p)=>a+p[0],0)/l.length,my=l.reduce((a,p)=>a+p[1],0)/l.length;for(const h of halls)h.open+=Math.hypot(xy(h.i)[0]-mx,xy(h.i)[1]-my)*4}
 halls.sort((a,b)=>b.open-a.open)
 const rand=random(((s.seed||7)+k*977)|0);let best=null
 // hall sites well apart, several drafts each
 const sites=[];for(const h of halls)if(sites.length<T.sites&&sites.every(q=>Math.hypot(xy(q.i)[0]-xy(h.i)[0],xy(q.i)[1]-xy(h.i)[1])>=2))sites.push(h)
 for(const h of sites)for(let n=0;n<T.drafts;n++){const d=draft(s,k,h.i,rand,T);if(!best||d.worth>best.worth)best={...h,...d}}
 return best
}
function draft(s,k,hall,rand,T){
 const at=xy(hall),land=s.isle.flatMap((v,j)=>v===k&&Math.hypot(xy(j)[0]-at[0]-1,xy(j)[1]-at[1]-1)<=T.reach?[j]:[]),used=new Set(footprint(hall,'hall',0)),roads=new Set(),wood=new Set(),plan=[],placed=[]
 const ground=j=>s.isle[j]===k&&'.T'.includes(s.t[j])&&!used.has(j)&&!roads.has(j)
 const centre=(i,n,r)=>{const f=footprint(i,n,r).map(xy);return [f.reduce((t,p)=>t+p[0],0)/f.length,f.reduce((t,p)=>t+p[1],0)/f.length]}
 const [hx,hy]=centre(hall,'hall',0),base=footprint(hall,'hall',0)
 const joined=j=>side(j).some(q=>roads.has(q)||base.includes(q))
 // the shortest strip of road from a footprint to the hall's roads, [] when it touches them
 const strip=tiles=>{
 if(tiles.some(joined))return []
 const own=new Set(tiles),prev=new Map(),q=[]
 const visit=(n,from)=>{if(!own.has(n)&&!prev.has(n)&&ground(n)&&!wood.has(n)){prev.set(n,from);q.push(n)}}
 for(const j of tiles)if(s.t[j]!='~')for(const n of side(j))visit(n,-1)
 for(const j of q){if(joined(j)){const path=[];for(let x=j;x!==-1;x=prev.get(x))path.push(x);return path.length<=9?path:null}for(const n of side(j))visit(n,j)}
 return null
 }
 let worth=0
 for(const [n,lvl,w] of T.village){
 const d=buildings[n],site=d.site;let best=null
 for(const j of land)for(const r of [0,1]){
 if(r&&d.size[0]==d.size[1]&&site!='pier')break
 const p=site=='pier'?pierAt(s,j,r):{i:j,rot:r};if(!p)continue
 const f=footprint(p.i,n,p.rot);if(!f||f.some(q=>used.has(q)||roads.has(q)||wood.has(q)&&site!='forest'))continue
 if(site=='pier'){if(!f.some(q=>s.t[q]=='.'&&s.isle[q]===k))continue}
 else if(site=='forest'){if(s.t[j]!='T')continue}
 else if(site=='rock'){if(s.t[j]!='^')continue}
 else if(!f.every(ground))continue
 const [x,y]=centre(p.i,n,p.rot),far=Math.hypot(x-hx,y-hy)
 let cost=far*.4+rand()*2.5+f.filter(q=>s.t[q]=='T').length*.4,fields=[],grove=[]
 if(d.forest){grove=[...new Set(f.flatMap(q=>near(q,2)))].filter(q=>!f.includes(q)&&s.t[q]=='T'&&!used.has(q)&&!roads.has(q));if(grove.length<d.forest)continue;grove=grove.slice(0,d.forest+1);cost-=grove.length}
 if(d.fields){
 fields=fieldRing(p.i,n,p.rot).filter(q=>ground(q)&&!wood.has(q)).sort((a,b)=>Math.hypot(xy(a)[0]-x,xy(a)[1]-y)-Math.hypot(xy(b)[0]-x,xy(b)[1]-y)||a-b).slice(0,d.fields)
 if(fields.length<4)continue;cost+=(d.fields-fields.length)*2.5
 }
 if(n=='house'&&placed.some(q=>q.serve&&Math.hypot(q.x-x,q.y-y)>7.4))continue
 if(d.serve&&placed.some(q=>q.n=='house'&&Math.hypot(q.x-x,q.y-y)>7.4))continue
 if(best&&cost>=best.cost)continue
 const path=strip(f);if(!path)continue
 cost+=path.length*1.4
 // snug against what is there: fewer odd corners left over
 const rim=new Set(f.flatMap(side).filter(q=>!f.includes(q)));let snug=0;for(const q of rim)if(!ground(q))snug++
 cost-=snug*.35
 if(best&&cost>=best.cost)continue
 best={cost,i:p.i,rot:p.rot,f,path,fields,grove,x,y}
 }
 if(!best)continue
 for(const q of best.f)used.add(q);for(const q of best.path)roads.add(q)
 for(const q of best.fields.filter(q=>!best.path.includes(q)))used.add(q)
 for(const q of best.grove)wood.add(q)
 placed.push({n,x:best.x,y:best.y,serve:d.serve})
 plan.push({n,lvl,i:best.i,rot:best.rot,path:best.path,...(best.fields.length?{fields:best.fields.filter(q=>s.t[q]=='T')}:{})});worth+=w
 }
 return {plan,worth}
}
// short of timber: a tree no logger or pig needs comes down, two timber each, as a player would
function fellOne(s,id,k){
 const kept=new Set((s.co[id].plan||[]).filter(q=>buildings[q.n].forest).flatMap(q=>footprint(q.i,q.n,q.rot).flatMap(j=>near(j,2))))
 const j=s.isle.findIndex((v,j)=>v===k&&s.t[j]=='T'&&!kept.has(j)&&derive(s).occ[j]<0&&s.young?.[j]==null)
 if(j<0)return false
 try{act(s,{who:id,kind:'remove',i:j});return true}catch{return false}
}
// one step of building: the first thing in the plan that its level allows, once it can pay and the
// upkeep is within reach
function build(s,id,co,k){
 const I=s.isles[k],F=finance(s,id)
 for(const [m,q] of (co.plan||[]).entries()){
 if(q.done||q.lvl>co.level||q.wait>s.tick)continue
 const d=buildings[q.n],spare=co.coin-(d.cost.coin||0)
 if(spare<(q.n=='house'?0:150))return
 if(q.n!='house'&&F.net-d.upkeep<-40&&spare<900)continue
 const lack=Object.entries(d.cost).filter(([g,v])=>g!='coin'&&(I.stock[g]||0)<v)
 if(lack.length){if(lack[0][0]=='timber'&&(I.stock.timber||0)<6&&fellOne(s,id,k))return;continue}
 try{
 const tiles=footprint(q.i,q.n,q.rot),cut=j=>{if(s.t[j]=='T'&&derive(s).occ[j]<0)act(s,{who:id,kind:'remove',i:j})}
 // its road; one laid out behind something not yet built brings the earlier roads too
 const lay=path=>{for(const j of path)if(!s.roads[j]){cut(j);act(s,{who:id,kind:'build',name:'road',i:j})}}
 const linked=()=>tiles.some(j=>side(j).some(n=>derive(s).net[n]))
 lay(q.path);if(!linked())for(const e of co.plan.slice(0,m))lay(e.path)
 if(d.site=='land')for(const j of tiles)cut(j)
 act(s,{who:id,kind:'build',name:q.n,i:q.i,rot:q.rot})
 for(const j of q.fields||[])cut(j)
 q.done=true
 }catch{q.wait=s.tick+MINUTE*2;if((q.miss=(q.miss||0)+1)>4)q.done=true} // something else stands there by now
 return
 }
}

// --- trading ------------------------------------------------------------------------------
// how much of each good to hold back, and how much to buy up to, from its level and what it uses
function targets(s,id,co,k){
 const cap=derive(s).cap[k],F=flows(s,k),keep={},W_=sides[id].wants,buy={...W_[Math.min(co.level,W_.length-1)]}
 for(const g of wares(s)){
 const made=F.made[g]||0,use=F.used[g]||0
 if(use>0)keep[g]=Math.min(cap*.5,Math.ceil(use*4)+4)
 if(use>made+.05)buy[g]=Math.max(buy[g]||0,Math.min(cap*.6,Math.ceil((use-made)*10)+4))
 }
 // a few bottles from every island, once it has a name for good living
 if(id!=FOLK&&co.level>1)for(const g of Object.keys(s.brands||{}))buy[g]??=6
 for(const g in buy){keep[g]=Math.max(keep[g]||0,buy[g]);buy[g]=Math.round(Math.min(cap*.6,buy[g]))}
 // either twin of a good is welcome when neither is made here
 for(const g of Object.keys(buy)){const pair=either(g);if(pair.length>1&&pair.every(x=>!F.made[x]))for(const x of pair)buy[x]=Math.max(buy[x]||0,Math.ceil(buy[g]*.6))}
 // a twin will do: woollens of its own mean no cloth is wanted
 for(const g in buy)if(either(g).some(x=>x!=g&&(F.made[x]||0)>(F.used[x]||0)+(F.used[g]||0)))delete buy[g]
 return {keep,buy}
}
// how much more of good g it wants from island j at that price: half again as much when it is cheap,
// and when it is expensive only enough to get by
const wish=(s,j,g,want,have)=>Math.ceil((want||0)*({cheap:1.5,dear:.4}[tagOf(s,j,g)]||1)-have)
function price(s,id,co,k){
 const {keep,buy}=targets(s,id,co,k),sell={},tag={},F=flows(s,k),I=s.isles[k],cap=derive(s).cap[k]
 for(const g of wares(s))if((F.made[g]||0)>0||(I.stock[g]||0)>(keep[g]||0)+5){sell[g]=Math.ceil(keep[g]||4);if(id!=FOLK&&(I.stock[g]||0)>cap*.8)tag[g]='cheap'} // a full store is cleared at a low price
 // a purse kept for wages: with little coin it only sells
 act(s,{who:id,kind:'orders',isle:k,sell,tag,buy:co.coin>250?buy:{}})
 for(const g in I.buy)if(g in I.sell&&I.sell[g]<I.buy[g])I.sell[g]=I.buy[g]
}
// its ship calls on the player port with the most worth trading, sells there, buys there, and
// brings the goods home. It knows these waters, so fog does not stop it.
function sail(s,id,co,k){
 const n=trading(s,id);if(n<0)return
 const p=s.ships[n],I=s.isles[k],{keep,buy}=targets(s,id,co,k)
 if(p.path.length||p.wait>0)return
 const go=(j,st)=>{const path=route(s,p.at,unclaimed(s,moorings(s,j),p),false);if(path){p.path=path;p.st=st}return !!path}
 const at=dockedAt(s,p.at),cargo=(g,m)=>{if(m)try{act(s,{who:id,kind:'cargo',ship:n,good:g,n:m})}catch{}}
 if(at===k){
 for(const g of Object.keys(p.cargo))cargo(g,-999)
 p.st='Moored at '+I.name
 const worth=j=>{
 let v=0;const load=[]
 for(const g of wares(s)){
 const spare=Math.floor((I.stock[g]||0)-(keep[g]||0)),m=Math.min(spare,offer(s,j,g,-1),SHIP.cap,Math.floor(Math.max(0,s.co[s.isles[j].owner].coin)/goods[g].price))
 if(m>=3){v+=m*goods[g].price;load.push([m*goods[g].price,g,m])}
 const b=Math.min(wish(s,j,g,buy[g],I.stock[g]||0),offer(s,j,g,1),SHIP.cap,Math.floor(Math.max(0,co.coin-150)/priceAt(s,j,g)))
 if(b>=3)v+=b*goods[g].price
 }
 return {j,v,load:load.sort((a,b)=>b[0]-a[0]).slice(0,hullOf(p).slots)}
 }
 const ports=s.isles.map((_,j)=>j).filter(j=>s.isles[j].owner&&!s.co[s.isles[j].owner].ai&&docks(s,j).size&&(id!=FOLK||co.mood?.[s.isles[j].owner]>0)).map(worth).filter(w=>w.v>=80&&!(co.called?.[w.j]>s.tick-MINUTE/2)).sort((a,b)=>b.v-a.v)
 for(const w of ports.slice(0,2)){for(const [,g,m] of w.load)cargo(g,m);if(go(w.j,'Bound for '+s.isles[w.j].name)){p.wait=0;return}}
 return
 }
 if(at>=0&&s.isles[at].owner!==id){
 for(const g of Object.keys(p.cargo))cargo(g,-999)
 for(const g in buy){const m=Math.min(wish(s,at,g,buy[g],(I.stock[g]||0)+(p.cargo[g]||0)),Math.floor(Math.max(0,co.coin-150)/priceAt(s,at,g)));if(m>0)cargo(g,m)}
 (co.called??={})[at]=s.tick
 }
 if(!go(k,'Homeward bound to '+I.name))p.st='At anchor'
}

// people a company stops building houses at: three quarters of the leading player's, never under forty
const limit=(s,co,people)=>co.folk?40:co.own?Infinity:Math.max(40,.75*Math.max(...people.map(([c])=>census(s,c).all)))
// one look round, every five seconds: grow with the leading player, build one thing, set prices, trade
export function think(s){
 const people=Object.entries(s.co).filter(([,c])=>!c.ai);if(!people.length)return
 settle(s)
 const level=Math.max(0,Math.max(...people.map(([,c])=>c.level))-1)
 for(const id in sides){
 const co=s.co[id],k=co&&homes(s,id)[0];if(k==null)continue
 if(!co.own&&level>co.level){co.level=level;if(id!=FOLK||s.seen.some((on,j)=>on&&s.isle[j]===k))note(s,co.name+' on '+s.isles[k].name+(id==FOLK?' grow':' grows')+' into a '+levels[level].name.toLowerCase())}
 // the drafted village first; once it stands, or waits, whatever the island needs
 if((co.plan||[]).some(q=>!q.done&&q.lvl<=co.level&&!(q.wait>s.tick)))build(s,id,co,k)
 else{if(co.own)co.plan=[];play(s,id,{limit:limit(s,co,people)})} // at its own pace it needs no plots set aside for later charters
 if(s.tick%(MINUTE/2)==0||!Object.keys(s.isles[k].sell).length)price(s,id,co,k)
 sail(s,id,co,k)
 // kin are sent a few pearls every five minutes
 if(id==FOLK&&s.tick%(MINUTE*5)==0)for(const [c] of people)if(mood(s,c)>=2){
 const h=islands(s,c)[0];if(h==null)continue
 s.isles[h].stock.pearls=Math.min(derive(s).cap[h],(s.isles[h].stock.pearls||0)+3);note(s,co.name+' send 3 pearls to '+s.isles[h].name,c)
 }
 }
}
