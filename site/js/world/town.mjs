// The world as a place to stand in, for the walk (walk.mjs): which model each building is, how high the land
// lies, and what a person can stand on or bumps into. No drawing here, and nothing that needs a browser.
// Lengths are in tiles, heights too; a model's own heights are in pixels, PX to a tile.
import {W,H,N,xy,at,side,size,footprint,derive,buildings,grove,treeAt,waterside} from './rules.mjs'
import {table} from './turn.mjs'
import {PX,hash} from './scale.mjs'

// --- what stands where: the same choices for the board's Modelled style and for the walk -----------------
export const lodgeOf=(s,i)=>s.isle[i]<0?'logger-pine':treeAt(s,i)=='palm'?'logger-palm':'logger-'+['pine','oak','birch'][grove(s,i)]
// hedges and walls join their like: an arm toward every side (bit k: side k) where another stands, or straight across,
// the way it was turned, for one on its own
export const joined=(s,i,o)=>{let m=0;if(s&&i>=0){const [x,y]=xy(i);[[1,0],[0,1],[-1,0],[0,-1]].forEach(([u,v],k)=>{const j=at(x+u,y+v);if(j>=0&&s.b[j]?.n==o.n)m|=1<<k})}return m||(o.rot%2?10:5)}
export const modelOf=(s,i,o=s.b[i])=>buildings[o.n].joins?o.n+'-'+joined(s,i,o):o.n=='fishery'||o.n=='pearler'?'fishery-pier':o.n=='house'?'house-'+(o.tier||0)+(o.lv>1?'-b':''):o.n=='stonehouse'?'house-0-b':o.n=='warehouse'&&o.lv>1?'warehouse-'+o.lv:o.n=='logger'?lodgeOf(s,i):o.n=='beacon'&&o.lit?'beacon-lit':o.n
// its turn at that model's looks: its own, unless it keeps one from before the list grew (rules.mjs, pin)
export const turnOf=(s,i,o=s.b[i])=>o.kept&&modelOf(s,i,o).replace(/-b$/,'')==o.kept[0]?o.kept[1]:o.v||0
// which small thing of its own a house has (1 to 13, 0 for none): the same for good, and never its neighbours'
export const moreOf=(s,i,o=s.b[i])=>o.n=='house'&&!o.trade?1+((i%W>>1)+(i/W>>1)*5+(s.isle[i]+1)*3)%13:0
const pierSide=(s,i,o)=>{const [w,h]=size(o.n,o.rot),far=!s||s.t[i]!='~';return w>h?far?0:2:far?1:3}
export const sideOf=(s,i,o=s.b[i])=>o.n=='fishery'||o.n=='pearler'?pierSide(s,i,o):buildings[o.n].joins?0:(o.rot||0)%4
// What the buildings by the sea put out on the water (rules.mjs, waterside): the tile → {a, id, v, side}. A world the
// camera turned (turn.mjs) has them where the real one does, so that turning never moves one to another shore.
export const LANDING={fishery:'dock',pearler:'dock',shipyard:'launch',glassworks:'landing'}
export const landing=(s,a,o=s.b[a])=>{const id=LANDING[o.n],p=id&&waterside(s,+a,o);return p?{a:+a,id,v:Math.floor(hash(+a,19)*2),side:p.side,i:p.i}:null}
const shores=new WeakMap()
export function landings(s){
 const D=derive(s);let M=shores.get(D);if(M)return M
 M=new Map()
 if(s.src){const {to}=table(s.q);for(const [i,L] of landings(s.src))M.set(to[i],{...L,side:(L.side+s.q)%4,i:to[i]})}
 else for(const a in s.b){const L=landing(s,a);if(L&&!M.has(L.i))M.set(L.i,L)}
 shores.set(D,M);return M
}
// whose style company c builds in, or null for the common one
export const peopleOf=(s,c)=>{const co=s.co[c];return co?.folk?'reed':co?.style&&co.style!='european'?co.style:null}

// --- a model as something solid -------------------------------------------------------------------------
// Its shapes are sorted into cells, FINE to a tile, each a column of LEVELS bits: one for every pixel of height.
// So there is room under eaves and awnings, and a pier, a hay bale or a roof can be stood on.
const FINE=16,RIM=4,LEVELS=160,WORDS=LEVELS/32
export const STEP=6.6/PX,TALL=11/PX,GIRTH=.055 // what a person steps up without jumping, their height, and half their width
export class Shape{
 constructor(solid){
  const [w,h]=this.plot=[solid.w0,solid.h0];this.w=w*FINE+RIM*2;this.h=h*FINE+RIM*2;this.bits=new Uint32Array(this.w*this.h*WORDS);this.high=0
  for(const {p:[A,B,C]} of solid.tris){
   const far=Math.max(...[[A,B],[B,C],[C,A]].map(([p,q])=>Math.max(Math.abs(p[0]-q[0])*FINE,Math.abs(p[1]-q[1])*FINE,Math.abs(p[2]-q[2])))),n=Math.max(1,Math.min(240,Math.ceil(far*1.3)))
   for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const u=i/n,v=j/n,t=1-u-v;this.fill(A[0]*t+B[0]*u+C[0]*v,A[1]*t+B[1]*u+C[1]*v,A[2]*t+B[2]*u+C[2]*v)}
  }
 }
 cell(x,y){const a=Math.floor(x*FINE)+RIM,b=Math.floor(y*FINE)+RIM;return a<0||b<0||a>=this.w||b>=this.h?-1:(b*this.w+a)*WORDS}
 fill(x,y,z){const k=this.cell(x,y),l=Math.floor(z+1e-6);if(k<0||l<0||l>=LEVELS)return;this.bits[k+(l>>5)]|=1<<(l&31);if(l>this.high)this.high=l}
 // is anything of it at (x, y) between two heights?
 any(x,y,z0,z1){const k=this.cell(x,y);if(k<0)return false;for(let l=Math.max(0,Math.ceil(z0*PX)),e=Math.min(this.high,Math.floor(z1*PX));l<=e;l++)if(this.bits[k+(l>>5)]>>>(l&31)&1)return true;return false}
 // the highest of it at (x, y), up to z; −1 where there is nothing
 top(x,y,z){const k=this.cell(x,y);if(k<0)return -1;for(let l=Math.min(this.high,Math.floor(z*PX));l>0;l--)if(this.bits[k+(l>>5)]>>>(l&31)&1)return l/PX;return -1}
}

// --- the lie of the land ----------------------------------------------------------------------------------
export const WATER=-.06,GRID=4 // the water's level; heights kept to a tile's length
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j),q=(a,b)=>hash(a,b,3);return (q(i,j)*(1-u)+q(i+1,j)*u)*(1-v)+(q(i,j+1)*(1-u)+q(i+1,j+1)*u)*v}
// flat meadows, beaches that slope into the sea, rivers in their beds, and mountains the higher the wider
// rock: which tiles are mountain; at(i, j): the height at a point of the grid
export function lie(s){
 const {occ}=derive(s),wet=g=>g=='~'||g=='?'
 const land=(x,y)=>x<0||y<0||x>=W||y>=H||wet(s.t[y*W+x])?0:1,bed=(x,y)=>{if(x<0||y<0||x>=W||y>=H)return 0;const i=y*W+x;return s.t[i]=='='||wet(s.t[i])&&side(i).some(j=>s.t[j]=='=')?1:0}
 const rock=new Uint8Array(W*H);for(let i=0;i<W*H;i++)rock[i]=(s.t[i]=='^'||s.t[i]=='*')&&occ[i]<0&&!s.roads[i]?1:0
 const blend=(f,x,y)=>{const a=x-.5,b=y-.5,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;return (f(i,j)*(1-u)+f(i+1,j)*u)*(1-v)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*v}
 // the distance from a point to the nearest ground that is no mountain
 const inside=(x,y)=>{let d=4.5;const i=Math.floor(x),j=Math.floor(y);for(let r=0;r<=4&&r-1<d;r++)for(let b=j-r;b<=j+r;b++)for(let a=i-r;a<=i+r;a++){if(Math.max(Math.abs(a-i),Math.abs(b-j))!=r||a>=0&&b>=0&&a<W&&b<H&&rock[b*W+a])continue;d=Math.min(d,Math.hypot(Math.max(a-x,0,x-a-1),Math.max(b-y,0,y-b-1)))}return d}
 const at=(i,j)=>{
  const x=i/GRID,y=j/GRID,tx=Math.floor(x),ty=Math.floor(y);let L=0
  for(let b=ty-1;b<=ty+1&&!L;b++)for(let a=tx-1;a<=tx+1;a++)if(land(a,b)){L=1;break}
  let h=-.3
  if(L){h=-.3+.3*smooth(.02,.25,blend(land,x,y));const R=blend(bed,x,y);if(R>.4)h-=.17*smooth(.42,.8,R)*(h+.3)/.3}
  if(h>-.01&&tx<W&&ty<H&&(rock[ty*W+tx]||i%GRID==0&&tx&&rock[ty*W+tx-1]||j%GRID==0&&ty&&rock[(ty-1)*W+tx])){const d=inside(x,y);if(d>0)h+=1.15*Math.pow(d,1.12)*(.62+.45*noise(x*1.1,y*1.1)+.4*Math.abs(noise(x*2.3+9,y*2.3)-.5)+.12*hash(i,j,8))}
  return h
 }
 return {rock,at}
}
export function heights(s){
 const {rock,at}=lie(s),n=W*GRID+1,m=H*GRID+1,z=new Float32Array(n*m);for(let j=0;j<m;j++)for(let i=0;i<n;i++)z[j*n+i]=at(i,j)
 return {z,n,m,rock}
}

// --- the world to walk in ---------------------------------------------------------------------------------
// where a point of the plot lies: a building drawn from side k is turned k quarters about its middle
const turned=(k,x,y)=>k==1?[-y,x]:k==2?[-x,-y]:k==3?[y,-x]:[x,y]
export class Town{
 // shape(at): the Shape standing at a building's tile, or null while there is none
 afloat=()=>null // the Shape of what a building put out on the water
 sunk=()=>0 // how deep a building has sunk into the ground, in tiles: for a game (walk.mjs)
 constructor(s,shape){this.shape=shape;this.take(s)}
 take(s){
  this.s=s;const key=[s.id,s.ver,s.t].join('|');if(key==this.key)return false
  this.key=key;this.D=derive(s);this.out=landings(s);this.land=heights(s);this.trees=new Map();this.fences=this.fenced();return true
 }
 pasture(a){return ['wool','milk','meat'].includes(buildings[this.s.b[a].n].crop)}
 // a fence round each farm's grazing land, open toward roads and the farm itself: tile → [its right edge, its lower edge]
 fenced(){
  const F=new Map(),{occ,fields}=this.D,s=this.s
  for(const [a_,l] of Object.entries(fields)){
   const a=+a_;if(!this.pasture(a))continue
   const own=new Set(l),put=(i,k)=>{const f=F.get(i)||[0,0];f[k]=1;F.set(i,f)}
   for(const i of l){const [x,y]=xy(i);for(const [j,e,k] of [[at(x+1,y),i,0],[at(x-1,y),at(x-1,y),0],[at(x,y+1),i,1],[at(x,y-1),at(x,y-1),1]])if(j>=0&&!own.has(j)&&occ[j]!=a&&!s.roads[j]&&'.T'.includes(s.t[j])&&occ[j]<0)put(e,k)}
  }
  return F
 }
 ground(x,y){
  const {z,n,m}=this.land,a=Math.max(0,Math.min(n-1.001,x*GRID)),b=Math.max(0,Math.min(m-1.001,y*GRID)),i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,k=j*n+i
  return (z[k]*(1-u)+z[k+1]*u)*(1-v)+(z[k+n]*(1-u)+z[k+n+1]*u)*v
 }
 // the trees of a wood's tile: {x, y, k (size), kind, seed}; saplings grow
 wood(i,grow){
  const s=this.s;if(s.t[i]!='T'||this.D.occ[i]>=0||s.roads[i])return []
  const young=s.young?.[i],k0=young==null?1:.3+.6*Math.min(1,(s.tick-young)/(grow||1));let l=young==null&&this.trees.get(i);if(l)return l
  const [x,y]=xy(i),kind=treeAt(s,i),n=young==null?2+(hash(i,1)>.55):1;l=[]
  for(let q=0;q<n;q++)l.push({x:x+(n<2?.5:.2+(q%2)*.52+hash(i,q,2)*.14),y:y+(n<2?.5:(q<2?.18+q*.5:.12+hash(i,5)*.2)+hash(i,q,4)*.16),k:k0*(q==2?.55:.82+hash(i,q,6)*.38),kind,seed:Math.floor(hash(i,q,7)*3)})
  if(young==null)this.trees.set(i,l);return l
 }
 // every solid thing on the tiles round (x, y): [shape, x and y on its plot, how deep it has sunk]
 *near(x,y){
  let last=-1
  for(const [a,b] of [[x,y],[x-.12,y],[x+.12,y],[x,y-.12],[x,y+.12]]){
   const i=at(Math.floor(a),Math.floor(b)),o=i<0?-1:this.D.occ[i];if(i>=0&&o<0&&last!=-2-i&&this.out.has(i)){last=-2-i;const L=this.out.get(i),S=this.afloat(L);if(S){const [ox,oy]=xy(i),[u,v]=turned((4-L.side)%4,x-ox-.5,y-oy-.5);yield [S,u+.5,v+.5,0]}continue}if(o<0||o==last)continue
   last=o;const S=this.shape(o);if(!S)continue
   const B=this.s.b[o],[w,h]=size(B.n,B.rot),[ox,oy]=xy(o),[u,v]=turned((4-sideOf(this.s,o))%4,x-ox-w/2,y-oy-h/2);yield [S,u+S.plot[0]/2,v+S.plot[1]/2,this.sunk(o)]
  }
 }
 bridge(x,y){const i=at(Math.floor(x),Math.floor(y));return i>=0&&this.s.t[i]=='='&&this.s.roads[i]?i:-1}
 // what a foot at (x, y) comes to rest on, no higher than z
 floor(x,y,z){let f=this.ground(x,y);if(this.bridge(x,y)>=0)f=Math.max(f,DECK);for(const [S,u,v,d] of this.near(x,y))f=Math.max(f,S.top(u,v,z+d)-d);return f}
 // is there something between two heights over (x, y)?
 solid(x,y,z0,z1){
  for(const [S,u,v,d] of this.near(x,y))if(S.any(u,v,z0+d,z1+d))return true
  const tx=Math.floor(x),ty=Math.floor(y)
  if(this.fences.size&&z0<RAIL){for(const [i,k,d] of [[at(tx,ty),0,tx+1-x],[at(tx-1,ty),0,x-tx],[at(tx,ty),1,ty+1-y],[at(tx,ty-1),1,y-ty]])if(d<.02&&i>=0&&this.fences.get(i)?.[k])return true}
  for(let b=ty-1;b<=ty+1;b++)for(let a=tx-1;a<=tx+1;a++){const i=at(a,b);if(i>=0&&this.s.t[i]=='T')for(const T of this.wood(i))if(Math.hypot(T.x-x,T.y-y)<.045*T.k+.005&&z0<.4*T.k)return true}
  return false
 }
 // may a person whose feet are at z be here?
 room(x,y,z){for(let k=0;k<8;k++){const a=k*Math.PI/4;if(this.solid(x+Math.cos(a)*GIRTH,y+Math.sin(a)*GIRTH,z+STEP,z+TALL))return false}return x>.2&&y>.2&&x<W-.2&&y<H-.2}
 // a step of a walker p {x, y, z, vz}: slides along what is in the way
 move(p,dx,dy){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.03)),stuck=!this.room(p.x,p.y,p.z);dx/=n;dy/=n
  for(let k=0;k<n;k++)for(const [a,b] of [[dx,0],[0,dy]]){
   if(!a&&!b)continue
   const x=p.x+a,y=p.y+b,up=this.floor(x,y,p.z+STEP),z=Math.max(p.z,up);if(stuck||this.room(x,y,z)){p.x=x;p.y=y;p.z=z}
  }
 }
}
export const DECK=.035,RAIL=8/PX
// the four sides of tile i that lead to the tiles in links, as the road sheet's bits: 1 −y, 2 +x, 4 +y, 8 −x
export const armsOf=(i,links)=>links.reduce((m,j)=>m|(j-i==-W?1:j-i==1?2:j-i==W?4:8),0)
// Every building beside a road has one way in: from the road tile nearest its door, or failing that nearest the
// middle of another side; halls, outposts and warehouses one from every road. arms: road tile → the building tiles its
// dirt runs to; doors: building → its road tile; stubs: building tile → where its roads are, as bits (armsOf)
export function doorways(s){
 const arms=new Map(),doors=new Map(),stubs=new Map(),real=i=>s.from?s.from[i]:i,lead=(r,j)=>{arms.set(r,[...arms.get(r)||[],j]);stubs.set(j,(stubs.get(j)||0)|armsOf(j,[r]))}
 for(const [a_,o] of Object.entries(s.b)){
  const a=+a_,all=buildings[o.n].depot
  const [w,h]=size(o.n,o.rot),[x,y]=xy(a),mx=x+(w-1)/2,my=y+(h-1)/2;let front=[0,1],best=null,bd=1e9;for(let k=0;k<(o.rot||0)%4;k++)front=[-front[1],front[0]]
  for(const j of footprint(a,o.n,o.rot)||[])for(const r of side(j)){
   if(!s.roads[r]||s.t[r]=='='||s.t[j]=='~'||s.t[j]=='?')continue
   if(all){lead(r,j);continue}
   const [u,v]=xy(j),[p,q]=xy(r),dx=p-u,dy=q-v,off=dx?Math.abs(v-my):Math.abs(u-mx),n=(dx==front[0]&&dy==front[1]?0:9)+off+real(j)/N/9
   if(n<bd){bd=n;best=[r,j]}
  }
  if(best){doors.set(a,best[0]);lead(...best)}
 }
 return {arms,doors,stubs}
}
// a place to begin: an open road tile near i, or near any of a list of tiles
export function start(s,i){
 const [x,y]=xy(i),{occ}=derive(s);let best=i,bd=1e9
 for(let b=y-9;b<=y+9;b++)for(let a=x-9;a<=x+9;a++){const j=at(a,b);if(j<0||occ[j]>=0||!'.='.includes(s.t[j])||s.t[j]=='='&&!s.roads[j])continue;const d=Math.hypot(a-x,b-y)-(s.roads[j]?2.5:0);if(d<bd){bd=d;best=j}}
 return best
}
// the towns there are to walk round, those of company c first: [{k (island), i (a tile), name, by}]
export function towns(s,c){
 const D=derive(s),l=[];s.isles.forEach((I,k)=>{const a=D.depots[k].find(a=>s.b[a].n=='hall')??D.depots[k][0];if(a!=null)l.push({k,i:a,name:I.name,owner:I.owner,by:s.co[I.owner]?.name||''})})
 return l.sort((a,b)=>(b.owner===c)-(a.owner===c)||a.k-b.k)
}
