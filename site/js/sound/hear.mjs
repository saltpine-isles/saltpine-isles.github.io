// What there is to hear round a place, and what has just happened there: works out what sound.mjs should play.
// Needs no browser. The board asks for the middle of the screen, the walk for where you stand.
import {W,H,xy,at,near,size,buildings,derive,footprint} from '../world/rules.mjs'
const herds={wool:'sheep',milk:'goat',meat:'cow'},noises={smelter:'clang',toolsmith:'clang',mill:'creak',tavern:'cheers',chapel:'bell',logger:'chop',cabinet:'chop',cartwright:'chop',shipyard:'chop',fishery:'splash',pearler:'splash'}
const quiet={bell:.35,clang:.5,creak:.7,cheers:.5,chop:.45,splash:.5}
export const beastOf=n=>n=='pigfarm'?'pig':n=='grainfarm'?'hen':herds[buildings[n]?.crop]||null
// r: how many tiles one hears · close: 0 (from high above) to 1 (right there) · pan(x, y): −1 left to 1 right
export function round(s,{x,y,r,close,pan}){
 const D=derive(s);let sea=0,wood=0,n=0,best=null,bd=3.2;const farms=new Map(),beasts=[],works=[]
 for(let b=Math.floor(y-r);b<=y+r;b++)for(let a=Math.floor(x-r);a<=x+r;a++){
  const d=Math.hypot(a+.5-x,b+.5-y);if(d>r)continue;const w=1.2-d/r;n+=w;const i=at(a,b),g=i<0?'~':s.t[i];if(g=='~'||g=='?')sea+=w;else if(g=='T')wood+=w
  const k=i<0?-1:D.occ[i];if(k<0||farms.has(k)&&farms.get(k)<=d)continue;farms.set(k,d)
 }
 for(const [a,d] of farms){
  const o=s.b[a],[w,h]=size(o.n,o.rot),[u,v]=xy(a),p=pan(u+w/2,v+h/2),l=close*(1-d/r)**1.3,b=beastOf(o.n);if(l<.03)continue
  if(b){beasts.push({kind:b,pan:p,v:.7*l});if(d<bd&&b!='hen'){bd=d;best={id:a,kind:b,pan:p,v:.75*l}}}
  if(noises[o.n]&&(o.n=='tavern'||o.n=='chapel'?D.conn.has(a):o.st?.startsWith('Working')))works.push({name:noises[o.n],pan:p,v:l*quiet[noises[o.n]]})
 }
 return {sea:Math.min(1,sea/n*1.5),wood:Math.min(1,wood/n*2.2),high:1-close,beasts,works,near:close>.55?best:null}
}
// what a click on tile i sounds like: the animal grazing there or its farm, or the work of the building; null for nothing
export function voiceAt(s,i){
 const D=derive(s),a=D.occ[i],n=s.b[a]?.n
 if(n)return beastOf(n)?{beast:beastOf(n)}:noises[n]?{name:noises[n]}:null
 for(const [f,l] of Object.entries(D.fields))if(l.includes(i)&&herds[buildings[s.b[f].n].crop])return {beast:beastOf(s.b[f].n)}
 if('.T'.includes(s.t[i])&&!s.roads[i])for(const j of near(i,1))if(D.occ[j]>=0&&s.b[D.occ[j]].n=='pigfarm')return {beast:'pig'}
 return s.t[i]=='~'?{name:'splash'}:null
}
// what changed between two states of the world, as [voice, options]. place(i): {v, pan} of a tile, or null when out of earshot
export function changes(old,s,me,place){
 if(!old||old.id!==s.id||s.tick<old.tick||s.tick-old.tick>40)return []
 const l=[],put=(name,i,o={})=>{const p=place(i);if(p&&p.v>.02)l.push([name,{pan:p.pan,...o,v:p.v*(o.v??1)}])}
 if(s.won&&old.won===false)l.push(['fanfare',{v:.9}])
 for(const a in s.b){const o=s.b[a],q=old.b[a];if(!q||q.n!=o.n&&!['house','stonehouse'].includes(o.n)){if(old.t[a]!='?')put('plop',+a,{size:size(o.n).reduce((x,y)=>x*y)})}
  else if((o.lv||1)>(q.lv||1)||q.n!=o.n)put('better',+a);else if(o.n=='house'&&(o.tier||0)>(q.tier||0))put('rise',+a,{v:.6,gap:.4})}
 for(const a in old.b)if(!s.b[a]&&s.t[a]!='?')put('down',+a)
 const laid=[];for(const i in s.roads)if(s.roads[i]!==old.roads[i]&&old.t[i]!='?')laid.push(+i)
 laid.slice(0,9).forEach((i,k)=>put('road',i,{kind:s.roads[i],pitch:1+k*.05,wait:k*.06,key:'road'+k}))
 if(Object.keys(old.roads).length>Object.keys(s.roads).length)for(const i in old.roads)if(!s.roads[i]&&s.t[i]!='?'){put('down',+i,{v:.5});break}
 let cut=0,set=0;for(let i=0;i<W*H;i++){const g=s.t[i],q=old.t[i];if(g===q||g=='?'||q=='?')continue;if(q=='T'&&!(derive(s).occ[i]>=0)&&!s.roads[i]&&cut++<1)put('chop',i);if(g=='T'&&set++<1)put('plant',i)}
 s.ships?.forEach((p,k)=>{const q=old.ships?.[k];if(p.cart||p.hidden||p.owner!==me)return;if(!q||p.path?.length&&!q.path?.length)put('ship',p.at,{v:.45,gap:3})})
 return l
}
