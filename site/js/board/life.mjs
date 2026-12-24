// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0 · Copyright 2026 Mechanacor3 (https://github.com/saltpine-isles)
// Life on the islands, purely visual: people strolling the roads, hand carts hauling from working workshops to the
// nearest depot, and cloud shadows drifting over the board. Nothing here reaches the server.
//
// Every lived-in house with a road at its door has one person, who is always the same (seed: the house's `who`, kept
// by the rules; kind and trade as the household is now). They rest indoors, come out over the yard, stroll, and go
// home by road; what they wear changes indoors only. Good roads carry them, and the carts, faster (ROADS).
//
// All of it moves in the world's own tiles; objects() turns it to the side the camera looks from. Headings are the
// four road directions: +x is down-right on screen, −x up-left, +y down-left, −y up-right.
// Their sprites come from sheets in art.mjs (settler, townsperson, merchant, cart); without them a
// small painted stand-in is drawn.
import {H,W,N,xy,side,footprint,buildings,derive,size,trades,ROADS,gradeAt,haulage} from '../world/rules.mjs'
import {doorways} from '../world/town.mjs'
import {spin,spinDir} from '../world/turn.mjs'
import {art} from './looks.mjs'

const HEAD={'1,0':'downright','-1,0':'upleft','0,1':'downleft','0,-1':'upright'}
const KINDS=['settler','townsperson','merchant']
const OUT=60 // how many are out and about at a time, about, on all islands together
const rng=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}

// a number from 0 to 999 that always belongs to the same thing
const own=(a,m=0)=>Math.floor(rng(a*7919+m*104729+11)()*1e3)
const DOOR=.3 // how far from the middle of the house's tile its door is

export class Life{
 constructor(){this.key='';this.walkers=[];this.carts=[];this.s=null}
 // who lives where and what is hauled, looked at again when roads, buildings or their work change
 sync(s){
 s=s.src||s;if(s===this.s)return
 this.s=s
 let k=s.id+'|'
 for(const i in s.roads)k+=i+','
 k+='|'
 for(const [a,b] of Object.entries(s.b))k+=a+b.n+(b.tier??'')+(b.trade||'')+(b.who??'')+(b.pop>0?'p':'')+(b.st?.startsWith('Working')?'w':'')+','
 if(k===this.key)return
 this.key=k
 const D=derive(s),{doors}=doorways(s),old=new Map(this.walkers.map(w=>[w.id,w]))
 const homes=Object.entries(s.b).filter(([a,b])=>b.n=='house'&&b.pop>0&&doors.has(+a)),share=Math.min(.5,OUT/Math.max(1,homes.length))
 this.walkers=homes.map(([a_,b])=>{
 const a=+a_,door=doors.get(a),hall=side(door).find(j=>D.occ[j]==a),next={kind:KINDS[b.tier]||KINDS[0],trade:b.trade||null,seed:b.who??own(a)%16}
 let w=old.get(a)
 if(!w){const R=rng(own(a,50)*7717+a);w={id:a,home:a,in:true,R,speed:.45+R()*.25,lane:(R()-.5)*.3,rest:0,go:0,early:own(a,3)/1e3<share,first:true}}
 Object.assign(w,{door,hall,next,share})
 // the road they were on is gone: they are home
 if(!w.in&&![w.from,w.to].every(i=>i===hall||s.roads[i]))w.in=true
 if(w.in&&!w.rest)w.rest=indoors(w)
 return w
 })
 // Carts: every working workplace's own, to its nearest store and back, by the road the rules reckon with (haulage).
 // One that keeps up rests at home between batches; one that cannot is always on its way: there the road is too long
 const was=new Map(this.carts.map(c=>[c.id,c]))
 this.carts=[]
 for(const [a,b] of Object.entries(s.b)){
 const d=buildings[b.n];if(!d.make||!b.st?.startsWith('Working')||!D.conn.has(+a))continue
 const path=haulage(s,+a).path;if(path.length<2)continue
 const prev=was.get(a)
 // whoever pushes it is of the workshop's trade, and none of those who stroll about
 this.carts.push(prev&&prev.path.join()==path.join()?prev:{id:a,path,k:0,dir:1,f:0,wait:rng(own(+a)*31+7)()*4,seed:trades[b.n]?3+own(+a)%6:own(+a)%16,trade:trades[b.n]||null})
 }
 }
 // Advance by dt seconds. ready(w): can the person who is about to come out be drawn (null: nobody is looking)? Asked
 // for a while before they do, and they stay in until it is so: nobody appears out of thin air or waits in the street for their picture
 step(s,dt,ready=()=>true){
 dt=Math.min(dt,.25);s=s.src||s
 const quick=i=>ROADS[gradeAt(s,i)||1]
 for(const w of this.walkers){
 if(w.in){
 const n=w.next;if(n.kind!==w.kind||n.trade!==w.trade||n.seed!==w.seed){Object.assign(w,n);w.asked=false}
 w.rest-=dt
 if(w.rest<3&&!w.asked){w.asked=ready(w);if(!w.asked&&w.rest<=0)w.rest=w.asked===null?indoors(w):.3+w.R()}
 if(w.rest>0||!w.asked)continue
 Object.assign(w,{in:false,asked:false,early:false,first:false,from:w.hall,to:w.door,f:DOOR,out:20+w.R()*30,way:null,rest:0});[w.x,w.y]=spot(w);continue
 }
 if(w.held>0){w.held-=dt;continue} // somebody is talking to them
 if(w.rest>0){w.rest-=dt;continue}
 w.out-=dt
 const v=dt*w.speed*(w.from===w.hall||w.to===w.hall?1:quick(w.f<.5?w.from:w.to).walk);w.f+=v;w.go+=v
 if(w.to===w.hall&&w.f>=1-DOOR){Object.assign(w,{in:true,asked:false,rest:indoors(w)});continue}
 if(w.f>=1){
 // at a tile: carry on, turn, or (rarely) stop a moment; turn back only at a dead end. Then home the short way
 const R=w.R,opts=side(w.to).filter(n=>s.roads[n]),ahead=opts.filter(n=>n!==w.from),pick=ahead.length?ahead:opts
 let next
 if(w.out<=0){
 if(!w.way||w.way[0]===undefined||!side(w.to).includes(w.way[0])||!s.roads[w.way[0]])w.way=w.to===w.door?[]:walkway(s,w.to,w.door)
 if(!w.way){w.in=true;w.asked=false;w.rest=indoors(w);continue}
 next=w.to===w.door?w.hall:w.way.shift()
 }else{
 const straight=pick.find(n=>n-w.to===w.to-w.from)
 next=straight!=null&&R()<.6?straight:pick[Math.floor(R()*pick.length)]??w.hall
 if(R()<.06)w.rest=1+R()*2
 }
 w.from=w.to;w.to=next;w.f=0
 }
 const [x,y]=spot(w),g=Math.min(1,dt*6);w.x+=(x-w.x)*g;w.y+=(y-w.y)*g
 }
 for(const c of this.carts){
 if(c.wait>0){c.wait-=dt;continue}
 c.out=(c.out||0)+dt;c.f+=dt*.85*quick(c.path[c.f<.5?c.k:Math.max(0,Math.min(c.path.length-1,c.k+c.dir))]).pace
 while(c.f>=1){
 c.f-=1;c.k+=c.dir
 if(c.k<=0||c.k>=c.path.length-1){c.k=Math.max(0,Math.min(c.path.length-1,c.k));c.dir*=-1;c.f=0;c.wait=.8;if(c.k==0&&s.b[c.id]){const h=haulage(s,+c.id);c.wait=Math.max(.5,Math.min(20,c.out*(h.slack-1)));c.out=0}break}
 }
 }
 }
 // depth-sorted objects for view.mjs: {d, b, x, y, fn} with fn drawing at the origin in board units; s: the state
 // being drawn, turned or not, whose tiles pos takes
 // figure(kind, walker or cart, heading, stride 0 to 1 or −1 standing): draws it another way, or says it cannot
 objects(s,pos,z,visible,ctx,figure=()=>false){
 const out=[],q=s.q||0
 // (dx, dy): where it stands for what hides what, if not where it is
 const add=(x,y,fn,at)=>{
 const [px,py]=spin(q,x,y),[X,Y]=pos(px,py);if(!visible(X,Y))return
 const [a,b]=at?spin(q,...at):[px,py]
 out.push({d:a+b+.5,b:[a+.35,b+.35,a+.65,b+.65],x:X,y:Y,fn})
 }
 const heading=(ax,ay,bx,by)=>HEAD[spinDir(q,bx-ax,by-ay).map(Math.round).join()]||'downright'
 for(const w of this.walkers){
 if(w.in)continue
 const head=heading(...xy(w.from),...xy(w.to)),moving=!(w.rest>0||w.held>0),yard=w.from===w.hall||w.to===w.hall
 // out of the door, and in again: they come clear of the wall's shade
 const from=w.from===w.hall?w.f:w.to===w.hall?1-w.f:1,clear=Math.max(0,Math.min(1,(from-DOOR)/.2))
 add(w.x,w.y,()=>{ctx.save();ctx.globalAlpha*=clear;figure('walker',w,head,moving?w.go*3%1:-1)||person(ctx,w.kind,head,moving?w.seed+w.go*6:0,z);ctx.restore()},yard?xy(w.door):null)
 }
 for(const c of this.carts){
 const i=c.path[c.k],j=c.path[Math.max(0,Math.min(c.path.length-1,c.k+c.dir))]
 const [ax,ay]=xy(i),[bx,by]=xy(j),f=c.wait>0?0:c.f,head=heading(ax,ay,bx,by)
 add(ax+(bx-ax)*f,ay+(by-ay)*f,()=>figure('cart',c,head,c.wait<=0?(c.k*c.dir+c.f+99)*3%1:-1)||cart(ctx,head,c.wait<=0,z,c.wait>0?0:(c.k+c.f)*5+1))
 }
 return out
 }
}
// how long somebody stays in: so long that the wanted share of all is out. Some come out soon after the page opens
const indoors=w=>w.early?w.R()*6:45*(1-w.share)/w.share*(w.first?w.R():.5+w.R())
// where a walker is, in tiles from the middle of tile 0: on one side of the road, across the way of travel
function spot(w){const [ax,ay]=xy(w.from),[bx,by]=xy(w.to),f=Math.min(1,w.f),dx=bx-ax,dy=by-ay;return [ax+dx*f-dy*w.lane,ay+dy*f+dx*w.lane]}
// the road tiles after i on the way to j, or null
function walkway(s,i,j){
 const from=new Map([[j,-1]]),q=[j]
 for(let h=0;h<q.length;h++){const a=q[h];if(a===i){const p=[];for(let k=from.get(i);k>=0;k=from.get(k))p.push(k);return p}for(const n of side(a))if(s.roads[n]&&!from.has(n)){from.set(n,a);q.push(n)}}
 return null
}

// a sprite cell of a sheet, drawn feet (or wheels) on the origin; h is its height in board units
// at the sheet's own scale, so every heading keeps one size
function cell(c,id,h,bob,z){
 const a=art[id];if(!a)return false
 const r=a.ref||a,k=h/r.h,dw=a.w*k,dh=a.h*k
 c.drawImage(a.img,-dw/2,-dh+bob,dw,dh)
 return true
}
function shadow(c,rx,ry){c.fillStyle='#3d3a1c38';c.beginPath();c.ellipse(1.5,0,rx,ry,0,0,7);c.fill()}
// one frame of a walk sheet, hat over the origin so the head stays steady while the legs swing
function stride(c,id,h,z){
 const a=art[id];if(!a)return false
 const k=h/(a.ref||a).h,dw=a.w*k,dh=a.h*k
 c.drawImage(a.img,-dw*(a.top??.5),-dh,dw,dh)
 return true
}
// a one-pose sprite made to step: the body bobs, and the legs below the hip scissor in turn
function step(c,id,h,phase,z){
 const a=art[id];if(!a)return false
 const k=h/(a.ref||a).h,dw=a.w*k,dh=a.h*k,hip=.66,sw=Math.sin(phase*Math.PI)
 for(const side of [0,1]){
 const q=side?sw:-sw
 c.save();c.translate(0,-dh*(1-hip)-Math.max(0,q)*1.1);c.transform(1,0,q*.2,1,0,0)
 c.drawImage(a.img,side*a.w/2,a.h*hip,a.w/2,a.h*(1-hip),-dw/2+side*dw/2,0,dw/2,dh*(1-hip));c.restore()
 }
 c.save();c.translate(0,-Math.abs(sw)*.5);c.rotate(sw*.025)
 c.drawImage(a.img,0,0,a.w,a.h*hip+1,-dw/2,-dh,dw,dh*hip+k);c.restore()
 return true
}
export {shadow}
export function person(c,kind,head,phase,z){
 shadow(c,4.5,2)
 // two steps make a stride of four painted frames; standing still shows the one-pose sheet
 if(phase&&stride(c,kind+'-walk-'+head+'-'+(1+Math.floor(phase*2)%4),21,z))return
 if(phase&&step(c,kind+'-'+head,21,phase,z))return
 const bob=phase?-Math.abs(Math.sin(phase*Math.PI))*1.1:0
 if(cell(c,kind+'-'+head,21,bob,z))return
 // stand-in: a coat, a head and a hat in the tier's colours
 const coat={settler:'#2f5b54',townsperson:'#6b4a8a',merchant:'#2a2a33'}[kind],hat={settler:'#d9b45a',townsperson:'#7a4b2a',merchant:'#1d1d22'}[kind]
 c.fillStyle='#5a4030';c.fillRect(-2.5,-7+bob,2,7);c.fillRect(.5,-7+bob,2,7)
 c.fillStyle=coat;c.beginPath();c.roundRect(-3.5,-15+bob,7,9,2);c.fill()
 c.fillStyle='#e8c09a';c.beginPath();c.arc(0,-17.5+bob,2.6,0,7);c.fill()
 c.fillStyle=hat;c.beginPath();c.ellipse(0,-19.5+bob,kind=='settler'?4.5:3,1.4,0,0,7);c.fill()
}
// a pony between the shafts, seen from the side and skewed onto the road's direction; stands in
// until the pony cart sheet is painted
function pony(c,sx,sy,phase){
 const sw=phase?Math.sin(phase*Math.PI)*2.2:0
 c.save();c.transform(sx*.82,.34*sy,0,.82,0,0)
 c.lineCap='round';c.lineWidth=1.7
 const leg=(x,q,col)=>{c.strokeStyle=col;c.beginPath();c.moveTo(x,-6.5);c.lineTo(x+q*.4,-3.2);c.lineTo(x+q,0);c.stroke()}
 leg(-4.6,-sw,'#5b3a22');leg(4,sw,'#5b3a22')
 c.fillStyle='#8b5a34';c.beginPath();c.ellipse(0,-8,6.8,3.9,0,0,7);c.fill()
 c.fillStyle='#a26c40';c.beginPath();c.ellipse(-.4,-9.8,5.6,1.9,0,0,7);c.fill()
 leg(-5.2,sw,'#74492b');leg(4.8,-sw,'#74492b')
 c.fillStyle='#8b5a34';c.beginPath();c.moveTo(2.8,-11);c.lineTo(6.6,-14.8);c.lineTo(8.9,-13.4);c.lineTo(6.6,-7.4);c.closePath();c.fill()
 c.beginPath();c.ellipse(9,-13.4,2.7,1.5,.55,0,7);c.fill()
 c.strokeStyle='#3a2415';c.lineWidth=1.5;c.beginPath();c.moveTo(3,-11.8);c.lineTo(6.4,-15.2);c.stroke()
 c.beginPath();c.moveTo(-6.6,-9.6);c.quadraticCurveTo(-9.4,-7,-8.4,-3.6);c.stroke()
 c.strokeStyle='#4a2f1c';c.lineWidth=1.1;c.beginPath();c.moveTo(2.6,-11.8);c.lineTo(3.2,-5.6);c.stroke()
 c.restore()
}
const WAY={downright:[1,1],upright:[1,-1],upleft:[-1,-1],downleft:[-1,1]}
export function cart(c,head,moving,z,phase=0){
 const jig=moving?Math.sin(performance.now()/90)*.35:0,[sx,sy]=WAY[head]||[1,1]
 // the painted pony and cart, four frames of a trot
 if(art['pony-cart-'+head+'-1']){shadow(c,17,5.5);if(cell(c,'pony-cart-'+head+'-'+(phase?1+Math.floor(phase*2)%4:1),24,0,z))return}
 // the hand cart sheet, with the drawn pony ahead of it
 if(art['cart-'+head]){
 const lead=()=>{c.save();c.translate(sx*9,sy*4.5+1);shadow(c,6.5,2.4);pony(c,sx,sx*sy,phase);c.restore()}
 if(sy<0)lead()
 c.save();c.translate(-sx*6,-sy*3);shadow(c,10,4);cell(c,'cart-'+head,17,jig,z);c.restore()
 if(sy>0)lead()
 return
 }
 shadow(c,11,4.5)
 c.fillStyle='#8a5a32';c.beginPath();c.moveTo(-10,-9);c.lineTo(4,-16);c.lineTo(12,-12);c.lineTo(-2,-5);c.closePath();c.fill()
 c.fillStyle='#3d5f86';c.fillRect(-4,-18,8,6)
 c.strokeStyle='#4a3020';c.lineWidth=1.6;c.beginPath();c.ellipse(-3,-4,3,4,0,0,7);c.stroke()
}

// cloud shadows: a few large soft blots drifting with the wind over the whole board, fixed to the
// world (they slide when the view pans) and faint enough to read as weather, not as fog
const CLOUDS=Array.from({length:7},(_,k)=>{const R=rng(k*91+5);return {x:R()*W,y:R()*H,r:4+R()*5,e:.45+R()*.3,a:.07+R()*.05,lobes:Array.from({length:4},()=>[R()*2-1,R()*2-1,.5+R()*.5])}})
export function clouds(c,pos,z,u,t,w,h){
 const drift=t*.12,span=W+24
 c.save()
 for(const cl of CLOUDS){
 // drift toward lower x and higher y (a sea wind from the north-east), wrapping around the map
 const cx=((cl.x-drift+span*8)%span)-12,cy=((cl.y+drift*.55)%(H+24))-12
 for(const [ox,oy,s] of cl.lobes){
 const [x,y]=pos(cx+ox*cl.r*.6,cy+oy*cl.r*.6),r=cl.r*s*z*u
 if(x<-r*2||x>w+r*2||y<-r||y>h+r)continue
 const g=c.createRadialGradient(x,y,0,x,y,r*1.4)
 g.addColorStop(0,'rgba(12,28,40,'+cl.a+')');g.addColorStop(1,'rgba(12,28,40,0)')
 c.fillStyle=g;c.beginPath();c.ellipse(x,y,r*1.4,r*1.4*cl.e,0,0,7);c.fill()
 }
 }
 c.restore()
}
// a gentle darkening at the screen's edges
export function vignette(c,w,h){
 const g=c.createRadialGradient(w/2,h/2,Math.min(w,h)*.45,w/2,h/2,Math.hypot(w,h)*.62)
 g.addColorStop(0,'rgba(6,16,22,0)');g.addColorStop(1,'rgba(6,16,22,.38)')
 c.fillStyle=g;c.fillRect(0,0,w,h)
}
