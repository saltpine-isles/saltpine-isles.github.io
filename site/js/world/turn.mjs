// Looking at the islands from another side. The camera turns in quarter turns; rather than teach
// every drawing function four directions, view.mjs is handed a turned copy of the world: the same
// islands with every tile, building, road, ship and course moved to where that side would see it.
// The rules never see it, and nothing here reaches the server. The map is square, so a turned one
// has the same shape.
import {W,N,xy,at,size,derive,derived} from './rules.mjs'

// one quarter turn takes tile (x, y) to (W − 1 − y, x), so +x becomes +y
export function spin(q,x,y){for(let k=0;k<q;k++)[x,y]=[W-1-y,x];return [x,y]}
export function unspin(q,x,y){for(let k=0;k<q;k++)[x,y]=[y,W-1-x];return [x,y]}
export function spinDir(q,x,y){for(let k=0;k<q;k++)[x,y]=[-y,x];return [x,y]}
export const unspinDir=(q,x,y)=>spinDir((4-q)%4,x,y)
const tables=[]
// to[tile] is where a tile lands after q quarter turns, from[tile] where a turned tile came from
export function table(q){
 if(!tables[q]){
 const to=new Int32Array(N),from=new Int32Array(N)
 for(let i=0;i<N;i++){const j=at(...spin(q,...xy(i)));to[i]=j;from[j]=i}
 tables[q]={to,from}
 }
 return tables[q]
}
// the anchor (lowest corner) of building n at a once turned
export function anchor(q,a,n,rot){
 const [w,h]=size(n,rot),[x,y]=xy(a),[p,r]=spin(q,x,y),[u,v]=spin(q,x+w-1,y+h-1)
 return at(Math.min(p,u),Math.min(r,v))
}
let last={}
// state s seen from side q: a full copy where drawing looks, sharing what does not move. from maps
// its tiles back to the real ones, was its buildings, src is the real state.
export function turned(s,q){
 if(!q)return s
 if(last.s===s&&last.q===q)return last.out
 const {to,from}=table(q),D=derive(s),move={}
 const grid=(a,A)=>{const out=new A(N);for(let i=0;i<N;i++)out[to[i]]=a[i];return out}
 const keys=o=>{const out={};for(const i in o)out[to[i]]=o[i];return out}
 const b={},was={}
 for(const [a,o] of Object.entries(s.b)){const j=anchor(q,+a,o.n,o.rot);move[a]=j;was[j]=+a;b[j]={...o,rot:((o.rot||0)+q)%4}}
 const ship=p=>({...p,at:to[p.at],path:(p.path||[]).map(i=>to[i]),...(p.goal!=null?{goal:to[p.goal]}:{})})
 const t=Array(N);for(let i=0;i<N;i++)t[to[i]]=s.t[i]
 const out={...s,src:s,q,from,was,t:t.join(''),isle:grid(s.isle,Int16Array),seen:grid(s.seen,Uint8Array),b,roads:keys(s.roads),young:keys(s.young),ships:s.ships.map(ship),merchant:s.merchant&&ship(s.merchant)}
 const occ=new Int32Array(N).fill(-1);for(let i=0;i<N;i++)if(D.occ[i]>=0)occ[to[i]]=move[D.occ[i]]
 const set=x=>new Set([...x].map(i=>to[i])),by=(o,f)=>Object.fromEntries(Object.entries(o).map(([a,v])=>[move[a],f(v)]))
 derived(out,{occ,net:grid(D.net,Uint8Array),conn:new Set([...D.conn].map(a=>move[a])),fields:by(D.fields,l=>l.map(i=>to[i])),forest:by(D.forest,n=>n),
 cap:D.cap,depots:D.depots.map(l=>l.map(a=>move[a])),dock:D.dock.map(set)})
 last={s,q,out,move}
 return out
}
// where building a stands in the turned copy made last
export const moved=a=>last.move?.[a]??-1
