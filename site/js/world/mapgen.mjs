// The world generator: every world gets its own archipelago from a seed. The mix of islands is
// fixed, so each world can be won, but where they lie, their coasts, hills, groves and names change.
// (the sea is square so that the camera can turn it: view.mjs)
export const W=160,H=160
const N=W*H
export const random=seed=>()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}

// rx, ry: half the island's width and height in tiles; groves and hills: [how many, radius];
// crops: what its farms and pastures can raise (see the two ways up in rules.mjs); river: streams
// from the hills to the sea; shared: several companies may settle it from the start; folk: the
// island people's home (ai.mjs). The first eight are the ones a company needs to win. In their middle lies one more,
// the big island of four corners (cornered, below).
const kinds=[
 {kind:'Temperate',rx:15.4,ry:12,groves:[4,2.7],hills:[2,3],ore:0,river:1,crops:['grain','meat','apple'],start:true},
 {kind:'Small coastal',rx:8,ry:6.8,groves:[2,1.8],hills:[1,1.5],ore:0,crops:['wool'],start:true},
 {kind:'Tropical',rx:11.4,ry:8.4,groves:[3,2.1],hills:[1,2],ore:0,crops:['cotton','cane']},
 {kind:'Mountainous',rx:11.6,ry:10,groves:[2,2],hills:[3,3.7],ore:8,crops:['milk']},
 {kind:'Fertile',rx:12.6,ry:7.8,groves:[2,2.2],hills:[1,1.8],ore:0,river:1,crops:['grain','cotton','wool','meat','apple']},
 {kind:'Volcanic',rx:7,ry:6.6,groves:[1,1.6],hills:[1,3.2],ore:3,crops:['cane','milk']},
 {kind:'Wooded',rx:8.8,ry:10.6,groves:[5,2.6],hills:[1,2.5],ore:2,river:1,crops:['wool'],start:true},
 {kind:'Temperate',rx:14.4,ry:11,groves:[4,2.7],hills:[2,2.9],ore:0,river:1,crops:['milk','meat'],start:true},
 {kind:'Great',rx:20,ry:15,groves:[6,3],hills:[3,3.6],ore:5,river:2,crops:['grain','meat','wool','milk','apple'],shared:true},
 {kind:'Lagoon',rx:12.6,ry:9.6,groves:[4,2.1],hills:[1,2.6],ore:0,river:1,crops:['cane','cotton','meat'],folk:true},
 {kind:'Fertile',rx:11.4,ry:8,groves:[2,2.2],hills:[1,2],ore:0,river:1,crops:['grain','wool','meat','apple']},
 {kind:'Tropical',rx:10.4,ry:8,groves:[3,2.1],hills:[1,2],ore:0,crops:['cotton','cane']},
 {kind:'Wooded',rx:9.6,ry:9,groves:[5,2.6],hills:[1,2.4],ore:2,river:1,crops:['wool','milk'],start:true},
 {kind:'Mountainous',rx:9.4,ry:9,groves:[2,1.9],hills:[2,3.7],ore:6,crops:['milk']},
 {kind:'Small coastal',rx:7.4,ry:6.4,groves:[2,1.8],hills:[1,1.4],ore:0,crops:['wool']}
]
// original place names, a list per kind of island; a world draws without repeats
const names={
 Temperate:['Pinehaven','Thornbay','Larkholm','Ashmere','Rowanstead','Hazelwick','Brackenfold','Elderby','Mossgrave','Fennimoor','Quillhaven','Applecross Reach','Harrowmead','Dovemantle','Linden Rest','Wickerfield','Marlowe Green','Oatlyn','Sorrelby','Tansy Hill'],
 'Small coastal':['Gullrock','Ternskerry','Cockle Isle','Puffin Knoll','Saltwick','Limpet Rest','Driftholm','Kittiwake','Spindle Key','Foamhead','Netherstrand','Whelk Rock','Sandlark','Barnacle End','Curlew Spit'],
 Tropical:['Sunreach','Palmyra Sound','Coralhithe','Mangolee','Parrotfall','Amberlagoon','Tamarind Cay','Hibisca','Goldensand','Lantana','Cocoa Strand','Papayal','Seagrape','Calabash Isle','Orchid Shoal'],
 Mountainous:['Ironcrag','Stonewether','Greyspire','Highfell','Ravenscar','Cairnmoor','Eaglestair','Craghold','Ramshorn','Slatepeak','Windhollow Tor','Goatfell Steep','Anvilhead','Frostshoulder','Thunderlaw'],
 Fertile:['Barleyholm','Honeymead','Goldenacre','Plentywell','Orchardby','Meadowmere','Harvestide','Sweetfurrow','Clovermarsh','Butterfield Isle','Ploughshare','Cornucroft','Wheatear','Tillerby','Greengage'],
 Volcanic:['Emberkey','Cinderhead','Ashen Crown','Smoulder Isle','Obsidian Rest','Kettlefire','Scorchrock','Blackglass','Furnace Key','Pumice Bay','Sulphur Tooth','Hearthstone Isle'],
 'Four corners':['Fourwinds','Crossways','Compass Isle','Fourholm','Allgather','Quarterstone','Kindred Isle','Passmeet','Hearthmeet','Cornerstone Isle'],
 Great:['Broadmoor','Longmeadow','Commonwealth','Allholm','Widelands','Midsummer Isle','Hearthland','Greatholm','Fellowship','Companion Isle'],
 Lagoon:['Oromea','Ilowen Lagoon','Miravai','Talume','Osharee','Nerivel','Selune Water','Amaro Reach','Vellamie','Ysolane'],
 Wooded:['Wrenfold','Deepwood','Owlshade','Mosswhistle','Antlerholt','Fernhollow','Darkling Weald','Badgerset','Squirrel Holt','Nightjar Wood','Tanglebriar','Greenmantle','Woodcock Isle','Hollybough']
}

// distance in tiles between the coasts of two ellipses, along the line between their centres
const gapOf=(a,b)=>{
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,u=dx/d,v=dy/d,r=p=>1/Math.hypot(u/p.rx,v/p.ry)
 return d-r(a)-r(b)
}
// Scatter the islands with open sea between them; of many scatters, keep the one whose worst-off
// big start island is nearest to its partners: the mountain for iron, and the tropical island (for
// the grain home) or the wooded one (for the goat home). fixed: land already there (an older world).
const GAP=8
const byArea=ks=>[...ks].sort((a,b)=>kinds[b].rx*kinds[b].ry-kinds[a].rx*kinds[a].ry)
function place(rand,ks,fixed=[],must=true){
 const put=[],size=()=>.96+rand()*.1
 for(const k of byArea(ks)){
 const p={rx:kinds[k].rx*size(),ry:kinds[k].ry*size()}
 let ok=false
 for(let t=0;t<90&&!ok;t++){
 const mx=p.rx*1.15+4,my=p.ry*1.15+4
 p.x=mx+rand()*(W-2*mx);p.y=my+rand()*(H-2*my)
 ok=put.every(q=>!q||gapOf(p,q)>=GAP)&&fixed.every(q=>gapOf(p,q)>=GAP)
 }
 if(!ok){if(must)return null;continue}
 put[k]=p
 }
 return put
}
function scatter(rand,fixed){
 let best=null
 for(let tries=0,found=0;tries<2500&&found<16;tries++){
 const put=place(rand,kinds.map((_,k)=>k),fixed);if(!put)continue
 found++
 const score=Math.max(...[[0,2],[0,3],[7,6],[7,3]].map(([a,b])=>gapOf(put[a],put[b])))
 if(!best||score<best.score)best={put,score}
 }
 return best?.put
}

const sides=i=>[i%W?i-1:-1,i%W<W-1?i+1:-1,i-W,i+W<N?i+W:-1].filter(j=>j>=0)
const each=(x,y,r,fn)=>{for(let v=Math.max(0,Math.floor(y-r));v<=Math.min(H-1,Math.ceil(y+r));v++)for(let u=Math.max(0,Math.floor(x-r));u<=Math.min(W-1,Math.ceil(x+r));u++)fn(v*W+u,Math.hypot(u-x,v-y))}
export function generate(seed){
 const rand=random(seed)
 const mid={x:W/2+(rand()-.5)*6,y:H/2+(rand()-.5)*6,rx:CORNERS.r+1,ry:CORNERS.r+1}
 let put=scatter(rand,[mid]);while(!put)put=scatter(rand,[mid])
 const t=Array(N).fill('~'),isle=Array(N).fill(-1),used=new Set()
 kinds.forEach((K,k)=>raise(K,k,put[k],t,isle,rand))
 const isles=kinds.map(K=>island(K,rand,used))
 isles.push(...cornered(mid,isles.length,t,isle,rand,used))
 return {t,isle,isles,home:resting(t)}
}
// new lands in the open water around an older, smaller world (rules.mjs, migrate): the kinds it does
// not have, as many as fit. land: the world's t and isle, grown in place; returns the new islands.
export function discover(t,isle,isles,seed){
 const rand=random(seed),used=new Set(isles.map(I=>I.name)),fixed=[]
 isles.forEach((_,k)=>{let x0=W,y0=H,x1=-1,y1=-1;for(let i=0;i<N;i++)if(isle[i]===k){const x=i%W,y=Math.floor(i/W);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}if(x1>=0)fixed.push({x:(x0+x1)/2,y:(y0+y1)/2,rx:(x1-x0+1)/2,ry:(y1-y0+1)/2})})
 let best=[];for(let n=0;n<60;n++){const put=place(rand,kinds.map((_,k)=>k).slice(8),fixed,false),size=put.filter(Boolean).length;if(size>best.filter(Boolean).length)best=put}
 const out=[]
 best.forEach((p,k)=>{if(!p)return;raise(kinds[k],isles.length+out.length,p,t,isle,rand);out.push(island(kinds[k],rand,used))})
 return out
}
const island=(K,rand,used)=>{
 const list=names[K.kind].filter(n=>!used.has(n)),name=list[Math.floor(rand()*list.length)];used.add(name)
 return {name,kind:K.kind,crops:[...K.crops],start:!!K.start,...(K.shared?{shared:true}:{}),...(K.folk?{folk:true}:{}),owner:null,stock:{},sell:{},buy:{},warn:{}}
}
// The big island: four homes on one land. Two ridges cross in its middle and run out to the sea, so that anyone can see
// where a corner ends, and each arm has one pass through it, wide enough for a road. Every corner is an island of its
// own to the rules, with four: the name they share (rules.mjs, corner). What grows differs from corner to corner, so
// that neighbors have something to carry over the pass.
export const CORNERS={r:29,pass:5}
const quarters=[{crops:['grain','apple'],ore:3},{crops:['wool','milk'],ore:5},{crops:['cotton','meat'],ore:3},{crops:['cane','milk'],ore:4}]
function cornered(c,k0,t,isle,rand,used){
 const a=rand()*7,b=rand()*7,e=[rand()*7,rand()*7,rand()*7,rand()*7],R=CORNERS.r,P=2.6
 // the two ridge lines, each winding a little; they are also the borders
 const wind=(d,q)=>2.1*Math.sin(d/8+e[q])*Math.min(1,Math.abs(d)/9),X=y=>c.x+wind(y-c.y,0),Y=x=>c.y+wind(x-c.x,1)
 const gaps=[0,1,2,3].map(()=>R*(.5+rand()*.16)) // how far from the middle each pass lies
 each(c.x,c.y,R*1.3,i=>{
 const x=i%W,y=Math.floor(i/W),dx=x-c.x,dy=y-c.y,th=Math.atan2(dy,dx),r=(Math.abs(dx/R)**P+Math.abs(dy/R)**P)**(1/P)
 if(r>=.95+.035*Math.sin(4*th+a)+.03*Math.sin(7*th+b))return
 isle[i]=k0+(x>X(y)?1:0)+(y>Y(x)?2:0);t[i]='.'
 // u: along the arm from the middle, v: how far off its line; the pass is kept clear a little way into both corners
 for(const [u,v,w,g] of [[dy,x-X(y),2,dy<0?0:1],[dx,y-Y(x),3,dx<0?2:3]]){
 const open=Math.abs(Math.abs(u)-gaps[g])<=CORNERS.pass/2
 if(open&&Math.abs(v)<7)t[i]=':';else if(Math.abs(v)<2.35+.5*Math.sin(u/2.7+e[w])&&t[i]!=':')t[i]='^'
 }
 if(Math.hypot(dx,dy)<4.4+.6*Math.sin(3*th+b))t[i]='^'
 })
 const deal=quarters.map(q=>[rand(),q]).sort((p,q)=>p[0]-q[0]).map(q=>q[1])
 const list=names['Four corners'].filter(n=>!used.has(n)),four=list[Math.floor(rand()*list.length)];used.add(four)
 const out=deal.map((q,j)=>{
 const s=R*.5,p={x:c.x+(j%2?s:-s),y:c.y+(j>1?s:-s),rx:13,ry:13}
 dress({start:true,rx:13,groves:[4,2.7],hills:[1,2.4],river:1,ore:q.ore,off:(x,y)=>Math.min(Math.abs(x-X(y)),Math.abs(y-Y(x)))},k0+j,p,t,isle,rand)
 return {name:four+' '+['Northwest','Northeast','Southwest','Southeast'][j],kind:'Four corners',crops:[...q.crops],start:false,four,owner:null,stock:{},sell:{},buy:{},warn:{}}
 })
 for(let i=0;i<N;i++)if(t[i]==':')t[i]='.'
 return out
}
// where the trader rests: open water by the western edge, well clear of land
export function resting(t){
 const clear=i=>{let ok=t[i]=='~';each(i%W,Math.floor(i/W),4,(j,d)=>{if(d<=4&&t[j]!='~')ok=false});return ok}
 for(let x=4;x<W;x++)for(let y=H/2|0,q=0;q<H-8;q++){const i=(4+(y+q)%(H-8))*W+x;if(clear(i))return i}
 return W+1
}
// one island of kind K at p, as island number k
function raise(K,k,p,t,isle,rand){
 const a=rand()*7,b=rand()*7,c=rand()*7
 // a rounded coast with a few broad bays and headlands
 each(p.x,p.y,Math.max(p.rx,p.ry)*1.3,i=>{
 const dx=(i%W-p.x)/p.rx,dy=(Math.floor(i/W)-p.y)/p.ry,th=Math.atan2(dy,dx)
 if(Math.hypot(dx,dy)<.93+.11*Math.sin(3*th+a)+.07*Math.sin(5*th+b)+.05*Math.sin(2*th+c)){t[i]='.';isle[i]=k}
 })
 dress(K,k,p,t,isle,rand)
}
// hills, ore, streams and woods on the bare land of island k (':' is ground to be left clear)
function dress(K,k,p,t,isle,rand){
 const land=isle.flatMap((v,i)=>v===k?[i]:[])
 // how far inland a tile is, for hills
 const coast=i=>{let d=9;each(i%W,Math.floor(i/W),4,(j,e)=>{if(isle[j]!==k&&e<d)d=e});return d}
 // hills and woods of the big island keep off its ridges, so that those read as walls with one gap each
 const shy=(x,y,d)=>K.off?Math.min(0,K.off(x,y)-d)*4:0
 // hills: whole massifs inland, apart from each other; ore veins line their feet
 const hills=[]
 for(let n=0;n<K.hills[0];n++){
 const r=K.hills[1]*(.88+rand()*.24)
 let at=null,far=-1
 for(let m=0;m<30;m++){
 const i=land[Math.floor(rand()*land.length)],x=i%W,y=Math.floor(i/W)
 // keep massifs off the middle of a start island, where a town wants to be
 const mid=K.start&&K.rx>12?Math.min(5,Math.hypot((x-p.x)/2,y-p.y)):3,f=Math.min(coast(i),r+1.6)*2+Math.min(7,...hills.map(q=>Math.hypot(q.x-x,q.y-y)-q.r-r))+mid+shy(x,y,r+7)
 if(f>far){far=f;at={x,y,r}}
 }
 hills.push(at)
 const w=rand()*7
 each(at.x,at.y,r*1.3,(i,d)=>{if(isle[i]===k&&t[i]!=':'&&sides(i).every(j=>isle[j]===k)&&d<r*(1+.14*Math.sin(3*Math.atan2(Math.floor(i/W)-at.y,i%W-at.x)+w)))t[i]='^'})
 }
 for(let o=0,m=0;o<K.ore&&m<4000;m++){
 const i=land[Math.floor(rand()*land.length)]
 if(t[i]=='.'&&(sides(i).some(j=>t[j]=='^')||m>3000)){t[i]='*';o++}
 }
 // streams: from the foot of the hills to the sea, meandering, never through rock or the middle of
 // a start island (roads cross them on bridges)
 for(let n=0;n<(K.river||0);n++)stream(K,k,p,t,isle,land,hills,rand)
 // groves: rounded woods with ragged edges
 const woods=[]
 for(let n=0;n<K.groves[0];n++){
 const r=K.groves[1]*(.8+rand()*.45)
 let at=null,far=-1e9
 for(let m=0;m<14;m++){
 const i=land[Math.floor(rand()*land.length)],x=i%W,y=Math.floor(i/W)
 const mid=K.start&&K.rx>12?Math.min(9,Math.hypot((x-p.x)*.8,y-p.y))*1.2:0,f=Math.min(8,...woods.map(q=>Math.hypot(q.x-x,q.y-y)))+mid+rand()*2-(t[i]=='.'?0:9)+shy(x,y,r+4)
 if(f>far){far=f;at={x,y}}
 }
 woods.push(at)
 each(at.x,at.y,r*1.3,(i,d)=>{if(isle[i]===k&&t[i]=='.'&&d<r*(.8+rand()*.45))t[i]='T'})
 }
}
// the cheapest way over uneven ground from a hill's foot to a stretch of coast far enough off
function stream(K,k,p,t,isle,land,hills,rand){
 const rough=new Map(land.map(i=>[i,1+rand()*rand()*7+(K.start&&K.rx>12?Math.max(0,6-Math.hypot((i%W-p.x)*.8,Math.floor(i/W)-p.y)):0)]))
 const free=i=>isle[i]===k&&t[i]=='.'
 const feet=land.filter(i=>free(i)&&sides(i).some(j=>t[j]=='^')&&!sides(i).some(j=>t[j]=='='||t[j]=='~'))
 if(!feet.length)return
 const from=feet[Math.floor(rand()*feet.length)],dist=new Map([[from,0]]),prev=new Map(),open=new Set([from])
 while(open.size){
 let i=-1,d=1e9;for(const j of open)if(dist.get(j)<d){d=dist.get(j);i=j}
 open.delete(i)
 for(const j of sides(i)){
 // one bank of land between it and an older stream, and between its own bends where it can
 if(!free(j)||sides(j).some(q=>t[q]=='='))continue
 const e=d+rough.get(j);if(e<(dist.get(j)??1e9)){dist.set(j,e);prev.set(j,i);open.add(j)}
 }
 }
 // mouths: coast tiles on a side away from the source, the nearest third of them left out
 const run=i=>{let n=1;for(let x=i;prev.has(x);x=prev.get(x))n++;return n}
 const mouths=[...dist.keys()].filter(i=>sides(i).filter(j=>isle[j]!==k).length==1).map(i=>[run(i),i]).filter(([n])=>n>=Math.min(p.rx,p.ry)*.7&&n<=Math.max(p.rx,p.ry)*2).sort((a,b)=>a[0]-b[0])
 if(!mouths.length)return
 let x=mouths[Math.floor(mouths.length*(.2+rand()*.6))][1];const path=[];for(;x!=null;x=prev.get(x))path.push(x)
 for(const i of path)t[i]='='
}
