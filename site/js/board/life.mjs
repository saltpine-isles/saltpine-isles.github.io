// Life on the islands, purely visual: people strolling the roads, hand carts hauling from working workshops to the
// nearest depot, and cloud shadows drifting over the board. Nothing here reaches the server.
//
// Every lived-in house with a road at its door has one person, who is always the same (seed: the house's `who`, kept
// by the rules; kind and trade as the household is now). They rest indoors, come out over the yard, stroll, and go
// home by road; what they wear changes indoors only. Good roads carry them, and the carts, faster (ROADS).
//
// All of it moves in the world's own tiles; objects() turns it to the side the camera looks from. Headings are the
// four road directions: +x is down-right on screen, −x up-left, +y down-left, −y up-right.
// How they look is up to each board: passers.mjs, flat.mjs, or the models of walk.mjs.
import {xy,side,buildings,derive,trades,ROADS,gradeAt,haulage} from '../world/rules.mjs'
import {doorways} from '../world/town.mjs'
import {spin,spinDir} from '../world/turn.mjs'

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
 // figure(kind, walker or cart, heading, stride 0 to 1 or −1 standing): draws it, or says it cannot; then plain, {person, cart}, does
 objects(s,pos,z,visible,ctx,figure=()=>false,plain=null){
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
 add(w.x,w.y,()=>{ctx.save();ctx.globalAlpha*=clear;figure('walker',w,head,moving?w.go*3%1:-1)||plain?.person(ctx,w.kind,head,moving?w.seed+w.go*6:0,z);ctx.restore()},yard?xy(w.door):null)
 }
 for(const c of this.carts){
 const i=c.path[c.k],j=c.path[Math.max(0,Math.min(c.path.length-1,c.k+c.dir))]
 const [ax,ay]=xy(i),[bx,by]=xy(j),f=c.wait>0?0:c.f,head=heading(ax,ay,bx,by)
 add(ax+(bx-ax)*f,ay+(by-ay)*f,()=>figure('cart',c,head,c.wait<=0?(c.k*c.dir+c.f+99)*3%1:-1)||plain?.cart(ctx,head,c.wait<=0,z,c.wait>0?0:(c.k+c.f)*5+1))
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
