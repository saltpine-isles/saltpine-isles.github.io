// How a company the computer plays runs its islands. It looks at what each island lacks, builds one
// thing at a time, settles a second or third island for what home cannot give, and keeps its ships
// busy. It is a fair player: everything goes through act(), so it pays, waits for timber and obeys
// the charter like anyone. It is no expert: it thinks one step ahead and never tears anything down.
// ai.mjs uses it for the computer companies; tools/soak.mjs seats it in players' chairs for testing.
import {strained,gradeAt,ROADS,N,W,xy,near,side,buildings,goods,SHIP,hullOf,tiers,footprint,size,derive,act,route,docks,moorings,claims,unclaimed,dockedAt,barred,finance,flows,islands,pierAt,foods,either,wares,woodsAround,fieldsFor,canUpgrade,services,unlocked,homes,upkeepOf,capOf,coastal,offer,priceAt,beaconOpen,BEACON,giveable,MINUTE} from './rules.mjs'

const dish=g=>foods[g]&&!['grain','milk'].includes(g)
const sum=(o,f=x=>x)=>Object.entries(o).reduce((t,[k,v])=>t+f(v,k),0)
const tried=(s,id,c)=>{try{act(s,{who:id,...c});return true}catch{return false}}

// the tiles of each island, listed once per map
const maps=new WeakMap()
function tilesOf(s,k){
 let m=maps.get(s.isle);if(!m){m=s.isles.map(()=>[]);s.isle.forEach((v,j)=>{if(v>=0&&s.t[j]!='~')m[v]?.push(j)});maps.set(s.isle,m)}
 return m[k]||[]
}
const some=(s,k,c)=>tilesOf(s,k).some(j=>s.t[j]==c)

// what stands on island k, what it makes and uses, and who lives there
export function survey(s,id,k){
 const D=derive(s),I=s.isles[k],{made,used}=flows(s,k),n={},houses=[]
 for(const [a,o] of Object.entries(s.b))if(s.isle[a]==k){n[o.n]=(n[o.n]||0)+1;if(o.n=='house')houses.push({a:+a,o,have:services(s,+a)})}
 const rations=f=>sum(f,(v,g)=>dish(g)?v*foods[g]:0)
 return {k,I,D,made,used,n,houses,cap:D.cap[k],pop:houses.reduce((t,h)=>t+h.o.pop,0),beds:houses.reduce((t,h)=>t+capOf(h.o),0),
 food:rations(made)-Math.max(rations(used),houses.reduce((t,h)=>t+h.o.pop*.16,0)),net:g=>either(g).reduce((t,x)=>t+(made[x]||0)-(used[x]||0),0),has:g=>either(g).reduce((t,x)=>t+(I.stock[x]||0),0)}
}

// --- finding a place -------------------------------------------------------------------
// how far each open tile of the island is from its roads, and the way there
function ground(s,id,k){
 const D=derive(s),dist=new Map(),prev=new Map(),q=[],sees=s.co[id].ai
 // plots of a drafted village that are still to come (ai.mjs) stay free
 const kept=new Set((s.co[id].plan||[]).filter(q=>!q.done).flatMap(q=>[...footprint(q.i,q.n,q.rot)||[],...q.fields||[]]))
 const open=j=>s.isle[j]===k&&(sees||s.seen[j])&&'.T'.includes(s.t[j])&&D.occ[j]<0&&!s.roads[j]&&!kept.has(j)
 const works=new Set(Object.values(D.fields).flat())
 const groves=new Set(Object.entries(s.b).filter(([a,o])=>s.isle[a]==k&&buildings[o.n].forest).flatMap(([a,o])=>woodsAround(s,D.occ,+a,o.n,o.rot)))
 const step=(n,from,d)=>{if(open(n)&&!dist.has(n)){dist.set(n,d);prev.set(n,from);q.push(n)}}
 for(const j of tilesOf(s,k))if(D.net[j])for(const n of side(j))step(n,-1,1)
 for(const j of q)for(const n of side(j))step(n,j,dist.get(j)+1)
 const ring=new Set(D.depots[k].flatMap(a=>footprint(a,s.b[a].n,s.b[a].rot)).flatMap(j=>near(j,1)))
 const claimed=new Uint8Array(N);for(const j of works)claimed[j]=1
 return {D,k,dist,prev,open,works,groves,ring,claimed}
}
// the road from a footprint to the network: [] when it touches it, null when there is none
function way(G,f){
 const own=new Set(f);if(f.some(j=>side(j).some(n=>!own.has(n)&&G.D.net[n])))return []
 const doors=[...new Set(f.flatMap(side))].filter(j=>!own.has(j)&&G.dist.has(j)).sort((a,b)=>G.dist.get(a)-G.dist.get(b))
 for(const d of doors.slice(0,6)){const path=[];let j=d;while(j!==-1&&!own.has(j)){path.push(j);j=G.prev.get(j)}if(j===-1)return path}
 return null
}
const middle=l=>[l.reduce((t,j)=>t+xy(j)[0],0)/l.length,l.reduce((t,j)=>t+xy(j)[1],0)/l.length]
const centre=(i,n,rot)=>middle(footprint(i,n,rot))
const reaches=(n,[x,y],[u,v])=>Math.hypot(u-x,v-y)<=buildings[n].serve-.3
// the best free site for building n on island k, near a point: {i, rot, f, path}
function site(s,id,n,k,G,V,toward){
 const d=buildings[n],list=[],served=Object.entries(s.b).filter(([a,o])=>s.isle[a]==k&&buildings[o.n].serve).map(([a,o])=>[o.n,centre(+a,o.n,o.rot)])
 const lacking=d.serve?V.houses.filter(h=>!h.have.has(n)).map(h=>centre(h.a,'house',h.o.rot)):[]
 const ringed=d.site=='land'&&!d.depot
 for(const j of tilesOf(s,k)){
 for(const r of [0,1]){
 if(r&&d.size[0]==d.size[1]&&d.site!='pier')break
 const p=d.site=='pier'?pierAt(s,j,r):{i:j,rot:r};if(!p)continue
 const f=footprint(p.i,n,p.rot);if(!f)continue
 let trees=0
 if(d.site=='pier'){if(!f.some(q=>s.t[q]=='.'&&G.open(q))||!f.some(q=>s.t[q]=='~'&&G.D.occ[q]<0))continue}
 else if(d.site=='land'||d.site=='shore'){
 if(!f.every(q=>G.open(q)&&!G.works.has(q)&&!G.groves.has(q)&&!(ringed&&G.ring.has(q))))continue
 if(d.site=='shore'&&!f.some(q=>side(q).some(w=>s.t[w]=='~')))continue
 trees=f.filter(q=>s.t[q]=='T').length
 }else if(s.t[j]!={forest:'T',rock:'^',ore:'*'}[d.site]||G.D.occ[j]>=0||!s.co[id].ai&&!s.seen[j])continue
 const at=middle(f);let score=Math.hypot(at[0]-toward[0],at[1]-toward[1])*.5+trees*.5
 if(d.forest){const w=woodsAround(s,G.D.occ,p.i,n,p.rot).filter(q=>n=='logger'||!f.includes(q)).length;if(w<d.forest)continue;score-=Math.min(w,8)*.4}
 if(d.fields){const m=fieldsFor(s,G.D.occ,G.claimed,p.i,n,p.rot).length;if(m<d.fields*.8)continue;score+=(d.fields-m)*3}
 if(n=='house'){let far=0;for(const sv of ['market','chapel','tavern']){const l=served.filter(q=>q[0]==sv);if(l.length&&!l.some(q=>reaches(sv,at,q[1]))){score+=8;if(sv=='market')far=1}}if(far)continue}
 if(d.serve&&lacking.length){const m=lacking.filter(h=>reaches(n,at,h)).length;if(!m)continue;score-=m*4}
 list.push({i:p.i,rot:p.rot,f,score})
 }
 }
 list.sort((a,b)=>a.score-b.score)
 let best=null,room=null
 for(const c of list.slice(0,500)){
 if(best&&c.score>=best.total)break
 const path=way(G,c.f);if(!path||path.length>16)continue
 const total=c.score+path.length*1.2;if(best&&total>=best.total)continue
 // leave a way through for what comes later
 room??=G.dist.size
 if(d.size[0]*d.size[1]>1&&left(s,G,c.f)<room*.55)continue
 best={...c,path,total}
 }
 return best
}
// how much open ground the roads could still reach with these tiles built over
function left(s,G,f){
 const no=new Set(f),seen=new Set(),q=[]
 const step=n=>{if(G.open(n)&&!no.has(n)&&!seen.has(n)){seen.add(n);q.push(n)}}
 for(const [j,p] of G.prev)if(p===-1)step(j)
 for(const j of q)for(const n of side(j))step(n)
 return seen.size
}

// --- building ---------------------------------------------------------------------------
// Put building n on island k. Returns true when it did something (built, or felled a tree for the
// timber), 'wait' when it is worth saving for, false when it cannot be done now.
function raise(s,id,n,V,toward,spare=120){
 const co=s.co[id],d=buildings[n],k=V.k
 if(!unlocked(s,id,n)||d.crop&&!V.I.crops.includes(d.crop))return false
 const skip=(co.no??={})[k+n];if(skip>s.tick)return false
 // timber set aside for an outpost or a ship is not for houses and extras
 const hold=g=>g=='timber'&&n=='house'?V.hold||0:0,lack=Object.entries(d.cost).find(([g,v])=>g!='coin'&&(V.I.stock[g]||0)<v+hold(g))
 if(co.coin<(d.cost.coin||0)+spare)return 'wait'
 const G=ground(s,id,k)
 if(lack)return lack[0]=='timber'&&!(V.made.timber>0&&V.houses.length>3)&&fell(s,id,k,G,toward)?true:'wait'
 const p=site(s,id,n,k,G,V,toward)
 if(!p){co.no[k+n]=s.tick+MINUTE*4;return n=='logger'||n=='apiary'?grove(s,id,k,G,toward):['chapel','tavern','beacon'].includes(n)?swap(s,id,n,V):false}
 if(co.coin<(d.cost.coin||0)+p.path.length*5+20)return 'wait'
 const cut=j=>{if(s.t[j]=='T'&&derive(s).occ[j]<0)tried(s,id,{kind:'remove',i:j})}
 if(d.site=='land'||d.site=='shore')p.f.forEach(cut)
 if(!tried(s,id,{kind:'build',name:n,i:p.i,rot:p.rot})){co.no[k+n]=s.tick+MINUTE*2;return false}
 for(const j of [...p.path].reverse()){cut(j);tried(s,id,{kind:'build',name:'road',i:j})}
 return true
}
// Houses stand everywhere and a chapel or tavern fits nowhere: the house with the most neighbours who
// go without gives up its plot. Only for a first one, or for a whole quarter.
function swap(s,id,n,V){
 const d=buildings[n];if(d.size.some(v=>v>2)||s.co[id].coin<d.cost.coin+200)return false
 if(n=='beacon'){
 // a house on the shore makes room for the light
 const h=V.houses.filter(h=>footprint(h.a,'house',h.o.rot).some(j=>side(j).some(q=>s.t[q]=='~'&&derive(s).occ[q]<0))).sort((a,b)=>a.o.tier-b.o.tier||a.o.pop-b.o.pop)[0]
 return !!h&&tried(s,id,{kind:'remove',i:h.a})&&tried(s,id,{kind:'build',name:n,i:h.a,rot:0})
 }
 const off=V.houses.filter(h=>!h.have.has(n));if(off.length<4)return false
 const at=h=>centre(h.a,'house',h.o.rot),best=off.map(h=>({h,m:off.filter(q=>reaches(n,at(h),at(q))).length})).sort((a,b)=>b.m-a.m||a.h.o.pop-b.h.o.pop)[0]
 if(best.m<4||!tried(s,id,{kind:'remove',i:best.h.a}))return false
 return tried(s,id,{kind:'build',name:n,i:best.h.a,rot:best.h.o.rot})||true
}
// no wood left for a logger: plant one on open ground a little way off, grown in three minutes
function grove(s,id,k,G,[x,y]){
 if(s.co[id].coin<300||Object.keys(s.young||{}).some(j=>s.isle[j]==k))return false
 let best=null
 for(const [j,d] of G.dist){
 const f=near(j,2).filter(q=>G.open(q)&&!G.works.has(q)&&!G.ring.has(q));if(f.length<9||d>9)continue
 const [u,v]=xy(j),e=f.length-Math.abs(Math.hypot(u-x,v-y)-7);if(!best||e>best.e)best={e,j}
 }
 if(!best)return false
 const [u,v]=xy(best.j);return tried(s,id,{kind:'area',op:'plant',a:v*W-W+u-1,b:v*W+W+u+1})
}
// short of timber with no logger to wait for: the nearest tree nobody's work needs, two timber
function fell(s,id,k,G,[x,y]){
 let best=-1,bd=1e9
 for(const j of tilesOf(s,k))if(s.t[j]=='T'&&G.D.occ[j]<0&&!G.groves.has(j)&&s.young?.[j]==null&&(s.co[id].ai||s.seen[j])){const d=Math.hypot(xy(j)[0]-x,xy(j)[1]-y);if(d<bd){bd=d;best=j}}
 return best>=0&&tried(s,id,{kind:'remove',i:best})
}

// What island k needs next, the most pressing first: [building, a point to build it near].
// limit: people it stops building houses at (the computer companies stay smaller than the leader)
function needs(s,id,V,home,limit){
 const co=s.co[id],L=co.level,n=b=>V.n[b]||0,out=[],hall=V.D.depots[V.k][0],F=finance(s,id)
 const heart=V.houses.length?middle(V.houses.map(h=>h.a)):centre(hall,s.b[hall].n,s.b[hall].rot),hub=centre(hall,s.b[hall].n,s.b[hall].rot)
 const want=(b,at=hub)=>out.push([b,at]),ore=some(s,V.k,'*'),rocky=some(s,V.k,'^')
 const wooded=some(s,V.k,'T')
 if(!n('logger')&&wooded)want('logger')
 if(home){
 const eats=V.pop*.16
 if(!n('market'))want('market')
 if(V.food<.6+eats*.12){want('fishery');if(V.I.crops.includes('meat'))want('ranch');want('pigfarm');if(V.I.crops.includes('apple'))want('orchard')}
 if(L>0&&V.net('stone')<3&&n('quarry')<3&&V.has('stone')<V.cap*.7)want('quarry')
 // services for those who lack them
 for(const [sv,l] of [['market',0],['chapel',1],['tavern',3]])if(L>=l&&V.houses.length>=3){
 const off=V.houses.filter(h=>!h.have.has(sv)&&(h.o.tier>=l-(l>1?2:1)));if(off.length>=(n(sv)?3:1))want(sv,middle(off.map(h=>h.a)))}
 }
 if(wooded&&V.net('timber')<(home?[5,9,11,16][L]:1)&&(V.I.stock.timber||0)<V.cap*.6&&n('logger')<6)want('logger')
 // clothes: a farm and a workshop at a time, until every bed could be a townsman's
 if(L>0&&V.clothes>0){
 const [farm,shop]=V.I.crops.includes('wool')?['sheepfarm','knitter']:V.I.crops.includes('cotton')?['cottonfarm','weaver']:[]
 if(farm)want(n(farm)<=n(shop)?farm:shop)
 }
 // an outpost gives what home is short of and has no more room or rock for
 if(!home&&L>0)for(const [b,g,here,most] of [['quarry','stone',rocky,2],['apiary','sugar',wooded,4]])if(here&&V.short[g]&&n(b)<most)want(b)
 if(L>1&&ore&&V.tools>0){if(!n('mine'))want('mine');if(!n('smelter'))want('smelter');if(!n('toolsmith'))want('toolsmith');if(n('mine')<2)want('mine')}
 if(home){
 if(L>1&&!n('shipyard')&&(co.lacks||islands(s,id).length>1))want('shipyard')
 if(L>2){
 // the hill way up suits any wooded home: honey for sweetness, honey and timber for furniture
 const m=V.houses.filter(h=>h.o.tier==2||h.o.lv>1).length*16
 if(V.net('sugar')<m*.02+.4&&n('apiary')<7)want('apiary')
 if(V.made.honey>2&&(V.made.furniture||0)<m*.03+.5&&n('cabinet')<3)want('cabinet')
 }
 // houses while the others are full and there is food for more
 if(V.pop>=V.beds*.8&&V.food>.7&&V.pop<limit&&V.houses.length<[9,13,17,24][L]&&F.net>-30)want('house',heart)
 // no room in reach of a market: a new quarter on the widest open ground
 if((co.no?.[V.k+'house']||0)>s.tick&&V.houses.length<[9,13,17,24][L]&&V.houses.every(h=>h.have.has('market'))&&n('market')<4&&V.food>.7){
 const G=ground(s,id,V.k);let best=null
 for(const [j,d] of G.dist){const m=near(j,4).filter(q=>G.dist.has(q)&&!G.works.has(q)&&!G.groves.has(q)).length-d*.7;if(!best||m>best.m)best={m,j}}
 if(best?.m>18){want('market',xy(best.j));delete co.no[V.k+'house']}
 }
 // variety and storage, once there is coin to spare
 if(co.coin>900&&Object.keys(V.made).filter(dish).length<3){if(V.I.crops.includes('meat')&&!n('ranch'))want('ranch');if(!n('pigfarm'))want('pigfarm')}
  // (an orchard takes a good deal of open ground: only for the rich)
  if(co.coin>2500&&V.I.crops.includes('apple')&&!n('orchard')&&Object.keys(V.made).filter(dish).length<4)want('orchard')
 }
 // a store close to the works whose carts have the longest way, for what paving alone would not mend
 const far=strained(s,V.k)[0];if(far&&far.f<.65&&co.coin>600&&n('warehouse')<(home?4:2))want('warehouse',centre(far.a,s.b[far.a].n,s.b[far.a].rot))
 if(home&&L>1&&!n('taxkeeper')&&F.tax>350&&co.coin>1200)want('taxkeeper',heart)
 const full=Object.keys(goods).filter(g=>(V.I.stock[g]||0)>=V.cap-1).length
 if(co.coin>700&&(full>2||V.cap<100&&L>0)&&n('warehouse')<(home?3:1))want('warehouse',heart)
 return out
}

// houses to stone, warehouses to the next level, a few at a time and never the last of the stone
function improve(s,id,V){
 const co=s.co[id],st=V.I.stock
 if(!co.ai&&!s.won&&beaconOpen(s)&&(st.stone||0)<50)return false // stone for the beacon first
 for(const h of V.houses)if(!(h.o.lv>1)&&(/stone house/.test(h.o.st||'')||co.level>0&&co.coin>900&&V.pop>=V.beds*.9&&V.food>1)&&(st.stone||0)>=9&&(st.timber||0)>=10&&!canUpgrade(s,id,h.a).err)return tried(s,id,{kind:'upgrade',i:h.a})
 // the road of the cart that is most behind, a few tiles at a time, while there is stone to spare
 if(co.level>0&&co.coin>500&&(st.stone||0)>=16)for(const h of strained(s,V.k).filter(h=>h.better)){
  const l=h.path.filter(j=>s.t[j]!='='&&s.isle[j]===V.k),g=Math.min(...l.map(j=>gradeAt(s,j)));if(!l.length||!(ROADS[g+1]?.lvl<=co.level))continue
  let laid=0;for(const j of l.filter(j=>gradeAt(s,j)==g).slice(0,5))if(tried(s,id,{kind:'area',op:'pave',a:j,b:j}))laid++
  if(laid)return true
 }
 const full=Object.keys(goods).filter(g=>(st[g]||0)>=V.cap-1).length
 if(full>1&&co.coin>800)for(const a of V.D.depots[V.k])if(s.b[a].n=='warehouse'&&!canUpgrade(s,id,a).err&&(st.stone||0)>=20)return tried(s,id,{kind:'upgrade',i:a})
 return false
}

// --- a second island ----------------------------------------------------------------------
// what home cannot give: clothes (no wool or cotton grows there) or tools (no ore)
function lacks(s,id,co,views){
 const crops=views.flatMap(V=>V.I.crops),ore=views.some(V=>some(s,V.k,'*'))
 if(co.level>0&&!crops.includes('wool')&&!crops.includes('cotton'))return 'clothes'
 if(co.level>1&&!ore)return 'tools'
 // home is full: more land, for a second town
 if((!co.ai||co.own)&&co.level>0&&co.coin>2500&&views.length<3&&views.every(V=>V.full))return 'room'
 return null
}
const offers=(s,k,what)=>what=='room'?!s.isles[k].kind.includes('Small')&&tilesOf(s,k).filter(j=>s.t[j]=='.').length>120:what=='clothes'?s.isles[k].crops.some(c=>c=='wool'||c=='cotton'):some(s,k,'*')
// a free island that has it, the nearest first. Computer companies leave players a choice: another
// island with the same must stay free, and several islands besides.
function target(s,id,what){
 const co=s.co[id],free=s.isles.map((_,k)=>k).filter(k=>!s.isles[k].owner&&!barred(s,id,k)&&!s.isles[k].folk&&s.isle.includes(k)),fit=free.filter(k=>offers(s,k,what))
 if(co.ai&&(free.length<5||fit.length<2))return -1
 const h=homes(s,id)[0],at=middle(tilesOf(s,h)),far=k=>{const m=middle(tilesOf(s,k));return Math.hypot(m[0]-at[0],m[1]-at[1])}
 const other=what=='tools'?'clothes':'tools'
 return fit.sort((a,b)=>far(a)-far(b)-(offers(s,b,other)?-12:0)+(offers(s,a,other)?-12:0))[0]??-1
}
// outpost sites on island k with open ground about them, and the water to build each from
function landings(s,id,k,ship){
 const D=derive(s),taken=claims(s,ship),sees=j=>s.co[id].ai||s.seen[j],out=[]
 for(const i of tilesOf(s,k)){
 const f=footprint(i,'outpost',0);if(!f||!f.every(j=>s.isle[j]===k&&s.t[j]=='.'&&sees(j)&&D.occ[j]<0)||!f.some(j=>side(j).some(q=>s.t[q]=='~')))continue
 const water=[...new Set(f.flatMap(j=>near(j,3)))].filter(j=>s.t[j]=='~'&&sees(j)&&!taken.has(j)&&!coastal(s,j));if(!water.length)continue
 out.push({i,water:new Set(water),open:near(i,6).filter(j=>s.isle[j]===k&&'.T'.includes(s.t[j])).length+near(i,8).filter(j=>s.isle[j]===k&&s.t[j]=='*').length*6})
 }
 return out.sort((a,b)=>b.open-a.open)
}
const KIT={timber:28,tools:7,stone:12,fish:10}
// one step of founding an outpost: load the kit, sail, build
function settle(s,id,co,home){
 const q=co.quest,n=s.ships.findIndex(p=>p===s.ships[q.ship]&&p.owner===id),p=s.ships[n]
 if(!p||s.isles[q.k].owner||s.tick>q.until){delete co.quest;return}
 if(p.path.length)return
 const h=home.k
 if(q.st=='load'){
 if(dockedAt(s,p.at)!==h)return send(s,id,p,h)
 for(const g in p.cargo)if(!(g in KIT))tried(s,id,{kind:'cargo',ship:n,good:g,n:-999})
 for(const g in KIT){const m=KIT[g]-(p.cargo[g]||0);if(m>0)tried(s,id,{kind:'cargo',ship:n,good:g,n:Math.min(m,Math.floor(home.I.stock[g]||0)||m)})}
 if((p.cargo.timber||0)>=14&&(p.cargo.tools||0)>=3)q.st='sail'
 return
 }
 // in sight of a good site: go there and build; still in the haze: sail along the coast
 for(const L of landings(s,id,q.k,p).slice(0,12)){
 if(L.water.has(p.at)){if(tried(s,id,{kind:'build',name:'outpost',i:L.i,rot:0})){delete co.quest;co.lacks=null;return}continue}
 const path=route(s,p.at,L.water,!co.ai);if(path){p.path=path;p.st='Bound for '+s.isles[q.k].name;return}
 }
 const land=tilesOf(s,q.k).filter(j=>co.ai||!s.seen[j]);if(!land.length){delete co.quest;return}
 q.leg=(q.leg||0)+1;tried(s,id,{kind:'sail',ship:n,i:land[q.leg*37%land.length]})
}
function send(s,id,p,k){
 const path=route(s,p.at,unclaimed(s,moorings(s,k),p),!s.co[id].ai)
 if(path){p.path=path;p.st='Bound for '+s.isles[k].name}
 return !!path
}

// --- ships --------------------------------------------------------------------------------
// a ship for each outpost, carrying home what it makes and bringing what it lacks
function lines(s,id,co,views){
 const [home,...out]=views,fleet=s.ships.map((p,n)=>n).filter(n=>s.ships[n].owner===id&&co.quest?.ship!==n&&co.haul!==n)
 out.forEach((V,j)=>{
 // the first ship trades while there is another; alone, it serves the outposts
 const n=fleet[fleet.length>1?1+j%(fleet.length-1):0],p=s.ships[n];if(p==null)return
 const mine=out.filter((_,q)=>(fleet.length>1?1+q%(fleet.length-1):0)==(fleet.length>1?1+j%(fleet.length-1):0))
 if(mine[0]!==V)return
 const {slots,stops:most}=hullOf(p),deals=mine.map(V=>{
 const load={},carry={},needs_={timber:24,stone:12,tools:V.houses.length?14:5}
 if(V.houses.length)for(const [g,n] of [['fish',30],['cloth',24],['woollens',24],['honey',16],['furniture',14],['sugar',16]])if(!(V.made[g]>0)&&(home.made[g]||0)>0)needs_[g]=n
 for(const g of wares(s))if((V.made[g]||0)>(V.used[g]||0)+.2&&g!='fish'&&(g!='timber'||home.short.timber&&(V.I.stock.timber||0)>40))load[g]=SHIP.cap
 // what it lacks most first, with a place in the hold left for what comes back
 const lack=g=>Math.floor(3*Math.min(1,(V.I.stock[g]||0)/needs_[g]))
 for(const g of Object.keys(needs_).filter(g=>!load[g]&&!((V.made[g]||0)>1)&&(home.I.stock[g]||0)>needs_[g]*.6).sort((a,b)=>lack(a)-lack(b)).slice(0,slots-1))carry[g]=needs_[g]
 return {V,load,carry}
 })
 // more outposts than her route has harbors for take turns, a few minutes each
 const n_=most>>1,turn=deals.length>n_?Math.floor(s.tick/(MINUTE*4))*n_%deals.length:0,now=[...deals.slice(turn),...deals.slice(0,turn)].slice(0,n_)
 // whatever is aboard for an outpost no longer on the route goes back into the store at home
 const back=Object.fromEntries(deals.flatMap(d=>[...Object.keys(d.load),...Object.keys(d.carry)]).filter(g=>!now.some(d=>g in d.carry)).map(g=>[g,home.cap]))
 const stops=now.flatMap(d=>[{isle:d.V.k,load:d.load,unload:d.carry},{isle:home.k,load:d.carry,unload:back}])
 const key=JSON.stringify(stops);if(p.route.on&&co.lines?.[n]===key)return
 if(p.path.length&&p.route.on)return // let her finish the leg
 if(tried(s,id,{kind:'route',ship:n,on:true,stops}))(co.lines??={})[n]=key
 })
}
export const trading=(s,id)=>{
 // the ship free to trade with others: the first, unless it is the only one and there are outposts
 const fleet=s.ships.map((p,n)=>n).filter(n=>s.ships[n].owner===id),n=fleet[0]
 return n==null||s.co[id].quest?.ship===n||s.co[id].haul===n||s.ships[n].route.on?-1:n
}

// --- the beacon: players' chairs only ---------------------------------------------------------
// what is still missing, and how much of it home can spare: {good: n}
function spare(s,a,home){
 const m={};for(const g of Object.keys(BEACON.goal))if(g!='coin'){
 const x=[...either(g)].sort((p,q)=>(home.I.stock[q]||0)-(home.I.stock[p]||0))[0],n=Math.min(BEACON.goal[g]-(s.b[a].fund[g]||0),Math.floor((home.I.stock[x]||0)-(g=='stone'?6:2)));if(n>0)m[x]=n}
 return m
}
// the beacon stands on another island: a ship takes it what home can spare
function haul(s,id,co,home,a){
 const k=s.isle[a],fleet=s.ships.flatMap((p,n)=>p.owner===id?[n]:[]),n=co.haul??(co.quest?null:fleet[0]);if(n==null)return
 const p=s.ships[n];if(p?.owner!==id){delete co.haul;return}
 const at=dockedAt(s,p.at),m=spare(s,a,home)
 if(co.haul==null){if(!Object.keys(m).length)return;co.haul=n;tried(s,id,{kind:'route',ship:n,on:false,stops:[]});delete co.lines?.[n]}
 if(p.path.length)return
 const empty=()=>{for(const g of Object.keys(p.cargo))tried(s,id,{kind:'cargo',ship:n,good:g,n:-999})}
 if(at===k){if(s.isles[k].owner===id)empty();if(!Object.keys(p.cargo).length||co.gave===s.tick)send(s,id,p,home.k);co.gave=s.tick;return}
 if(at!==home.k){send(s,id,p,Object.keys(p.cargo).some(g=>Object.keys(BEACON.goal).some(x=>x!='coin'&&either(x).includes(g)))?k:home.k);return}
 empty();if(!Object.keys(m).length){delete co.haul;return}
 for(const g in m)tried(s,id,{kind:'cargo',ship:n,good:g,n:m[g]});send(s,id,p,k)
}
function beacon(s,id,co,home,toward,views){
 const a=Object.keys(s.b).find(a=>s.b[a].n=='beacon')
 if(a==null)return beaconOpen(s)&&co.coin>900&&(home.I.stock.stone||0)>=14&&!co.quest?views.some(V=>raise(s,id,'beacon',V,V===home?toward:centre(V.D.depots[V.k][0],'outpost',0),200)===true):false
 if(s.b[a].lit){delete co.haul;return false}
 let did=false
 if(s.isle[a]!=home.k)haul(s,id,co,home,+a)
 for(const g of Object.keys(BEACON.goal)){
 const m=giveable(s,id,+a,g).n,n=g=='coin'?Math.floor(Math.min(m,co.coin-600)):s.isle[a]==home.k?Math.min(m,Math.floor(Math.max(0,...either(g).map(x=>home.I.stock[x]||0))-(g=='stone'?6:2))):m
 if(n>=(g=='coin'?50:1))did=tried(s,id,{kind:'give',i:+a,good:g,n})||did
 }
 return did
}

// what a player's company offers: what it makes beyond its own use; it buys tools only to get going
function orders(s,id,V){
 const sell={},buy={}
 for(const g of wares(s)){
 const m=V.made[g]||0,u=V.used[g]||0
 if(m>u+.2||V.has(g)>V.cap*.9)sell[g]=Math.round(Math.max(V.cap*(g=='timber'||g=='stone'||g=='tools'?.7:.4),u*4))
 }
 if(V.k==homes(s,id)[0]&&!V.made.tools&&V.has('tools')<6&&s.co[id].coin>700)buy.tools=8
 // a full purse buys what holds the town up, dear as it is
 if(V.houses.length&&s.co[id].coin>3000)for(const [g,n] of [['stone',30],['tools',20],['honey',14],['furniture',10],['timber',30]])if(V.has(g)<n&&!(V.net(g)>4)){buy[g]=n;if(sell[g]<n)delete sell[g]}
 tried(s,id,{kind:'orders',isle:V.k,sell,buy})
}
// One look round for company id. opts.limit: people to stop at.
export function play(s,id,{limit=Infinity}={}){
 const co=s.co[id],ks=homes(s,id);if(!ks.length)return
 co.looks=(co.looks||0)+1
 const views=ks.map(k=>survey(s,id,k)),home=views[0]
 const beds=home.houses.length*9+18,clothes=views.reduce((t,V)=>t+(V.made.cloth||0)+(V.made.woollens||0),0)
 const cloth=beds*.06*1.15-clothes,tools=views.some(V=>V.made.tools>1)?0:1
 for(const V of views){V.clothes=cloth;V.tools=tools;V.full=(co.no?.[V.k+'house']||0)>s.tick}
 co.lacks=co.folk?null:lacks(s,id,co,views) // the island people stay on their island
 const m=home.houses.filter(h=>h.o.tier==2||h.o.lv>1).length*16,made=g=>views.reduce((t,V)=>t+V.net(g),0)
 const short={stone:made('stone')<4&&home.has('stone')<home.cap*.6,sugar:co.level>2&&made('sugar')<m*.02+.4,timber:(home.I.stock.timber||0)<home.cap*.3}
 for(const V of views)V.short=short
 const hall=home.D.depots[home.k][0],hub=centre(hall,s.b[hall].n,s.b[hall].rot)
 home.hold=co.lacks||co.level>1&&s.ships.filter(p=>p.owner===id).length<2?26:4
 if(co.quest)settle(s,id,co,home)
 else if(co.lacks&&ks.length<4&&co.coin>650&&co.looks%6==0&&(home.I.stock.timber||0)>=24&&(home.I.stock.tools||0)>=3){
 const fleet=s.ships.flatMap((p,n)=>p.owner===id?[n]:[]),k=target(s,id,co.lacks)
 // a computer company keeps its trading ship trading: it waits for a second one
 const ship=fleet.length>1?fleet[ks.length>1?0:1]:co.ai&&!co.own?null:fleet[0]
 if(k>=0&&ship!=null){co.quest={k,ship,st:'load',until:s.tick+MINUTE*14};tried(s,id,{kind:'route',ship,on:false,stops:[]});delete co.lines?.[ship]}
 }
 if(co.looks%2==0)lines(s,id,co,views)
 if(!co.ai&&co.looks%12==1)for(const V of views)orders(s,id,V)
 if(!co.ai&&beacon(s,id,co,home,hub,views))return
 if(home.n.shipyard&&s.ships.filter(p=>p.owner===id).length<Math.min(SHIP.max,1+Math.max(co.lacks?1:0,ks.length-1))&&co.coin>SHIP.cost.coin+250){const y=Object.keys(s.b).find(a=>s.b[a].n=='shipyard'&&s.isle[a]==home.k);if(tried(s,id,{kind:'launch',i:+y}))return}
 for(const V of views){
 if(improve(s,id,V))return
 // building outposts gets its turn even while home saves up
 let spare=120
 for(const [n,at] of needs(s,id,V,V===home||home.full&&(co.coin>1500||V.houses.length>0)&&(!co.ai||co.own),limit)){
 const upkeep=buildings[n].upkeep||0
 if(upkeep&&finance(s,id).net-upkeep<-25&&co.coin<900&&!['fishery','market','logger'].includes(n))continue
 const r=raise(s,id,n,V,at,n=='house'?20:spare)
 if(r===true)return
 if(r=='wait'&&co.coin<(buildings[n].cost.coin||0)+spare)break // save up for it
 }
 }
}
