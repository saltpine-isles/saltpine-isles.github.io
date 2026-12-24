// The Flat board: the chart from straight above, in plain low-poly shapes. The same board as Facts (view.mjs, paint),
// with a shape for every sign. Everything that stands still is drawn here into one picture that view.mjs keeps.
// Lengths are in tiles; the light comes from the upper left, and nothing throws a shadow.
import {gradeAt,W,H,xy,size,buildings} from '../world/rules.mjs'
const rnd=k=>{const v=Math.sin(k*127.1+3.7)*43758.5453;return v-Math.floor(v)}
const rgb=x=>[1,3,5].map(k=>parseInt(x.slice(k,k+2),16)),mixed=new Map()
const lit=(x,f)=>{const key=x+Math.round(f*50);let v=mixed.get(key);if(!v)mixed.set(key,v='#'+rgb(x).map(a=>Math.max(0,Math.min(255,Math.round(a*Math.round(f*50)/50))).toString(16).padStart(2,'0')).join(''));return v}
const mix=(a,b,t)=>'#'+rgb(a).map((v,k)=>Math.round(v+(rgb(b)[k]-v)*t).toString(16).padStart(2,'0')).join('')
const poly=(c,col,...p)=>{c.fillStyle=col;c.beginPath();for(let k=0;k<p.length;k+=2)c.lineTo(p[k],p[k+1]);c.closePath();c.fill()}
const box=(c,col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
// a many-sided top: facets from its middle, brighter toward the light
function gem(c,col,x,y,r,n,turn=0,deep=.26){
 const p=Array.from({length:n},(_,k)=>{const a=turn+k*2*Math.PI/n;return [x+Math.cos(a)*r,y+Math.sin(a)*r]})
 poly(c,col,...p.flat())
 for(let k=0;k<n;k++){const a=turn+(k+.5)*2*Math.PI/n,e=p[(k+1)%n];poly(c,lit(col,1+deep*Math.cos(a+2.3)),x,y,...p[k],...e)}
}
// roofs, seen from above: a ridge with two sides, or four sides that meet
function gable(c,col,x,y,w,h){
 if(w>=h){box(c,lit(col,1.12),x,y,w,h/2);box(c,lit(col,.8),x,y+h/2,w,h/2)}
 else{box(c,lit(col,1.12),x,y,w/2,h);box(c,lit(col,.8),x+w/2,y,w/2,h)}
}
function hip(c,col,x,y,w,h){
 const m=Math.min(w,h)/2,a=[x+m,y+(w>=h?h/2:m)],b=w>=h?[x+w-m,y+h/2]:[x+m,y+h-m]
 box(c,col,x,y,w,h)
 if(w>=h){poly(c,lit(col,1.16),x,y,x+w,y,...b,...a);poly(c,lit(col,.78),x,y+h,x+w,y+h,...b,...a);poly(c,lit(col,1.04),x,y,x,y+h,...a);poly(c,lit(col,.88),x+w,y,x+w,y+h,...b)}
 else{poly(c,lit(col,1.1),x,y,x,y+h,...b,...a);poly(c,lit(col,.8),x+w,y,x+w,y+h,...b,...a);poly(c,lit(col,1.18),x,y,x+w,y,...a);poly(c,lit(col,.86),x,y+h,x+w,y+h,...b)}
}

const SEA=['#24688a','#3585a3','#5fb3bd'],SAND='#ecd9a2',GRASS='#93c25c',ROCK='#9ba1a3',ROAD='#e4cb93',PAVED=[,'#e4cb93','#b9b2a0','#8f969c'],RIVER='#5fb3d0'
const TREE={pine:'#3f7a52',oak:'#5c9a45',birch:'#a5b84a',palm:'#4fa56a',windpine:'#4d8a5c',orchard:'#7fae3e'}
const CROP={grain:['#e2bd55','#f3d983'],cotton:['#7fae5a','#fbf8ee'],cane:['#5d9f48','#a5d06a'],apple:['#a4cb66','#5f9a3c']}
const BEAST={wool:'#fbf7ec',milk:'#d9b98c',meat:'#a8633f'}
// roof shape and color, and the thing beside it that says what it is
export const LOOK={
 outpost:['hip','','flag'],hall:['hip','','flag'],warehouse:['gable','#8a6a4c','crates'],market:['stalls'],
 tavern:['gable','#b8743c','cask','#f0c25a'],chapel:['chapel','#6f86a0'],
 pigfarm:['gable','#c4573f','pen','#f0a8a8'],ranch:['gable','#a8443a','pen','#a8633f'],sheepfarm:['gable','#7c8f52','pen','#fbf7ec'],goatfarm:['gable','#b98a4e','pen','#d9b98c'],
 grainfarm:['gable','#c9893c','heap','#f0cf66'],cottonfarm:['gable','#7d9a72','heap','#fbf8ee'],canefarm:['gable','#6d8f4c','heap','#9fd05e'],orchard:['gable','#a85a44','heap','#e0523e'],glassworks:['gable','#c96a48','ball','#9fdce0'],distillery:['gable','#5e7f86','cask','#c8743c'],
 weaver:['gable','#5a78b0','strips','#e8e2d0'],knitter:['gable','#a86a94','ball','#e0607a'],bakery:['gable','#c8743c','ball','#f7a53c'],dairy:['gable','#e6e2d2','wedge','#f4cf58'],
 smelter:['gable','#5b5a5e','heap','#ff8a3c'],toolsmith:['gable','#7a5a4c','heap','#9aa7b0'],refinery:['gable','#a99a7c','ball','#c9793a'],cabinet:['gable','#94623a','strips','#d8a869'],cartwright:['gable','#b9793f','cask','#d9ab62'],bookkeeper:['gable','#4f7f78','strips','#f2ead2'],taxkeeper:['gable','#7a4b5c','heap','#ffd75e'],gamehall:['gable','#3f8f8a','ball','#e8584a'],artisan:['gable','#7f5aa6','wedge','#ffd75e']
}
// The shape of a roof tells the people, its color what is under it: hips for Europeans, a ridge beam and crossed boards
// for Vikings, two roofs one on the other with their corners drawn out for the East, a round thatch for the island people
function roof(c,st,kind,col,x,y,w,h,q){
 const X=x+w/2,Y=y+h/2,wide=w>=h,k=Math.min(w,h)
 if(st=='nordic'){
  gable(c,col,x,y,w,h);wide?box(c,'#5d4630',x-.05*q,Y-.035*q,w+.1*q,.07*q):box(c,'#5d4630',X-.035*q,y-.05*q,.07*q,h+.1*q)
  if(q>=10)for(const e of [-1,1]){const a=wide?X+e*w/2:X,b=wide?Y:Y+e*h/2,r=.15*q,m=.03*q;for(const g of [-1,1])poly(c,'#8a6238',a-r-m,b-g*r,a-r+m,b-g*r,a+r+m,b+g*r,a+r-m,b+g*r)}
 }else if(st=='eastern'){
  const o=.1*q;for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])poly(c,lit(col,.7),X+a*(w/2+o),Y+b*(h/2+o),X+a*(w/2-k*.3),Y+b*h/2,X+a*w/2,Y+b*(h/2-k*.3))
  hip(c,lit(col,.86),x,y,w,h);box(c,'#f1e8d6',x+k*.25,y+k*.25,w-k*.5,h-k*.5);hip(c,col,x+k*.29,y+k*.29,w-k*.58,h-k*.58)
 }else if(st=='reed'){
  const n=12,p=Array.from({length:n},(_,j)=>{const a=(j+.5)*2*Math.PI/n;return [X+Math.cos(a)*w*.55,Y+Math.sin(a)*h*.55]})
  poly(c,col,...p.flat());for(let j=0;j<n;j++)poly(c,lit(col,(j%2?1.04:.94)+.24*Math.cos((j+1)*2*Math.PI/n+2.3)),X,Y,...p[j],...p[(j+1)%n]);gem(c,lit(col,.7),X,Y,.09*q,6)
 }else(kind=='hip'?hip:gable)(c,col,x,y,w,h)
}
// ornaments, from above: R a box, G a round thing, in parts of the tile. No line round them, or a row of hedge would not be one
const arms=(m,R,col,t)=>{R(col,.5-t,.5-t,2*t,2*t);if(m&1)R(col,.5,.5-t,.5,2*t);if(m&2)R(col,.5-t,.5,2*t,.5);if(m&4)R(col,0,.5-t,.5,2*t);if(m&8)R(col,.5-t,0,2*t,.5)}
export const DECO={
 hedge:(R,G,o)=>{const m=o.arms||(o.rot%2?10:5);arms(m,R,'#3f7a3c',.24);arms(m,R,'#5c9a45',.14)},
 wall:(R,G,o)=>{const m=o.arms||(o.rot%2?10:5);arms(m,R,'#80868a',.17);arms(m,R,'#c9cbc4',.1)},
 palisade:(R,G,o)=>{const m=o.arms||(o.rot%2?10:5);arms(m,R,'#6b4a2a',.13);arms(m,R,'#b98d56',.06)},
 tower:(R,G)=>{G('#80868a',.5,.5,.44);G('#c9cbc4',.5,.5,.36);G('#8f969c',.5,.5,.24);R('#cf3f45',.42,.42,.16,.4);R('#ffc94a',.42,.72,.16,.1)},
 crates:(R)=>{R('#c99a5c',.18,.2,.36,.36);R('#a97a44',.5,.38,.32,.32);R('#dcb478',.28,.5,.3,.3)},
 flowers:(R,G,o,small)=>{R('#7a5a3c',.14,.14,.72,.72);if(small)G('#e86a8a',.5,.5,.26);else for(let k=0;k<9;k++)G(['#e86a8a','#ffd75e','#fbf7ec','#a878d0'][(k*7+(o.v||0))%4],.27+k%3*.23,.27+Math.floor(k/3)*.23,.1,6)},
 bench:(R,G,o)=>{const t=(o.rot||0)%4,a=t%2;a?R('#a87b4c',.36,.16,.28,.68):R('#a87b4c',.16,.36,.68,.28);for(const g of [.2,.74])a?R('#5d4630',.4,g,.2,.06):R('#5d4630',g,.4,.06,.2);t==0?R('#7a5432',.16,.36,.68,.08):t==1?R('#7a5432',.56,.16,.08,.68):t==2?R('#7a5432',.16,.56,.68,.08):R('#7a5432',.36,.16,.08,.68)},
 bunting:(R,G,o)=>{const a=(o.rot||0)%2;['#d9534a','#ffd75e','#4a8fb0','#fbf3e2','#5c9a45'].forEach((k,n)=>a?R(k,.42,.1+n*.165,.16,.13):R(k,.1+n*.165,.42,.13,.16));for(const e of [.07,.93])a?G('#7a5432',.5,e,.06):G('#7a5432',e,.5,.06)},
 fountain:(R,G)=>{G('#c9cbc4',.5,.5,.4);G('#5fb3d0',.5,.5,.31);G('#e4f4f6',.5,.5,.12)},
 statue:(R,G)=>{R('#c9cbc4',.2,.2,.6,.6);R('#e9e7de',.28,.28,.44,.44);G('#8f969c',.5,.5,.17);G('#b9bcb8',.5,.5,.08)}
}
const HOUSE=['#d9b25a','#c9593f','#5f7b96'] // settlers' thatch, townsfolk's tiles, merchants' slate
function mark(c,kind,col,x,y,r){ // about r across, its middle at (x, y)
 if(kind=='heap')gem(c,col,x,y,r,5,.3)
 else if(kind=='ball'||kind=='cask')gem(c,col,x,y,r*.9,8,.2)
 else if(kind=='wedge')gem(c,col,x,y,r,4,0)
 else if(kind=='strips')for(let k=-1;k<2;k++)box(c,k?col:lit(col,.82),x-r,y+k*r*.62-r*.22,r*2,r*.44)
 else if(kind=='crates'){box(c,'#c99a5c',x-r,y-r,r,r);box(c,'#a97a44',x,y-r*.3,r,r);box(c,'#dcb478',x-r*.8,y+r*.15,r*.7,r*.7)}
}
// st: its owner's people (peopleOf, town.mjs). building o on a plot of w × h tiles whose corner lies at (X, Y); q: a tile in pixels; wet(a, b): is that tile of it sea?
// what a building puts out on its tile of water at (X, Y): a dock, a boat launch or a sand landing. u runs out from the shore
export function shore(c,L,X,Y,q){
 const k=L.side,R=(col,u,v,w,h)=>k==0?box(c,col,X+u*q,Y+v*q,w*q,h*q):k==2?box(c,col,X+(1-u-w)*q,Y+(1-v-h)*q,w*q,h*q):k==1?box(c,col,X+(1-v-h)*q,Y+u*q,h*q,w*q):box(c,col,X+v*q,Y+(1-u-w)*q,h*q,w*q)
 const small=q<10
 if(L.id=='dock'){R('#a87b4c',-.08,.34,.9,.32);R('#a87b4c',.56,.12,.3,.76);if(!small)for(let j=0;j<4;j++)R('#86603a',.08+j*.16,.34,.03,.32)}
 else if(L.id=='launch'){R('#8f969c',-.05,.16,.34,.68);for(const v of [.26,.62])R('#a87b4c',-.05,v,.9,.12);if(!small)for(let j=0;j<4;j++)R('#86603a',.06+j*.2,.2,.06,.6)}
 else{R('#ecd9a2',-.05,.04,.44,.92);R('#d9bf80',.02,.14,.24,.26);R('#a87b4c',.26,.44,.42,.12);R('#7a5432',.66,.16,.26,.68);if(!small)R('#ecd9a2',.71,.3,.16,.4)}
}
export function building(c,o,X,Y,w,h,q,col,wet=()=>false,st=null){
 const n=o.n=='stonehouse'?'house':o.n,L=LOOK[n]||['gable','#a98a62'],small=q<10,own=col||'#ffc668',e=.07*q,PW=w*q,PH=h*q
 if(n=='quarry'||n=='mine'){
  gem(c,n=='mine'?'#6a5f5a':'#b9bcb8',X+q/2,Y+q/2,q*.42,7,.4);gem(c,n=='mine'?'#2c2622':'#80868a',X+q/2,Y+q/2,q*.22,6);if(!small)box(c,n=='mine'?'#e08a3a':'#e9e7de',X+q*.6,Y+q*.62,q*.2,q*.16)
  return rim(c,own,X,Y,PW,PH,q)
 }
 if(n=='fishery'||n=='pearler'){
  const across=w>h,far=across?wet(1,0):wet(0,1),hx=X+(across&&!far?q:0),hy=Y+(!across&&!far?q:0),px=X+(across&&far?q:0),py=Y+(!across&&far?q:0)
  box(c,'#e2cf98',hx+e,hy+e,q-2*e,q-2*e)
  across?box(c,'#a87b4c',px-(far?e:0),Y+q*.34,q*.9,q*.32):box(c,'#a87b4c',X+q*.34,py-(far?e:0),q*.32,q*.9)
  if(!small){for(let k=1;k<5;k++)across?box(c,'#86603a',px+k*q*.18,Y+q*.34,q*.03,q*.32):box(c,'#86603a',X+q*.34,py+k*q*.18,q*.32,q*.03);n=='pearler'?gem(c,'#f6f1ee',px+q*.78,py+q*.78,q*.1,8):boat(c,px+q*(across?.55:.82),py+q*(across?.84:.5),q*.36,across?0:Math.PI/2,'#7a4e30')}
  gable(c,n=='pearler'?'#5fae9c':'#4f8fae',hx+q*.16,hy+q*.18,q*.68,q*.62);return rim(c,own,hx,hy,q,q,q)
 }
 if(DECO[n]){box(c,'#a9cc6c',X+e,Y+e,q-2*e,q-2*e);DECO[n]((col_,a,b,w_,h_)=>box(c,col_,X+a*q,Y+b*q,w_*q,h_*q),(col_,a,b,r,k=8)=>gem(c,col_,X+a*q,Y+b*q,r*q,k,.39),o,small);return}
 if(n=='logger'||n=='apiary'){
  box(c,n=='logger'?'#c9a877':'#b9d47c',X+e,Y+e,q-2*e,q-2*e)
  if(n=='apiary')for(const [a,b] of [[.3,.3],[.7,.3],[.3,.7],[.7,.7]])gem(c,'#f2b93c',X+a*q,Y+b*q,q*.15,6)
  else{gable(c,'#7a9a52',X+q*.14,Y+q*.14,q*.56,q*.5);if(!small)for(let k=0;k<3;k++)box(c,k%2?'#8a5a34':'#b07a45',X+q*.22,Y+q*(.7+k*.07),q*.6,q*.06)}
  return rim(c,own,X,Y,PW,PH,q)
 }
 if(n=='beacon'){
  gem(c,'#cfc6b2',X+PW/2,Y+PH/2,q*.92,8,.39);gem(c,'#efe6d0',X+PW/2,Y+PH/2,q*.62,8,.39);gem(c,o.lit?'#ffb63c':'#8d8676',X+PW/2,Y+PH/2,q*.34,6);if(o.lit)gem(c,'#fff2b0',X+PW/2,Y+PH/2,q*.16,5)
  return rim(c,own,X,Y,PW,PH,q)
 }
 const live=n!='house'||o.pop>0
 box(c,n=='house'?(live?'#b4d582':'#c5c7a4'):'#ddcda4',X+e,Y+e,PW-2*e,PH-2*e)
 if(n=='house'){
  const top=live?HOUSE[o.tier||0]:mix(HOUSE[o.tier||0],'#a9a79c',.6),turn=(o.rot||0)%2,a=turn?.36:.24,b=turn?.24:.36,x=X+a*q,y=Y+b*q,ww=PW-2*a*q,hh=PH-2*b*q-(turn?0:.08*q)
  if((o.lv||1)>1)box(c,'#e9e6dc',x-.09*q,y-.09*q,ww+.18*q,hh+.18*q) // a house of stone has a pale foot
  roof(c,st,'hip',top,x,y,ww,hh,q)
  if(!small){box(c,'#6d5a50',x+ww*.7,y+hh*.18,q*.15,q*.15);gem(c,'#5c9a45',X+PW-.2*q,Y+PH-.2*q,q*.12,6)}
 }else if(L[0]=='stalls'){
  const stripes=[['#d9534a','#fbf3e2'],['#4a8fb0','#fbf3e2'],['#e0a83c','#fbf3e2']],k=w>=h
  stripes.forEach((s,i)=>{const x=k?X+(.2+i*(w-.3)/3)*q:X+.24*q,y=k?Y+.24*q:Y+(.2+i*(h-.3)/3)*q,ww=k?(w-.3)/3*q-.12*q:PW-.48*q,hh=k?PH-.48*q:(h-.3)/3*q-.12*q;for(let j=0;j<4;j++)k?box(c,s[j%2],x,y+j*hh/4,ww,hh/4+.5):box(c,s[j%2],x+j*ww/4,y,ww/4+.5,hh)})
 }else if(n=='mill'){gem(c,'#efe4cc',X+PW/2,Y+PH/2,q*.62,8,.39);gem(c,'#a5623c',X+PW/2,Y+PH/2,q*.42,8,.39)}
 else if(n=='shipyard'){
  const k=w>=h,[x,y]=[X+PW*(k?.62:.5),Y+PH*(k?.5:.62)];for(let j=-2;j<3;j++)k?box(c,'#a87b4c',x+j*q*.3-q*.05,Y+.16*q,q*.1,PH-.32*q):box(c,'#a87b4c',X+.16*q,y+j*q*.3-q*.05,PW-.32*q,q*.1)
  boat(c,x,y,q*.8,k?0:Math.PI/2,'#c08a52');hip(c,'#6b8294',X+.16*q,Y+.16*q,k?PW*.26:PW-.32*q,k?PH-.32*q:PH*.26)
 }else if(L[0]=='chapel'){
  gable(c,L[1],X+.62*q,Y+.42*q,PW-.86*q,PH-.84*q);box(c,'#efe8d8',X+.2*q,Y+PH/2-.36*q,q*.72,q*.72);gem(c,'#53677e',X+.56*q,Y+PH/2,q*.42,4,Math.PI/4);box(c,'#fff',X+.53*q,Y+PH/2-.16*q,q*.06,q*.32);box(c,'#fff',X+.45*q,Y+PH/2-.08*q,q*.22,q*.06)
 }else{
  const base=L[1]||mix(own,'#7b5a48',.35),big=n=='hall',m=(big?.42:.2)*q,side=big||L[2]=='flag'?0:.52*q,wide=w>h||w==h&&!((o.rot||0)%2)
  const x=X+m,y=Y+m,ww=PW-2*m-(wide?0:side),hh=PH-2*m-(wide?side:0)
  if(big){box(c,'#efe4c8',x-.12*q,y-.12*q,ww+.24*q,hh+.24*q)}
  roof(c,st,L[0],base,x,y,ww,hh,q)
  if(n=='warehouse')for(let k=1;k<(o.lv||1);k++)wide?box(c,'#f3e2b8',x+k*ww/(o.lv||1)-.04*q,y,.08*q,hh):box(c,'#f3e2b8',x,y+k*hh/(o.lv||1)-.04*q,ww,.08*q)
  if(L[2]=='flag'){box(c,'#fff6e0',X+PW/2-.05*q,Y+PH/2-.05*q,.1*q,.1*q);poly(c,own,X+PW/2,Y+PH/2-.3*q,X+PW/2+.46*q,Y+PH/2-.16*q,X+PW/2,Y+PH/2)}
  else if(L[2]=='pen'){const p=wide?[X+.2*q,Y+PH-.6*q,PW-.4*q,.42*q]:[X+PW-.6*q,Y+.2*q,.42*q,PH-.4*q];box(c,'#a9cc6c',...p);if(!small)for(let k=0;k<4;k++)gem(c,L[3],p[0]+(wide?(k+.6)/4.2*p[2]:p[2]*(k%2?.68:.32)),p[1]+(wide?p[3]*(k%2?.68:.32):(k+.6)/4.2*p[3]),q*.1,6)}
  else if(!small||L[2]!='crates')for(let k=0;k<2;k++)mark(c,L[2],L[3],wide?X+PW*(k?.7:.3):X+PW-.36*q,wide?Y+PH-.36*q:Y+PH*(k?.7:.3),q*.17)
  if(n=='smelter'||n=='bakery'||n=='toolsmith'||n=='refinery')box(c,'#4b4440',x+ww*.14,y+hh*.12,q*.2,q*.2)
 }
 rim(c,own,X,Y,PW,PH,q)
}
// whose it is: a line round the plot in the company's color
function rim(c,col,x,y,w,h,q){const m=Math.max(1,q*.07);c.strokeStyle=col;c.lineWidth=m;c.strokeRect(x+m*.8,y+m*.8,w-m*1.6,h-m*1.6)}
// the sails of a windmill, over the picture of the still things
export function vanes(c,x,y,q,t){c.save();c.translate(x,y);c.rotate(t);for(let k=0;k<4;k++){c.rotate(Math.PI/2);box(c,'#fbf6e8',q*.06,-q*.02,q*.76,q*.2);box(c,'#7a5636',0,-q*.05,q*.84,q*.06)}gem(c,'#7a5636',0,0,q*.1,6);c.restore()}
function boat(c,x,y,l,a,col){c.save();c.translate(x,y);c.rotate(a);poly(c,col,l*.6,0,l*.25,l*.24,-l*.5,l*.2,-l*.5,-l*.2,l*.25,-l*.24);poly(c,lit(col,1.35),l*.42,0,l*.18,l*.13,-l*.4,l*.1,-l*.4,-l*.1,l*.18,-l*.13);c.restore()}
// a ship with her sails across the hull, bow toward a; l her length
export function ship(c,x,y,l,a,col,{canoe=false,moored=false}={}){
 boat(c,x,y,canoe?l*.7:l,a,canoe?'#a8683a':'#7a4e30');if(canoe)return
 c.save();c.translate(x,y);c.rotate(a)
 for(const [p,r] of [[.2,.34],[-.18,.4]])moored?box(c,'#e9dcc0',l*p-l*.03,-l*r*.8,l*.06,l*r*1.6):poly(c,'#fdf8ea',l*p-l*.08,-l*r,l*p+l*.1,-l*r*.5,l*p+l*.13,0,l*p+l*.1,l*r*.5,l*p-l*.08,l*r)
 box(c,col,-l*.52,-l*.13,l*.17,l*.26);c.restore()
}
export const person=(c,kind)=>{gem(c,{settler:'#e8c25a',townsperson:'#7f5aa6',merchant:'#26313f'}[kind]||'#c9593f',0,0,3.6,6)}
// the cart of the fleet: an ox before a white wagon, its company's color behind
export function wagon(c,x,y,l,a,col){
 c.save();c.translate(x,y);c.rotate(a);gem(c,'#8a5a34',l*.36,0,l*.13,8);gem(c,'#efe2c6',l*.52,0,l*.08,6);box(c,'#4a3322',-l*.46,-l*.25,l*.16,l*.5);box(c,'#4a3322',-l*.04,-l*.25,l*.16,l*.5)
 box(c,'#8a5a34',-l*.52,-l*.2,l*.72,l*.4);box(c,'#fdf8ea',-l*.38,-l*.17,l*.56,l*.34);box(c,'#e2d8bd',-l*.38,-l*.02,l*.56,l*.04);box(c,col,-l*.54,-l*.17,l*.14,l*.34);c.restore()
}
export const cart=c=>{box(c,'#8a5a34',-5,-3.4,10,6.8);box(c,'#d9ab62',-3.6,-2.4,7.2,4.8)}

// All still things of the tiles in list. pos(x, y) the middle of a tile in pixels, q its width; env: {D, crop, herd, tree(i), depth(i), color(anchor), people(anchor), arms: road tile → tiles it leads into}
export function board(c,s,list,pos,q,env){
 const {D,crop,herd}=env,at=(x,y)=>x<0||y<0||x>=W||y>=H?-1:y*W+x,g=(x,y)=>{const i=at(x,y);return i<0?'?':s.t[i]},sea=(x,y)=>g(x,y)=='~',rock=(x,y)=>'^*'.includes(g(x,y)),r=q/2,O=.35,small=q<9
 const tiles=list.filter(i=>s.t[i]!='?').map(i=>{const [x,y]=xy(i),[X,Y]=pos(x,y);return {i,x,y,X,Y,t:s.t[i]}})
 const square=(col,{X,Y})=>box(c,col,X-r-O,Y-r-O,q+2*O,q+2*O)
 // water, under the land that meets it as well
 for(const e of tiles){
  const wet=e.t=='~',shore=!wet&&[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]].some(([a,b])=>sea(e.x+a,e.y+b));if(!wet&&!shore)continue
  const col=SEA[wet?env.depth(e.i):2];square(col,e)
  if(wet&&!small){const f=.95+rnd(e.i)*.09,k=rnd(e.i*3.1)<.5;poly(c,lit(col,f),e.X-r,e.Y-r,e.X+r,e.Y+(k?-r:r),k?e.X-r:e.X-r,e.Y+r)}
 }
 // land: sand toward the sea, corners cut off where two shores meet
 const land=(e,col,inn,cut)=>{
  const {x,y,X,Y}=e,L=sea(x-1,y),R=sea(x+1,y),T=sea(x,y-1),B=sea(x,y+1),x0=X-r+(L?inn*q:-O),x1=X+r-(R?inn*q:-O),y0=Y-r+(T?inn*q:-O),y1=Y+r-(B?inn*q:-O),k=cut*q,p=[]
  L&&T?p.push(x0,y0+k,x0+k,y0):p.push(x0,y0);R&&T?p.push(x1-k,y0,x1,y0+k):p.push(x1,y0);R&&B?p.push(x1,y1-k,x1-k,y1):p.push(x1,y1);L&&B?p.push(x0+k,y1,x0,y1-k):p.push(x0,y1);poly(c,col,...p)
 }
 const beach=e=>sea(e.x-1,e.y)||sea(e.x+1,e.y)||sea(e.x,e.y-1)||sea(e.x,e.y+1)
 for(const e of tiles)if(e.t!='~'&&beach(e))land(e,SAND,0,.34)
 for(const e of tiles)if(e.t!='~'){
  const near=beach(e);land(e,GRASS,.17,.27)
  if(!small&&!near){const k=rnd(e.i*3.1)<.5;poly(c,lit(GRASS,.95+rnd(e.i)*.1),e.X-r,e.Y-r,e.X+r,e.Y+(k?-r:r),e.X-r,e.Y+r)}
 }
 // where the shore bends inward the beach goes round the corner
 for(const e of tiles)if(e.t!='~')for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])if(sea(e.x+a,e.y+b)&&!sea(e.x+a,e.y)&&!sea(e.x,e.y+b))poly(c,SAND,e.X+a*(r+O),e.Y+b*(r+O),e.X+a*(r-.17*q),e.Y+b*(r+O),e.X+a*(r-.17*q),e.Y+b*(r-.08*q),e.X+a*(r-.08*q),e.Y+b*(r-.17*q),e.X+a*(r+O),e.Y+b*(r-.17*q))
 // bands that join up: rivers, roads
 const band=(e,col,w,joins)=>{const k=w*q/2;gem(c,col,e.X,e.Y,k*1.08,8,.39,0);for(const [a,b] of [[-1,0],[1,0],[0,-1],[0,1]])if(joins(e.x+a,e.y+b))a?box(c,col,a<0?e.X-r-O:e.X,e.Y-k,r+O,2*k):box(c,col,e.X-k,b<0?e.Y-r-O:e.Y,2*k,r+O)}
 // only the last tile of a stream opens to the sea, on one side: straight on if it can
 for(const e of tiles)if(e.t=='='){
  const by=[[-1,0],[1,0],[0,-1],[0,1]],up=by.filter(([a,b])=>g(e.x+a,e.y+b)=='='),out=by.filter(([a,b])=>sea(e.x+a,e.y+b)),m=up.length>1?null:out.find(([a,b])=>up.length&&a==-up[0][0]&&b==-up[0][1])??out[0]
  band(e,RIVER,.5,(x,y)=>g(x,y)=='='||!!m&&x==e.x+m[0]&&y==e.y+m[1])
 }
 for(const e of tiles)if(crop.has(e.i)){
  const k=crop.get(e.i),F=CROP[k]
  if(k=='apple'){square(F[0],e);const x=e.X,y=e.Y;gem(c,F[1],x,y,q*.34,7,.3);if(!small)for(const [a,b] of [[-.12,-.05],[.1,-.12],[.05,.12]])gem(c,'#e0523e',x+a*q,y+b*q,q*.05,5)}
  else if(F){square(F[0],e);if(!small)for(let j=0;j<4;j++)k=='cotton'?[0,1,2,3].forEach(m=>box(c,F[1],e.X-r+(m+.32)*q/4,e.Y-r+(j+.32)*q/4,q*.1,q*.1)):box(c,F[1],e.X-r,e.Y-r+(j+.3)*q/4,q,q*.09)}
  else if(k in BEAST){
   square('#a9cf70',e);const own=herd.get(e.i),w=Math.max(1,q*.05)
   for(const [a,b] of [[-1,0],[1,0],[0,-1],[0,1]]){const j=at(e.x+a,e.y+b);if(herd.get(j)!==own&&D.occ[j]!==own)a?box(c,'#8b6a45',e.X+a*(r-w)-w/2,e.Y-r,w,q):box(c,'#8b6a45',e.X-r,e.Y+b*(r-w)-w/2,q,w)}
   if(rnd(e.i*6.7)<.7&&!small){const x=e.X+(rnd(e.i)-.5)*q*.4,y=e.Y+(rnd(e.i*3)-.5)*q*.4;gem(c,BEAST[k],x,y,q*.16,6);gem(c,lit(BEAST[k],.7),x+q*.16,y,q*.07,5)}
  }
 }
 const roads=(x,y)=>{const i=at(x,y);return i>=0&&(s.roads[i]||D.occ[i]>=0&&buildings[s.b[D.occ[i]].n].depot)}
 for(const e of tiles)if(s.roads[e.i]){
  if(e.t=='='){const up=!roads(e.x-1,e.y)&&!roads(e.x+1,e.y);band(e,'#a87b4c',.5,roads);if(!small)for(let k=-2;k<3;k++)up?box(c,'#7d5836',e.X-.25*q,e.Y+k*q*.2-q*.02,q*.5,q*.04):box(c,'#7d5836',e.X+k*q*.2-q*.02,e.Y-.25*q,q*.04,q*.5)}
  else{
   const G=gradeAt(s,e.i),joins=(x,y)=>roads(x,y)||!!env.arms?.get(e.i)?.includes(at(x,y));band(e,PAVED[G],.46,joins)
   // a better road beyond the edge runs out into this one: whole at the edge, then in blocks. The coarser under the finer
   for(const [a,b] of [[-1,0],[1,0],[0,-1],[0,1]]){
    const j=at(e.x+a,e.y+b),n=j>=0&&s.t[j]!='='?gradeAt(s,j):0
    // one block: d0 to d1 in from the edge, o0 to o1 across, of the road's width
    const block=(col,d0,d1,o0,o1)=>{const w=.46*q,x0=r+O-(d1*q+O),L=(d1-d0)*q+(d0?0:O),u=d0?r-d1*q:x0,p=(o0-.5)*w,m=(o1-o0)*w;a?box(c,col,a<0?e.X-u-L:e.X+u,e.Y+p,L,m):box(c,col,e.X+p,b<0?e.Y-u-L:e.Y+u,m,L)}
    for(let g=G+1;g<=n;g++){const far=n-g,col=PAVED[g];block(col,0,.13+far*.17,0,1);if(!small)for(const [d,o] of [[0,0],[0,.5],[.09,.25],[.09,.75]])block(col,.13+far*.17+d-.001,.22+far*.17+d,o,o+.25)}
   }
  }
 }
 // rock, as real low hills: heights at the corners and the middle, each side as bright as it faces the light
 const deep=(X,Y)=>{let n=0;for(let b=-1;b<1;b++)for(let a=-1;a<1;a++)if(rock(X+a,Y+b))n++;return n<3?0:n<4?.12:.45+.65*rnd(X*7.3+Y*31.7)+(rock(X-2,Y)&&rock(X+1,Y)&&rock(X,Y-2)&&rock(X,Y+1)?.45:0)}
 for(const e of tiles)if((e.t=='^'||e.t=='*')&&!(D.occ[e.i]>=0&&buildings[s.b[D.occ[e.i]].n].size[0]>1)){
  const C=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>[a-.5,b-.5,deep(e.x+a,e.y+b)]),mid=[(rnd(e.i)-.5)*.3,(rnd(e.i*2.3)-.5)*.3,.34+.4*rnd(e.i*5.1)+C.reduce((t,p)=>t+p[2],0)/4]
  const snow=mid[2]>1.5,base=snow?'#eef3f6':e.t=='*'?'#a58a7c':ROCK
  for(let k=0;k<4;k++){
   const a=C[k],b=C[(k+1)%4],u=a.map((v,j)=>v-mid[j]),v=b.map((v,j)=>v-mid[j]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,f=(n[0]*-.5+n[1]*-.62+n[2]*.6)/l,low=(a[2]+b[2])/2<.1
   const col=low&&e.t!='*'?mix(base,GRASS,.35):base;poly(c,lit(col,snow?.7+.36*Math.max(0,f):.62+.56*Math.max(0,f)),e.X+a[0]*(q+2*O),e.Y+a[1]*(q+2*O),e.X+b[0]*(q+2*O),e.Y+b[1]*(q+2*O),e.X+mid[0]*q,e.Y+mid[1]*q)
  }
  if(e.t=='*'&&!small)for(let k=0;k<3;k++)gem(c,'#e8873a',e.X+(rnd(e.i+k*3)-.5)*q*.6,e.Y+(rnd(e.i*3+k)-.5)*q*.6,q*.08,5)
 }
 for(const e of tiles)if(e.t=='T'&&D.occ[e.i]<0&&!s.roads[e.i]){
  const kind=env.tree(e.i),col=TREE[kind]||TREE.oak,young=s.young?.[e.i]!=null
  if(small){gem(c,col,e.X,e.Y,q*(young?.25:.5),6,rnd(e.i));continue}
  for(let k=0;k<(young?4:3);k++){const a=k*2.1+rnd(e.i)*6,d=(young?.28:.24)*q,m=(young?.1:.24+.1*rnd(e.i*1.7+k))*q;gem(c,lit(col,.92+.16*rnd(e.i+k*9)),e.X+Math.cos(a)*d,e.Y+Math.sin(a)*d,m,kind=='pine'||kind=='windpine'?6:7,rnd(e.i+k)*2,kind=='pine'?.42:.34)}
 }
 if(env.shores)for(const e of tiles){const L=env.shores.get(e.i);if(L)shore(c,L,e.X-r,e.Y-r,q)}
 const seen=new Set();for(const e of tiles)if(D.occ[e.i]>=0)seen.add(D.occ[e.i])
 for(const a of seen){const o=s.b[a],[w,h]=size(o.n,o.rot),[x,y]=xy(a),[X,Y]=pos(x,y);building(c,env.joins?.(a,o)||o,X-r,Y-r,w,h,q,env.color(a),(u,v)=>g(x+u,y+v)=='~',env.people(a))}
}
