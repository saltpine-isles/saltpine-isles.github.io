// Long unattended games: the computer's brain (brain.mjs) sits in players' chairs, founds halls, builds,
// settles, trades and lights the beacon, while every stock is checked. For trying a rule change on many
// worlds, not for balance: it plays a plain, middling game.
//   node tools/soak.mjs               one chair, seed 1, 60 minutes
//   for i in 1 2 3 4; do SEED=$i SEATS=2 RIVALS=2 node tools/soak.mjs & done; wait
// SEATS players' chairs, RIVALS computer companies (0-3), PACE=1 lets those go at their own pace,
// MINS game minutes, EVERY minutes between reports, V=1 lists buildings, stock and complaints,
// DUMP=file saves the last state.
import fs from 'node:fs'
import {fresh,advance,act,islands,homes,census,derive,route,near,side,footprint,xy,N,coastal,levels,finance} from '../site/js/world/rules.mjs'
import {play} from '../site/js/world/brain.mjs'
// found a hall: the open coast nearest the ship with the most room, else sail off to look for one
export function land(s,id){
 const n=s.ships.findIndex(p=>p.owner===id),p=s.ships[n];if(!p||p.path.length)return
 const D=derive(s),at=xy(p.at),sites=[]
 for(let i=0;i<N;i++){
 const k=s.isle[i];if(k<0||!s.seen[i]||s.isles[k].owner||s.isles[k].folk)continue
 const f=footprint(i,'hall',0);if(!f||!f.every(j=>s.seen[j]&&s.isle[j]===k&&s.t[j]=='.'&&D.occ[j]<0)||!f.some(j=>side(j).some(q=>s.t[q]=='~')))continue
 sites.push([near(i,7).filter(j=>s.isle[j]===k&&'.T'.includes(s.t[j])).length-Math.hypot(xy(i)[0]-at[0],xy(i)[1]-at[1])*2,i,f])
 }
 for(const [,i,f] of sites.sort((a,b)=>b[0]-a[0]).slice(0,10)){
 const water=new Set(f.flatMap(j=>near(j,3)).filter(j=>s.t[j]=='~'&&s.seen[j]&&!coastal(s,j)))
 if(water.has(p.at)){try{act(s,{who:id,kind:'build',name:'hall',i,rot:0});return}catch{}}
 const path=water.size&&route(s,p.at,water,true);if(path){p.path=path;return}
 }
 for(let q=0;q<60;q++){const i=(q*7919+s.tick*31)%N;if(!s.seen[i]){try{act(s,{who:id,kind:'sail',ship:n,i});return}catch{}}}
}
// one chair's look round, as often as the computer companies get theirs
export const sit=(s,id)=>islands(s,id).length?play(s,id):land(s,id)
export function check(s){for(const I of s.isles)for(const [g,v] of Object.entries(I.stock))if(!(v>=-1e-6))throw Error('Bad stock on '+I.name+': '+g+' '+v)}

if(process.argv[1]?.endsWith('soak.mjs')){
 const E=process.env,seed=+E.SEED||1,mins=+E.MINS||60,every=+E.EVERY||20,s=fresh(seed),ids=[],when={}
 s.rivals=+(E.RIVALS??1);if(E.PACE)s.pace=true
 for(let k=0;k<(+E.SEATS||1);k++)ids.push(act(s,{kind:'join',name:'Chair '+(k+1)}))
 let slow=0
 for(let t=1;t<=120*mins&&!s.won;t++){
 const a=performance.now();advance(s);slow=Math.max(slow,t>25?performance.now()-a:0);check(s)
 if(t%10==5)for(const id of ids)sit(s,id)
 for(const id of ids)when[s.co[id].name+' '+levels[s.co[id].level].name]??=Math.round(t/120)+'m'
 if(t%(120*every)==0)for(const id in s.co){
 const co=s.co[id],n={},st={},add=(o,k)=>o[k]=(o[k]||0)+1
 for(const [a,o] of Object.entries(s.b))if(s.isles[s.isle[a]].owner===id){add(n,o.n);if(o.st&&/needs|[Ww]ants|No |full/.test(o.st))add(st,o.n+': '+o.st)}
 console.log('seed',seed,t/120+'m',co.name,'·',levels[co.level].name,'· coin',Math.round(co.coin),'('+Math.round(finance(s,id).net)+')','· people',census(s,id).by.join('/'),'·',homes(s,id).map(k=>s.isles[k].kind).join(' + '))
 if(E.V)console.log('  ',Object.entries(n).map(([a,b])=>a+' '+b).join(', '),'\n  ',homes(s,id).map(k=>Object.entries(s.isles[k].stock).filter(([,v])=>v>=1).map(([g,v])=>g+' '+Math.floor(v)).join(', ')).join(' / '),'\n  ',JSON.stringify(st))
 }
 }
 console.log('seed',seed,s.won?'BEACON LIT':'no beacon',Math.round(s.tick/120)+'m',JSON.stringify(when),'slowest tick',slow.toFixed(0)+' ms')
 if(E.DUMP)fs.writeFileSync(E.DUMP,JSON.stringify(s))
}
