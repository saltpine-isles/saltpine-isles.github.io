// First steps. A new company may begin with a small village instead of an empty shore: startVillage builds one with
// the same coin and cargo everybody starts with, paying for each piece, and leaves two things undone on purpose, a
// house without a road and the market. steps is the checklist that goes with it (ui.mjs shows it, walk.mjs sails in).
// Where a step is about the game it is ticked by the state of the world, where it is about the screen by `did`.
import {act,census,derive,footprint,near,reveal,side,xy,MINUTE} from './rules.mjs'
import {survey} from './ai.mjs'
const PLAN={sites:3,drafts:3,reach:7,village:[['market',0,9],['fishery',0,9],['logger',0,8],['house',0,8],['house',0,8]]}
export const FOOD=['fishery','pigfarm','orchard','ranch','grainfarm','goatfarm','sheepfarm']

// builds the village for company id beside its ship; false where there is no room, and then nothing has changed
export function startVillage(s,id){
 const p=s.ships.findLast(p=>p.owner===id),j=near(p.at,4).find(j=>s.isle[j]>=0),k=j==null?-1:s.isle[j];if(k<0)return false
 const v=survey(s,k,PLAN),has=n=>v.plan.filter(q=>q.n==n).length;if(!v||!has('market')||!has('fishery')||!has('logger')||has('house')<2)return false
 const co=s.co[id],I=s.isles[k],build=(name,i,rot=0)=>act(s,{who:id,kind:'build',name,i,rot}),cut=j=>{if(s.t[j]=='T'&&derive(s).occ[j]<0)act(s,{who:id,kind:'remove',i:j})}
 p.at=v.ship;reveal(s,v.i,14);build('hall',v.i)
 for(const g in p.cargo){I.stock[g]=(I.stock[g]||0)+p.cargo[g];delete p.cargo[g]} // the rest of her cargo goes ashore
 for(const q of v.plan){
  // every road is laid, also the one the market will want, so that whatever is built is linked
  for(const j of q.path)if(!s.roads[j]){cut(j);build('road',j)}
  if(q.n=='market')continue
  if(q.n!='logger'&&q.n!='fishery')for(const j of footprint(q.i,q.n,q.rot))cut(j)
  build(q.n,q.i,q.rot)
 }
 // and one more house, a few tiles from the nearest road: the first job
 const D=derive(s),mk=v.plan.find(q=>q.n=='market'),keep=new Set(footprint(mk.i,'market',mk.rot)),[mx,my]=xy(mk.i),lodge=v.plan.find(q=>q.n=='logger').i,wood=new Set(near(lodge,2)),free=j=>s.isle[j]===k&&'.T'.includes(s.t[j])&&!wood.has(j)&&D.occ[j]<0&&!s.roads[j]&&!keep.has(j),links=j=>D.occ[j]===v.i||!!s.roads[j]&&!!D.net[j]
 let loose=null,low=1e9
 for(const j of near(mk.i,8)){
  const f=footprint(j,'house');if(!f?.every(free)||f.some(q=>side(q).some(links)))continue
  // steps over open ground to the hall or a road that leads there
  const seen=new Map(f.map(q=>[q,0])),l=[...f];let d=0;for(const q of l){if(side(q).some(links)){d=seen.get(q);break}if(seen.get(q)<7)for(const n of side(q))if(!seen.has(n)&&free(n)){seen.set(n,seen.get(q)+1);l.push(n)}}
  if(!d)continue;const cost=Math.abs(d-3)*3+Math.hypot(xy(j)[0]-mx,xy(j)[1]-my)+f.filter(q=>s.t[q]=='T').length;if(cost<low){low=cost;loose=j}
 }
 if(loose!=null){for(const j of footprint(loose,'house'))cut(j);build('house',loose)}
 // whoever moves in is patient for a while (live, rules.mjs): the market takes a newcomer some time
 co.guide={k,loose,market:[mk.i,mk.rot],at:p.at,houses:Object.values(s.b).filter((o,n)=>o.n=='house'&&s.isle[Object.keys(s.b)[n]]===k).length,food:1,till:s.tick+15*MINUTE}
 co.fin.cur={};return true
}

// The checklist of company c: {id, name, text, done, show (what "Show me" does: a tile to look at, a card, a page)}
export function steps(s,c,did=new Set()){
 const g=s.co[c]?.guide;if(!g)return []
 const mine=Object.entries(s.b).filter(([a])=>s.isles[s.isle[a]]?.owner===c),n=(...l)=>mine.filter(([,o])=>l.includes(o.n)).length,D=derive(s),pop=census(s,c),I=s.isles[g.k],boat=s.ships.find(p=>p.owner===c&&!p.cart)
 const house=mine.find(([a,o])=>o.n=='house'&&D.conn.has(+a))?.[0]
 const l=[
  ['look','Look around','Drag the map with the mouse, and zoom with the wheel or with − and +. The round arrows turn the view.',did.has('look'),{}],
  ['house','Meet your people','Click one of your houses. It says who lives there, what they need and what they are missing.',did.has('house'),{at:house}],
  ['road','Lay a road','One house has no road yet, so nobody moves in. Pick <b>Road</b>, press on that house and drag to the nearest road.',g.loose==null||!s.b[g.loose]||D.conn.has(+g.loose),{at:g.loose,tool:'road'}],
  ['market','Build a market','Your settlers miss a market and pay only half their taxes. Put one within 8 tiles of the houses, touching a road.',mine.some(([a,o])=>o.n=='market'&&D.conn.has(+a)),{at:g.market[0],tool:'market',rot:g.market[1]}],
  ['homes','Room for more','Houses cost only a little timber. Build two more near the market, each touching a road.',n('house')>=g.houses+2,{at:g.market[0],tool:'house'}],
  ['food','Feed them','More people eat more. Build another Fishery on the beach, or a Pig farm beside a wood. Food is at the top of the screen.',n(...FOOD)>g.food,{at:mine.find(([,o])=>o.n=='fishery')?.[0],tool:'fishery'}],
  ['sail','Find your boat','Your boat lies near the hall. Open <b>Fleet</b>, press <b>Sail</b>, then click the sea or the dark beyond it to explore.',did.has('sail')||!!boat&&Math.hypot(xy(boat.at)[0]-xy(g.at)[0],xy(boat.at)[1]-xy(g.at)[1])>4,{at:boat?.at,tab:'fleet'}],
  ['trade','Trade','A trader calls by ship. Open <b>Islands</b>: goods you have too much of can be sold for coin, and others bought.',!!I&&(Object.keys(I.buy).length>0||Object.keys(I.sell).length>0),{tab:'island'}],
  ['village','Become a village','At 30 residents you get your first charter, and with it new buildings. Keep building houses, food and roads.',s.co[c].level>0||pop.all>=30,{tab:'build'}],
  ['chapel','Stone and a chapel','A Quarry on any rock gives stone. With it, build a Chapel within 8 tiles of the houses.',n('chapel')>0,{tool:n('quarry')?'chapel':'quarry'}],
  ['town','The first townsfolk','Settlers rise when they have a chapel and clothes: from cotton, from wool, or bought from the trader.',pop.atLeast(1)>0,{tab:'build'}]
 ]
 return l.map(([id,name,text,done,show])=>({id,name,text,done:!!done||did.has('*'+id),show}))
}
