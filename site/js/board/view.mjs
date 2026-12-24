// The board: camera, picking, ships' ways, marks, labels and the corner map, with the two charts from straight above,
// Facts and Flat (flat.mjs). It needs no picture and no model. The island seen from the side is a part of its own,
// island.mjs, which enters itself in `side` when it is loaded; without it there are the two charts.
import {W,H,N,xy,near,side as beside,gradeAt,driven,treeAt,buildings,size,derive,goods,BEACON,tiers,trades} from '../world/rules.mjs'
import {joined,peopleOf,doorways,landing,landings} from '../world/town.mjs'
import * as Flat from './flat.mjs'
import {Life} from './life.mjs'
import {turned,table,spin,spinDir,anchor,moved} from '../world/turn.mjs'
// What the island part offers: islands(E) paints it, after() once the labels are on; icon(), far(), steps(), sky(), swung();
// dress(), wears(), rocks() and rev() for what a tile shows; styleOf(), designOf() and likeOf() for the panels
export const side={}
export const styleOf=(s,c)=>side.styleOf?side.styleOf(s,c):peopleOf(s,c),designOf=a=>side.designOf?.(a),likeOf=(s,a)=>side.likeOf?.(s,a)||''
export const life=Object.assign(new Life(),{at:0}) // people and carts on the roads, the same on every board; at: when they last moved

let c
export const U=40
function at(x,y,z,fn){c.save();c.translate(x,y);c.scale(z,z);fn();c.restore()}
let homed=null,homeMap=new Map()
export function homes(s){if(homed!==s){homed=s;homeMap=new Map([...derive(s).crew].flatMap(([a,l])=>l.map(h=>[h,{trade:trades[s.b[a].n],at:a}])))}return homeMap}
export const herds={wool:'sheep',milk:'goat',meat:'cow'}
export function icon(canvas,n,rot=0,style=null){
 if(side.icon)return side.icon(canvas,n,rot,style)
 const c=canvas.getContext('2d'),cw=canvas.width,ch=canvas.height;c.clearRect(0,0,cw,ch) // as the Flat board shows it
 if(n=='wagon')return Flat.wagon(c,cw/2,ch/2,cw*.6,0,'#e0703a')
 if(n=='ship'||n=='boat')return Flat.ship(c,cw/2,ch/2,cw*(n=='boat'?.55:.75),0,'#e0703a')
 if(n=='road'){c.fillStyle='#e4cb93';c.fillRect(cw*.1,ch*.4,cw*.8,ch*.2);return}
 const [w,h]=size(n,rot),q=Math.min((cw-8)/w,(ch-8)/h,46);Flat.building(c,{n,rot,tier:0,pop:1,lv:n=='stonehouse'?2:1,arms:buildings[n].joins?5:0},(cw-w*q)/2,(ch-h*q)/2,w,h,q,'#e0703a',()=>false,style)
}
// how far the Great Beacon has risen, 0 to 1
export const raised=o=>Object.entries(BEACON.goal).reduce((a,[g,v])=>a+Math.min(1,(o.fund?.[g]||0)/v),0)/4
// --- the boards --------------------------------------------------------------------
const abbr={hall:'Ha',outpost:'Op',warehouse:'Wh',road:'#',market:'Mk',chapel:'Ch',tavern:'Tv',logger:'Lg',fishery:'Fi',pigfarm:'Pg',quarry:'Qu',mine:'Mi',grainfarm:'Gr',cottonfarm:'Co',canefarm:'Ca',orchard:'Or',glassworks:'Gl',cartwright:'Ct',bookkeeper:'Bo',taxkeeper:'Tx',gamehall:'Gh',distillery:'Di',mill:'Wm',bakery:'Bk',weaver:'Wv',refinery:'Su',smelter:'Sm',toolsmith:'Ts',artisan:'Fn',sheepfarm:'Sh',ranch:'Cw',knitter:'Kn',goatfarm:'Go',dairy:'Dy',apiary:'Ap',cabinet:'Cm',shipyard:'Sy',pearler:'Pd',beacon:'GB',flowers:'Fl',bench:'Be',hedge:'He',crates:'Cr',wall:'Wa',bunting:'Bu',fountain:'Fo',statue:'St',palisade:'Pa',tower:'Ft'}
export const legend=Object.entries(abbr).filter(([n])=>n!='road').map(([n,a])=>a+' '+buildings[n].name).join('\n')
let memo={s:null},prep_=null
export function prepare(s){
 if(memo.s===s)return memo
 const D=derive(s),crop=new Map(),herd=new Map(),sum=s.isles.map(()=>({n:0,x:0,y:0,top:1e9,row:1e9}))
 for(const [a,list] of Object.entries(D.fields))for(const j of list){crop.set(j,buildings[s.b[a].n].crop);herd.set(j,+a)}
 for(let i=0;i<N;i++){const L=sum[s.isle[i]];if(!L)continue;const u=i%W,v=(i-u)/W;L.x+=u;L.y+=v;L.n++;if(u+v<L.top)L.top=u+v;if(v<L.row)L.row=v}
 const label=sum.flatMap((L,k)=>L.n?[{k,x:L.x/L.n,y:L.y/L.n,top:L.top,row:L.row}]:[])
 memo={s,D,crop,herd,label,look:null,...doorways(s)}
 return memo
}
// which houses a service at center (tile coords) on island k reaches: house anchor → true when
// reached, false when out of reach but it (or its next tier) needs that service
export function reach(s,n,center,k){
 const out=new Map(),r=buildings[n].serve,D=derive(s)
 const served=a=>Object.entries(s.b).some(([k2,o])=>{if(o.n!=n||s.isle[k2]!=k||!D.conn.has(+k2))return false;const [u,v]=xy(+k2),[w,h]=size(n,o.rot),[x,y]=xy(a);return Math.hypot(u+(w-1)/2-x-.5,v+(h-1)/2-y-.5)<=r})
 for(const [a,b] of Object.entries(s.b)){
 if(b.n!='house'||s.isle[a]!=k)continue
 const [x,y]=xy(+a),inside=Math.hypot(x+.5-center[0],y+.5-center[1])<=r
 // a house another one serves already is no loss: only those left without are marked
 if(inside||[tiers[b.tier],tiers[b.tier+1]].some(T=>T?.services.includes(n))&&!served(+a))out.set(+a,inside)
 }
 return out
}
// the screen heading of a move by (dx, dy) tiles: one of five sprites, mirrored for the left-hand ones
const headingOf=([dx,dy])=>{const sx=Math.sign(dx-dy),sy=Math.sign(dx+dy);return {h:sy>0?(sx?'downright':'down'):sy<0?(sx?'upright':'up'):'right',flip:sx<0}}

// Draw world s0 on a canvas. v0 is the view: x, y (the tile in the middle), zoom, flat (the Facts
// board), turn (quarter turns of the camera), over and focus (tiles); draw adds pick, screen,
// hitShip and hitTrader to it. Everything in and out is in real tiles: a turned camera draws a
// turned copy of the world (turn.mjs), and only here does anyone need to know.
let lastTurn=0
export function draw(canvas,s0,v0,t,o0={}){const t0=performance.now();draw_(canvas,s0,v0,t,o0);if(!o0.inset)stats.draw=performance.now()-t0}
function draw_(canvas,s0,v0,t,o0){
 const q=v0.turn||0,o={...o0},course=Object.entries(o0.course||{})
 o.head={};for(const [k,[dx,dy]] of course)o.head[k]=headingOf(spinDir(q,dx,dy))
 if(!o0.inset&&q!=lastTurn){lastTurn=q;side.swung?.()}
 if(o.ghost?.name&&o.ghost.tiles?.length){const g=o.ghost,L=landing(s0,g.anchor,{n:g.name,rot:g.rot});if(L)o.ghost={...g,shore:{...L,side:(L.side+q)%4,i:q?table(q).to[L.i]:L.i}}}
 if(!q)return paint(canvas,s0,v0,t,o)
 const s=turned(s0,q),{to,from}=table(q),tile_=i=>i>=0?to[i]:-1,tiles=l=>l?.map(i=>to[i])
 const [x,y]=spin(q,v0.x,v0.y),v={...v0,x,y,over:tile_(v0.over),focus:tile_(v0.focus)}
 if(o.ring>=0)o.ring=moved(o.ring)
 o.path=tiles(o.path);if(o.goal!=null)o.goal=to[o.goal]
 if(o.glide)o.glide={f:o.glide.f,road:Object.fromEntries(Object.entries(o.glide.road||{}).map(([k,at])=>[k,spin(q,...at)])),from:Object.fromEntries(Object.entries(o.glide.from).map(([k,i])=>[k,to[i]]))}
 if(o.ghost?.name){const g=o.ghost;o.ghost={...g,anchor:anchor(q,g.anchor,g.name,g.rot),rot:((g.rot||0)+q)%4,tiles:tiles(g.tiles),fields:tiles(g.fields),ring:tiles(g.ring),center:g.center&&spin(q,...g.center)}}
 if(o.plan)o.plan={...o.plan,tiles:tiles(o.plan.tiles),path:tiles(o.plan.path),box:tiles(o.plan.box),at:tile_(o.plan.at)}
 paint(canvas,s,v,t,o)
 v0.pick=(a,b)=>{const i=v.pick(a,b);return i<0?i:from[i]}
 v0.screen=i=>v.screen(to[i]);v0.hitShip=v.hitShip;v0.hitTrader=v.hitTrader
}

export const stats={baked:0,ms:0,mode:'',draw:0,shown:0,bare:0,due:0,pieces:0} // draw: milliseconds the last frame took; shown, bare, due: the far view's pieces on screen, those without any picture, those to paint again
// a number per tile that changes when anything still about its picture does
export function looks_(s,P){
 const rev=side.rev?.()||0;if(P.look&&P.lookN===rev)return P.look
 const look=new Int32Array(N),{D,crop}=P,num=str=>{let h=7;for(let k=0;k<str.length;k++)h=h*31+str.charCodeAt(k)|0;return h}
 for(let i=0;i<N;i++)look[i]=s.t.charCodeAt(i)*17+(s.roads[i]?5+gradeAt(s,i)*1009+beside(i).reduce((t,j,k)=>t+gradeAt(s,j)*(k+1)*401,0):0)+(s.isle[i]+2)*131
 for(const [i,g] of crop)look[i]+=num(g)
 for(const [i,l] of P.arms)for(const j of l)look[i]+=(j-i+W+1)*7919
 for(const [j,w] of P.stubs)look[j]+=w*6151+beside(j).reduce((t,q,k)=>t+gradeAt(s,q)*(k+1)*401,0)
 for(let i=0;i<N;i++)if(D.occ[i]>=0)look[i]+=D.occ[i]*3+1
 P.soil=look.slice() // what the ground itself shows, whatever the buildings on it wear
 for(const i in s.young||{})look[i]+=999
 side.dress?.(s)
 for(let i=0;i<N;i++)if(D.occ[i]>=0){const b=s.b[D.occ[i]];look[i]+=num((side.wears?.(s,D.occ[i])||b.n)+b.rot+(b.tier||0)+(b.lv||1)+(b.lit?'l':b.n=='beacon'?Math.floor(raised(b)*3):'')+(b.pop>0?'p':''))}
 for(const [i,L] of landings(s))look[i]+=num(L.id+L.side+L.v)
 side.rocks?.(s,look)
 P.lookN=side.rev?.()||0;return P.look=look
}
// how near the shore a sea tile lies: 2 beside it, 1 a tile further, 0 open water
export function depth_(s,i){const m=prep_.depth??=new Int8Array(N).fill(-1);if(m[i]<0){const dry=j=>!'?~'.includes(s.t[j]);m[i]=near(i).some(dry)?2:near(i,2).some(dry)?1:0}return m[i]}
// Close by, the ground (grass, fields, roads, sea, shore) is by far the most to draw and hardly ever changes: it is
// painted once, a margin larger than the window, and slid along with the camera until something on it changes.
// While the zoom is changing it is drawn directly.
let soil=null,soilZ=0
// The ground as one kept picture, a margin larger than the window: pasted while the view slides, painted again when what
// lies on it changed. g: {key, s, z, X0, Y0 (where the origin is on screen), w, h, d, back: the paint under it, n: a
// number that changes when its pictures do, look(): a number per tile, tiles(mw,mh), draw(ctx, tiles, pos)}
export function floor(g){
 const {s,z,X0,Y0,w,h,d,key,n=0}=g;if(z!==soilZ){soilZ=z;return false}
 const mw=Math.ceil(w*.2),mh=Math.ceil(h*.2),sum=list=>{const look=g.look();let k=n;for(const i of list)k=Math.imul(k,31)+look[i]|0;return k}
 if(soil?.key===key&&(soil.of!==s||soil.n!==n)){soil.of=s;soil.n=n;if(sum(soil.list)!==soil.sig)soil.key=''}
 if(soil?.key!==key||Math.abs(X0-soil.X0)>mw-2||Math.abs(Y0-soil.Y0)>mh-2){
  const cv=soil?.cv||document.createElement('canvas'),W2=Math.round((w+2*mw)*d),H2=Math.round((h+2*mh)*d);if(cv.width!=W2||cv.height!=H2){cv.width=W2;cv.height=H2}
  const q=cv.getContext('2d'),list=g.tiles(mw,mh);q.setTransform(d,0,0,d,0,0);q.globalAlpha=1;q.fillStyle=g.back;q.fillRect(0,0,w+2*mw,h+2*mh)
  try{g.draw(q,list,(x,y)=>{const [a,b]=g.pos(x,y);return [a+mw,b+mh]},mw,mh)}finally{q.imageSmoothingEnabled=true;q.imageSmoothingQuality='high'}
  soil={cv,key,of:s,n,list,sig:sum(list),X0,Y0};stats.grounds=(stats.grounds||0)+1
 }
 g.c.drawImage(soil.cv,Math.round((X0-soil.X0-mw)*d)/d,Math.round((Y0-soil.Y0-mh)*d)/d,soil.cv.width/d,soil.cv.height/d);return true
}
// How large the board is drawn, for a zoom and a window. Pixel art is shown in whole pixels: from life size up, the
// simple style's zoom goes in steps
const rawZoom=(v,w,h)=>v.zoom*(v.flat?1:Math.min(1.35,w/1100,h/605)),dots=()=>1.25*Math.min(2,devicePixelRatio)
const stepped=(v,w,h)=>!v.flat&&!!side.steps?.()&&rawZoom(v,w,h)*dots()>=.9
export const zoomOf=(v,w,h)=>{const z=rawZoom(v,w,h);return stepped(v,w,h)?Math.max(1,Math.round(z*dots()))/dots():z}
export const tileOf=(v,w,h)=>zoomOf(v,w,h)*(v.flat?29:U) // a tile's side on screen
// since when each ship, and the trader after them, has been at rest: in frames, Infinity while under way
let rested=[],restN=0
function restingSince(s,o){
 restN++;const all=[...s.ships,...s.merchant?[s.merchant]:[]],first=!rested.length
 return rested=all.map((p,k)=>p.path?.length||(k<s.ships.length?o.glide?.from[k]:o.glide?.from.trader)!=null?Infinity:rested[k]<Infinity?rested[k]:first?k/1e3:restN)
}
function paint(canvas,s,v,t,o){
 c=canvas.getContext('2d');
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio)
 if(canvas.width!=Math.round(w*d)||canvas.height!=Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 c.setTransform(d,0,0,d,0,0);c.globalAlpha=1;c.fillStyle=v.flat?'#101d21':side.sky();c.fillRect(0,0,w,h)
 const {D,crop,label}=prep_=prepare(s),flat=v.flat
 const z=zoomOf(v,w,h),u=flat?29:U,steps=stepped(v,w,h)
 const far=!flat&&side.far(z,w,h)
 const whole=q=>steps?Math.round(q*d)/d:q,X0=whole(w/2-z*u*(v.x-v.y)),Y0=whole(h/2-z*u*(v.x+v.y)/2)
 const pos=(x,y)=>flat?[w/2+z*u*(x-v.x),h/2+z*u*(y-v.y)]:[X0+z*u*(x-y),Y0+z*u*(x+y)/2]
 const posI=i=>pos(i%W,Math.floor(i/W))
 v.pick=(a,b)=>{const x=(a-w/2)/(u*z),y=(b-h/2)/(u*z),i=Math.round(v.x+(flat?x:y+x/2)),j=Math.round(v.y+(flat?y:y-x/2));return i<0||i>=W||j<0||j>=H?-1:i+j*W}
 v.screen=posI
 // ships glide from the tile they left toward the one they reached, over one tick
 // a ship beside land sits out toward open water, so its hull and stern stay off the shore
 const berth=i=>{
 const [x,y]=xy(i);let dx=0,dy=0
 for(const j of near(i))if(!'~?'.includes(s.t[j])){const [u,w]=xy(j);dx+=u-x;dy+=w-y}
 const n=Math.hypot(dx,dy),k=flat||!n?0:-.32/n,[px,py]=posI(i)
 return [px+z*u*(dx-dy)*k,py+z*u*(dx+dy)/2*k]
 }
 const slide=(i,from)=>{if(from==null||!o.glide)return berth(i);const [x,y]=xy(i),[fx,fy]=xy(from);if(Math.abs(x-fx)>1||Math.abs(y-fy)>1)return berth(i);const a=berth(from),b=berth(i),f=o.glide.f;return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]}
 const roll_=(p,from)=>{const [x,y]=driven(p),f=from?o.glide.f:1;return pos(x+((from?.[0]??x)-x)*(1-f),y+((from?.[1]??y)-y)*(1-f))}
 const shipXY=s.ships.map((p,k)=>p.cart?roll_(p,o.glide?.road?.[k]):slide(p.at,o.glide?.from[k]))
 const traderXY=s.merchant&&slide(s.merchant.at,o.glide?.from.trader)
 // ships whose ways cross steer around each other: any two closer than a hull are eased apart. One at rest stays
 // where she is and the other gives way; of two at rest, the one that came later
 // (they never rest on one tile: rules.mjs, claims)
 {
 const all=traderXY?[...shipXY,traderXY]:shipXY,since=restingSince(s,o),q=z*u,min=flat?.8:1.25
 for(let pass=0;pass<2;pass++)for(let a=0;a<all.length;a++)for(let b=a+1;b<all.length;b++){
 if(s.ships[a]?.hidden||s.ships[b]?.hidden||s.ships[a]?.cart||s.ships[b]?.cart)continue
 let dx=(all[b][0]-all[a][0])/q,dy=(all[b][1]-all[a][1])/q*(flat?1:2),n=Math.hypot(dx,dy)
 if(n>=min)continue
 const gap=min-n;if(n<.01){dx=1;dy=0;n=1}
 const m=gap/n,ox=dx*m*q,oy=dy*m*q/(flat?1:2),k=since[a]===since[b]?.5:since[a]>since[b]?1:0 // k: how much of it is a's to give
 all[a][0]-=ox*k;all[a][1]-=oy*k;all[b][0]+=ox*(1-k);all[b][1]+=oy*(1-k)
 }
 }
 // far out a ship is drawn, and clicked, no smaller than this
 const sz=flat?z:Math.max(z,Math.min(.34,.16+z))
 v.hitShip=(x,y)=>shipXY.findIndex(([sx,sy],k)=>!s.ships[k].hidden&&Math.abs(x-sx)<(flat?14:24)*sz&&y>sy-(flat?14:46)*sz&&y<sy+12*sz)
 v.hitTrader=(x,y)=>!!traderXY&&Math.abs(x-traderXY[0])<(flat?14:28)*sz&&y>traderXY[1]-(flat?14:52)*sz&&y<traderXY[1]+14*sz
 const col=i=>s.co[s.isles[s.isle[i]]?.owner]?.color
 const ghost=o.ghost,gset=new Set(ghost?.tiles||[]),fset=new Set(ghost?.fields||[]),rset=new Set((ghost?.ring||[]).filter(j=>!'~?'.includes(s.t[j])))
 const route=new Set(o.path||[])
 // a road being drawn, or an area being marked: its tiles blink until the button is let go
 const plan=o.plan,pset=new Set(plan?.tiles||[]),blink=.45+.35*Math.sin(t*7),hue=plan&&{ok:'#ffe27a',err:'#ff6a5a',clear:'#ffb35a',unroad:'#ff9a6a',pave:'#e6e2d6',plant:'#8fe08a',upgrade:'#9ad8ff'}[plan.err?'err':plan.op||'ok']
 // service reach to show: the building being placed, else a selected service building
 let near_=null
 if(ghost?.radius||ghost?.zone)near_={n:ghost.name,center:ghost.center,k:s.isle[ghost.anchor],r:ghost.radius||ghost.zone}
 else if(o.ring>=0&&s.b[o.ring]){const a=o.ring,b=s.b[a];const r=buildings[b.n].serve||buildings[b.n].zone;if(r){const [ww,hh]=size(b.n,b.rot),[x,y]=xy(a);near_={n:b.n,center:[x+(ww-1)/2,y+(hh-1)/2],k:s.isle[a],r}}}
 const reached=near_&&buildings[near_.n].serve?reach(s,near_.n,near_.center,near_.k):new Map()
 // drawn over everything: the reach ring; in Facts, and far out, also house footprints, reached
 // green and out of reach red (close by the houses themselves are tinted, and the service building gold)
 const showReach=()=>{
 if(!near_)return
 const r=near_.r,[cx,cy]=pos(...near_.center)
 c.strokeStyle='#ffe69bcc';c.lineWidth=2;c.setLineDash([6,6]);c.beginPath()
 if(flat)c.arc(cx,cy,r*u*z,0,7);else c.ellipse(cx,cy,r*u*z*Math.SQRT2,r*u*z*Math.SQRT2/2,0,0,7)
 c.stroke();c.setLineDash([])
 if(flat||far)for(const [a,ok] of reached){
 const [x,y]=xy(a),pts=[[x-.5,y-.5],[x+1.5,y-.5],[x+1.5,y+1.5],[x-.5,y+1.5]].map(([p,q])=>pos(p,q))
 c.beginPath();pts.forEach(([p,q])=>c.lineTo(p,q));c.closePath()
 c.fillStyle=ok?'#7fe08a66':'#ff6a5a66';c.fill()
 c.strokeStyle=ok?'#9dffa8':'#ff8a7a';c.lineWidth=2;c.stroke()
 }
 c.lineWidth=1
 }
 // the line between two companies' shares of one island: a dashed border along the tile edges
 const borders=list=>{
 c.strokeStyle='#fff4c8b0';c.lineWidth=Math.max(1,2*z);c.setLineDash([5*z+1,4*z+1]);c.beginPath()
 for(const i of list){
 const k=s.isle[i];if(k<0||s.t[i]=='~')continue
 const [x,y]=[i%W,Math.floor(i/W)]
 for(const [j,a,b] of [[x+1<W?i+1:-1,[x+.5,y-.5],[x+.5,y+.5]],[i+W<N?i+W:-1,[x-.5,y+.5],[x+.5,y+.5]]])if(j>=0&&s.isle[j]>=0&&s.isle[j]!=k&&s.t[j]!='~'){c.moveTo(...pos(...a));c.lineTo(...pos(...b))}
 }
 c.stroke();c.setLineDash([]);c.lineWidth=1
 }
 // the outline of an area being dragged
 const boxed=()=>{
 const [[a,b],[p,q]]=plan.box.map(xy),x0=Math.min(a,p)-.5,y0=Math.min(b,q)-.5,x1=Math.max(a,p)+.5,y1=Math.max(b,q)+.5
 c.strokeStyle='#fff3c4e0';c.lineWidth=2;c.setLineDash([8,6]);c.lineDashOffset=-t*18;c.beginPath();for(const e of [[x0,y0],[x1,y0],[x1,y1],[x0,y1]])c.lineTo(...pos(...e));c.closePath();c.stroke();c.setLineDash([]);c.lineWidth=1
 }
 const shared=s.isles.some(I=>I.of!=null||I.four)
 const visible=(x,y)=>x>-120&&x<w+120&&y>-140&&y<h+200
 if(flat&&v.plain!='facts'&&!o.inset){
 const q=u*z,X=w/2-q*v.x,Y=h/2-q*v.y
 const tiles=(mw,mh)=>{const l=[],x0=Math.max(0,Math.floor((-mw-X)/q-1)),x1=Math.min(W-1,Math.ceil((w+mw-X)/q+1)),y0=Math.max(0,Math.floor((-mh-Y)/q-1)),y1=Math.min(H-1,Math.ceil((h+mh-Y)/q+1));for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(s.t[y*W+x]!='?')l.push(y*W+x);return l}
 const env={D,crop,herd:prep_.herd,tree:i=>treeAt(s,i),depth:i=>depth_(s,i),color:col,arms:prep_.arms,people:a=>peopleOf(s,s.isles[s.isle[a]]?.owner),shores:landings(s),joins:(a,o)=>buildings[o.n].joins?{...o,arms:joined(s,a,o)}:null},draw_=(list,at_)=>Flat.board(c,s,list,at_,q,env),turn=v.turn||0
 stats.mode='flat'
 if(!floor({c,pos,key:[(s.src||s).id,'flat',turn,z,w,h,d].join(),s,z,X0:X,Y0:Y,w,h,d,back:'#101d21',look:()=>looks_(s,prep_),tiles,draw:(ctx,list,pos)=>{const main=c;c=ctx;try{draw_(list,pos)}finally{c=main}}}))draw_(tiles(0,0),pos)
 const mark=(i,color,inn=0)=>{const [x,y]=posI(i);c.fillStyle=color;c.fillRect(x-q/2+inn,y-q/2+inn,q-2*inn,q-2*inn)}
 for(const i of rset)if(!gset.has(i)&&!fset.has(i))mark(i,'#0a151a55')
 for(const i of fset)mark(i,'#ffe08a88',1)
 for(const i of route)mark(i,'#fff3aa',q*.38)
 if(pset.size){c.globalAlpha=blink;for(const i of pset)mark(i,hue);c.globalAlpha=1}
 for(const [a,b] of Object.entries(s.b))if(b.n=='mill'){const [ww,hh]=size(b.n,b.rot),[ax,ay]=xy(+a),[x,y]=pos(ax+(ww-1)/2,ay+(hh-1)/2);if(visible(x,y))Flat.vanes(c,x,y,q,b.st?.startsWith('Working')?t*1.2:.4)}
 if(shared)borders(tiles(0,0))
 // (a road needs no preview but the tile it is about to take)
 if(ghost?.name&&ghost.name!='road'){const [ww,hh]=size(ghost.name,ghost.rot),[x,y]=posI(ghost.anchor),[gx,gy]=xy(ghost.anchor);c.globalAlpha=.75;Flat.building(c,{n:ghost.name,rot:ghost.rot,tier:0,pop:1,lv:ghost.name=='stonehouse'?2:1},x-q/2,y-q/2,ww,hh,q,s.co[o.me]?.color,(a,b)=>s.t[(gy+b)*W+gx+a]=='~',peopleOf(s,o.me));if(ghost.shore){const [x,y]=posI(ghost.shore.i);Flat.shore(c,ghost.shore,x-q/2,y-q/2,q)}c.globalAlpha=1}
 for(const i of gset)mark(i,ghost.ok?'#7fe08a55':'#ff6a5a88')
 for(const i of [v.over,v.focus])if(i>=0){const [x,y]=posI(i);c.strokeStyle='#ffd467';c.lineWidth=2;c.strokeRect(x-q/2,y-q/2,q,q)}
 if(plan?.box)boxed()
 showReach()
 if(q>12){ // people and carts on the roads (life.mjs), as they are on the other boards
  life.sync(s);life.step(s,t-life.at)
  for(const ob of life.objects(s,pos,z,visible,c,(what,e)=>what=='cart'?Flat.cart(c):Flat.person(c,e.kind)))at(ob.x,ob.y,z,ob.fn)
 }
 life.at=t
 const bow=k=>{const e=o.course?.[k];return e&&(e[0]||e[1])?Math.atan2(...spinDir(turn,...e).reverse()):.6+(k=='trader'?1:+k)*.9},l=Math.max(24,q*1.15)
 s.ships.forEach((p,k)=>{if(p.hidden)return;const [x,y]=shipXY[k];if(p.cart)Flat.wagon(c,x,y,Math.max(18,q*.9),bow(k),s.co[p.owner]?.color||'#fff');else Flat.ship(c,x,y,p.boat&&!s.co[p.owner]?.folk?l*.8:l,bow(k),s.co[p.owner]?.color||'#fff',{canoe:!!s.co[p.owner]?.folk,moored:!p.path.length});if(k===o.ship){c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(x,y,l*.75,0,7);c.stroke()}})
 if(s.merchant){const [x,y]=traderXY;Flat.ship(c,x,y,l,bow('trader'),'#3aa6a0',{moored:o.glide?.from.trader==null})}
 troubles();labels();notes()
 return
 }
 if(flat){
 const q=u*z,small=q<11,x0=Math.max(0,Math.floor(v.x-w/2/q-1)),x1=Math.min(W-1,Math.ceil(v.x+w/2/q+1)),y0=Math.max(0,Math.floor(v.y-h/2/q-1)),y1=Math.min(H-1,Math.ceil(v.y+h/2/q+1)),gap=q>6?1:0,list=[]
 c.font='bold '+Math.round(z*15)+'px monospace';c.textAlign='center';c.textBaseline='middle'
 for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){
 const i=ty*W+tx,[x,y]=pos(tx,ty),g=s.t[i],b=D.occ[i],f=crop.get(i);if(g=='?'&&!route.has(i)&&i!=v.over)continue
 list.push(i)
 c.fillStyle=s.roads[i]&&small?['#b59f6d','#a7a08c','#8b929c'][gradeAt(s,i)-1]:f?{grain:'#4a4426',cotton:'#2f4a3a',cane:'#2a4a2a',wool:'#33502f',milk:'#3d5030',meat:'#46502c',apple:'#3a5a26'}[f]:{'~':'#143444','.':'#203931',T:'#204238','^':'#394142','*':'#43352e','=':'#1f5470','?':'#101d21'}[g]
 c.fillRect(x-q/2,y-q/2,q-gap+.3*!gap,q-gap+.3*!gap)
 if(!small){
 if(s.roads[i]){const G=gradeAt(s,i);c.fillStyle=g=='='?'#ffd98a':[,'#d8c08a','#c3bda8','#aebccb'][G];c.fillText(g=='='?'‡':[,'#','%','&'][G],x,y)}
 else if(b<0&&g!='?'&&g!='.'){c.fillStyle={T:'#9dd36c','~':'#2f6f88','*':'#e08a3a','=':'#6fc3e0'}[g]||'#c2cdaf';c.fillText({T:s.young?.[i]!=null?'⸙':'♠','=':'≈'}[g]||g,x,y)}
 else if(f){c.fillStyle='#d8c27a';c.fillText(herds[f]?'ₘ':'"',x,y)}
 }
 if(route.has(i)){c.fillStyle='#ffe08a';c.fillRect(x-2,y-2,4,4)}
 if(pset.has(i)){c.globalAlpha=blink;c.fillStyle=hue;c.fillRect(x-q/2,y-q/2,q,q);c.globalAlpha=1}
 if(gset.has(i)){c.fillStyle=ghost.ok?'#7fe08a55':'#ff6a5a66';c.fillRect(x-q/2,y-q/2,q,q)}
 // a farm's preview: the fields it will work are filled, the rest of its reach is dimmed
 if(fset.has(i)){c.fillStyle='#ffe08a66';c.fillRect(x-q/2+1,y-q/2+1,q-3,q-3);c.fillStyle='#ffe9a8';c.fillText(herds[ghost.crop]?'ₘ':'"',x,y)}
 else if(rset.has(i)&&!gset.has(i)){c.fillStyle='#0a151a66';c.fillRect(x-q/2,y-q/2,q-1,q-1)}
 if(i==v.over||i==v.focus){c.strokeStyle='#ffd467';c.strokeRect(x-q/2,y-q/2,q,q)}
 }
 for(const [a,b] of Object.entries(s.b)){
 const [ww,hh]=size(b.n,b.rot),[x,y]=posI(+a);if(!visible(x,y))continue
 const m=small?0:1
 c.fillStyle=small?col(+a)||'#ffc668':'#2b2a22';c.fillRect(x-q/2+m,y-q/2+m,q*ww-3*m,q*hh-3*m)
 if(small)continue
 c.strokeStyle=col(+a)||'#ffc668';c.lineWidth=2;c.strokeRect(x-q/2+1,y-q/2+1,q*ww-3,q*hh-3);c.lineWidth=1
 // stone houses and raised warehouses carry a second frame
 if(b.lv>1)for(let k=1;k<b.lv;k++){c.strokeStyle='#c9d2cc88';c.strokeRect(x-q/2+1+3*k,y-q/2+1+3*k,q*ww-3-6*k,q*hh-3-6*k)}
 c.fillStyle=b.st?.startsWith('Working')||b.st=='Growing'||b.st=='Thriving'||!b.st?'#ffc668':'#ff9a7a'
 c.fillText(b.n=='house'?'H'+(b.tier+1):abbr[b.n],x+q*(ww-1)/2,y+q*(hh-1)/2-(b.n=='house'?z*5:0))
 if(b.n=='house'){c.font=Math.round(z*10)+'px monospace';c.fillStyle='#c8d8c8';c.fillText(b.pop+'',x+q*(ww-1)/2,y+q*(hh-1)/2+z*8);c.font='bold '+Math.round(z*15)+'px monospace'}
 }
 if(shared)borders(list)
 if(plan?.box)boxed()
 if(ghost?.name){const [x,y]=posI(ghost.anchor);c.fillStyle=ghost.ok?'#bfffc5':'#ffb0a0';c.fillText(abbr[ghost.name]||'',x,y)}
 showReach()
 if(small)c.font='bold 11px monospace'
 s.ships.forEach((p,k)=>{if(p.hidden)return;const [x,y]=shipXY[k];c.fillStyle=s.co[p.owner]?.color||'#fff';c.fillText(p.cart?'c':'@',x,y);if(k===o.ship){c.strokeStyle='#fff';const m=Math.max(6,q/2);c.strokeRect(x-m,y-m,2*m,2*m)}})
 if(s.merchant){const [x,y]=posI(s.merchant.at);c.fillStyle='#7fe0d8';c.fillText('$',x,y)}
 // the corner close-up (o.inset) has no island labels: they would cover it
 if(!o.inset){troubles();labels();notes()}
 return
 }
 side.islands({c,s,v,t,o,w,h,d,z,u,X0,Y0,D,far,pos,posI,visible,whole,steps,col,ghost,gset,fset,rset,route,plan,pset,blink,hue,near_,reached,shared,borders,boxed,showReach,shipXY,traderXY,sz})
 showReach();troubles();labels();notes()
 side.after?.(s,o)
 function pill(m,x,y,bad){
 c.textAlign='center';c.textBaseline='middle';c.font='600 13px system-ui'
 const tw=c.measureText(m).width+20;x=Math.max(tw/2+4,Math.min(w-tw/2-4,x));y=Math.max(18,Math.min(h-18,y))
 c.fillStyle='#10252df0';c.beginPath();c.roundRect(x-tw/2,y-13,tw,26,7);c.fill()
 c.strokeStyle=bad?'#ff8a7a':'#9ad2ac';c.lineWidth=1.5;c.stroke();c.fillStyle=bad?'#ffc4b4':'#e8f5dc';c.fillText(m,x,y+1)
 }
 // your own buildings in trouble say so where they stand
 function troubles(){
 if(o.inset||z<(flat?.4:.42))return
 const D=derive(s),said=new Map(),show=[]
 for(const [k,b] of Object.entries(s.b)){
 const a=+k,d=buildings[b.n];if(s.isles[s.isle[a]]?.owner!==o.me||d.depot||d.beacon)continue
 const st=b.st||'',m=d.deco?null:!D.conn.has(a)?'No road':b.off?'Paused':/^Needs /.test(st)?st:/^No /.test(st)?st:d.house&&/(Wants|wants) .*food/.test(st)?'Hungry':d.house&&/(Wants|wants) .*market/.test(st)?'No market':d.house&&b.tier&&/^Wants /.test(st)?st.split(',')[0]:''
 if(!m)continue
 const [ww,hh]=size(b.n,b.rot),[ax,ay]=xy(a),[x,y0]=pos(ax+(ww-1)/2,ay+(hh-1)/2),y=flat?y0-u*z*hh/2-2:y0-(ww+hh)*u*z*.45-8
 const key=s.isle[a]+m;(said.get(key)||said.set(key,[]).get(key)).push({m,x,y})
 }
 // a whole quarter with one complaint makes it once, from the middle of it
 for(const l of said.values()){
 if(l.length<4){show.push(...l);continue}
 const mx=l.reduce((t,e)=>t+e.x,0)/l.length,my=l.reduce((t,e)=>t+e.y,0)/l.length,e=l.reduce((p,q)=>Math.hypot(q.x-mx,q.y-my)<Math.hypot(p.x-mx,p.y-my)?q:p)
 show.push({...e,m:l.length+' × '+e.m[0].toLowerCase()+e.m.slice(1),red:/^(No |Hungry)/.test(e.m)})
 }
 for(const {m,x,y,red=/^(No (road|market)|Hungry)/.test(m)} of show){
 if(x<-60||x>w+60||y<0||y>h)continue
 c.font='600 11px system-ui';c.textAlign='center';c.textBaseline='middle';const tw=c.measureText(m).width+14
 c.fillStyle=red?'#8e2f26ee':m=='Paused'?'#33464dee':'#7a5716ee';c.beginPath();c.roundRect(x-tw/2,y-9,tw,18,9);c.fill()
 c.beginPath();c.moveTo(x-4,y+8);c.lineTo(x,y+13);c.lineTo(x+4,y+8);c.fill();c.fillStyle='#fff3dd';c.fillText(m,x,y+.5)
 }
 }
 // what the building being placed will do here, or why it cannot, right beside it; for a road or an
 // area being drawn, what it comes to
 function notes(){
 if(o.inset)return
 if(plan?.label&&plan.at>=0){const [x,y]=posI(plan.at);pill(plan.label,x,y-Math.max(30,u*z*.9),!!plan.err)}
 const m=ghost?.name&&(ghost.err||ghost.note);if(!m)return
 const [ww,hh]=size(ghost.name,ghost.rot),[gx,gy]=xy(ghost.anchor),[x,y0]=pos(gx+(ww-1)/2,gy+(hh-1)/2)
 pill(m,x,flat?y0-u*z*(hh/2+.55):y0-(ww+hh)*u*z*.62-14,!!ghost.err||ghost.warn)
 }
 function labels(){
 c.textAlign='center';c.textBaseline='middle'
 const tiny=z<(flat?.35:.3)
 for(const L of label){
 // in the sea just above the island: above its top row (Facts) or its top corner (Islands)
 const d=(L.top-2.2-L.x-L.y)/2,I=s.isles[L.k],[x,y]=flat?pos(L.x,L.row-1.3):pos(L.x+d,L.y+d)
 if(!visible(x,y))continue
 const owner=s.co[I.owner],text=I.name+(owner&&!tiny?' · '+owner.name:'')
 c.font='600 '+(tiny?10:Math.round(Math.max(11,13*Math.min(1.2,z))))+'px system-ui'
 const tw=c.measureText(text).width+16+(owner?10:0),ly=y,hh=tiny?18:22
 c.fillStyle='#0d2129c8';c.beginPath();c.roundRect(x-tw/2,ly-hh/2,tw,hh,hh/2);c.fill()
 if(owner){c.fillStyle=owner.color;c.beginPath();c.arc(x-tw/2+9,ly,tiny?3.4:4,0,7);c.fill()}
 c.fillStyle='#f3ead2';c.fillText(text,x+(owner?5:0),ly+1)
 }
 }
}
// minimap colours; the corner map stays north up whichever way the camera looks
export function minimap(canvas,s,v){
 const g=canvas.getContext('2d'),k=canvas.width/W
 g.setTransform(1,0,0,1,0,0) // the corner close-up leaves a device-pixel scale behind
 g.fillStyle='#0d2129';g.fillRect(0,0,canvas.width,canvas.height)
 const D=derive(s)
 for(let i=0;i<N;i++){
 const t=s.t[i];if(t=='?')continue
 const own=s.co[s.isles[s.isle[i]]?.owner]
 g.fillStyle=D.occ[i]>=0||s.roads[i]?(own?.color||'#ffab56'):{'~':'#2a6f82',T:'#4f8f58','^':'#8a9290','*':'#8a9290','=':'#4fa9c4'}[t]||'#b9c476'
 g.fillRect(i%W*k,Math.floor(i/W)*k,k+.4,k+.4)
 }
 for(const p of s.ships){if(p.hidden)continue;g.fillStyle=s.co[p.owner]?.color||'#fff';const [x,y]=xy(p.at);g.fillRect(x*k-1.5,y*k-1.5,4,4)}
 // where the camera is, and which way is up on the board
 g.strokeStyle='#fffb';g.lineWidth=1.5;const X=v.x*k,Y=v.y*k,a=v.flat?-Math.PI/2:-Math.PI*3/4,up_=a-(v.turn||0)*Math.PI/2
 g.beginPath();g.arc(X,Y,8,0,7);g.stroke();g.beginPath();g.moveTo(X+Math.cos(up_)*8,Y+Math.sin(up_)*8);g.lineTo(X+Math.cos(up_)*15,Y+Math.sin(up_)*15);g.stroke()
}

export {goods}
