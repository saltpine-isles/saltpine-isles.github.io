// Saltpine rules: world, companies, construction, economy, population, ships and the trader.
// Shared by the host, the pages and the tests. No drawing here.
import {W,H,generate,discover,resting} from './mapgen.mjs'
import {think,settle} from './ai.mjs'
import {startVillage} from './guide.mjs'
export {W,H}
export const N=W*H,VERSION=4
export const CYCLE=20,MINUTE=120 // ticks are 0.5 s, so a cycle is 10 s
export const xy=i=>[i%W,Math.floor(i/W)]
export const at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:y*W+x
export function near(i,r=1){
 const [x,y]=xy(i),a=[]
 for(let v=Math.max(0,y-r);v<=Math.min(H-1,y+r);v++)
 for(let u=Math.max(0,x-r);u<=Math.min(W-1,x+r);u++)
 if((x-u)**2+(y-v)**2<=r*r)a.push(v*W+u)
 return a
}
export const side=i=>{const [x,y]=xy(i);return [at(x+1,y),at(x-1,y),at(x,y+1),at(x,y-1)].filter(j=>j>=0)}
export const ground={'~':'Sea','.':'Grass',T:'Forest','^':'Rock','*':'Ore vein','=':'River','?':'Uncharted'}
// Woods come in stands: every tile belongs to the nearest of scattered points about nine tiles
// apart, and a whole stand is one kind of tree (which kind depends on the island: woods below)
const hash=(x,y)=>{let h=(x*374761393+y*668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
const stands=new Int32Array(N).fill(-1)
function stand(i){
 if(stands[i]>=0)return stands[i]
 const [x,y]=xy(i),cx=Math.floor(x/9),cy=Math.floor(y/9);let best=1e9
 for(let v=cy-1;v<=cy+1;v++)for(let u=cx-1;u<=cx+1;u++){const d=Math.hypot((u+hash(u,v))*9-x,(v+hash(v+91,u+17))*9-y);if(d<best){best=d;stands[i]=Math.floor(hash(u+7,v+53)*840)}}
 return stands[i]
}
// the trees of each kind of island; a stand picks one
export const woods={Temperate:['oak','pine','birch'],'Small coastal':['windpine','birch'],Tropical:['palm'],Mountainous:['pine','windpine'],Fertile:['orchard','oak'],Volcanic:['palm'],Great:['oak','birch','pine','orchard'],Lagoon:['palm'],Wooded:['pine','oak','birch','pine']}
// (a turned copy of the world, view.mjs, says in s.from where each of its tiles really is)
export const treeAt=(s,i)=>{const list=woods[s.isles[s.isle[i]]?.kind]||woods.Temperate;return list[stand(s.from?s.from[i]:i)%list.length]}
export const treeNames={oak:'Oak',pine:'Pine',birch:'Birch',windpine:'Shore pine',palm:'Palm',orchard:'Apple'}
// which logger's lodge suits the trees: pine lodge, oak sawmill or birch camp
export const grove=(s,i)=>({pine:0,windpine:0,oak:1,orchard:1,birch:2,palm:2})[treeAt(s,i)]
export const lodges=['Pine lodge','Oak sawmill','Birch camp']
// one for each company, easy to tell apart from each other and from the computer's two (ai.mjs)
export const colors=['#e0703a','#3d8fe0','#a463d8','#d9b13a','#3aa676','#d0508c','#a8e04f','#6a62f0','#f7a8c8','#a9764a','#5fd8f0','#d83a3a','#8794a6','#fff27a','#7f8f3a','#d9a8ff']
// the first color nobody has; past the end of the list, new ones from round the color wheel
export function freeColor(used){
 const c=colors.find(c=>!used.includes(c));if(c)return c
 for(let k=0;;k++){const l=k%2?.72:.52,h=k*137.5,x='#'+[0,8,4].map(n=>{const m=(n+h/30)%12;return Math.round(255*(l-.6*Math.min(l,1-l)*Math.max(-1,Math.min(m-3,9-m,1)))).toString(16).padStart(2,'0')}).join('');if(!used.includes(x))return x}
}

export const goods={
 timber:{name:'Timber',price:12},stone:{name:'Stone',price:18},tools:{name:'Tools',price:45},
 fish:{name:'Fish',price:10},grain:{name:'Grain',price:10},flour:{name:'Flour',price:16},bread:{name:'Bread',price:26},
 cotton:{name:'Cotton',price:14},cloth:{name:'Cloth',price:32},cane:{name:'Sugar cane',price:14},sugar:{name:'Sugar',price:30},
 ore:{name:'Iron ore',price:20},iron:{name:'Iron',price:36},finery:{name:'Finery',price:75},
 // the hill way up: each of these serves wherever its plantation twin does (as)
 wool:{name:'Wool',price:14},woollens:{name:'Woollens',price:32,as:'cloth'},milk:{name:'Goat milk',price:11},cheese:{name:'Cheese',price:26,as:'bread'},
 honey:{name:'Honey',price:30,as:'sugar'},furniture:{name:'Furniture',price:75,as:'finery'},
 // cattle, pigs and mutton all come to the store as meat; pearls come only from the island people
 meat:{name:'Meat',price:24},pearls:{name:'Pearls',price:75,as:'finery'},apple:{name:'Apples',price:10},glass:{name:'Glass',price:24}
}
// Spirits carry the name of the island they are made on, so each island's is a ware of its own: spirit0,
// spirit1 … by the island. s.brands says which there are. They stay out of Object.keys(goods), which
// lists what every world has; wares(s) lists those and the brands of world s. One world is played at
// a time, so their names are written here when it is loaded (christen).
const BRANDS=40
for(let k=0;k<BRANDS;k++)Object.defineProperty(goods,'spirit'+k,{value:{name:'Spirits',price:65,brand:true,icon:'mead'}})
export const spirits={rum:'Rum',brandy:'Apple Brandy',mead:'Mead'}
export const brandOf=(s,k)=>'spirit'+(s.isles[k].of??k)%BRANDS
export function christen(s){for(const [g,kind] of Object.entries(s.brands||{}))if(goods[g])Object.assign(goods[g],{name:s.isles[+g.slice(6)].name+' '+spirits[kind],icon:kind})}
export const wares=s=>[...Object.keys(goods),...Object.keys(s.brands||{})]
// what the works at a puts out: a distillery its island's own brand
export const yields=(s,a)=>{const d=buildings[s.b[a].n];return d.brand?{[brandOf(s,s.isle[a])]:d.make.out.spirit}:d.make.out}
// What goods cost. Each island's owner tags what it sells as cheap, normal or expensive (I.tag; no
// tag is normal); goods offered to an island's own orders fetch the normal price. The trader is the
// way out when nothing else works, and the dearest: it charges double, so people who live on bought
// goods cost more than their taxes, and it pays 80 %, whatever the tag, but leaves expensive goods.
export const TAGS={cheap:{name:'Cheap',rate:.8},fair:{name:'Normal',rate:1},dear:{name:'Expensive',rate:1.5}}
export const tagOf=(s,k,g)=>s.isles[k].tag?.[g]||'fair'
export const priceTag=(g,tag)=>Math.round(goods[g].price*TAGS[tag].rate)
export const priceAt=(s,k,g)=>priceTag(g,tagOf(s,k,g))
export const traderAsks=g=>goods[g].price*2,traderPays=(g,help=0)=>Math.round(goods[g].price*(.8+.2*help))
// Food is food: residents eat whatever the island has, and any one kind will do. The number is how
// far a unit goes. Raw grain and milk are porridge and curds, eaten only when nothing better is left.
export const foods={fish:1,apple:1,bread:1.5,cheese:1.5,meat:1.5,grain:.5,milk:.5}
const raw={grain:1,milk:1}
// Anything sweet can go into a still; it takes two and a half baskets of apples for one of sugar.
export const sweets={sugar:1,honey:1,apple:.4}
// Two ways up, equal in worth, for different islands. Warm fields: cotton → cloth, grain → flour →
// bread, cane → sugar, cloth + sugar → finery. Hills and woods: wool → woollens, goat milk →
// cheese, honey, timber + honey → furniture. Residents, ships and the beacon take either.
const kin=Object.fromEntries(Object.keys(goods).map(g=>[g,[g,...Object.keys(goods).filter(x=>goods[x].as==g)]]))
kin.food=Object.keys(foods)
kin.sweet=Object.keys(sweets)
kin.spirit=[];for(let k=0;k<BRANDS;k++){kin['spirit'+k]=['spirit'+k];kin.spirit.push('spirit'+k)}
const worth={food:foods,sweet:sweets},weigh=(g,x)=>worth[g]?.[x]??1 // how far one of x goes as g
export const either=g=>kin[g]
export const needName=g=>g=='food'?'food':g=='spirit'?'spirits':kin[g].map(x=>goods[x].name.toLowerCase()).join(' or ')
const holds=(I,g)=>kin[g].reduce((t,x)=>t+(I.stock[x]||0)*weigh(g,x),0)
// take n of good g or its twins from a store, in proportion to what is there; returns what it got
function take(I,g,n){
 if(g=='food')return eat(I,n)
 // the still empties the apple baskets first: nobody misses those, and merchants want their sugar and honey
 if(g=='sweet'&&(I.stock.apple||0)*sweets.apple>=n){I.stock.apple-=n/sweets.apple;return n}
 const have=holds(I,g);if(have<=0)return 0
 const f=Math.min(1,n/have);for(const x of kin[g])if(I.stock[x])I.stock[x]-=I.stock[x]*f
 return Math.min(n,have)
}
// n rations from the larder: the dishes first, in proportion to what there is, then raw stores
function eat(I,n){
 let left=n
 for(const lot of [kin.food.filter(x=>!raw[x]),Object.keys(raw)]){
 const have=lot.reduce((t,x)=>t+(I.stock[x]||0)*foods[x],0);if(have<=0||left<=1e-9)continue
 const f=Math.min(1,left/have);for(const x of lot)if(I.stock[x])I.stock[x]-=I.stock[x]*f
 left-=Math.min(left,have)
 }
 return n-left
}
// a varied table keeps people cheerful: each kind of dish on island k beyond the first adds 5 % to
// taxes, up to 15 %. Never needed, always welcome.
export const dishes=I=>kin.food.filter(x=>!raw[x]&&(I.stock[x]||0)>=1)
export const cheer=I=>Math.min(.15,Math.max(0,dishes(I).length-1)*.05)
// merchants like a glass of something: any spirit on the island lifts their taxes 10 %, and each
// further brand 5 % more, up to 20 %. Never needed either. All brands together last as long as one.
export const cellar=(s,I)=>Object.keys(s.brands||{}).filter(x=>(I.stock[x]||0)>=1)
export const relish=(s,I)=>{const n=cellar(s,I).length;return n?Math.min(.2,.05+n*.05):0}
// what lifts the taxes of a tier on island k: [what, how much], together one sum
// ornaments: different kinds near a house, each worth a little, up to five
export const CHARM={reach:4,each:.01,most:5}
export const charm=(s,a)=>{const n=Math.min(CHARM.most,derive(s).charm.get(+a)?.size||0);return n*CHARM.each}
export function levies(s,k,tier,a){
 const I=s.isles[k],l=[[ 'Varied food',cheer(I)],['Spirits',tiers[tier].likes?relish(s,I):0],['Tax keeper',derive(s).clerks[k].taxkeeper==null?0:buildings.taxkeeper.dues],['Ornaments nearby',a==null?0:charm(s,a)]]
 return l.filter(([,v])=>v)
}
const spree=(s,k,tier,a)=>levies(s,k,tier,a).reduce((t,[,v])=>t+v,1)
// does somebody on island k keep the books?
export const reckoned=(s,k)=>derive(s).clerks[k]?.bookkeeper!=null
// what a workshop's recipe asks for: that very good, or anything of a class (sweet)
const stocked=(I,g)=>goods[g]?I.stock[g]||0:holds(I,g)
const spend=(I,g,v)=>{if(goods[g])I.stock[g]-=v;else take(I,g,v)}
// whole units of g or its twins, the fullest first (ship building)
function takeWhole(I,g,n){for(const x of [...kin[g]].sort((a,b)=>(I.stock[b]||0)-(I.stock[a]||0))){const m=Math.min(n,Math.floor(I.stock[x]||0));if(m>0){I.stock[x]-=m;n-=m}}}
export const cropName=g=>({wool:'sheep',milk:'goats',meat:'cattle'})[g]||goods[g].name.toLowerCase()
// Settlers and townsfolk live in wooden houses or stone ones; merchants only in stone (stone: true).
// needs: units per resident per minute; up: cost to upgrade a house into this tier; gate: company level that allows it
export const tiers=[
 {name:'Settlers',cap:4,tax:2,needs:{food:.16},services:['market']},
 {name:'Townsfolk',cap:8,tax:3.2,needs:{food:.14,cloth:.06},services:['market','chapel'],up:{timber:2,stone:1},gate:1},
 {name:'Merchants',cap:16,tax:5.5,needs:{food:.15,cloth:.05,sugar:.05,finery:.03},likes:{spirit:.01},services:['market','chapel','tavern'],up:{tools:2,stone:2},gate:3,stone:true}
]
// what the neighbour's people enjoy when there is some, by its level; going without costs nothing.
// It gives players a steady customer for the better food, sweets and finery they begin to make.
export const TREATS=[{},{bread:.06,sugar:.03},{bread:.08,sugar:.05,finery:.02,spirit:.01}]
// a stone house sleeps more than a wooden one
export const capOf=o=>tiers[o.tier].cap+(o.lv>1&&o.tier<2?1+o.tier:0)
const treats=(s,k)=>{const co=s.co[s.isles[k].owner];return co?.ai&&TREATS[Math.min(co.level,TREATS.length-1)]||{}}
// a company level is reached when n of its residents are at tier or above
export const levels=[
 {name:'Landing'},
 {name:'Village',tier:0,n:30},
 {name:'Town',tier:1,n:40},
 {name:'Port town',tier:1,n:100}
]
// the Great Beacon is shared: it opens when the whole archipelago has this many merchants
export const BEACON={merchants:100,goal:{coin:4000,stone:40,tools:30,finery:20}}
const B=(name,cat,size,site,cost,upkeep,lvl,desc,more={})=>({name,cat,size,site,cost,upkeep,lvl,desc,...more})
export const buildings={
 hall:B('Hall','Infrastructure',[3,3],'shore',{},0,0,'Your first claim: storage 60, dock and road hub. Timber 8 and tools 3 come from a ship moored within 4 tiles',{depot:60,ship:{timber:8,tools:3},first:true}),
 outpost:B('Outpost','Infrastructure',[2,2],'shore',{coin:300},5,0,'Claims another island: storage 40, dock and road hub. Timber 8 and tools 3 come from a moored ship',{depot:40,ship:{timber:8,tools:3}}),
 road:B('Road','Infrastructure',[1,1],'land',{coin:5},0,0,'Links buildings to a hall, outpost or warehouse'),
 warehouse:B('Warehouse','Infrastructure',[2,2],'land',{coin:120,timber:6},4,0,'Road hub and +40 storage; docks ships on a coast. Can be upgraded twice',{depot:40,ups:[
 {name:'Warehouse II',cost:{coin:200,timber:6,stone:8},lvl:1,depot:90,upkeep:7},{name:'Warehouse III',cost:{coin:400,stone:14,tools:6},lvl:2,depot:160,upkeep:11}]}),
 house:B('House','Residential',[2,2],'land',{timber:2},0,0,'Built of wood. Two settlers move in as soon as a road links it, and more when they have food and a market. Without, they pay half tax and dwindle',{house:true,ups:[
 {name:'Stone house',cost:{timber:2,stone:3},lvl:1}]}),
 // not a building of its own: a house that starts in stone, or a wooden one rebuilt where it stands
 stonehouse:B('Stone house','Residential',[2,2],'land',{timber:4,stone:3},0,1,'Sleeps a few more than a wooden house, and the only kind merchants live in. Place it on open grass, or on one of your wooden houses to rebuild it with everyone still inside',{house:true,over:'house'}),
 market:B('Market','Public',[3,2],'land',{coin:180,timber:8},8,0,'Houses within 8 tiles get market access',{serve:8}),
 logger:B('Logger','Raw goods',[1,1],'forest',{coin:50},3,0,'2 timber / 20 s; wants 4 forest tiles within 2',{make:{dur:20,out:{timber:2}},forest:4}),
 fishery:B('Fishery','Raw goods',[2,1],'pier',{coin:60,timber:4},4,0,'2 fish / 15 s; one half on the beach, the other over the water',{make:{dur:15,out:{fish:2}}}),
 pigfarm:B('Pig farm','Farms',[2,2],'land',{coin:70,timber:4},4,0,'1 meat / 20 s; pigs forage, so it wants 4 forest tiles within 2',{make:{dur:20,out:{meat:1}},forest:4}),
 orchard:B('Orchard','Farms',[2,2],'land',{coin:90,timber:4},4,1,'1 basket of apples / 10 s with 6 free grass tiles for its trees; eaten as they are',{make:{dur:10,out:{apple:1}},crop:'apple',fields:6}),
 chapel:B('Chapel','Public',[2,2],'land',{coin:250,timber:6,stone:6},10,1,'Townsfolk within 8 tiles can worship',{serve:8}),
 // the island's clerks, one of each: books shows its numbers (reckoned), dues is what taxes gain
 bookkeeper:B('Bookkeeper','Public',[2,2],'land',{coin:200,timber:6},6,1,'Keeps the island’s books. Right-click a workplace or a house here to see in percent what helps it and what holds it back; without the books you are only told more or less than average',{one:true,books:true}),
 taxkeeper:B('Tax keeper','Public',[2,2],'land',{coin:300,timber:6,stone:6},10,2,'Puts the island’s taxes in order: every house on it pays 5 % more',{one:true,dues:.05}),
 // for fun: does nothing here, and starts the games of the walk (games.mjs)
 gamehall:B('Game hall','Public',[2,2],'land',{coin:500,timber:12,stone:10},0,2,'Tag, hide-and-seek, races and a hunt for golden pigs, for those out on a walk. Its arena reaches 9 tiles round; ornaments make it worth hiding in. It earns nothing and costs no upkeep',{one:true,after:true,zone:9}),
 quarry:B('Quarry','Raw goods',[1,1],'rock',{coin:80,timber:4},5,1,'1 stone / 15 s',{make:{dur:15,out:{stone:1}}}),
 cottonfarm:B('Cotton farm','Farms',[2,2],'land',{coin:80,timber:4},4,1,'1 cotton / 15 s with 6 free grass fields',{make:{dur:15,out:{cotton:1}},crop:'cotton',fields:6}),
 weaver:B('Weaver','Workshops',[2,2],'land',{coin:150,timber:6},8,1,'1 cotton → 1 cloth / 15 s',{make:{dur:15,in:{cotton:1},out:{cloth:1}}}),
 sheepfarm:B('Sheep farm','Farms',[2,2],'land',{coin:80,timber:4},4,1,'1 wool and a little mutton / 15 s with 6 free grass tiles to graze',{make:{dur:15,out:{wool:1,meat:.25}},crop:'wool',fields:6}),
 ranch:B('Cattle farm','Farms',[2,2],'land',{coin:120,timber:6},5,1,'1 meat / 15 s with 8 free grass tiles to graze',{make:{dur:15,out:{meat:1}},crop:'meat',fields:8}),
 knitter:B('Knitting house','Workshops',[2,2],'land',{coin:150,timber:6},8,1,'1 wool → 1 woollens / 15 s; worn like cloth',{make:{dur:15,in:{wool:1},out:{woollens:1}}}),
 grainfarm:B('Grain farm','Farms',[2,2],'land',{coin:80,timber:4},4,2,'1 grain / 12 s with 6 free grass fields',{make:{dur:12,out:{grain:1}},crop:'grain',fields:6}),
 mill:B('Windmill','Workshops',[2,2],'land',{coin:150,timber:6,stone:2},6,2,'1 grain → 1 flour / 12 s',{make:{dur:12,in:{grain:1},out:{flour:1}}}),
 bakery:B('Bakery','Workshops',[2,2],'land',{coin:150,timber:6,stone:2},8,2,'1 flour → 2 bread / 15 s',{make:{dur:15,in:{flour:1},out:{bread:2}}}),
 goatfarm:B('Goat farm','Farms',[2,2],'land',{coin:80,timber:4},4,2,'1 goat milk / 12 s with 6 free grass tiles to graze',{make:{dur:12,out:{milk:1}},crop:'milk',fields:6}),
 dairy:B('Dairy','Workshops',[2,2],'land',{coin:200,timber:6,stone:2},9,2,'1 goat milk → 1 cheese / 10 s; eaten like bread',{make:{dur:10,in:{milk:1},out:{cheese:1}}}),
 mine:B('Iron mine','Raw goods',[1,1],'ore',{coin:150,timber:6,tools:2},10,2,'1 iron ore / 15 s',{make:{dur:15,out:{ore:1}}}),
 smelter:B('Smelter','Workshops',[2,2],'land',{coin:200,timber:6,stone:4},12,2,'1 ore + 1 timber → 1 iron / 15 s',{make:{dur:15,in:{ore:1,timber:1},out:{iron:1}}}),
 toolsmith:B('Toolsmith','Workshops',[2,2],'land',{coin:200,timber:6,stone:4},12,2,'1 iron → 1 tools / 15 s',{make:{dur:15,in:{iron:1},out:{tools:1}}}),
 shipyard:B('Shipyard','Maritime',[3,2],'shore',{coin:300,timber:12,tools:4},10,2,'Launches cargo ships',{yard:true}),
 cartwright:B('Cartwright','Maritime',[2,2],'land',{coin:150,timber:8},6,1,'Builds carts, which trade by road: between stores that a road joins, over the border too',{carts:true}),
 tavern:B('Tavern','Public',[2,2],'land',{coin:350,timber:8,stone:6},14,3,'Merchants within 8 tiles can gather',{serve:8}),
 canefarm:B('Cane farm','Farms',[2,2],'land',{coin:80,timber:4},4,3,'1 cane / 15 s with 6 free grass fields',{make:{dur:15,out:{cane:1}},crop:'cane',fields:6}),
 refinery:B('Sugar works','Workshops',[2,2],'land',{coin:200,timber:6,stone:4},10,3,'1 cane → 1 sugar / 15 s',{make:{dur:15,in:{cane:1},out:{sugar:1}}}),
 apiary:B('Apiary','Farms',[1,1],'land',{coin:130,timber:4},6,3,'1 honey / 25 s; wants 4 forest tiles within 2. Sweetens like sugar',{make:{dur:25,out:{honey:1}},forest:4}),
 cabinet:B('Cabinetmaker','Workshops',[2,2],'land',{coin:300,timber:6,stone:6,tools:2},14,3,'3 timber + 1 honey → 1 furniture / 15 s; as fine as finery',{make:{dur:15,in:{timber:3,honey:1},out:{furniture:1}}}),
 artisan:B('Finery workshop','Workshops',[2,2],'land',{coin:300,timber:6,stone:6,tools:2},14,3,'1 cloth + 1 sugar → 1 finery / 15 s',{make:{dur:15,in:{cloth:1,sugar:1},out:{finery:1}}}),
 glassworks:B('Glassworks','Workshops',[2,2],'shore',{coin:250,timber:6,stone:6},10,3,'1 timber → 1 glass / 15 s; the sand is dug on the spot, so it stands by the sea',{make:{dur:15,in:{timber:1},out:{glass:1}}}),
 distillery:B('Distillery','Workshops',[2,2],'land',{coin:300,timber:6,stone:6,tools:2},14,3,'1 sugar, 1 honey or 2.5 apples + 1 glass → 1 bottle / 15 s, named after the island (apples go first): rum where cane grows, apple brandy where apples do, mead elsewhere. Merchants with a bottle in store pay 10 % more tax, 15 % with a second island’s, 20 % with a third’s',{make:{dur:15,in:{sweet:1,glass:1},out:{spirit:1}},brand:true}),
 pearler:B('Pearl diver\'s hut','Raw goods',[2,1],'pier',{coin:60,timber:4},3,1,'1 pearl / 40 s, dived for by the island people alone',{make:{dur:40,out:{pearls:1}},folk:true}),
 // ornaments: no road, no work, no upkeep; nice to live near (charm), and good to hide behind and climb on in a game
 flowers:B('Flower bed','Ornaments',[1,1],'land',{coin:20},0,0,'A patch of flowers',{deco:true}),
 bench:B('Bench','Ornaments',[1,1],'land',{coin:15,timber:1},0,0,'A seat with a view',{deco:true}),
 hedge:B('Hedge','Ornaments',[1,1],'land',{coin:10},0,0,'Hedges side by side join into rows and corners. High enough to hide behind on a walk',{deco:true,joins:true}),
 crates:B('Crates','Ornaments',[1,1],'land',{coin:10,timber:1},0,0,'A stack to climb on when the ground turns to lava',{deco:true}),
 wall:B('Garden wall','Ornaments',[1,1],'land',{coin:10,stone:1},0,1,'Walls side by side join into rows and corners. Low enough to jump onto',{deco:true,joins:true}),
 bunting:B('Bunting','Ornaments',[1,1],'land',{coin:40},0,1,'Little flags on a line, for feast days and all the others',{deco:true}),
 fountain:B('Fountain','Ornaments',[1,1],'land',{coin:120,stone:4},0,2,'Water that does nothing but look nice',{deco:true}),
 statue:B('Statue','Ornaments',[1,1],'land',{coin:150,stone:4},0,2,'Somebody who did something once',{deco:true}),
 palisade:B('Palisade','Ornaments',[1,1],'land',{coin:10,timber:1},0,1,'Pointed stakes. Side by side they join, and they catch the water of a sea serpent (a game at the Game hall)',{deco:true,joins:true}),
 tower:B('Firework tower','Ornaments',[1,1],'land',{coin:200,stone:8,iron:2},0,2,'Climb it on a walk for the view. When a sea serpent comes (a game at the Game hall) it fires by itself',{deco:true}),
 beacon:B('Great Beacon','Public',[2,2],'shore',{coin:500,stone:10},0,0,'Shared victory. Opens at 100 merchants across the archipelago; every company can contribute',{beacon:true})
}
// what level o of a building stands at: its storage, its upkeep, its name
export const gradeOf=o=>buildings[o.n].ups?.[(o.lv||1)-2]
export const depotOf=o=>gradeOf(o)?.depot??buildings[o.n].depot??0
export const upkeepOf=o=>gradeOf(o)?.upkeep??buildings[o.n].upkeep??0
export const nameOf=o=>gradeOf(o)?.name??buildings[o.n].name
export const nextGrade=o=>buildings[o.n].ups?.[(o.lv||1)-1]
// a road over a river is a bridge
export const BRIDGE={coin:20,timber:1}
export const PLANT={coin:2},GROW=3*MINUTE // a sapling is a tree after three minutes
// Two classes of ship: the boat a company starts with, and the ship a yard builds. How many kinds of
// goods she holds and how many harbors her route may have; cap: how much of each kind. Ships
// from before there were classes are ships, and a longer route already running goes on until changed.
// A cart is in the fleet like a ship (cart: true) and trades the same way, but it goes by road: s.ships[n].at is
// a tile of road, it stands at a store's door (derive, door) where a ship lies at its dock, and it cannot found.
export const HULLS={boat:{name:'Boat',slots:4,stops:2,cap:30,upkeep:12,sale:150},ship:{name:'Ship',slots:6,stops:4,cap:30,upkeep:12,sale:300},cart:{name:'Cart',slots:2,stops:2,cap:20,upkeep:4,sale:75}}
// Why company c cannot sell ship p just now, or ''. A sold one keeps its place in s.ships (sold: true, nobody's, out of
// sight), because browsers, neighbors and orders under way know ships by their number
export function unsaleable(s,c,p){
 if(!p||p.owner!==c)return 'Choose one of your ships'
 const k=p.path.length?-1:dockedAt(s,p.at);if(k<0||s.isles[k].owner!==c)return p.cart?'Bring it to one of your stores first':'Moor at one of your ports first'
 if(p.route.on)return 'Stop its route first'
 if(Object.values(p.cargo).some(n=>n>=1))return 'Unload it first: '+(p.cart?'Store':'Harbor')+', Unload all'
 if(!p.cart&&!s.ships.some(q=>q!==p&&q.owner===c&&!q.cart))return 'Your only ship: launch another one first'
 return ''
}
export const hullOf=p=>HULLS[p?.cart?'cart':p?.boat?'boat':'ship']
export const CART={cost:{coin:150,timber:6},max:4}
export const SHIP={cap:30,upkeep:12,sight:6,cost:{coin:600,timber:20,cloth:8,tools:6},max:4,kit:{timber:30,tools:10,fish:16},coin:2500}
const cartNames=['Clover','Bramble','Barley','Thistle','Hazel','Nettle','Acorn','Sorrel','Teasel','Burdock','Chicory','Mallow','Tansy','Yarrow','Bracken','Foxglove']
const shipNames=['Saltpine','Tern','Kestrel','Marram','Sandpiper','Curlew','Plover','Dunlin','Gannet','Shearwater','Whimbrel','Godwit','Petrel','Turnstone','Sanderling','Fulmar','Avocet','Razorbill','Skua','Eider','Lapwing','Merganser','Phalarope','Cormorant','Guillemot','Osprey','Kittiwake','Bittern','Wigeon','Teal','Ruff','Knot','Pintail','Goldeneye','Scoter','Brant','Heron','Egret','Swift','Martin']
export const size=(n,rot=0)=>{const [w,h]=buildings[n].size;return rot%2?[h,w]:[w,h]}
export function footprint(i,n,rot=0){
 const [x,y]=xy(i),[w,h]=size(n,rot),a=[]
 for(let v=0;v<h;v++)for(let u=0;u<w;u++){const j=at(x+u,y+v);if(j<0)return null;a.push(j)}
 return a
}

// Buildings choose a look by their own turn at a list (variants.mjs), so a longer list would change those that stand.
// For every list that grew: whose it is, and how long it was. A world from before keeps what it shows, in `kept`:
// [the model's name, the look], as long as the building stays what it is (turnOf in town.mjs).
const houses=(c,tier)=>({is:(o,co)=>(co?.folk?'reed':co?.style)==c&&o.n=='house'&&(o.tier||0)==tier,was:1})
const GREW={'nordic/house-2':houses('nordic',2),...Object.fromEntries(['eastern','reed'].flatMap(c=>[0,1,2].map(t=>[c+'/house-'+t,houses(c,t)])))}
function pin(s){
 for(const [key,{is,was}] of Object.entries(GREW))if(!s.pins?.includes(key)){for(const [a,o] of Object.entries(s.b))if(is(o,s.co[s.isles[s.isle[a]]?.owner]))o.kept=[key.split('/').pop(),(o.v||0)%was];(s.pins??=[]).push(key)}
 return s
}
export function fresh(seed=1){
 const {t,isle,isles,home}=generate(seed)
 return {v:VERSION,ver:0,seed,home,t,isle,isles,b:{},roads:{},seen:Array(N).fill(false),co:{},ships:[],tick:0,won:false,
 pins:Object.keys(GREW),merchant:{at:home,path:[],wait:0,cargo:{},calls:[],st:'At the mainland'},log:[{t:0,m:'The archipelago awaits'}]}
}
const OFFING=3 // tiles of sea charted round an island somebody settles
export function reveal(s,i,r){const l=near(i,r).filter(j=>!s.seen[j]);if(l.length){for(const j of l)s.seen[j]=true;surround(s,l)}}
// Sailing round something charts it: haze shut in by charted tiles on every side clears, up to POCKET
// tiles at once (even the big island and the water about it fits; the rest of the world, once ringed, does not).
// list: the tiles just charted. What reaches the edge of the map is not shut in.
export const POCKET=4500
function surround(s,list){
 const done=new Set()
 for(const i of list)for(const a of side(i)){
 if(s.seen[a]||done.has(a))continue
 const pool=[a],here=new Set(pool);let open=false
 for(let k=0;k<pool.length&&!open;k++){
 const n=side(pool[k]);if(n.length<4||pool.length>POCKET){open=true;break}
 for(const j of n)if(!s.seen[j]&&!here.has(j)){if(done.has(j)){open=true;break}here.add(j);pool.push(j)}
 }
 for(const j of pool)done.add(j)
 if(!open)for(const j of pool)s.seen[j]=true
 }
}
// Roads come in three grades, kept as the number in s.roads: dirt, gravel, cobbles. A better one is quicker underfoot.
// pace: tiles a trading cart covers in a tick; walk: how a person gets on, against 1 on open grass (the walk, and the
// people and carts on the board). cost and lvl: what the step up from the grade below takes. Bridges stay planks.
export const ROADS=[null,{name:'Dirt road',pace:.6,walk:1.08},{name:'Gravel road',pace:.8,walk:1.2,lvl:1,cost:{coin:5,stone:1}},{name:'Cobbled road',pace:1,walk:1.35,lvl:2,cost:{coin:10,stone:2}}]
export const gradeAt=(s,i)=>!s.roads[i]?0:s.t[i]=='='?2:Math.min(3,Math.max(1,+s.roads[i]||1))
export const costOf=(s,n,i)=>n=='road'&&s.t[i]=='='?BRIDGE:buildings[n].cost
export function note(s,m,c){
 // a shortage that drags on is told once every five minutes, not every minute
 if(/ is short of /.test(m)&&s.log.some(L=>L.m==m&&L.c===c&&s.tick-L.t<5*MINUTE))return
 s.log=[{t:s.tick,m,c},...s.log].slice(0,30)}
const owner=(s,i)=>s.isles[s.isle[i]]?.owner

// a new company gets coin and a ship with a founding kit, moored off a free temperate island
export const cultures={european:'European',nordic:'Viking',eastern:'East Asian'} // how a company's buildings look; nothing else
export function join(s,name,color,style,where,village=false){
 name=String(name||'').trim().replace(/[<>&"]/g,'').slice(0,24)||'Company'
 const id='c'+(Object.keys(s.co).filter(c=>!s.co[c].ai).length+1)
 const used=Object.values(s.co).map(c=>c.color)
 s.co[id]={name,color:colors.includes(color)&&!used.includes(color)?color:freeColor(used),coin:SHIP.coin,level:0,...(Object.hasOwn(cultures,style)?{style}:{}),fin:{cur:{},last:{}}}
 const taken=new Set(s.ships.filter(p=>!p.sold).map(p=>s.isle[nearestLand(s,p.at)]))
 // the largest free start island, else the largest free one
 const land=s.isles.map(()=>0);for(const k of s.isle)if(k>=0)land[k]++
 const open=s.isles.map((_,k)=>k).filter(k=>!s.isles[k].owner&&!taken.has(k)&&!s.isles[k].folk).sort((a,b)=>s.isles[b].start-s.isles[a].start||land[b]-land[a])
 // or, asked for, a free corner of the big island
 const four=where=='corner'?s.isles.findIndex((I,k)=>I.four&&!I.owner&&!taken.has(k)):-1;if(four>=0)open.unshift(four)
 const spot=open.length?shore(s,open[0]):s.merchant.at
 launch(s,id,spot,{...SHIP.kit},true)
 reveal(s,spot,10)
 note(s,name+' joins the archipelago')
 if(village&&!startVillage(s,id))note(s,'No room here for a village to begin with: place your hall yourself',id)
 settle(s) // the companies the server plays (ai.mjs) are there from the first player on
 return id
}
function nearestLand(s,i){return near(i,4).find(j=>s.isle[j]>=0)??i}
export function shore(s,k){
 // open water two or three tiles off island k, clear of other islands and beside a stretch of open
 // coast where a hall and a village would fit; to the east if it can
 let x1=0,y=0,n=0;for(let i=0;i<N;i++)if(s.isle[i]===k){x1=Math.max(x1,xy(i)[0]);y+=xy(i)[1];n++}
 y/=n;let best=s.merchant.at,bd=1e9
 const grass=j=>s.t[j]=='.'&&s.isle[j]===k,sites=new Map() // tiles of possible hall sites → grass around
 for(let i=0;i<N;i++)if(grass(i)){
 const f=footprint(i,'hall');if(!f||!f.every(grass)||!f.some(j=>coastal(s,j)||side(j).some(q=>s.t[q]=='~')))continue
 const m=near(i,7).filter(grass).length;for(const j of f)sites.set(j,Math.max(m,sites.get(j)||0))
 }
 const most=Math.max(1,...sites.values())
 for(let i=0;i<N;i++){
 if(s.t[i]!='~'||coastal(s,i))continue
 const e=Math.hypot(xy(i)[0]-x1-3,xy(i)[1]-y);if(e>=bd)continue
 const by=near(i,3).map(j=>s.isle[j]).filter(j=>j>=0)
 if(!by.length||!by.every(j=>j===k))continue
 const d=e+30*(1-Math.max(0,...near(i,4).map(j=>sites.get(j)||0))/most)
 if(d<bd){bd=d;best=i}
 }
 return best
}
export function launch(s,c,i,cargo,boat=false){
 const n=s.ships.filter(p=>!p.cart).length
 s.ships.push({name:n<shipNames.length?shipNames[((s.seed||0)+n)%shipNames.length]:'Ship '+(n+1),owner:c,at:i,path:[],cargo,route:{stops:[],on:false,k:0},wait:0,st:'At anchor',...(boat?{boat}:{})})
}

// a cart, at the door of the store on tile i
function roll(s,c,i){
 const n=s.ships.filter(p=>p.cart).length,name=cartNames[((s.seed||0)+n)%cartNames.length]
 s.ships.push({name:n<cartNames.length?name:name+' '+(1+Math.floor(n/cartNames.length)),owner:c,at:i,path:[],cargo:{},route:{stops:[],on:false,k:0},wait:0,st:'Standing by',cart:true})
}

// Derived layout: occupancy, road networks, fields, forests, storage and docks. Cached per s.ver.
const caches=new WeakMap()
// hand derive a layout worked out elsewhere (view.mjs turns the real one with the camera)
export const derived=(s,d)=>{caches.set(s,{ver:s.ver,d});return s}
export function derive(s){
 const cache=caches.get(s);if(cache?.ver===s.ver)return cache.d
 const occ=new Int32Array(N).fill(-1),net=new Uint8Array(N),conn=new Set(),fields={},forest={},cap=s.isles.map(()=>0),depots=s.isles.map(()=>[])
 const list=Object.keys(s.b).map(Number).sort((a,b)=>a-b)
 for(const a of list){
 const o=s.b[a],d=buildings[o.n]
 for(const j of footprint(a,o.n,o.rot))occ[j]=a
 if(d.depot){const k=s.isle[a];cap[k]+=depotOf(o);depots[k].push(a)}
 }
 const q=[]
 for(const k in depots)for(const a of depots[k])for(const j of footprint(a,s.b[a].n,s.b[a].rot)){net[j]=1;q.push(j)}
 for(const j of q)for(const n of side(j))if(!net[n]&&s.roads[n]){net[n]=1;q.push(n)}
 // farms claim fields in build order, so a new farm takes only what older farms leave
 // (buildings from before build ticks were stored count as oldest, in tile order)
 const claimed=new Uint8Array(N),order=[...list].sort((a,b)=>(s.b[a].since??-1)-(s.b[b].since??-1)||a-b)
 for(const a of order){
 const o=s.b[a],d=buildings[o.n],f=footprint(a,o.n,o.rot)
 if(d.depot||f.some(j=>side(j).some(n=>net[n])))conn.add(a)
 if(d.fields){
 fields[a]=fieldsFor(s,occ,claimed,a,o.n,o.rot);for(const j of fields[a])claimed[j]=1
 }
 if(d.forest)forest[a]=woodsAround(s,occ,a,o.n,o.rot).length
 }
 const dock=s.isles.map((_,k)=>{
 const set=new Set()
 for(const a of depots[k])for(const j of footprint(a,s.b[a].n,s.b[a].rot))for(const n of near(j,4))if(s.t[n]=="~"&&occ[n]<0)set.add(n)
 return set
 })
 // the bookkeeper and the tax keeper of each island, once a road leads to them
 const clerks=s.isles.map(()=>({}));for(const a of list)if(buildings[s.b[a].n].one&&conn.has(a))clerks[s.isle[a]][s.b[a].n]=a
 // where carts stand to trade: the road beside a store, on its own island
 const door=s.isles.map((_,k)=>new Set(depots[k].flatMap(a=>footprint(a,s.b[a].n,s.b[a].rot).flatMap(side)).filter(j=>s.roads[j]&&s.isle[j]===k)))
 // the kinds of ornaments near each house: its anchor → a set of names
 const charm=new Map();for(const a of list)if(buildings[s.b[a].n].deco)for(const j of near(a,CHARM.reach)){const h=occ[j];if(h>=0&&s.b[h].n=='house'&&s.isle[h]===s.isle[a])charm.set(h,(charm.get(h)||new Set()).add(s.b[a].n))}
 const d={occ,net,conn,fields,forest,cap,depots,dock,door,clerks,charm,crew:crews(s,list)};derived(s,d);return d
}
// the grass tiles a farm at a claims: the nearest free ones within 2 tiles, up to what it works.
// The placement preview uses this too, so what it shows is what the farm gets.
export function fieldsFor(s,occ,claimed,a,n,rot){
 const [x,y]=xy(a),[w,h]=size(n,rot),cx=x+(w-1)/2,cy=y+(h-1)/2,c=[],own=new Set(footprint(a,n,rot)||[])
 for(const j of fieldRing(a,n,rot))if(s.isle[j]===s.isle[a]&&s.t[j]=='.'&&occ[j]<0&&!s.roads[j]&&!claimed[j]&&!own.has(j))c.push(j)
 const dist=j=>{const [p,r]=xy(j);return Math.hypot(p-cx,r-cy)}
 return c.sort((m,n)=>dist(m)-dist(n)||m-n).slice(0,buildings[n].fields)
}
// the grown trees within 2 tiles of a building at a (loggers, bees and pigs want some)
export function woodsAround(s,occ,a,n,rot){
 const own=footprint(a,n,rot)||[]
 return [...new Set(own.flatMap(j=>near(j,2)))].filter(j=>s.t[j]=='T'&&!s.young?.[j]&&occ[j]<0&&!s.roads[j]&&!own.includes(j))
}
// every tile a farm at a could work, within 2 of its footprint
export function fieldRing(a,n,rot){
 const [x,y]=xy(a),[w,h]=size(n,rot),c=[]
 for(let v=y-2;v<y+h+2;v++)for(let u=x-2;u<x+w+2;u++){const j=at(u,v);if(j>=0&&!(u>=x&&u<x+w&&v>=y&&v<y+h))c.push(j)}
 return c
}
export const docks=(s,k)=>derive(s).dock[k]
export const doors=(s,k)=>derive(s).door[k]
// where vehicle p trades with island k: a ship on the water of its port, a cart on the road at its door
const berthsOf=(s,p,k)=>p?.cart?doors(s,k):docks(s,k)
// where ships sailing to island k's port head for: its offshore dock water (any dock tile counts as moored)
export const moorings=(s,k)=>offshore(s,docks(s,k))
// Ships keep a full tile of water between them and the land wherever they can: water with land on
// any of its eight sides is coastal. Uncharted tiles count as water, so browsers (which see '?')
// and the server agree near charted ports.
export function coastal(s,j,known=()=>true){
 const [x,y]=xy(j),occ=derive(s).occ
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const n=at(x+dx,y+dy);if(n>=0&&known(n)&&(occ[n]>=0||!'~?'.includes(s.t[n])))return true}
 return false
}
// the offshore part of a set of water tiles, or the whole set when all of it is coastal
function offshore(s,set){const o=[...set].filter(j=>!coastal(s,j));return o.length?new Set(o):set}
// a charted water tile a ship is sent to: itself when offshore, else the nearest offshore water within 2
function anchorage(s,i,taken=new Set()){
 if(!coastal(s,i)&&!taken.has(i))return i
 const [x,y]=xy(i),d=j=>{const [u,v]=xy(j);return Math.hypot(u-x,v-y)}
 const water=near(i,3).filter(j=>s.seen[j]&&s.t[j]=='~'&&!taken.has(j)).sort((a,b)=>d(a)-d(b)||a-b)
 return water.find(j=>d(j)<=2.9&&!coastal(s,j))??water.find(j=>!coastal(s,j))??water[0]??i
}
// Two ships never rest on one tile. A ship claims the tile its path ends on (or the one it is on);
// a new destination avoids tiles that other ships, and the trader, have claimed.
export function claims(s,self){
 const c=new Set()
 for(const p of [...s.ships,s.merchant])if(p&&!p.sold&&p!==self&&!p.cart===!self?.cart)c.add(p.path?.length?p.path[p.path.length-1]:p.at) // browsers are not told the trader's course
 return c
}
// the unclaimed part of a set of tiles, or the whole set when every tile is claimed
export function unclaimed(s,set,self){const c=claims(s,self),o=[...set].filter(j=>!c.has(j));return o.length?new Set(o):set}
// where a ship sailing for island k's port heads: unclaimed offshore dock water
const berths=(s,k,self)=>unclaimed(s,moorings(s,k),self)
export const dockedAt=(s,tile)=>s.isles.findIndex((_,k)=>docks(s,k).has(tile)||doors(s,k).has(tile))
// how much of its full work a workplace does: its land, its people and the purse make its pace, and no
// more leaves it than its cart can haul
export const efficiency=(s,a)=>output(s,a).e
// the same with its reasons: why: [what, how much], each a share of what it would be without
export function output(s,a){
 const o=s.b[a],d=buildings[o.n],D=derive(s),why=[]
 let e=1
 if(d.fields&&D.fields[a].length<d.fields){e=D.fields[a].length/d.fields;why.push([D.fields[a].length+' of '+d.fields+' fields',e-1])}
 if(d.forest&&D.forest[a]<d.forest){e=D.forest[a]/d.forest;why.push([D.forest[a]+' of '+d.forest+' forest tiles',e-1])}
 if((s.co[owner(s,a)]?.coin??0)<0){e*=.5;why.push(['Empty treasury',-.5])}
 if(!d.make)return {e,why}
 const Q=quality(s,a);e*=Q.q;why.push(...Q.why)
 const h=haulage(s,a);if(h.f<1){e*=h.f;why.push([h.tiles+' tiles to the store'+(h.better?'':', all cobbled'),h.f-1])}
 return {e,why}
}
// in words, for an island without a bookkeeper
export const standing=e=>e>1.02?'more than average':e<.98?'less than average':'average'

// --- the way to the store ----------------------------------------------------------------------
// Every workplace has one cart. It takes a batch to the island's nearest store and is back for the next: a
// workplace turns out no more than it can haul. A cart covers a tile of cobbles there and back in a second,
// worse roads take longer (ROADS, pace). Beside a store there is nothing to haul.
const ways=new WeakMap() // s → {ver, l: island → Map(road tile → [seconds there and back to the store, next tile])}
function roadsTo(s,k){
 let w=ways.get(s);if(w?.ver!==s.ver)ways.set(s,w={ver:s.ver,l:[]})
 if(w.l[k])return w.l[k]
 const m=new Map(),lots=[[]],toll=j=>Math.round(60/pace(s,j)),put=(j,d,from)=>{if(d<(m.get(j)?.[0]??1e9)){m.set(j,[d,from]);(lots[d]??=[]).push(j)}}
 for(const j of derive(s).door[k])put(j,toll(j),-1)
 for(let d=0;d<lots.length;d++)for(const j of lots[d]||[])if(m.get(j)[0]==d)for(const n of side(j))if(s.roads[n])put(n,d+toll(n),j)
 for(const v of m.values())v[0]/=60
 return w.l[k]=m
}
// the cart of the workplace at a: trip: seconds there and back, path: its road
// from the door to the store, f: the share of its work that gets hauled, slack: how often it could go for each batch.
// Reckoned at the plain pace of its work, whoever works there: good workers help however long the road
export function haulage(s,a){
 const o=s.b[a],f=footprint(a,o.n,o.rot),k=s.isle[a],D=derive(s),none={trip:0,tiles:0,path:[],f:1,slack:9}
 if(f.some(j=>side(j).some(n=>D.depots[k].includes(D.occ[n]))))return none
 const m=roadsTo(s,k);let at=-1;for(const j of f)for(const n of side(j))if(m.has(n)&&(at<0||m.get(n)[0]<m.get(at)[0]))at=n
 if(at<0)return none
 const trip=m.get(at)[0],path=[];for(let j=at;j>=0;j=m.get(j)[1])path.push(j)
 const batch=buildings[o.n].make.dur
 return {trip,path,tiles:path.length,f:Math.min(1,batch/trip),slack:batch/trip,better:path.some(j=>s.t[j]!='='&&gradeAt(s,j)<3)}
}
// the workplaces of island k that lose more than a tenth on the way, the worst first
export const strained=(s,k)=>Object.keys(s.b).filter(a=>s.isle[a]==k&&buildings[s.b[a].n].make&&!s.b[a].off&&derive(s).conn.has(+a)).map(a=>({a:+a,...haulage(s,+a)})).filter(h=>h.f<.9).sort((x,y)=>x.f-y.f)
// How well a workplace is run, from the lived-in homes within 4 tiles of it (its workers):
// one +5 %, two or more +10 %; all of them content +5 %, any wanting −15 %; the best of them
// townsfolk +5 %, merchants +10 %. A workplace with no homes nearby runs plain. Capped at ±20 %.
// why lists the parts for the inspector.
// crew: homes that took up the workplace's trade, how many work there, and what each adds on top of the cap
export const QUALITY={reach:4,cap:.2,crew:3,each:.05}
export const callings={smith:'Smith',fisher:'Fisher',weaver:'Weaver',baker:'Baker',farmer:'Farmer',woodcutter:'Woodcutter',miner:'Miner'}
export const trades={toolsmith:'smith',smelter:'smith',fishery:'fisher',pearler:'fisher',weaver:'weaver',knitter:'weaver',artisan:'weaver',bakery:'baker',mill:'baker',dairy:'baker',refinery:'baker',
 grainfarm:'farmer',orchard:'farmer',glassworks:'smith',distillery:'baker',cottonfarm:'farmer',canefarm:'farmer',sheepfarm:'farmer',goatfarm:'farmer',pigfarm:'farmer',ranch:'farmer',apiary:'farmer',logger:'woodcutter',cabinet:'woodcutter',quarry:'miner',mine:'miner'}
// does the house at b lie within reach of the workplace at a?
export function within(s,a,b){
 const o=s.b[a],q=s.b[b],[x,y]=xy(a),[w,h]=size(o.n,o.rot),[u,v]=xy(b),[hw,hh]=size('house',q.rot),R=QUALITY.reach
 return s.isle[a]==s.isle[b]&&!(u>x+w-1+R||u+hw-1<x-R||v>y+h-1+R||v+hh-1<y-R)
}
// who works where: workplace → its homes, each home at one workplace only. Homes with the fewest choices go
// first, then the nearest, so nobody is left without work because a neighbour with other work was closer
function crews(s,list){
 const m=new Map(),pairs=[],H=list.filter(b=>s.b[b].n=='house'&&s.b[b].trade)
 if(H.length)for(const a of list){const t=trades[s.b[a].n];if(t)for(const b of H)if(s.b[b].trade==t&&within(s,a,b)){const [x,y]=xy(a),[u,v]=xy(b);pairs.push([Math.hypot(x-u,y-v),a,b])}}
 const busy=new Set(),ways={};for(const p of pairs)ways[p[2]]=(ways[p[2]]||0)+1
 for(const [,a,b] of pairs.sort((p,q)=>ways[p[2]]-ways[q[2]]||p[0]-q[0]||p[1]-q[1]||p[2]-q[2])){const l=m.get(a)||[];if(busy.has(b)||l.length>=QUALITY.crew)continue;busy.add(b);l.push(b);m.set(a,l)}
 return m
}
export function quality(s,a){
 const o=s.b[a],[x,y]=xy(a),[w,h]=size(o.n,o.rot),k=s.isle[a],R=QUALITY.reach
 let n=0,wanting=0,best=0
 for(const [b,q] of Object.entries(s.b)){
 if(q.n!='house'||!q.pop||s.isle[b]!=k)continue
 const [u,v]=xy(+b),[hw,hh]=size('house',q.rot)
 if(u>x+w-1+R||u+hw-1<x-R||v>y+h-1+R||v+hh-1<y-R)continue
 n++;if(q.bad)wanting++;if(q.tier>best)best=q.tier
 }
 const why=[]
 let f=0
 if(n){
 const h=n>=2?.1:.05;f+=h;why.push([n+(n>1?' homes':' home')+' within '+R+' tiles',h])
 if(wanting){f-=.15;why.push([wanting+' of them wanting',-.15])}else{f+=.05;why.push(['Workers content',.05])}
 if(best){const b=best==2?.1:.05;f+=b;why.push([tiers[best].name+' skill',b])}
 }
 if(buildings[o.n].fields&&derive(s).fields[a]?.some(j=>side(j).some(q=>s.t[q]=='='))){f+=.05;why.push(['River water for the fields',.05])}
 const most=Math.max(-QUALITY.cap,Math.min(QUALITY.cap,f));if(Math.abs(most-f)>1e-9)why.push(['No more than '+QUALITY.cap*100+' % in all',most-f])
 f=most
 // homes of the trade come on top: lived in, and wanting nothing
 const crew=(derive(s).crew.get(a)||[]).filter(b=>s.b[b].pop&&!s.b[b].bad).length
 if(crew){f+=crew*QUALITY.each;const t=callings[trades[o.n]].toLowerCase();why.push([crew+(crew>1?' '+t+'s’ homes':' '+t+'’s home'),crew*QUALITY.each])}
 return {q:1+f,f,why}
}

// residents by tier; pass a company id or leave it out for the whole archipelago, meaning the
// players' companies: the neighbour's people do not count toward the beacon
export function census(s,c){
 const by=[0,0,0]
 for(const [a,o] of Object.entries(s.b))if(o.n=='house'&&(c==null?!s.co[owner(s,+a)]?.ai:owner(s,+a)===c))by[o.tier]+=o.pop
 return {by,all:by[0]+by[1]+by[2],atLeast:t=>by.slice(t).reduce((a,b)=>a+b,0)}
}
export const beaconOpen=s=>census(s).by[2]>=BEACON.merchants
export function unlocked(s,c,n){
 const d=buildings[n],co=s.co[c]
 if(!co)return false
 if(d.beacon)return !co.ai&&beaconOpen(s)
 if(d.after)return !co.ai&&!!s.won
 if(d.folk&&!co.folk)return false
 return d.lvl<=co.level
}
export const islands=(s,c)=>s.isles.flatMap((I,k)=>I.owner===c?[k]:[])
// a company's islands, the one with its hall first
export const homes=(s,id)=>{const D=derive(s),hall=k=>D.depots[k].some(a=>s.b[a].n=='hall')?0:1;return islands(s,id).sort((a,b)=>hall(a)-hall(b)||a-b)}
// buildable names for this company right now (hall first, then outposts)
export function menuOf(s,c){
 const first=!islands(s,c).length
 return Object.keys(buildings).filter(n=>(first?n=='hall':n!='hall')&&(!buildings[n].folk||s.co[c]?.folk))
}

export function canBuild(s,c,n,i,rot=0){
 const d=buildings[n],co=s.co[c]
 if(!co)return {err:'Join a company first'}
 if(!d)return {err:'Unknown building'}
 if(!menuOf(s,c).includes(n))return {err:n=='hall'?'You already have a hall · use an outpost':'Found your hall first'}
 if(!unlocked(s,c,n))return {err:d.beacon?'Opens at '+BEACON.merchants+' merchants across the archipelago':d.after?'Opens once the Great Beacon is lit':'Unlocks at '+levels[d.lvl].name}
 if(!Number.isInteger(i)||i<0||i>=N)return {err:'Choose a charted tile'}
 // a stone house may take the place of a wooden one: that is an upgrade
 if(d.over){const a=derive(s).occ[i];if(a>=0&&s.b[a].n==d.over){const u=canUpgrade(s,c,a);return {...u,tiles:footprint(a,s.b[a].n,s.b[a].rot),over:a}}}
 const tiles=footprint(i,n,rot)
 if(!tiles)return {err:'Off the map'}
 // a fishery stands with one foot on land and one in the sea; its island is that of the land foot
 const D=derive(s),pier=d.site=='pier',k=pier?s.isle[tiles.find(j=>s.t[j]!='~')]??-1:s.isle[i]
 for(const j of tiles){
 if(!s.seen[j]&&!co.ai)return {err:'Uncharted',tiles,bad:true}
 if(pier&&s.t[j]=='~'){if(D.occ[j]>=0)return {err:'Site occupied',tiles,bad:true};continue}
 if(k<0||s.isle[j]!==k)return {err:pier?'Needs one end on the beach':s.isle[j]>=0&&k>=0?'Crosses the border to '+s.isles[s.isle[j]].name:'Reaches out over the sea',tiles,bad:true}
 if(D.occ[j]>=0||s.roads[j])return {err:'Site occupied',tiles,bad:true}
 }
 const g=tiles.map(j=>s.t[j])
 const ok={land:()=>g.every(v=>v=='.'||n=='road'&&v=='='),shore:()=>g.every(v=>v=='.')&&tiles.some(j=>side(j).some(q=>s.t[q]=='~')),pier:()=>g.filter(v=>v=='.').length==1&&g.filter(v=>v=='~').length==1,forest:()=>g[0]=='T',rock:()=>g[0]=='^',ore:()=>g[0]=='*'}[d.site]()
 if(!ok)return {err:{land:'Needs clear grass',shore:'Needs grass touching the sea',pier:'Needs one end on grass and the other in the sea',forest:'Needs a forest tile',rock:'Needs a rock tile',ore:'Needs an ore vein'}[d.site],tiles,bad:true}
 if(pier){const c=claims(s);if(tiles.some(j=>c.has(j)))return {err:'A ship is moored there',tiles,bad:true}}
 const I=s.isles[k]
 if(d.crop&&!I.crops.includes(d.crop))return {err:(['wool','milk','meat'].includes(d.crop)?'No pasture for '+cropName(d.crop)+' on ':goods[d.crop].name+' does not grow on ')+I.name,tiles}
 let ship=null
 if(d.ship){
 {const e=barred(s,c,k)||I.owner&&mayShare(s,c,k,tiles);if(e)return {err:e,tiles}}
 ship=s.ships.find(p=>p.owner===c&&!p.cart&&!p.path.length&&tiles.some(j=>near(j,4).includes(p.at)))
 if(!ship)return {err:'Too far from your ship · sail her to within 4 tiles of here',tiles,far:true}
 for(const g in d.ship)if((ship.cargo[g]||0)<d.ship[g])return {err:'Ship needs '+d.ship[g]+' '+goods[g].name.toLowerCase(),tiles,kit:s.ships.indexOf(ship)}
 }else if(I.owner!==c)return {err:I.owner?I.name+' belongs to '+s.co[I.owner].name:'Claim '+I.name+' with an outpost first',tiles}
 if(d.one&&Object.entries(s.b).some(([a,o])=>o.n==n&&s.isle[a]==k))return {err:I.name+' has a '+d.name.toLowerCase()+' already',tiles}
 if(d.beacon&&Object.values(s.b).some(o=>o.n=='beacon'))return {err:'The Great Beacon already stands',tiles}
 for(const [g,v] of Object.entries(costOf(s,n,i))){
 if(g=='coin'){if(co.coin<v)return {err:'Need '+v+' coin',tiles,k,short:true};continue}
 if((I.stock[g]||0)<v)return {err:'Need '+v+' '+goods[g].name.toLowerCase()+' on '+I.name,tiles,k,short:true}
 }
 return {tiles,k,ship}
}

// --- islands with several owners -------------------------------------------------------------
// A company may found an outpost on an island someone already holds when that island is open: it is
// one of the great shared islands, its owner welcomes neighbours (the island panel's switch), or it
// is the island people's and they have become friends. The newcomer gets the land nearer to its
// outpost than to anything the others have built; each share is an entry of its own in s.isles
// (of: the island it was cut from), with its own store, port and orders. Roads may cross the border.
export const SHARE={apart:5,room:30}
// The big island has four corners, islands of their own that share its name (four: mapgen.mjs). They are for people:
// a company gets one and no more, the game's own companies none, and nobody cuts a corner in two.
export const corner=(s,c,four)=>s.isles.findIndex(I=>I.four===four&&I.owner===c)
export function barred(s,c,k){
 const I=s.isles[k];if(!I.four)return null
 if(s.co[c]?.ai)return I.four+' is for the players'
 const held=corner(s,c,I.four);if(held<0||held===k)return null
 return 'One corner each: '+s.isles[held].name+' is yours'
}
export const open=(s,c,k)=>{const I=s.isles[k],o=s.co[I.owner];return !I.four&&(!!I.shared&&!o?.folk||!!I.open||!!o?.folk&&mood(s,c)>=1)}
function mayShare(s,c,k,tiles){
 const I=s.isles[k],o=s.co[I.owner]
 if(I.owner===c)return I.name+' is already yours'
 if(!open(s,c,k))return o.folk?o.name+' do not know you well enough to share '+I.name+' yet · trade with them':I.name+' belongs to '+o.name
 const near_=Math.min(...Object.keys(s.b).filter(a=>s.isle[a]==k).flatMap(a=>footprint(+a,s.b[a].n,s.b[a].rot)).map(j=>gap(j,tiles)))
 if(near_<SHARE.apart)return 'Too close to '+o.name+' · keep '+SHARE.apart+' tiles away'
 if(shareOf(s,k,tiles).length<SHARE.room)return 'Too little land left here'
 return null
}
const gap=(j,tiles)=>{const [x,y]=xy(j);let d=1e9;for(const q of tiles){const [u,v]=xy(q);d=Math.min(d,Math.hypot(u-x,v-y))}return d}
// the land of island k a newcomer on tiles would get: nearer to it than to anything built there,
// in one piece with its outpost
export function shareOf(s,k,tiles){
 const D=derive(s),theirs=Object.keys(s.b).filter(a=>s.isle[a]==k).flatMap(a=>footprint(+a,s.b[a].n,s.b[a].rot))
 const worked=new Set(Object.entries(D.fields).filter(([a])=>s.isle[a]==k).flatMap(([,l])=>l))
 const mine=new Set();for(let j=0;j<N;j++)if(s.isle[j]===k&&s.t[j]!='~'&&D.occ[j]<0&&!s.roads[j]&&!worked.has(j)&&gap(j,tiles)<gap(j,theirs))mine.add(j)
 const out=new Set(tiles),q=[...tiles];for(const j of q)for(const n of side(j))if(mine.has(n)&&!out.has(n)){out.add(n);q.push(n)}
 return [...out]
}
function divide(s,k,tiles){
 const I=s.isles[k],root=I.of??k,land=shareOf(s,k,tiles),name=s.isles[root].name,kk=s.isles.length
 const mid=l=>{let x=0,y=0;for(const j of l){x+=xy(j)[0];y+=xy(j)[1]}return [x/l.length,y/l.length]}
 const rest=s.isle.flatMap((v,j)=>v===k?[j]:[]),[ax,ay]=mid(land),[bx,by]=mid(rest),used=new Set(s.isles.map(q=>q.name))
 const way=Math.abs(ax-bx)>Math.abs(ay-by)?(ax>bx?'East':'West'):ay>by?'South':'North'
 let label=name+' '+way;for(let n=2;used.has(label);n++)label=name+' '+way+' '+n
 s.isles.push({name:label,kind:I.kind,crops:[...I.crops],start:false,of:root,...(I.shared?{shared:true}:{}),owner:null,stock:{},sell:{},buy:{},warn:{}})
 for(const j of land)s.isle[j]=kk
 s.ver++
 return kk
}
// How well the island people know company c, in coin: gifts count in full, trade a quarter. Both make friends; nothing
// unmakes them. At 1 (friends) they share their island; at 2 (kin) they send pearls now and then.
export const FRIEND=[{name:'Strangers',at:0},{name:'Friends',at:300},{name:'Kin',at:3000}]
export const goodwill=(s,c)=>Object.values(s.co).find(o=>o.folk)?.mood?.[c]||0
export const mood=(s,c)=>FRIEND.findLastIndex(f=>goodwill(s,c)>=f.at)
function befriend(s,c,v){
 const f=Object.values(s.co).find(o=>o.folk);if(!f||s.co[c]?.ai)return
 const was=mood(s,c);(f.mood??={})[c]=(f.mood[c]||0)+v
 const now=mood(s,c);if(now>was)note(s,f.name+(now==1?' call '+s.co[c].name+' friends · you may settle beside them now':' count '+s.co[c].name+' as kin · pearls will come as gifts'),c)
}

// can company c raise building a one level (a wooden house to stone, a warehouse to II or III)?
export function canUpgrade(s,c,a){
 const o=s.b[a],u=nextGrade(o),k=s.isle[a],I=s.isles[k],co=s.co[c]
 if(!u)return {err:nameOf(o)+' cannot be upgraded further'}
 if(I.owner!==c)return {err:I.name+' belongs to '+(s.co[I.owner]?.name||'nobody')}
 if(co.level<u.lvl)return {err:u.name+' unlocks at '+levels[u.lvl].name}
 for(const [g,v] of Object.entries(u.cost))if((g=='coin'?co.coin:I.stock[g]||0)<v)return {err:'Need '+v+' '+(g=='coin'?'coin':goods[g].name.toLowerCase()+' on '+I.name),k,short:true}
 return {k}
}
function upgrade(s,c,a){
 const o=s.b[a],u=nextGrade(o),I=s.isles[s.isle[a]]
 for(const [g,v] of Object.entries(u.cost))g=='coin'?pay(s,c,v,'build'):I.stock[g]-=v
 o.lv=(o.lv||1)+1;s.ver++
}

// --- roads by the drag -------------------------------------------------------------------------
// The road company c would lay from tile a to tile b: the cheapest way over its own open ground,
// using roads already there, going round buildings, through trees or over a river when that is much
// shorter. Returns {tiles: those to build, path, cost}, or {err}.
export function planRoad(s,c,a,b){
 const D=derive(s),k=s.isle[a]>=0?s.isle[a]:s.isle[b];if(!(k>=0)||s.isles[k]?.owner!==c)return {err:s.isles[k]?.owner?'Belongs to '+s.co[s.isles[k].owner].name:'Start on one of your islands'}
 const works=new Set(Object.values(D.fields).flat())
 // an end on a building means the building: any of its sides will do. Where that building already has
 // a road to a hall and the other end has none, it means that road (or the hall it leans on), for one
 // that only touches a market leads nowhere.
 const tied=i=>D.occ[i]>=0?D.conn.has(D.occ[i]):!!(s.roads[i]&&D.net[i])
 const reach=(i,other)=>{
 const o=D.occ[i];if(o<0)return [i]
 const f=footprint(o,s.b[o].n,s.b[o].rot);if(buildings[s.b[o].n].depot||!tied(i)||tied(other))return f
 const joined=[...new Set(f.flatMap(side))].filter(j=>D.net[j]);return joined.length?joined:f
 }
 const from=new Set(reach(a,b)),to=new Set(reach(b,a)),ends=new Set([...from,...to])
 const step=j=>{
 if(!s.seen[j]||s.isle[j]!==k)return 0
 if(s.roads[j])return .25
 if(D.occ[j]>=0)return ends.has(j)?.1:0
 return {'.':works.has(j)?2:1,T:3,'=':6}[s.t[j]]||0
 }
 if(![...to].some(step)||![...from].some(step))return {err:'No road can go there',path:[]}
 const [bx,by]=xy(b),[ax,ay]=xy(a),dist=new Map(),prev=new Map(),open=[]
 for(const j of from)if(step(j)){dist.set(j,0);open.push([0,j])}
 let last=-1
 while(open.length){
 let m=0;for(let q=1;q<open.length;q++)if(open[q][0]<open[m][0])m=q
 const [,i]=open.splice(m,1)[0];if(to.has(i)){last=i;break}
 const d=dist.get(i),[x,y]=xy(i)
 for(const j of side(i)){
 const w=step(j);if(!w)continue
 // of equal ways, the one along the drag, with few corners
 const [u,v]=xy(j),off=Math.abs((u-ax)*(by-ay)-(v-ay)*(bx-ax))*.0004,p=prev.get(i),bend=p!=null&&j-i!==i-p?.06:0
 const e=d+w+off+bend;if(e<(dist.get(j)??1e9)-1e-9){dist.set(j,e);prev.set(j,i);open.push([e+Math.abs(u-bx)*.25+Math.abs(v-by)*.25,j])}
 }
 }
 if(last<0)return {err:'No way through',path:[]}
 const path=[];for(let i=last;i!=null;i=prev.get(i))path.unshift(i)
 const tiles=path.filter(j=>!s.roads[j]&&D.occ[j]<0),cost={}
 for(const j of tiles)for(const [g,v] of Object.entries(costOf(s,'road',j)))cost[g]=(cost[g]||0)+v
 const I=s.isles[k],trees=tiles.filter(j=>s.t[j]=='T'&&s.young?.[j]==null).length,bridges=tiles.filter(j=>s.t[j]=='=').length
 const err=(cost.coin||0)>s.co[c].coin?'Need '+cost.coin+' coin':(cost.timber||0)>(I.stock.timber||0)+trees*2?'Need '+cost.timber+' timber for '+(bridges>1?'the bridges':'the bridge'):null
 return {path,tiles,cost,trees,bridges,k,joined:path.some(j=>D.net[j]||side(j).some(n=>D.net[n])),...(err?{err}:{})}
}
// the tiles of the box between two corners, for tools that work an area
export function box(a,b){const [x,y]=xy(a),[u,v]=xy(b),out=[];for(let q=Math.min(y,v);q<=Math.max(y,v);q++)for(let p=Math.min(x,u);p<=Math.max(x,u);p++)out.push(at(p,q));return out}
// what an area tool would do in the box: the tiles or buildings it acts on. clear fells trees,
// unroad lifts roads and bridges, plant sets saplings on open grass that no farm works, upgrade
// raises houses (and warehouses) one level, pave roads one grade
export function areaOf(s,c,op,a,b){
 const D=derive(s),ours=j=>s.isles[s.isle[j]]?.owner===c,tiles=box(a,b).filter(ours)
 if(op=='clear')return tiles.filter(j=>s.t[j]=='T'&&D.occ[j]<0)
 if(op=='unroad')return tiles.filter(j=>s.roads[j])
 // paving evens a street out: the poorest road in the box goes up a grade, the rest waits its turn
 if(op=='pave'){const l=tiles.filter(j=>s.roads[j]&&s.t[j]!='='),g=Math.min(...l.map(j=>gradeAt(s,j)));return ROADS[g+1]?.lvl<=s.co[c].level?l.filter(j=>gradeAt(s,j)==g):[]}
 if(op=='plant'){const works=new Set(Object.values(D.fields).flat());return tiles.filter(j=>s.t[j]=='.'&&D.occ[j]<0&&!s.roads[j]&&!works.has(j))}
 if(op=='upgrade')return [...new Set(tiles.map(j=>D.occ[j]).filter(o=>o>=0&&nextGrade(s.b[o])&&nextGrade(s.b[o]).lvl<=s.co[c].level))]
 return []
}

const add=(o,k,n)=>o[k]=(o[k]||0)+n
function pay(s,c,v,why){s.co[c].coin-=v;add(s.co[c].fin.cur,why,-v)}
function earn(s,c,v,why){s.co[c].coin+=v;add(s.co[c].fin.cur,why,v)}
const cargoUsed=p=>Object.values(p.cargo).filter(n=>n>0).length
export function cargoRoom(p,g){
 const have=p.cargo[g]||0
 if(!have&&cargoUsed(p)>=hullOf(p).slots)return 0
 return hullOf(p).cap-have
}
const room=(s,k,g)=>Math.max(0,derive(s).cap[k]-(s.isles[k].stock[g]||0))
const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi
// what a company's standing orders may spend: all but what it chose to keep back
export const purse=co=>Math.max(0,co.coin-(co.keep||0))
// what another company may load from (sell) or unload into (buy) island k
export function offer(s,k,g,dir){
 const I=s.isles[k],have=Math.floor(I.stock[g]||0)
 if(dir>0)return g in I.sell?Math.max(0,have-I.sell[g]):0
 return g in I.buy?Math.max(0,Math.min(Math.ceil(I.buy[g]-have),room(s,k,g))):0
}
// move goods between ship p and island k; foreign islands trade through their orders,
// selling at their owner's price and buying at the normal one
function transfer(s,p,k,g,n){
 const I=s.isles[k],mine=I.owner===p.owner,price=n>0?priceAt(s,k,g):goods[g].price,known=m=>{if(s.co[I.owner]?.folk)befriend(s,p.owner,m*price/4)}
 if(n>0){
 let m=Math.min(n,Math.floor(I.stock[g]||0),cargoRoom(p,g))
 if(!mine)m=Math.min(m,offer(s,k,g,1),Math.floor(Math.max(0,s.co[p.owner].coin)/price))
 if(m<=0)return 0
 I.stock[g]-=m;add(p.cargo,g,m)
 if(!mine){pay(s,p.owner,m*price,'imports');earn(s,I.owner,m*price,'sales');known(m)}
 return m
 }
 let m=Math.min(-n,p.cargo[g]||0,room(s,k,g))
 if(!mine)m=Math.min(m,offer(s,k,g,-1),Math.floor(purse(s.co[I.owner])/price))
 if(m<=0)return 0
 p.cargo[g]-=m;add(I.stock,g,m);if(!p.cargo[g])delete p.cargo[g]
 if(!mine){pay(s,I.owner,m*price,'imports');earn(s,p.owner,m*price,'sales');known(m)}
 return -m
}

// An outpost kit: what founds one, and enough over for its first buildings and mouths. short: what island k and
// the hold together lack to found at all.
export const KIT={timber:24,tools:4,food:10}
export const kitShort=(s,k,p)=>Object.entries(buildings.outpost.ship).filter(([g,v])=>(p.cargo[g]||0)+Math.floor(s.isles[k].stock[g]||0)<v).map(([g])=>g)
// the port of c's nearest to ship p that can fill one; one with too little timber for the first buildings counts as farther off
export function kitPort(s,c,p){
 const [x,y]=xy(p.at),far=k=>Math.min(...[...docks(s,k)].map(j=>{const [u,v]=xy(j);return Math.hypot(u-x,v-y)})),thin=k=>(p.cargo.timber||0)+(s.isles[k].stock.timber||0)<KIT.timber?20:0
 return islands(s,c).filter(k=>docks(s,k).size&&!kitShort(s,k,p).length).sort((a,b)=>far(a)+thin(a)-far(b)-thin(b))[0]??-1
}
function loadKit(s,p,k){
 const I=s.isles[k],dish=Object.keys(foods).sort((a,b)=>(I.stock[b]||0)-(I.stock[a]||0))[0],want=Object.entries(KIT).map(([g,n])=>[g=='food'?dish:g,n])
 // what else she carries goes ashore if it takes up the places
 for(const g of Object.keys(p.cargo))if(!want.some(([w])=>w==g)&&cargoUsed(p)+want.filter(([w])=>!p.cargo[w]).length>hullOf(p).slots)transfer(s,p,k,g,-p.cargo[g])
 for(const [g,n] of want)if(n>(p.cargo[g]||0))transfer(s,p,k,g,n-(p.cargo[g]||0))
}

// fell the trees on tile j: two timber, or nothing for saplings
const fell=(s,j)=>{const n=s.young?.[j]!=null?0:2;s.t[j]='.';if(s.young)delete s.young[j];return n}
// what company c can give the beacon at a of good g right now, and where it comes from:
// coin from the treasury, goods from the beacon island's store if c holds it, else c's ship moored there
// or c's cart standing on a road at the beacon's foot
export const foot=(s,a)=>new Set(footprint(a,s.b[a].n,s.b[a].rot).flatMap(side).filter(j=>s.roads[j]))
export function giveable(s,c,a,g){
 const o=s.b[a],k=s.isle[a],I=s.isles[k],left=Math.max(0,BEACON.goal[g]-(o.fund[g]||0))
 if(g=='coin')return {n:Math.min(left,Math.max(0,Math.floor(s.co[c].coin))),from:'your treasury'}
 // either twin of a good counts
 if(I.owner===c){const x=[...kin[g]].sort((a,b)=>(I.stock[b]||0)-(I.stock[a]||0))[0];return {n:Math.min(left,Math.floor(I.stock[x]||0)),from:I.name+'\'s store',good:x}}
 const by=s.ships.filter(p=>p.owner===c&&!p.path.length&&(docks(s,k).has(p.at)||p.cart&&foot(s,a).has(p.at))),x=kin[g].find(x=>by.some(p=>p.cargo[x]>=1)),p=x&&by.find(p=>p.cargo[x]>=1)
 return p?{n:Math.min(left,p.cargo[x]),from:(p.cart?'the cart ':'the ')+p.name+(p.cart?'':'\'s hold'),ship:p,good:x}:{n:0,from:null,why:'moor a ship carrying it at '+I.name+', or drive a cart to the beacon'}
}
// --- what a building looks like, settled once ------------------------------------------------------------
// The board draws from these and from nothing else, so what stands never changes its face because something
// was built beside it: v picks among the painted variants, trade is the calling its people took up (below), and
// look is a house from the workshop (its id on the shelf). set: a person chose that look for this very house, so
// nothing but a person changes it. They all outlast every upgrade.
const apart=(a,b)=>{const [x,y]=xy(a),[u,w]=xy(b);return Math.max(Math.abs(x-u),Math.abs(y-w))}
// everyone: also give players' workplaces a worker's home, as the board used to draw it before homes had a say
export function settleIn(s,everyone=false){
 const all=Object.keys(s.b).map(Number)
 for(const a of all){
  const o=s.b[a];if(o.v!=null)continue
  // 0 … 69: every family of variants (2, 5 or 7 of them) reads its own turn off it; not the neighbour's
  const next=all.filter(b=>s.b[b].v!=null&&s.b[b].n==o.n&&apart(a,b)<=3).map(b=>s.b[b].v),from=(a*37+11)%70
  let v=from;for(let k=0;k<70;k++){v=(from+k)%70;if(!next.some(q=>q%5==v%5||q%7==v%7))break}
  o.v=v
 }
 // who lives there: one person to a house, always the same, and no two alike on an island while there are looks enough
 const taken=new Map();for(const a of all)if(s.b[a].who!=null)(taken.get(s.isle[a])||taken.set(s.isle[a],new Set()).get(s.isle[a])).add(s.b[a].who)
 for(const a of all)if(s.b[a].n=='house'&&s.b[a].who==null){const t=taken.get(s.isle[a])||taken.set(s.isle[a],new Set()).get(s.isle[a]);let q=0;while(t.has(q))q++;s.b[a].who=q;t.add(q)}
 // the companies the game plays send the nearest home to each of their workplaces; a player decides that
 for(const a of all){
  const trade=trades[s.b[a].n];if(!trade||!everyone&&!s.co[owner(s,a)]?.ai||derive(s).crew.has(a))continue
  let h=-1,bd=5;for(const b of all)if(s.b[b].n=='house'&&!s.b[b].trade&&s.isle[b]==s.isle[a]){const d=apart(a,b);if(d<bd&&within(s,a,b)){bd=d;h=b}}
  if(h>=0){s.b[h].trade=trade;s.ver++}
 }
}
// The workshop's shelf dresses houses a person builds or gives a trade: about every second new house, never the
// same one twice within sight; a home with a trade whenever there is a house made for it. list: [{id, job}]
export function newLook(s,a,list){
 const o=s.b[a],co=s.co[owner(s,a)];if(o?.n!='house'||o.set||co?.ai||co?.folk)return
 const far=h=>!Object.keys(s.b).some(b=>+b!=a&&s.b[b].look==h.id&&apart(+b,a)<=5),any=q=>{const l=list.filter(h=>h.job==q),f=l.filter(far);return f.length?f:o.trade?l:[]}
 if(o.trade){const l=any(o.trade);if(l.length)o.look=l[(a+s.tick)%l.length].id;else if(o.look&&!list.some(h=>h.id==o.look&&h.job=='any'))delete o.look}
 else if(o.look){if(!list.some(h=>h.id==o.look&&h.job=='any'))delete o.look}
 else if(o.since===s.tick&&o.v%2==0){const l=any('any');if(l.length)o.look=l[(a+s.tick)%l.length].id}
}
export function act(s,c){
 const r=act_(s,c);if(c.kind=='build'&&c.name!='road')settleIn(s);return r
}
function act_(s,c){
 const err=m=>{throw Error(m)},who=c.who,co=s.co[who]
 if(c.kind=='join')return join(s,c.name,c.color,c.style,c.where,c.village===true)
 if(!co)err('Join a company first')
 const ship=()=>{const p=s.ships[c.ship];if(!p||p.owner!==who)err('Choose one of your ships');return p}
 const mineAt=i=>{
 const a=derive(s).occ[i]
 if(!(a>=0))err('Choose a building')
 if(owner(s,a)!==who)err('That belongs to '+(s.co[owner(s,a)]?.name||'nobody'))
 return a
 }
 switch(c.kind){
 case 'build':{
 const n=c.name,rot=int(c.rot,0,3)?c.rot:0
 if(!Object.hasOwn(buildings,n))err('Unknown building')
 const r=canBuild(s,who,n,c.i,rot)
 if(r.err)err(r.err)
 if(r.over!=null)return upgrade(s,who,r.over)
 if(buildings[n].ship&&s.isles[r.k].owner)r.k=divide(s,r.k,r.tiles)
 const d=buildings[n],I=s.isles[r.k]
 for(const [g,v] of Object.entries(costOf(s,n,c.i)))g=='coin'?pay(s,who,v,'build'):I.stock[g]-=v
 if(n=='road'){s.roads[c.i]=1;s.ver++;return}
 if(r.ship)for(const [g,v] of Object.entries(d.ship))r.ship.cargo[g]-=v
 const o={n:d.over||n,rot,since:s.tick,...(d.over?{lv:2}:{})}
 if(o.n=='house')Object.assign(o,{tier:0,pop:0,bad:0})
 if(d.make)o.p=0
 if(d.brand&&!s.brands?.[brandOf(s,r.k)]){(s.brands??={})[brandOf(s,r.k)]=I.crops.includes('cane')?'rum':I.crops.includes('apple')?'brandy':'mead';christen(s)}
 if(d.beacon)o.fund={}
 s.b[c.i]=o;s.ver++
 // the water under a pier belongs to the island while it stands, and ships steer around it
 for(const j of r.tiles)if(s.t[j]=='~'){s.isle[j]=r.k;for(const p of [...s.ships,s.merchant])if(p.path.includes(j))p.path=route(s,p.at,new Set([p.path.at(-1)]),p===s.merchant?false:true)||[]}
 if(d.ship){
 // the founding ship unloads what it carries into the new store
 for(const [g,v] of Object.entries(r.ship.cargo)){const n=Math.min(v,d.depot);add(I.stock,g,n);r.ship.cargo[g]-=n;if(!r.ship.cargo[g])delete r.ship.cargo[g]}
 I.owner=who
 // (the island people chart nothing for others: they are there to be found)
 if(!co.folk){for(let j=0;j<N;j++)if(s.isle[j]===r.k)for(const q of near(j,OFFING))s.seen[q]=true;surround(s,s.isle.flatMap((v,j)=>v===r.k?near(j,OFFING):[]));note(s,co.name+' claims '+I.name,who)}}
 if(d.beacon)note(s,co.name+' lays the Great Beacon foundation on '+I.name+' · every company can contribute')
 if(!co.folk)reveal(s,c.i,d.depot?8:3)
 return
 }
 case 'remove':{
 const i=c.i
 if(!int(i,0,N-1))err('Choose a tile')
 if(s.roads[i]){if(owner(s,i)!==who)err('Not your road');delete s.roads[i];s.ver++;return}
 if(derive(s).occ[i]<0&&s.t[i]=='T'){
 // clear one forest tile for its timber
 if(owner(s,i)!==who)err('Clear forest on your own islands')
 const n=fell(s,i);s.ver++;add(s.isles[s.isle[i]].stock,'timber',Math.min(n,room(s,s.isle[i],'timber')));return
 }
 const a=mineAt(i),o=s.b[a],d=buildings[o.n],k=s.isle[a]
 if(d.ship||d.beacon)err(d.name+' is permanent')
 for(const from of [d.cost,...(d.ups||[]).slice(0,(o.lv||1)-1).map(u=>u.cost)])for(const [g,v] of Object.entries(from))if(g!='coin')add(s.isles[k].stock,g,Math.floor(v/2))
 for(const j of footprint(a,o.n,o.rot))if(s.t[j]=='~')s.isle[j]=-1
 delete s.b[a];s.ver++
 const cap=derive(s).cap[k];for(const g in s.isles[k].stock)s.isles[k].stock[g]=Math.min(s.isles[k].stock[g],cap)
 note(s,nameOf(o)+' reclaimed',who);return
 }
 case 'road':{
 // a dragged road, all of it or none
 if(!int(c.a,0,N-1)||!int(c.b,0,N-1))err('Drag from tile to tile')
 const r=planRoad(s,who,c.a,c.b);if(r.err)err(r.err)
 if(!r.tiles.length)err('There is a road already')
 const I=s.isles[r.k]
 for(const j of r.tiles)if(s.t[j]=='T')add(I.stock,'timber',fell(s,j))
 for(const [g,v] of Object.entries(r.cost))g=='coin'?pay(s,who,v,'build'):I.stock[g]-=v
 I.stock.timber=Math.min(I.stock.timber||0,derive(s).cap[r.k])
 for(const j of r.tiles)s.roads[j]=1
 s.ver++;return {n:r.tiles.length}
 }
 case 'area':{
 if(!int(c.a,0,N-1)||!int(c.b,0,N-1)||!['clear','unroad','plant','upgrade','pave'].includes(c.op))err('Drag over an area')
 const todo=areaOf(s,who,c.op,c.a,c.b);let n=0,why=''
 if(!todo.length)err({clear:'No trees of yours there',unroad:'No roads of yours there',plant:'No open grass of yours there',upgrade:'Nothing of yours to upgrade there',pave:'No roads of yours to pave there yet'}[c.op])
 if(todo.length>900)err('Too large an area at once')
 for(const j of todo){
 if(c.op=='clear'){const k=s.isle[j],n=fell(s,j);add(s.isles[k].stock,'timber',Math.min(n,room(s,k,'timber')))}
 else if(c.op=='unroad')delete s.roads[j]
 else if(c.op=='pave'){const g=gradeAt(s,j)+1,{coin,stone}=ROADS[g].cost,I=s.isles[s.isle[j]];if(co.coin<coin){why='No coin left';break}if((I.stock.stone||0)<stone){why='No stone left on '+I.name;continue}pay(s,who,coin,'build');I.stock.stone-=stone;s.roads[j]=g}
 else if(c.op=='plant'){if(co.coin<PLANT.coin){why='No coin left';break}pay(s,who,PLANT.coin,'build');s.t[j]='T';(s.young??={})[j]=s.tick}
 else{const u=canUpgrade(s,who,j);if(u.err){why=u.err;continue}upgrade(s,who,j)}
 n++
 }
 s.ver++
 if(!n)err(why)
 return {n,why}
 }
 case 'upgrade':{
 const a=mineAt(c.i),u=canUpgrade(s,who,a);if(u.err)err(u.err)
 upgrade(s,who,a);return
 }
 // what one building wears: a design from the workshop's shelf, or null for the usual look (the server knows which
 // design fits which building). Anyone may, on any
 // company's island, as anyone may change the shelf; the island people build their own way.
 case 'dress':{
  if(c.world&&c.world!==s.id)err('That house stands in another world')
  const a=int(c.i,0,N-1)?derive(s).occ[c.i]:-1,o=s.b[a];if(!o)err('That building is no longer there')
  const of=s.co[owner(s,a)];if(of?.folk)err('The island people build their own way')
  if(c.look==null){delete o.look;delete o.set}else if(typeof c.look!='string'||!/^h[a-z0-9]{4,24}$/.test(c.look))err('That design is not on the shelf');else{o.look=c.look;o.set=1}
  if(owner(s,a)!==who)note(s,co.name+' gives a '+(o.n=='house'?'house':buildings[o.n].name.toLowerCase())+' on '+s.isles[s.isle[a]].name+' a new look')
  return
 }
 // the calling of a home: up to three homes with the right one work for each workplace in reach (quality)
 case 'trade':{
  const a=mineAt(c.i),o=s.b[a];if(o.n!='house')err('Only the people of a house can take up a trade')
  if(c.trade==null)delete o.trade;else if(!Object.hasOwn(callings,c.trade))err('Choose a trade');else o.trade=c.trade
  s.ver++;return
 }
 case 'style':{if(!Object.hasOwn(cultures,c.style))err('Choose a building style');co.style=c.style;return}
 case 'welcome':{
 if(!int(c.isle,0,s.isles.length-1)||s.isles[c.isle].owner!==who)err('Choose one of your islands')
 if(s.isles[c.isle].four)err('A corner of '+s.isles[c.isle].four+' is one company’s alone')
 s.isles[c.isle].open=!!c.on;note(s,co.name+(c.on?' welcomes neighbours on ':' keeps to itself on ')+s.isles[c.isle].name);return
 }
 case 'gift':{
 // goods from a ship moored at the island people's port, given, not sold: worth four times as much to them
 const p=ship(),g=c.good,k=dockedAt(s,p.at),f=k>=0&&s.co[s.isles[k].owner]
 if(!f?.folk)err('Moor at the island people\'s port first')
 if(!Object.hasOwn(goods,g)||!int(c.n,1,999))err('Choose a gift')
 const n=Math.min(c.n,p.cargo[g]||0,room(s,k,g));if(n<=0)err(p.cargo[g]?'Their store is full of it':'None aboard')
 p.cargo[g]-=n;if(!p.cargo[g])delete p.cargo[g]
 add(s.isles[k].stock,g,n);befriend(s,who,n*goods[g].price);note(s,f.name+' thank you for '+n+' '+goods[g].name.toLowerCase(),who);return
 }
 // coin from one player's company to another's
 case 'present':{
 const to=Object.hasOwn(s.co,c.to)&&s.co[c.to];if(!to||to.ai||c.to===who)err('Choose another player')
 if(!int(c.n,1,1e6))err('Choose an amount');if(co.coin<c.n)err('You have '+Math.max(0,Math.floor(co.coin))+' coin')
 pay(s,who,c.n,'gifts');pay(s,c.to,-c.n,'gifts')
 note(s,'You gave '+to.name+' '+c.n+' coin',who);note(s,co.name+' gave you '+c.n+' coin',c.to);return
 }
 case 'pause':{
 const a=mineAt(c.i)
 if(!buildings[s.b[a].n].make)err('Choose a production building')
 s.b[a].off=!s.b[a].off;return
 }
 // an outpost kit: loaded where she lies, or fetched from the nearest port that has one and brought to c.i
 case 'kit':{
 const p=ship(),here=p.path.length?-1:dockedAt(s,p.at);if(p.cart)err('A cart cannot carry an outpost over the sea')
 const lack=k=>s.isles[k].name+' lacks '+kitShort(s,k,p).map(g=>buildings.outpost.ship[g]+' '+goods[g].name.toLowerCase()).join(' and ')
 if(c.i==null){if(here<0||s.isles[here].owner!==who)err('Moor at one of your ports first');if(kitShort(s,here,p).length)err(lack(here));loadKit(s,p,here);return}
 if(!int(c.i,0,N-1)||!s.seen[c.i])err('Choose a charted coast')
 const k=kitPort(s,who,p),any=islands(s,who).filter(k=>docks(s,k).size)
 if(k<0)err(any.length?'No outpost kit to be had: '+any.map(lack).slice(0,2).join(', '):'You have no port to fetch it from')
 act(s,{kind:'sail',who,ship:c.ship,i:[...docks(s,k)][0]});p.errand={k,to:c.i};p.st='Fetching an outpost kit from '+s.isles[k].name
 return k
 }
 // hold an island's people at the kind they are, and let one house up all the same
 case 'hold':{if(!int(c.isle,0,s.isles.length-1)||s.isles[c.isle].owner!==who)err('Choose one of your islands');const I=s.isles[c.isle];if(c.on)I.held=true;else{delete I.held;for(const [a,o] of Object.entries(s.b))if(s.isle[a]==c.isle)delete o.rise}return}
 case 'rise':{const o=s.b[mineAt(c.i)];if(o.n!='house'||!tiers[o.tier+1])err('Choose a house whose people can rise');if(c.on)o.rise=true;else delete o.rise;return}
 // coin the standing trade orders may not touch
 case 'purse':{if(!int(c.n,0,1e6))err('Choose an amount');if(c.n)co.keep=c.n;else delete co.keep;return}
 case 'sail':{
 const p=ship();delete p.errand
 if(!int(c.i,0,N-1))err('Choose a place to '+(p.cart?'go':'sail')+' to')
 if(p.cart){
 // onto a road, or to the door of that island's store
 const k=s.seen[c.i]?s.isle[c.i]:-1,lamp=s.seen[c.i]&&s.b[derive(s).occ[c.i]]?.n=='beacon'?derive(s).occ[c.i]:-1;footing(s,p)
 if(k<0)err('A cart keeps to the roads')
 if(lamp>=0&&!foot(s,lamp).size)err('No road touches the Great Beacon yet')
 const path=s.roads[c.i]?trail(s,p.at,new Set([c.i])):lamp>=0?trail(s,p.at,unclaimed(s,foot(s,lamp),p)):drive(s,p,k)
 if(!path)err('No road leads there yet')
 p.path=path;p.route.on=false;p.st=!path.length?'Standing by':s.roads[c.i]?'On the road':'Bound for '+(lamp>=0?'the Great Beacon':s.isles[k].name);return
 }

 // uncharted: explore toward it. Charted water beside the land, or held by another ship:
 // anchor at the nearest free water a tile out. Charted land: moor at its island's port, or
 // off that stretch of coast when the island has none.
 const taken=claims(s,p),k=s.isle[c.i]
 let to
 if(!s.seen[c.i])to=new Set([c.i])
 else if(s.t[c.i]=='~'){
 // in a port's water, the nearest free berth of that port, so the ship is still moored
 const dk=dockedAt(s,c.i),d=j=>{const [x,y]=xy(j),[u,v]=xy(c.i);return Math.hypot(x-u,y-v)}
 to=new Set([dk>=0&&(coastal(s,c.i)||taken.has(c.i))?[...berths(s,dk,p)].sort((a,b)=>d(a)-d(b)||a-b)[0]:anchorage(s,c.i,taken)])
 }
 else if(k>=0&&docks(s,k).size)to=berths(s,k,p)
 else{to=unclaimed(s,offshore(s,new Set(near(c.i,3).filter(j=>s.seen[j]&&s.t[j]=='~'))),p);if(!to.size)err('No water near there')}
 const path=s.seen[c.i]?passage(s,p,to):route(s,p.at,to,'explore')
 if(!s.seen[c.i])delete p.across
 if(!path)err('No sea route')
 p.path=path;p.route.on=false;p.goal=s.seen[c.i]?null:c.i
 p.st=!path.length?'At anchor':p.goal!=null?'Exploring':k>=0&&s.seen[c.i]&&s.t[c.i]!='~'&&docks(s,k).size?'Bound for '+s.isles[k].name:'Sailing';return
 }
 case 'anchor':{
 // stop where she is; on a tile another ship rests on, move to the nearest free water
 const p=ship()
 p.route.on=false;p.goal=null;delete p.across;delete p.errand
 if(p.cart){p.path=[];p.st='Standing by';return}
 const taken=claims(s,p),to=taken.has(p.at)?anchorage(s,p.at,taken):p.at
 p.path=to===p.at?[]:route(s,p.at,new Set([to]),true)||[]
 p.st=p.path.length?'Sailing':'At anchor';return
 }
 case 'cargo':{
 const p=ship(),g=c.good,k=dockedAt(s,p.at)
 if(!Object.hasOwn(goods,g))err('Unknown goods')
 if(k<0||p.path.length)err(p.cart?'Stop at the door of a hall, outpost or warehouse':'Moor beside a hall, outpost or coastal warehouse')
 if(!int(c.n,-999,999)||!c.n)err('Choose an amount')
 if(!transfer(s,p,k,g,c.n)){
 const I=s.isles[k],G=goods[g].name.toLowerCase()
 if(I.owner!==who&&c.n>0&&offer(s,k,g,1)&&cargoRoom(p,g)&&s.co[who].coin<priceAt(s,k,g))err('Not enough coin: '+G+' cost '+priceAt(s,k,g)+' each')
 if(I.owner!==who&&c.n>0&&!cargoRoom(p,g))err('No room in the hold for more '+G)
 if(I.owner!==who)err(c.n>0?I.name+' is not selling '+G:I.name+' is not buying '+G)
 err(c.n>0?(cargoRoom(p,g)?'No '+G+' in store':'Cargo hold full'):(p.cargo[g]?'Warehouse full':'None aboard'))
 }
 return
 }
 case 'route':{
 const p=ship(),stops=c.stops
 if(!Array.isArray(stops)||stops.length>Math.max(hullOf(p).stops,c.on?0:p.route.stops.length))err('A '+hullOf(p).name.toLowerCase()+'’s route has '+hullOf(p).stops+(p.cart?' stops':' harbors')+' at most')
 const pick=o=>Object.fromEntries(Object.entries(o||{}).filter(([g,v])=>Object.hasOwn(goods,g)&&int(v,1,999)))
 const clean=stops.map(st=>{
 if(!int(st?.isle,0,s.isles.length-1)||!s.isles[st.isle].owner)err('Stops must be settled islands')
 if(st.all!='take'&&st.all!='give')return {isle:st.isle,load:pick(st.load),unload:pick(st.unload)}
 if(s.isles[st.isle].owner!==who)err('Bringing everything home is for your own islands')
 return {isle:st.isle,load:{},unload:{},all:st.all}
 })
 p.route={stops:clean,on:!!c.on&&clean.length>0,k:0};delete p.errand
 if(p.route.on){p.path=[];delete p.across;p.st='On route'}else p.st=p.cart?p.path.length?'On the road':'Standing by':p.path.length?'Sailing':'At anchor'
 return
 }
 case 'orders':{
 if(!int(c.isle,0,s.isles.length-1)||s.isles[c.isle].owner!==who)err('Choose one of your islands')
 const I=s.isles[c.isle],pick=o=>Object.fromEntries(Object.entries(o||{}).filter(([g,v])=>Object.hasOwn(goods,g)&&int(v,0,999)))
 I.sell=pick(c.sell);I.buy=pick(c.buy)
 if(c.tag)I.tag=Object.fromEntries(Object.entries(c.tag).filter(([g,v])=>Object.hasOwn(goods,g)&&(v=='cheap'||v=='dear')))
 return
 }
 case 'sell':{
 const p=ship(),no=unsaleable(s,who,p),v=hullOf(p).sale;if(no)err(no)
 earn(s,who,v,'sales');note(s,'The '+p.name+' is sold for '+v+' coin',who);delete p.errand;delete p.goal;delete p.run
 Object.assign(p,{owner:null,sold:true,hidden:true,cargo:{},path:[],route:{stops:[],on:false,k:0},wait:0,st:'Sold'});return
 }
 case 'launch':{
 const a=mineAt(c.i)
 const n=s.b[a].n,carts=n=='cartwright',{cost,max}=carts?CART:SHIP
 if(n!='shipyard'&&!carts)err('Choose a shipyard or a cartwright')
 if(!derive(s).conn.has(a))err('Link the '+n+' by road')
 if(s.ships.filter(p=>p.owner===who&&!p.cart===!carts).length>=max)err('You have '+max+' '+(carts?'carts':'ships')+' already, and that is the limit')
 const k=s.isle[a],I=s.isles[k]
 for(const [g,v] of Object.entries(cost))if((g=='coin'?co.coin:kin[g].reduce((t,x)=>t+Math.floor(I.stock[x]||0),0))<v)err('Need '+v+' '+(g=='coin'?'coin':needName(g)))
 if(carts){
 const door=footprint(a,n,s.b[a].rot).flatMap(side).find(j=>s.roads[j]&&derive(s).net[j]);if(door==null)err('No road at the cartwright’s door')
 for(const [g,v] of Object.entries(cost))g=='coin'?pay(s,who,v,'build'):takeWhole(I,g,v)
 roll(s,who,door);note(s,'The cart '+s.ships.at(-1).name+' is ready for the road',who);return
 }
 // launched into free water near the yard, a tile off the coast where there is room
 const taken=claims(s),free=footprint(a,'shipyard',s.b[a].rot).flatMap(j=>near(j,2)).filter(j=>s.t[j]=='~'&&!taken.has(j))
 const water=free.find(j=>!coastal(s,j))??free[0]
 if(water==null)err('No free water beside the yard')
 for(const [g,v] of Object.entries(cost))g=='coin'?pay(s,who,v,'build'):takeWhole(I,g,v)
 launch(s,who,water,{})
 note(s,'The '+s.ships.at(-1).name+' is launched',who);return
 }
 case 'give':{
 // contribute coin or goods to the Great Beacon
 const a=derive(s).occ[c.i]
 if(!(a>=0)||s.b[a].n!='beacon')err('Choose the Great Beacon')
 const o=s.b[a],g=c.good,k=s.isle[a]
 if(co.ai)err('The beacon is for the players to light')
 if(!Object.hasOwn(BEACON.goal,g))err('The beacon needs coin, stone, tools and finery')
 if(BEACON.goal[g]<=(o.fund[g]||0))err('That part is complete')
 // c.n is the amount offered; without one, everything that can be given now
 const src=giveable(s,who,a,g),n=Math.min(src.n,int(c.n,1,99999)?c.n:src.n)
 if(n<=0)err(src.from?'Nothing to give from '+src.from:'To give '+goods[g].name.toLowerCase()+', '+src.why)
 if(g=='coin')pay(s,who,n,'beacon')
 else if(src.ship){src.ship.cargo[src.good]-=n;if(!src.ship.cargo[src.good])delete src.ship.cargo[src.good]}
 else s.isles[k].stock[src.good]-=n
 add(o.fund,g,n);o.by??={};o.by[who]??={};add(o.by[who],g,n)
 note(s,co.name+' gives '+n+' '+(goods[src.good]?.name.toLowerCase()??g)+' to the Great Beacon')
 if(Object.entries(BEACON.goal).every(([g,v])=>(o.fund[g]||0)>=v)){o.lit=true;s.won=true;note(s,'Victory for everyone · the Great Beacon is lit!');note(s,'Time to play · any company can build a Game hall now')}
 return
 }
 }
 err('Unknown command')
}

// shortest sea route to the nearest target tile; fog limits company ships but not the trader.
// With fog 'explore', uncharted tiles count as open water: the plan uses only what the chart shows,
// so it gives nothing away, and the ship re-plans as its lookout charts the way ahead.
// Eight directions (diagonals cost 1.41 and may not cut a land corner) and a heavy toll on
// coastal water (land on any side, diagonals too), so ships keep a tile off the land and only
// pass close where a channel leaves no other way.
const STEPS=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.41],[1,-1,1.41],[-1,1,1.41],[-1,-1,1.41]]
export function route(s,from,targets,fog){
 if(targets.has(from))return []
 const explore=fog=='explore',known=j=>!fog||s.seen[j],occ=derive(s).occ
 const sea=j=>j>=0&&occ[j]<0&&(known(j)?s.t[j]=='~':explore)
 const shore=j=>coastal(s,j,known)
 // A ship at rest is sailed around where that is not much longer, and a berth with a tile of water between her and
 // the next is worth a little way too. She never bars the way.
 const rest=new Map();for(const p of [...s.ships,s.merchant])if(p&&!p.sold&&!p.cart&&p.at!==from){
  if(p.path?.length)continue
 const at_=p.at,add_=(j,v)=>rest.set(j,Math.max(rest.get(j)||0,v))
  for(const j of near(at_,2))if(Math.abs(j%W-at_%W)<2&&Math.abs(Math.floor(j/W)-Math.floor(at_/W))<2)add_(j,1.5);add_(at_,6)
 }
 const dist=new Float64Array(N).fill(Infinity),prev=new Int32Array(N).fill(-1),heap=[]
 const push=(d,k)=>{heap.push([d,k]);let i=heap.length-1;while(i){const u=(i-1)>>1;if(heap[u][0]<=d)break;[heap[u],heap[i]]=[heap[i],heap[u]];i=u}}
 const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m==i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m}}return top}
 dist[from]=0;push(0,from)
 while(heap.length){
 const [d,k]=pop()
 if(d>dist[k])continue
 if(targets.has(k)){const path=[];for(let x=k;x!==from;x=prev[x])path.unshift(x);return path}
 const [x,y]=xy(k)
 for(const [dx,dy,c] of STEPS){
 const j=at(x+dx,y+dy)
 if(!sea(j)||dx&&dy&&!(sea(at(x+dx,y))&&sea(at(x,y+dy))))continue
 const nd=d+c+(targets.has(j)?0:shore(j)?2.5:0)+(known(j)?0:.1)+(rest.get(j)||0)
 if(nd<dist[j]){dist[j]=nd;prev[j]=k;push(nd,j)}
 }
 }
 return null
}
// The way by road for a cart, or null: along roads and bridges, and in at one door of a store and out at another.
const drivable=(s,j)=>!!s.roads[j]||!!buildings[s.b[derive(s).occ[j]]?.n]?.depot
// where a cart on the road is by now, in tiles: some of the way to the next one
export function driven(p){const [x,y]=xy(p.at);if(!p.path?.length||!p.run)return [x,y];const [u,v]=xy(p.path[0]);return [x+(u-x)*p.run,y+(v-y)*p.run]}
const pace=(s,j)=>ROADS[gradeAt(s,j)||1].pace // through a store's yard it goes at a walk
export function trail(s,from,to){
 if(to.has(from))return []
 const dist=new Map([[from,0]]),prev=new Map(),open=new Set([from])
 while(open.size){
 let i=-1,d=1e9;for(const j of open)if(dist.get(j)<d){d=dist.get(j);i=j}
 open.delete(i)
 if(to.has(i)){const path=[];for(let x=i;x!==from;x=prev.get(x))path.unshift(x);return path}
 for(const j of side(i))if(drivable(s,j)){const e=d+1/pace(s,j);if(e<(dist.get(j)??1e9)){dist.set(j,e);prev.set(j,i);open.add(j)}}
 }
 return null
}
// to a free place at the door of island k
const drive=(s,p,k)=>trail(s,p.at,unclaimed(s,doors(s,k),p))
// a cart whose road was taken up under it goes to its company's nearest
function footing(s,p){
 if(drivable(s,p.at))return
 const [x,y]=xy(p.at),d=j=>{const [u,v]=xy(j);return Math.hypot(u-x,v-y)}
 const best=Object.keys(s.roads).map(Number).filter(j=>owner(s,j)===p.owner).sort((a,b)=>d(a)-d(b)||a-b)[0];if(best!=null)p.at=best
}
// The way for ship p to a charted place. She keeps to charted water unless the straight way through the
// haze is a good deal shorter (SHORTCUT, and at least a few tiles), or the only one there is. Then
// p.across holds where she is bound, and she plans again whenever land comes up ahead (sailShips).
export const SHORTCUT=1.25
function passage(s,p,to){
 delete p.across
 const bold=route(s,p.at,to,'explore');if(!bold||bold.every(j=>s.seen[j]))return bold
 const safe=route(s,p.at,to,true),long=path=>path.reduce((t,j,k)=>{const [x,y]=xy(k?path[k-1]:p.at),[u,v]=xy(j);return t+Math.hypot(u-x,v-y)},0)
 if(safe&&!(long(safe)>=long(bold)*SHORTCUT&&long(safe)-long(bold)>=4))return safe
 p.across=[...to];return bold
}

// expected per-minute flows on island k from running buildings and residents: made and used
// separately (a good can be made and used up at once, leaving the store empty)
export function flows(s,k){
 const D=derive(s),made={},used={},eaten={},I=s.isles[k]
 for(const [a,o] of Object.entries(s.b)){
 if(s.isle[a]!=k)continue
 const d=buildings[o.n]
 if(d.make&&!o.off&&D.conn.has(+a)){
 const e=efficiency(s,+a)*60/d.make.dur
 for(const [g,v] of Object.entries(yields(s,a)))add(made,g,v*e)
 for(const [g,v] of Object.entries(d.make.in||{}))add(goods[g]?used:eaten,g,v*e)
 }
 if(o.n=='house')for(const [g,v] of Object.entries(tiers[o.tier].needs))add(eaten,g,v*o.pop)
 if(o.n=='house')for(const [g,v] of Object.entries({...treats(s,k),...tiers[o.tier].likes}))add(eaten,g,v*o.pop)
 }
 // residents take a good and its twin in proportion to the store (or, with none, to what is made)
 for(const [g,v] of Object.entries(eaten)){
 if(g=='food'){
 // the larder by its rations: what is there, or with an empty one what is made
 let lot=kin.food.filter(x=>!raw[x]);const all=l=>l.reduce((t,x)=>t+by(x),0)
 let by=x=>(I.stock[x]||0)*foods[x];if(all(lot)<1)by=x=>(made[x]||0)*foods[x]
 if(!all(lot)){lot=Object.keys(raw);by=x=>(I.stock[x]||0)*foods[x]}
 if(!all(lot))add(used,'fish',v);else for(const x of lot)if(by(x))add(used,x,v*by(x)/all(lot)/foods[x])
 continue
 }
 if(g=='sweet'&&((I.stock.apple||0)*sweets.apple>=1||(made.apple||0)*sweets.apple>=v)){add(used,'apple',v/sweets.apple);continue}
 const by=holds(I,g)>=1?x=>(I.stock[x]||0)*weigh(g,x):x=>(made[x]||0)*weigh(g,x),all=kin[g].reduce((t,x)=>t+by(x),0)
 if(all>0){for(const x of kin[g])if(by(x))add(used,x,v*by(x)/all/weigh(g,x))}
 else if(g!='spirit')add(used,goods[g]?g:kin[g][0],v) // (nobody misses a spirit there is none of)
 }
 return {made,used}
}
// net per-minute flow on island k
export function rates(s,k){
 const {made,used}=flows(s,k),flow={...made}
 for(const [g,v] of Object.entries(used))add(flow,g,-v)
 return flow
}
// Upgrades paused (an island's `held`): full houses stay the kind they are, and nothing is spent on their rise. A
// house picked by hand (`rise`) goes up one step all the same, when it can, and then is held like the rest.
export const heldBack=(s,a)=>!!s.isles[s.isle[a]].held&&!s.b[a].rise
// the goods island k has a use for: made into something or used up here, or what its people need to rise
export function uses(s,k){
 const out=new Set(Object.entries(flows(s,k).used).filter(([,v])=>v>.01).map(([g])=>g)),L=s.co[s.isles[k].owner]?.level||0
 for(const [a,o] of Object.entries(s.b))if(o.n=='house'&&s.isle[a]==k){const U=tiers[o.tier+1];if(U&&L>=U.gate&&!heldBack(s,a))for(const g in U.needs)if(g!='food'&&!kin[g].some(x=>out.has(x)))out.add(g)}
 return out
}
// what its owner's running routes bring to island k, and what they take away
function routed(s,k,use=uses(s,k)){
 const in_=new Set(),out=new Set(),c=s.isles[k].owner
 for(const p of s.ships)if(p.owner===c&&p.route.on)for(const st of p.route.stops)if(st.isle==k){
 for(const g in st.unload)in_.add(g);for(const g in st.load)out.add(g)
 if(st.all=='take')for(const g of wares(s))if(!use.has(g)&&!SUPPLIES.includes(g))out.add(g)
 if(st.all=='give')for(const q of p.route.stops)if(q.all=='take')for(const g in flows(s,q.isle).made)if(!uses(s,q.isle).has(g))in_.add(g)
 }
 return {in:in_,out}
}
// Why a standing order to buy is money for nothing at island k: good -> the reason. The trader fills an order
// up at double price on every call, so one for a good that nobody uses, or that a ship carries off again, never ends.
export function needless(s,k){
 const flow=rates(s,k),use=uses(s,k),{out:gone}=routed(s,k,use),dish=g=>foods[g]&&!raw[g],fed=kin.food.filter(dish).reduce((n,g)=>n+(flow[g]||0)*foods[g],0)>=-.05,why={}
 for(const g of wares(s)){
 const w=goods[g].brand?'The trader has no spirits':gone.has(g)?'Your own ship carries it away from here':(flow[g]||0)>.05?'More is made here than used':SUPPLIES.includes(g)?null:!use.has(g)?'Nobody here uses it':dish(g)&&fed?'There is food enough without':null
 if(w)why[g]=w
 }
 return why
}
// suggested trade orders for island k from its stock, storage and flows, minding the owner's routes:
// buy what it runs short of, sell steady surplus and idle stock, keep building materials in reserve.
// Goods a route brings in are not bought; goods a route takes away are not sold.
export function suggestOrders(s,k){
 const I=s.isles[k],cap=derive(s).cap[k]||0,flow=rates(s,k),{used:uses}=flows(s,k),sell={},buy={},notes=[]
 const {in:routedIn,out:routedOut}=routed(s,k)
 const r=v=>Math.max(0,Math.min(cap,Math.round(v))),G=g=>goods[g].name.toLowerCase(),f1=v=>Math.abs(v).toFixed(1)
 const keep=new Set(beaconOpen(s)?Object.keys(BEACON.goal).flatMap(g=>kin[g]||g):[]),used=new Set()
 // goods something on the island makes or uses (balanced ones get no order; the rest are idle)
 for(const [a,o] of Object.entries(s.b))if(s.isle[a]==k){
 const d=buildings[o.n]
 if(d.make)for(const g of [...Object.keys(yields(s,a)),...Object.keys(d.make.in||{}).flatMap(g=>goods[g]?g:kin[g])])used.add(g)
 if(o.n=='house')for(const g of Object.keys(tiers[o.tier].needs))for(const x of kin[g])used.add(x)
 }
 // any food feeds the people: while the dishes together keep up, none of them needs buying
 const dish=g=>foods[g]&&!raw[g],fed=kin.food.filter(dish).reduce((n,g)=>n+(flow[g]||0)*foods[g],0)>=-.05
 if(fed&&kin.food.some(g=>dish(g)&&(flow[g]||0)<-.05))notes.push('No food to buy: your kitchens and boats together keep up')
 for(const g of wares(s)){
 const f=flow[g]||0,n=Math.floor(I.stock[g]||0),use=uses[g]||0
 if(fed&&dish(g)&&f<=.05&&uses[g])continue
 if(['timber','stone','tools'].includes(g)){
 if(f<=.05&&!routedIn.has(g))buy[g]=r(cap*.3)
 if(f>.05&&!routedOut.has(g)&&!keep.has(g))sell[g]=r(cap*.7)
 }else if(f<-.05||use>.05&&n<use){
 if(goods[g].brand)continue // a luxury
 // short on paper, or made and used up as fast as it comes so the store stays empty
 if(!routedIn.has(g)){buy[g]=r(Math.max(10,-f*8,use*4));notes.push('Buy '+G(g)+' up to '+buy[g]+': '+(f<-.05?'using '+f1(f)+'/min more than made':'every one made is used ('+f1(use)+'/min), store '+n))}
 }else if(f>.05){
 if(!routedOut.has(g)&&!keep.has(g)){sell[g]=r(Math.max(cap*(foods[g]?.5:.25),f*1.5));notes.push('Sell '+G(g)+' above '+sell[g]+': making '+f1(f)+'/min')}
 }else if(n>0&&!used.has(g)&&!routedIn.has(g)&&!routedOut.has(g)&&!keep.has(g)){sell[g]=r(cap*.2);notes.push('Sell idle '+G(g)+' above '+sell[g])}
 }
 notes.push('Timber, stone and tools: buy up to 30 % of storage when not made here, sell above 70 % when made here')
 if(routedIn.size||routedOut.size)notes.push('Left to your routes: '+[...new Set([...routedIn,...routedOut])].map(G).join(', '))
 if(keep.size)notes.push('Beacon goods are kept, not sold')
 return {sell,buy,notes}
}
// A first-pass trade route for company c: two ports, goods each can spare carried to where the
// other runs short, scored by value per day of sailing. Own islands offer what they make beyond
// their own use and idle stock; they want what they use faster than they make it, and building
// materials when low. Foreign ports offer and want what their trade orders say. Never ideal:
// the player adjusts it before running it. A cart gets the ones a road leads to.
const SUPPLIES=['timber','stone','tools'],IDEAS=5
export function suggestRoutes(s,c,p){
 const cap_=hullOf(p).cap,at_=k=>berthsOf(s,p,k)
 const ports=s.isles.map((I,k)=>k).filter(k=>s.isles[k].owner&&at_(k).size&&(s.isles[k].owner===c||Object.keys(s.isles[k].sell).length+Object.keys(s.isles[k].buy).length))
 const own=ports.filter(k=>s.isles[k].owner===c)
 if(!own.length)return {err:p?.cart?'None of your stores has a road at its door':'Settle an island with a port first'}
 const spare={},short={}
 for(const k of ports){
 const I=s.isles[k],sp=spare[k]={},sh=short[k]={}
 if(I.owner!==c){for(const g in I.sell){const n=offer(s,k,g,1);if(n>0)sp[g]=n}for(const g in I.buy){const n=offer(s,k,g,-1);if(n>0)sh[g]=n}continue}
 const cap=derive(s).cap[k]||0,{made,used}=flows(s,k)
 for(const g of wares(s)){
 const n=Math.floor(I.stock[g]||0),m=made[g]||0,u=used[g]||0,net=m-u
 const keep=u>0?Math.max(5,u*4):['timber','stone','tools'].includes(g)?Math.round(cap*.3):0
 if(n>keep&&(net>=0||!u))sp[g]=Math.min(n-keep+Math.max(0,net)*3,cap)
 if(u>0&&net<0||u>0&&n<u*4)sh[g]=Math.max(0,Math.round(Math.max(u*8,-net*10)-n))
 else if(['timber','stone','tools'].includes(g)&&m<=0&&n<cap*.3)sh[g]=Math.round(cap*.3-n)
 if(!sh[g])delete sh[g]
 }
 // looking ahead: what the workshops here will make once they run, and what the residents need to
 // rise a tier, even before there is any
 const D=derive(s)
 for(const [a,o] of Object.entries(s.b)){
 if(s.isle[a]!=k)continue
 const d=buildings[o.n]
 if(d.make?.in&&D.conn.has(+a)&&!o.off)for(const [g,n] of Object.entries(yields(s,a)))if(!used[g]&&!sh[g])sp[g]=Math.min(cap,Math.max(sp[g]||0,Math.floor(I.stock[g]||0)+Math.round(n*60/d.make.dur*3)))
 // merchants would like to try every brand there is
 if(d.house&&tiers[o.tier].likes)for(const g of Object.keys(s.brands||{}))if(!((I.stock[g]||0)>=5)&&!made[g])sh[g]=10
 const U=d.house&&tiers[o.tier+1];if(!U||s.co[c].level<U.gate||heldBack(s,a))continue
 for(const [g,v] of Object.entries(U.needs))if(g!='food'&&!(holds(I,g)>=10)&&!kin[g].some(x=>made[x]))sh[g]=Math.min(cap_,(sh[g]||0)+Math.ceil(U.cap*v*4))
 }
 }
 // goods worth carrying from a to b, best first
 // (a twin will do: spare woollens answer a want of cloth)
 const wants=(b,g)=>short[b][g]||s.isles[b].owner===c&&short[b][goods[g].as]||0
 const carry=(a,b)=>Object.keys(spare[a]).filter(g=>wants(b,g)>0).map(g=>{const n=Math.min(spare[a][g],wants(b,g),cap_);return {g,n,v:n*goods[g].price}}).filter(x=>x.n>=3).sort((x,y)=>y.v-x.v)
 // what another ship of theirs already carries that way counts for little
 const done=new Set();for(const q of s.ships)if(q.owner===c&&q.name!==p?.name&&q.route.on)for(const x of q.route.stops)for(const y of q.route.stops)if(x.isle!=y.isle)for(const g in x.load)if(y.unload[g])done.add(x.isle+'>'+y.isle+g)
 const worth_=(a,b)=>carry(a,b).map(x=>{const seen=done.has(a+'>'+b+x.g);return {...x,to:b,from:a,seen,v:x.v*(seen?.2:1)}}).sort((x,y)=>y.v-x.v)
 const line=(a,b)=>{const [x,y]=xy([...at_(a)][0]),[u,v]=xy([...at_(b)][0]);return Math.hypot(u-x,v-y)}
 // For each pair of ports one idea with the wares (building supplies only fill a way that would be sailed
 // empty), and one with nothing but supplies: every island is short of timber and stone some time, and in
 // one list they would crowd out what the trip is for.
 const slots=hullOf(p).slots,plans=[],value=l=>l.reduce((t,x)=>t+x.v*(SUPPLIES.includes(x.g)?.3:1),0)
 for(const a of ports)for(const b of ports){
 if(a>=b||s.isles[a].owner!==c&&s.isles[b].owner!==c)continue
 const all=[...worth_(a,b),...worth_(b,a)].sort((x,y)=>y.v-x.v),heavy=all.filter(x=>SUPPLIES.includes(x.g)),wares_=all.filter(x=>!SUPPLIES.includes(x.g)).slice(0,slots)
 const mixed=[...wares_,...heavy.filter(x=>!wares_.some(y=>y.to==x.to))].slice(0,slots)
 for(const l of wares_.length?[mixed,heavy.slice(0,slots)]:[heavy.slice(0,slots)])if(l.length)plans.push({a,b,all:l,supplies:l.every(x=>SUPPLIES.includes(x.g))})
 }
 // the way is only worked out for the likely ones, best by the straight line first
 const ways=new Map(),way=(a,b)=>{const k=a+'-'+b;if(!ways.has(k)){if(p?.cart){ways.set(k,trail(s,[...at_(a)][0],at_(b))?.length??null);return ways.get(k)}const from=[...moorings(s,a)][0],to=moorings(s,b);ways.set(k,(route(s,from,to,true)||route(s,from,to,'explore'))?.length??null)}return ways.get(k)}
 const ideas=plans.filter(q=>!p?.cart||way(q.a,q.b)!=null).map(q=>({...q,score:value(q.all)/(2*line(q.a,q.b)+8)})).sort((x,y)=>y.score-x.score).slice(0,IDEAS+3)
 .map(q=>({...q,d:way(q.a,q.b)})).filter(q=>q.d!=null).map(q=>({...q,score:value(q.all)/(2*q.d+8)})).sort((x,y)=>y.score-x.score).slice(0,IDEAS)
 if(!ideas.length)return {err:p?.cart?'No road joins two stores that need something from each other yet':'No two ports have anything the other needs yet'}
 return {ideas:ideas.map(({a,b,d,all,supplies})=>{
 const stops=[a,b].map(k=>({isle:k,load:{},unload:{}})),notes=[]
 for(const x of all){
 const from=stops[x.to==b?0:1],to=stops[x.to==b?1:0],I=s.isles[x.to],mine=I.owner===c,cap=derive(s).cap[x.to]||0,src=s.isles[x.from]
 // a full hold of anything the source island has no use for itself; otherwise what it can spare
 from.load[x.g]=src.owner===c&&!flows(s,x.from).used[x.g]?cap_:Math.min(cap_,Math.ceil(x.n/5)*5)
 // unload tops the island up: to what it holds plus this load, within its storage
 to.unload[x.g]=mine?Math.min(cap,Math.floor(I.stock[x.g]||0)+from.load[x.g]):999
 notes.push(src.name+' → '+I.name+': '+from.load[x.g]+' '+goods[x.g].name.toLowerCase()+(mine?' (short there)':' (they buy)')+(x.seen?', another ship carries some already':''))
 }
 return {stops,notes,supplies,secs:Math.round(d/2+2)}
 })}
}
// public services that reach house a
export function services(s,a){
 const D=derive(s),[x,y]=xy(+a),have=new Set()
 for(const [b,o] of Object.entries(s.b)){
 const d=buildings[o.n]
 if(!d.serve||s.isle[b]!=s.isle[a]||!D.conn.has(+b))continue
 const [u,v]=xy(+b),[w,h]=size(o.n,o.rot)
 if(Math.hypot(u+(w-1)/2-x-.5,v+(h-1)/2-y-.5)<=d.serve)have.add(o.n)
 }
 return have
}
// projected coin per minute for company c
export function finance(s,c){
 let tax=0,upkeep=0
 for(const [a,o] of Object.entries(s.b)){
 if(owner(s,+a)!==c)continue
 if(o.n=='house')tax+=o.pop*tiers[o.tier].tax*(o.bad?.5:1)*spree(s,s.isle[a],o.tier,a)
 upkeep+=upkeepOf(o)*(o.off?.25:1)
 }
 const ships=s.ships.reduce((t,p)=>t+(p.owner===c?hullOf(p).upkeep:0),0)
 return {tax,upkeep,ships,net:tax-upkeep-ships}
}

function produce(s){
 const D=derive(s)
 for(const [key,o] of Object.entries(s.b)){
 const d=buildings[o.n];if(!d.make)continue
 const a=+key,k=s.isle[a],I=s.isles[k]
 if(o.off){o.st='Paused';continue}
 if(!D.conn.has(a)){o.st='No road to a warehouse';continue}
 if(!o.p){
 const miss=Object.entries(d.make.in||{}).find(([g,v])=>stocked(I,g)<v)
 if(miss){o.st='Needs '+(goods[miss[0]]?.name.toLowerCase()||needName(miss[0]));continue}
 // only its main good stops it when the store is full, never a by-product
 if((I.stock[Object.keys(yields(s,a))[0]]||0)>=D.cap[k]){o.st='Storage full';continue}
 for(const [g,v] of Object.entries(d.make.in||{}))spend(I,g,v)
 o.p=.001
 }
 const e=efficiency(s,a)
 if(e<=0){o.st=d.fields?'No free fields':'No forest nearby';continue}
 o.p+=.5*e;o.st='Working';{const w=standing(e);if(w!='average')o.st+=' · '+w}
 if(o.p>=d.make.dur){o.p=0;for(const [g,v] of Object.entries(yields(s,a)))I.stock[g]=Math.min(D.cap[k],(I.stock[g]||0)+v)}
 }
}

// one population and finance cycle (10 s)
function live(s){
 const f=1/6,short=s.isles.map(()=>new Set())
 for(const [key,o] of Object.entries(s.b)){
 const d=buildings[o.n],a=+key,c=owner(s,a)
 if(!s.co[c])continue
 if(d.upkeep)pay(s,c,upkeepOf(o)*f*(o.off?.25:1),'upkeep')
 if(o.n!='house')continue
 const k=s.isle[a],I=s.isles[k],T=tiers[o.tier],D=derive(s)
 if(!D.conn.has(a)){o.st='No road to a warehouse';o.bad++;if(o.pop>0&&o.bad>=3)o.pop--;continue}
 // the first two settlers come whatever the place offers, once: a poor quarter pays a trickle
 if(!o.came){o.came=1;if(!o.tier&&o.pop<2)o.pop=2}
 const have=services(s,a),missing=[]
 for(const sv of T.services)if(!have.has(sv))missing.push(buildings[sv].name.toLowerCase())
 for(const [g,v] of Object.entries(T.needs)){
 const want=Math.max(v*f*o.pop,.01),got=take(I,g,want)
 if(got<want-1e-9){missing.push(needName(g));short[k].add(g)}
 }
 for(const [g,v] of Object.entries({...treats(s,k),...T.likes}))take(I,g,v*f*o.pop)
 earn(s,c,o.pop*T.tax*f*(missing.length?.5:1)*spree(s,k,o.tier,a),'tax')
 if(!missing.length){
 o.bad=0
 if(o.pop<capOf(o)){o.pop=Math.min(capOf(o),o.pop+2);o.st='Growing';continue}
 const U=tiers[o.tier+1]
 if(!U){o.st='Thriving';continue}
 if(s.co[c].level<U.gate){o.st='Full · '+U.name+' at '+levels[U.gate].name;continue}
 if(heldBack(s,a)){o.st='Held back · upgrades are paused';continue}
 const lack=U.services.filter(sv=>!have.has(sv)).map(sv=>buildings[sv].name.toLowerCase())
 const want=Object.keys(U.needs).filter(g=>!(holds(I,g)>=1)).map(needName)
 const mats=Object.entries(U.up).filter(([g,v])=>(I.stock[g]||0)<v).map(([g])=>goods[g].name.toLowerCase())
 if(U.stone&&!(o.lv>1)){o.st='Ready to rise · needs a stone house';continue}
 if(lack.length||want.length||mats.length){o.st='Ready to rise · needs '+[...lack,...want,...mats].join(', ');continue}
 for(const [g,v] of Object.entries(U.up))I.stock[g]-=v
 o.tier++;delete o.rise;if(o.fell&&o.tier>=o.fell.from)delete o.fell;o.st='Upgraded to '+U.name;s.ver++
 }else{
 o.bad++;o.st='Wants '+missing.join(', ')
 // settlers hang on, one leaving every two minutes; the better-off go one a cycle
 if(o.pop>0&&(o.tier?o.bad>=3:o.bad%12==0)&&!(s.co[c].guide?.till>s.tick))o.pop--
 if(!o.pop)o.st='Empty · wants '+missing.join(', ')
 if(o.tier>0&&o.bad>=8&&o.pop<=tiers[o.tier-1].cap){o.fell={from:Math.max(o.tier,o.fell?.from||0),why:missing,t:s.tick};o.tier--;o.bad=0;o.st='Fell back to '+tiers[o.tier].name;s.ver++}
 }
 }
 for(const p of s.ships)if(s.co[p.owner])pay(s,p.owner,hullOf(p).upkeep*f,'ships')
 short.forEach((set,k)=>{
 const I=s.isles[k]
 for(const g of set)if(!(s.tick-(I.warn[g]??-1e9)<MINUTE)){I.warn[g]=s.tick;note(s,I.name+' is short of '+needName(g),I.owner)}
 })
 for(const [c,co] of Object.entries(s.co)){
 if(co.coin<0&&!(s.tick-(co.broke??-1e9)<MINUTE)){co.broke=s.tick;note(s,'Treasury empty · production slows to half',c)}
 const pop=census(s,c)
 if(co.ai&&!co.own)continue // they keep a level behind the players (ai.mjs)
 while(levels[co.level+1]&&pop.atLeast(levels[co.level+1].tier)>=levels[co.level+1].n){
 co.level++
 const names=Object.values(buildings).filter(d=>d.lvl==co.level&&!d.after).map(d=>d.name)
 note(s,co.name+' reaches '+levels[co.level].name+' · unlocked '+names.join(', '),c)
 }
 }
 if(beaconOpen(s)&&!s.beaconNoted){s.beaconNoted=true;note(s,'The archipelago has '+BEACON.merchants+' merchants · the Great Beacon can be built')}
}

// re-plan an exploring ship from what is charted now. A goal charted as land becomes the water
// beside it; once the goal is charted the rest is ordinary sailing.
function explore(s,p){
 const g=p.goal
 if(!s.seen[g]){p.path=route(s,p.at,new Set([g]),'explore')||[]
 if(!p.path.length){
 // walled off by charted land (the heart of a big island): as near to it as the water goes
 const [x,y]=xy(g),d=j=>{const [u,v]=xy(j);return Math.hypot(u-x,v-y)},taken=claims(s,p)
 const best=s.seen.flatMap((on,j)=>on&&s.t[j]=='~'&&!taken.has(j)&&!coastal(s,j)?[j]:[]).sort((a,b)=>d(a)-d(b)||a-b).slice(0,8).find(j=>route(s,p.at,new Set([j]),true))
 p.path=best!=null&&best!==p.at?route(s,p.at,new Set([best]),true):[]
 p.st=p.path.length?'Sailing to the coast':'Land ahead';p.goal=null
 }
 return
 }
 const water=s.t[g]=='~'?new Set([anchorage(s,g,claims(s,p))]):unclaimed(s,offshore(s,new Set(near(g,3).filter(j=>s.seen[j]&&s.t[j]=='~'))),p)
 p.path=water.size&&route(s,p.at,water,true)||[]
 p.st=p.path.length?(s.t[g]=='~'?'Sailing':'Sailing to the coast'):s.t[g]=='~'?'At anchor':'Land ahead'
 p.goal=null
}
// does stop st have work for ship p: cargo to unload below its target, or goods to load toward one?
function stopWork(s,p,st){
 const k=st.isle,I=s.isles[k],mine=I.owner===p.owner
 if(!I.owner)return false
 for(const [g,v] of Object.entries(st.unload))if((p.cargo[g]||0)>0&&(I.stock[g]||0)<v&&room(s,k,g)>0&&(mine||offer(s,k,g,-1)>0))return true
 for(const [g,v] of Object.entries(st.load)){
 const want=v-(p.cargo[g]||0),have=mine?Math.floor(I.stock[g]||0):offer(s,k,g,1)
 if(want>0&&cargoRoom(p,g)>0&&have>=1)return true
 }
 if(st.all=='take'&&haul(s,p,st).some(([,n])=>n>=5))return true
 if(st.all=='give'&&Object.keys(p.cargo).some(g=>room(s,k,g)>=1))return true
 return false
}
// Bringing everything home: a stop marked take gives up whatever island k can do without, one marked give takes it
// all in. Nothing is listed, so what an island begins to make later comes along by itself.
export function surplus(s,k){
 const I=s.isles[k],cap=derive(s).cap[k]||0,{used}=flows(s,k),use=uses(s,k),out={}
 for(const g of wares(s)){
 // what its own people and workshops need stays, what it buys too, and some building material
 const n=Math.floor((I.stock[g]||0)-Math.max(I.buy[g]||0,SUPPLIES.includes(g)?cap*.2:0,use.has(g)?Math.max(10,(used[g]||0)*5):0))
 if(n>=1)out[g]=n
 }
 return out
}
// what ship p would load there: the fullest first, and never what finds no room at home
function haul(s,p,st){
 const to=p.route.stops.filter(q=>q.all=='give').map(q=>q.isle),free=g=>Math.max(0,...to.map(k=>Math.floor(room(s,k,g))))
 return Object.entries(surplus(s,st.isle)).map(([g,n])=>[g,Math.min(n,free(g)-(p.cargo[g]||0),cargoRoom(p,g))]).filter(x=>x[1]>=1).sort((a,b)=>b[1]-a[1])
}
function sailShips(s){
 for(const p of s.ships){
 if(p.sold)continue
 if(p.cart){
 if(p.path.length&&!drivable(s,p.path[0])){p.path=trail(s,p.at,new Set([p.path.at(-1)]))||[];if(!p.path.length)p.st='The road is gone';continue}
 // run: how far it has come toward the next tile
 if(p.path.length){p.run=Math.round(((p.run||0)+pace(s,p.path[0]))*100)/100;if(p.run<1)continue;p.run=Math.round((p.run-1)*100)/100;p.at=p.path.shift();if(!p.path.length){delete p.run;if(!p.route.on)p.st='Standing by'}continue}
 delete p.run
 footing(s,p)
 }
 if(p.path.length){
 // an explorer re-plans when its lookout charts land across the way ahead
 if(p.goal!=null&&p.path.some(j=>s.seen[j]&&s.t[j]!='~'))explore(s,p)
 if(p.across&&p.path.some(j=>s.seen[j]&&s.t[j]!='~')){
 p.path=passage(s,p,new Set(p.across))||[]
 if(!p.path.length){p.st='No way through';delete p.across}
 }
 if(!p.path.length)continue
 p.at=p.path.shift();if(!s.co[p.owner]?.folk)reveal(s,p.at,SHIP.sight)
 if(p.goal!=null&&s.seen[p.goal])explore(s,p)
 if(!p.path.length)delete p.across
 if(!p.path.length&&!p.route.on&&!['Land ahead','No way through'].includes(p.st)){p.st='At anchor';p.goal=null}
 continue
 }
 if(p.errand){
 const e=p.errand;delete p.errand
 if(dockedAt(s,p.at)===e.k&&s.isles[e.k].owner===p.owner&&!kitShort(s,e.k,p).length){
 loadKit(s,p,e.k)
 try{act(s,{kind:'sail',who:p.owner,ship:s.ships.indexOf(p),i:e.to});if(p.path.length)p.st='Bringing the outpost kit'}catch(x){p.st=x.message}
 }else note(s,'The '+p.name+' found no outpost kit at '+s.isles[e.k].name,p.owner)
 continue
 }
 if(!p.route.on||!p.route.stops.length)continue
 if(p.wait>0){p.wait--;continue}
 const r=p.route,stop=r.stops[r.k%r.stops.length],k=stop.isle,I=s.isles[k]
 if(!I.owner){p.st='Stop not settled';p.wait=10;continue}
 if(berthsOf(s,p,k).has(p.at)){
 // unload tops the island up to v; load tops the hold up to v
 for(const [g,v] of Object.entries(stop.unload)){const n=Math.ceil(v-(I.stock[g]||0));if(n>0)transfer(s,p,k,g,-n)}
 for(const [g,v] of Object.entries(stop.load)){const n=v-(p.cargo[g]||0);if(n>0)transfer(s,p,k,g,n)}
 if(stop.all=='give')for(const g of Object.keys(p.cargo)){const n=Math.min(p.cargo[g],Math.floor(room(s,k,g)));if(n>0)transfer(s,p,k,g,-n)}
 if(stop.all=='take')for(const [g,n] of haul(s,p,stop))transfer(s,p,k,g,n)
 // sail on to the next stop with work to do; with none, wait here and look again
 let q=-1
 for(let j=1;j<r.stops.length;j++){const c=(r.k+j)%r.stops.length;if(stopWork(s,p,r.stops[c])){q=c;break}}
 if(q<0){p.wait=10;p.st=(Object.keys(p.cargo).length?'Waiting to unload':'Waiting for cargo')+' at '+I.name;continue}
 r.k=q;p.wait=4;p.st='Trading at '+I.name;continue
 }
 const path=p.cart?drive(s,p,k):passage(s,p,berths(s,k,p))
 if(!path){p.st=(p.cart?'No road':'No sea route')+' to '+I.name;p.wait=10;continue}
 p.path=path;p.st='Bound for '+I.name
 }
}

// The neutral Tern & Gull trader: one ship with one hold. At the mainland, off the western edge, it
// sells what it brought and loads what the islands' standing orders ask for, as much as the hold
// takes; then it calls at each port with a deal, nearest first, and sails home to do it again. It
// buys at 80 % and sells at double price (traderPays, traderAsks; HELP: more for who is behind), and only what is aboard, or fits, changes hands.
export const TRADER={cap:40,slots:12,rest:30}
// From the first merchants in any player's town, it goes easier on whoever is far behind: a player whose people pay
// less than half the leader's tax has co.help, 0 to 1 (all of it at a quarter). It pays them better, up to the full
// price, and brings a small crate of what their people lack, once a voyage, as a present. What it asks stays double,
// for everybody. Tax, not coin: a purse can be empty because its owner builds. Told to nobody but them.
export const HELP={from:.5,full:.25,least:80,crate:200,kinds:3}
export function compare(s){
 const l=Object.entries(s.co).filter(([,o])=>!o.ai).map(([c,o])=>({o,tax:finance(s,c).tax,rich:census(s,c).by[2]>0})),top=Math.max(0,...l.map(x=>x.tax)),on=l.some(x=>x.rich)
 for(const {o,tax} of l){const h=on?Math.min(1,(HELP.from-tax/top)/(HELP.from-HELP.full)):0;if(h>0)o.help=Math.round(h*100)/100;else delete o.help}
}
// what the people of island k go without: first what they need today, then what keeps full houses from rising, then
// what one builds with. [[good, amount], …], and how many people wait for it
function lacks(s,k){
 const I=s.isles[k],c=I.owner,D=derive(s),now={},next={};let n=0,homes=0
 for(const [a,o] of Object.entries(s.b)){
 if(s.isle[a]!==k||o.n!='house'||!D.conn.has(+a))continue
 homes++;const T=tiers[o.tier],U=tiers[o.tier+1]
 for(const [g,v] of Object.entries(T.needs))if(holds(I,g)<1){add(now,kin[g][0],v*Math.max(2,o.pop)*4);n+=o.pop}
 if(!U||o.bad||o.pop<capOf(o)||s.co[c].level<U.gate||U.stone&&!(o.lv>1)||heldBack(s,+a))continue
 const have=services(s,+a);if(U.services.some(v=>!have.has(v)))continue
 for(const g of Object.keys(U.needs))if(holds(I,g)<1){add(next,kin[g][0],4);n+=1}
 for(const [g,v] of Object.entries(U.up))if((I.stock[g]||0)<v){add(next,g,v);n+=1}
 }
 const l=[...Object.entries(now),...Object.entries(next).filter(([g])=>!(g in now))]
 if(!l.length&&(homes||!census(s,c).all))for(const g of ['timber','stone','tools'])if((I.stock[g]||0)<10)l.push([g,10])
 return {l,n}
}
// the present for company c: one of its ports, and what is in the crate
function crate(s,c){
 const co=s.co[c];if(!co.help)return null
 const best=islands(s,c).filter(k=>docks(s,k).size).map(k=>({k,...lacks(s,k)})).filter(q=>q.l.length).sort((a,b)=>b.n-a.n||a.k-b.k)[0];if(!best)return null
 const l=best.l.slice(0,HELP.kinds),box={};let left=HELP.least+HELP.crate*co.help
 l.forEach(([g,want],i)=>{const n=Math.min(Math.max(8,Math.ceil(want)),TRADER.cap,Math.floor(room(s,best.k,g)),Math.max(1,Math.floor(left/(l.length-i)/goods[g].price)));if(n>0){box[g]=n;left-=n*goods[g].price}})
 return Object.keys(box).length?{k:best.k,c,box}:null
}
// (it leaves the neighbour's treats to the players, who then always have that customer)
// (nobody on the mainland has an island's own spirits)
const asks=(s,k)=>Object.keys(s.isles[k].buy).filter(g=>!goods[g].brand&&!either(goods[g].as||g).some(x=>x in treats(s,k))).map(g=>[g,Math.min(offer(s,k,g,-1),Math.floor(purse(s.co[s.isles[k].owner])/traderAsks(g)))]).filter(x=>x[1]>=3)
const bids=(s,k)=>Object.keys(s.isles[k].sell).filter(g=>tagOf(s,k,g)!='dear').map(g=>[g,offer(s,k,g,1)]).filter(x=>x[1]>=5)
function merchant(s){
 const m=s.merchant
 m.cargo??={};m.calls??=[]
 if(m.path.length){m.at=m.path.shift();return}
 if(m.wait>0){m.wait--;return}
 const k=dockedAt(s,m.at)
 if(k>=0&&k===m.calls[0]){
 m.calls.shift()
 const I=s.isles[k],c=I.owner;let sold=0,bought=0
 if(c){
 for(const [g,n0] of asks(s,k)){const n=Math.min(n0,m.cargo[g]||0,Math.floor(purse(s.co[c])/traderAsks(g)));if(n<=0)continue;add(I.stock,g,n);m.cargo[g]-=n;if(!m.cargo[g])delete m.cargo[g];const v=n*traderAsks(g);pay(s,c,v,'imports');bought+=v}
 // goods worth most first, while there is a slot and room in it
 for(const [g,n0] of bids(s,k).sort((a,b)=>goods[b[0]].price-goods[a[0]].price)){
 if(!(g in m.cargo)&&Object.keys(m.cargo).length>=TRADER.slots)continue
 const n=Math.min(n0,TRADER.cap-(m.cargo[g]||0));if(n<=0)continue
 I.stock[g]-=n;add(m.cargo,g,n);const v=n*traderPays(g,s.co[c].help);earn(s,c,v,'sales');sold+=v
 }
 }
 const gift=m.crates?.find(q=>q.k===k&&q.c===c)
 if(gift){
 m.crates=m.crates.filter(q=>q!==gift);const l=[]
 for(const [g,n0] of Object.entries(gift.box)){const n=Math.min(n0,Math.floor(room(s,k,g)));if(n>0){add(I.stock,g,n);l.push(n+' '+goods[g].name.toLowerCase())}}
 if(l.length)note(s,'The trader left a present at '+I.name+': '+l.join(', '),c)
 }
 if(sold||bought)note(s,'Trader at '+I.name+' · sold '+sold+' · bought '+bought,c)
 m.wait=16;m.st='Trading at '+I.name;return
 }
 // on to the next port, or home
 while(m.calls.length){
 const j=m.calls[0],path=s.isles[j].owner&&docks(s,j).size&&route(s,m.at,berths(s,j,m),false)
 if(path){m.path=path;m.st='Bound for '+s.isles[j].name;if(!path.length)m.wait=1;return}
 m.calls.shift()
 }
 const home=anchorage(s,s.home,claims(s,m)),[x,y]=xy(m.at),[hx,hy]=xy(s.home)
 if(Math.hypot(x-hx,y-hy)>4){
 const path=route(s,m.at,new Set([home]),false)
 if(path?.length){m.path=path;m.st='Homeward bound to the mainland';return}
 }
 // at the mainland: the last voyage's goods are sold, the next one's loaded
 m.cargo={};m.st='At the mainland';m.wait=TRADER.rest
 m.crates=Object.keys(s.co).map(c=>crate(s,c)).filter(Boolean)
 const ports=s.isles.map((_,j)=>j).filter(j=>s.isles[j].owner&&!s.co[s.isles[j].owner].folk&&docks(s,j).size&&(asks(s,j).length||bids(s,j).length||m.crates.some(q=>q.k===j)))
 if(!ports.length)return
 const want={};for(const j of ports)for(const [g,n] of asks(s,j))add(want,g,n)
 for(const [g,n] of Object.entries(want).sort((a,b)=>Math.min(b[1],TRADER.cap)*goods[b[0]].price-Math.min(a[1],TRADER.cap)*goods[a[0]].price).slice(0,TRADER.slots))m.cargo[g]=Math.min(TRADER.cap,n)
 // each port once, always the nearest next
 let [px,py]=[x,y]
 const place=j=>xy([...docks(s,j)][0]),left=[...ports]
 while(left.length){left.sort((a,b)=>{const [u,v]=place(a),[p,q]=place(b);return Math.hypot(u-px,v-py)-Math.hypot(p-px,q-py)});const j=left.shift();m.calls.push(j);[px,py]=place(j)}
}

export function advance(s){
 s.tick++
 sailShips(s);merchant(s);produce(s)
 if(s.tick%10==0)think(s)
 if(s.young&&s.tick%20==0){let grown=0;for(const j in s.young)if(s.tick-s.young[j]>=GROW){delete s.young[j];grown=1}if(grown)s.ver++}
 if(s.tick%CYCLE==0)live(s)
 if(s.tick%MINUTE==0){for(const co of Object.values(s.co)){co.fin.last=co.fin.cur;co.fin.cur={}}compare(s);record(s)}
}
// Once a minute each settled island notes its store and its making and using, for running averages:
// hist.s[good] is the stock, hist.r[good] made minus used a minute (in tenths), oldest first
export const HISTORY=30
function record(s){
 s.isles.forEach((I,k)=>{
 if(!I.owner)return
 const h=I.hist??={s:{},r:{}},flow=rates(s,k)
 for(const g of wares(s)){
 const n=Math.floor(I.stock[g]||0),f=Math.round((flow[g]||0)*10)
 if(!h.s[g]&&!n&&!f)continue
 const S=[...(h.s[g]||[]),n].slice(-HISTORY),F=[...(h.r[g]||[]),f].slice(-HISTORY)
 // a good gone for the whole half hour drops out
 if(S.some(Boolean)||F.some(Boolean)){h.s[g]=S;h.r[g]=F}else{delete h.s[g];delete h.r[g]}
 }
 })
}
// running averages for good g on island k over the last n minutes (fewer when the record is
// shorter): made minus used a minute, the store's real change a minute (ships and trade included),
// and the mean stock. Null before the first full minute.
export function average(s,k,g,n){
 const I=s.isles[k],S=I.hist?.s[g],F=I.hist?.r[g]
 if(!S?.length)return null
 const a=S.slice(-n),f=F.slice(-n),mean=x=>x.reduce((t,v)=>t+v,0)/x.length,from=S[Math.max(0,S.length-1-n)]
 return {rate:mean(f)/10,change:S.length>1?(S.at(-1)-from)/Math.min(n,S.length-1):0,stock:mean(a),n:a.length}
}

// version 1 worlds used one shared stockpile and a different map: they start a fresh archipelago.
// The water tile that counts for a building by the sea, where its dock, boat launch or sand landing reaches out:
// {i, side} (0 +x, 1 +y, 2 −x, 3 −y, as in town.mjs), or null. A fishery's lies beyond its pier; for the others it is
// the side with the most open water, nearest the middle. Looks only: nothing is built there and ships may pass. What
// is built later never moves it, only hides it, if it stands on that very tile.
const OUT=[[1,0],[0,1],[-1,0],[0,-1]]
export function waterside(s,a,o=s.b[a]){
 const d=buildings[o.n];if(d.site!='pier'&&d.site!='shore'||d.depot)return null
 const f=footprint(a,o.n,o.rot),[w,h]=size(o.n,o.rot),[X,Y]=xy(a),sea=j=>j>=0&&s.t[j]=='~',step=(j,q,n=1)=>{const [x,y]=xy(j);return at(x+OUT[q][0]*n,y+OUT[q][1]*n)}
 let best=null
 if(d.site=='pier'){const wet=f.find(sea),dry=f.find(j=>!sea(j)),q=OUT.findIndex((_,q)=>step(dry,q)===wet);if(q>=0&&sea(step(wet,q)))best={i:step(wet,q),side:q}}
 else{
 let top=0
 for(let q=0;q<4;q++){
 const edge=f.filter(j=>!f.includes(step(j,q))),wet=edge.filter(j=>sea(step(j,q)));
 for(const j of wet){const [x,y]=xy(j),off=q%2?Math.abs(x-X-(w-1)/2):Math.abs(y-Y-(h-1)/2),v=10+wet.length*2+(sea(step(j,q,2))?6:0)-off-q*.01;if(v>top){top=v;best={i:step(j,q),side:q}}}
 }
 }
 return best&&derive(s).occ[best.i]>=0?null:best
}
// Where a fishery goes when tile i is pointed at: i itself, with its other half on the opposite side
// of the shoreline. rot chooses among the ways that fit (R turns it); null where none does.
export function pierAt(s,i,rot=0){
 if(!(i>=0)||!'.~'.includes(s.t[i]))return null
 const [x,y]=xy(i),ways=[[1,0],[0,1],[-1,0],[0,-1]].flatMap(([u,v])=>{const j=at(x+u,y+v);return j>=0&&'.~'.includes(s.t[j])&&s.t[j]!=s.t[i]?[{i:Math.min(i,j),rot:v?1:0}]:[]})
 return ways.length?ways[rot%ways.length]:null
}
export const usable=w=>w&&(w.v===VERSION||w.v===3||w.v===2)
export function migrate(old,seed){
 if(!usable(old))return fresh(seed)
 if(old.v===VERSION)return spread(old)
 const s=grow(old);return spread(old.v===2?wade(s):s)
}
// Version 2 worlds were 64×60 tiles and version 3 worlds 96×88: they are set into the middle of the
// larger sea as they are, new islands rise in the haze around them, and merchants' houses count as
// built of stone. Their islands gain the pastures of their kind.
function grow(old){
 const [w,h]=old.v===2?[64,60]:[96,88],ox=(W-w)/2,oy=(H-h)/2,to=i=>i==null?i:at(+i%w+ox,Math.floor(i/w)+oy)
 const grid=(a,fill)=>{const out=Array(N).fill(fill);for(let i=0;i<w*h;i++)out[to(i)]=a[i];return out},keys=o=>Object.fromEntries(Object.entries(o||{}).map(([i,v])=>[to(i),v]))
 const sail=p=>({...p,at:to(p.at),path:p.path.map(to),...('goal' in p?{goal:to(p.goal)}:{})})
 const more={'Small coastal':['wool'],Mountainous:['milk'],Volcanic:['milk'],Fertile:['wool','meat'],Wooded:['wool'],Temperate:old.v===2?['milk','meat']:['meat']}
 const t=grid([...old.t],'~'),isle=grid(old.isle,-1)
 const isles=old.isles.map(I=>({...I,crops:[...new Set([...I.crops,...(old.v===2&&I.name=='Pinehaven'?['meat']:more[I.kind]||[])])]}))
 isles.push(...discover(t,isle,isles,(old.seed||0)+old.tick+4))
 // the companies the server plays keep their plans
 const co=structuredClone(old.co);for(const c of Object.values(co)){if(c.called)delete c.called;for(const q of c.plan||[]){q.i=to(q.i);q.path=q.path.map(to);if(q.fields)q.fields=q.fields.map(to)}}
 const b=keys(structuredClone(old.b));for(const o of Object.values(b))if(o.n=='house'&&o.tier==2)o.lv=2
 return {...old,v:VERSION,ver:old.ver+1,seed:old.seed||0,home:resting(t),t,isle,isles,co,seen:grid(old.seen,false),b,roads:keys(old.roads),ships:old.ships.map(sail),merchant:sail(old.merchant)}
}
// Fisheries used to stand wholly on land: each steps one tile out, so that one half is over the
// water. It keeps its road link; one with no way to do that stays where it is.
function wade(s){
 for(const a of Object.keys(s.b).map(Number).filter(a=>s.b[a].n=='fishery')){
 const o=s.b[a],was=footprint(a,'fishery',o.rot),linked=derive(s).conn.has(a),c=claims(s);let best=null
 for(const l of was)for(const w of side(l)){
 const [x,y]=xy(l),[u,v]=xy(w)
 if(s.t[w]!='~'||c.has(w)||derive(s).occ[w]>=0||linked&&!side(l).some(n=>derive(s).net[n]))continue
 // straight on is best: the way it was facing
 const straight=(y==v)==(o.rot%2==0)
 if(!best||straight&&!best.straight)best={at:Math.min(l,w),rot:y==v?0:1,w,straight}
 }
 if(!best)continue
 delete s.b[a];s.b[best.at]={...o,rot:best.rot};s.isle[best.w]=s.isle[was[0]];s.ver++
 }
 return s
}
// ships, and the trader, from before the berth rules may rest on the beach or on one tile: move
// them to free water (a trader with a single port to call at would otherwise never leave its tile)
function spread(s){
 christen(s)
 // islands charted before there were orchards
 if(!s.isles.some(I=>I.crops.includes('apple')))for(const I of s.isles)if(['Fertile','Great'].includes(I.kind)||I.kind=='Temperate'&&I.crops.includes('grain'))I.crops.push('apple')
 for(let j=0;j<N;j++){const co=s.co[s.isles[s.isle[j]]?.owner];if(co&&!co.folk)for(const q of near(j,OFFING))s.seen[q]=true}
 surround(s,s.seen.flatMap((on,j)=>on?[j]:[]))
 // companies that came after the colors had run out shared the first one
 const worn=[];for(const c of Object.values(s.co)){if(worn.includes(c.color))c.color=freeColor([...worn,...Object.values(s.co).map(o=>o.color)]);worn.push(c.color)}
 settleIn(s,Object.values(s.b).every(o=>o.v==null));pin(s)
 for(const p of [...s.ships,s.merchant]){
 if(p.path.length||p.cart||p.sold)continue
 const taken=claims(s,p);if(!coastal(s,p.at)&&!taken.has(p.at))continue
 const k=dockedAt(s,p.at),[x,y]=xy(p.at),d=j=>{const [u,v]=xy(j);return Math.hypot(u-x,v-y)}
 p.at=k>=0?[...berths(s,k,p)].sort((a,b)=>d(a)-d(b)||a-b)[0]:anchorage(s,p.at,taken)
 }
 return s
}
