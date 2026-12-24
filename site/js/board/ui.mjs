// Input, menus, panels, HUD and camera. Every action goes through POST /act and rules.mjs.
import * as R from '../world/rules.mjs'
import {steps} from '../world/guide.mjs'
import {patch} from '../world/sync.mjs'
import {ask,listen,asset,alone,keepSafe,serverAt} from '../host/link.mjs'
import {draw,tileOf,icon,minimap,legend,homes,reach,stats,styleOf,designOf,likeOf} from './view.mjs'
import {unspinDir,spinDir} from '../world/turn.mjs'
import {play,call,around,controls,wire,lately,hush} from '../sound/sound.mjs'
import {roof} from '../pages/panes.mjs'
import {offers} from '../config.mjs'
import {round,voiceAt,changes} from '../sound/hear.mjs'
import {loadArt,loadHomes,loadPeople,settled,files,src,quality,setStyle,styles,art,iconURL,crafted as shelf,wearing,bases,artful,halt,awaited} from './looks.mjs'
const {buildings,goods,tiers,levels,BEACON,SHIP,W,H,xy,near,size}=R
const $=id=>document.getElementById(id),sea=$('sea'),map=$('map'),menuEl=$('menu')
const esc=t=>String(t).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]))
const hues={timber:'#b07a45',stone:'#8a949a',tools:'#7f8f9a',fish:'#5aa8c0',grain:'#d9b24a',flour:'#e8dfc8',bread:'#c08040',cotton:'#f2f0e6',cloth:'#4a7ac0',cane:'#6ab04a',sugar:'#f6f6f6',ore:'#b0583a',iron:'#6a7076',finery:'#c05a9a',wool:'#e6e2d6',woollens:'#a8505a',milk:'#f4f1e4',cheese:'#e8b840',honey:'#e09a28',meat:'#c4574e',pearls:'#dfe6f2',apple:'#d8493a',glass:'#9fdce0',sweet:'#f0d0c0',spirit:'#6fae5a',rum:'#a8502c',brandy:'#e0803a',mead:'#e8b840',food:'#d98a4a',furniture:'#96603a',coin:'#f4c575',settlers:'#c9a36a',townsfolk:'#8ab0c8',merchants:'#d0b0e8'}
const wide={sweet:'Sugar, honey or apples',spirit:'Spirits, named after the island'} // what is any of several goods
const gi=g_=>{const name=goods[g_]?.name||wide[g_]||g_,g=goods[g_]?.icon||g_;return '<i class=gi title="'+name+'" style="--c:'+(hues[g]||'#ccc')+'">'+(quality.style=='simple'&&iconURL('goods-'+g)?'<img class=px src="'+iconURL('goods-'+g)+'" alt="">':files.has('art/goods/'+g+'.png')?'<img src="'+src('art/goods/'+g+'.png')+'" alt="">':iconURL('goods-'+g)?'<img class=px src="'+iconURL('goods-'+g)+'" alt="">':name.slice(0,2))+'</i>'} // (no painting yet: the pixel one)
const costHTML=c=>!Object.keys(c).length?'<span class=chip style="padding:1px 7px">free</span>':Object.entries(c).map(([g,n])=>'<span class=chip>'+gi(g)+n+'</span>').join('')
const fmt=n=>Math.round(n).toLocaleString('en')
const plus=n=>(n>=0?'+':'−')+Math.abs(n).toFixed(Math.abs(n)<10&&n%1?1:0)

let s,me=localStorage.getItem('saltpine.co'),tab='build',tool=null,rot=0,shipSel=-1,isleSel=-1,timer,last=0,ready=false,seenLog='',painting=false,dirty=false
// (for an hour the board's choice was kept under the name of the Islands tab's stock levels)
{const k=localStorage.getItem('saltpine.board');if(k!=null&&k[0]!='['){localStorage.removeItem('saltpine.board');localStorage.setItem('saltpine.plain',k)}}
const v={turn:+localStorage.getItem('saltpine.turn')%4||0,x:W/2,y:H/2,over:-1,focus:-1,zoom:1,plain:offers('above')&&localStorage.getItem('saltpine.plain')||(artful?'':'flat')} // plain: one of the boards seen from above, or ''
v.flat=!!v.plain
// corner map: the whole world, or a close-up of the Facts board (iv) in the Islands view
let mapDetail=localStorage.getItem('saltpine.inset')!='world',lastInset=0
const detailMap=()=>tool?.name!='sail'&&mapDetail&&!v.flat
const iv={x:0,y:0,zoom:.5,flat:true,over:-1,focus:-1}
const prevAt=[],drove=[],course={},glide={from:{},t:0} // ships glide from their last tile across one tick
let ring=-1 // service building whose circle of influence is shown (context menu toggle)
let draft=null // route being edited: {ship, stops}

// --- server ---------------------------------------------------------------------
function toast(msg,long){$('notice').hidden=false;$('notice').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('notice').hidden=true,long?6000:3400)}
async function order(data,quiet){
 try{
 const r=await ask('act',{method:'POST',body:JSON.stringify({who:me,...data})})
 if(!r.ok){toast(await r.text());play('no');return null}
 const out=await r.json()
 if(!quiet&&data.kind=='build'&&data.name!='road')toast(buildings[data.name].name+' built')
 return out
 }catch{toast('No connection');return null}
}
// the server sends a full snapshot on connect and now and then, deltas in between (sync.mjs);
// base is the server's state as last sent, kept untouched so the next delta applies cleanly
// --- sound: what lies in the middle of the screen, the louder the closer one looks ----------------------------------
const close_=()=>Math.max(0,Math.min(1,(v.zoom-.35)/1.5))
function earshot(i){const p=v.screen?.(i),w=sea.clientWidth,h=sea.clientHeight;return !p||p[0]<-60||p[0]>w+60||p[1]<-60||p[1]>h+60?null:{v:.45+.55*close_(),pan:(p[0]/w*2-1)*.7}}
setInterval(()=>{
 if(!ready||!s||document.hidden||house.page||!v.screen)return;const i=R.at(Math.floor(Math.max(0,Math.min(W-2,v.x))),Math.floor(Math.max(0,Math.min(H-1,v.y)))),p=v.screen(i),q=v.screen(i+1),tile=Math.max(4,Math.abs(q[0]-p[0])),w=sea.clientWidth
 around(round(s,{x:v.x,y:v.y,r:Math.max(4,Math.min(16,w/2/tile/(v.flat?1:1.6))),close:close_(),pan:(x,y)=>{const j=R.at(Math.floor(x),Math.floor(y));return j<0?0:(v.screen(j)[0]/w*2-1)*.7}}))
},350)
// a click on an animal, its farm or a workshop: it answers
function poke(i){const n=voiceAt(s,i),e=n&&earshot(i);if(!e)return;const o={pan:e.pan,gap:.25,v:.35+.5*close_()};n.beast?call(n.beast,o):play(n.name,o)}
let stream,base=null,expect=-1,code=''
function connect(){
 stream?.close();base=null
 stream=listen('events')
 stream.onmessage=receive
 // some browsers give up when the server was away for a moment: then ask again until it is back
 const mine_=stream;stream.onerror=()=>{ready=false;$('crew').textContent='Reconnecting…';if(mine_.readyState==2)setTimeout(()=>stream===mine_&&connect(),2000)}
}
// --- one window: the board, the board from above, and the pages that lie over it (panes.mjs) ------------------------
let calm=0,drawnAt=0 // drawnAt: when the curtain was last drawn
const veil=()=>{calm=0;drawnAt=performance.now();$('curtain').hidden=false}
let owed=false // something came in while a page lay over the board
if(!artful){$('views').hidden=true;document.body.classList.add('bare')} // one view needs no bar
const house=roof($('views'),$('over'),{cover(on){hush(on);halt(on);if(!on&&!v.plain&&awaited())veil();if(on){popup.hidden=true;stroke=null;for(const d of ['worlds','settings','info-box','looks'])$(d).hidden=true}else if(owed)take(true)},
 // which board: the game's own, or the one from above that was shown last. The art style stays as it is, so this is quick
 board(k,at){
  if(k&&s){
   if(k=='above'&&!v.plain)v.plain=localStorage.getItem('saltpine.above')=='facts'?'facts':'flat'
   else if(k=='game'&&v.plain&&artful){const was=localStorage.getItem('saltpine.below');v.plain='';localStorage.removeItem('saltpine.below');if(was&&was!=quality.style&&was in styles)setArtStyle(was);else if(quality.style!='simple')veil()}
   v.flat=!!v.plain;localStorage.setItem('saltpine.plain',v.plain);setMode()
  }
  house.mark(v.plain&&artful?'above':'game')
  if(at=='arrived'&&s?.co[me]){home();if(!v.plain)veil();toast('The village is yours. Walk, at the top, takes you back into its streets',true)}
 }})
connect()
addEventListener('saltpine-trouble',e=>toast('Trouble: '+e.detail,true))
function receive(e){
 const m=JSON.parse(e.data)
 if(m.full){
 // the game itself was changed and started again: this page is from before
 if(code&&m.full.code&&m.full.code!==code)return location.reload()
 code=m.full.code||code;base=m.full;base.t=[...base.t]
 }
 else if(!base||m.seq!==expect)return connect() // missed a message: start over from a full snapshot
 else base=patch(base,m.ops)
 expect=m.seq+1
 // under another page the board rests, and catches up when it is seen again
 if(house.page&&s?.id===base.id){ready=owed=true;return}
 take()
}
function take(late=false){
 owed=false
 loadHomes(base.designs,[...new Set(Object.values(base.b).map(wearing).filter(Boolean))].sort(),base.looks);loadPeople(base.people,base.outfits)
 const a=structuredClone(base)
 a.t=a.t.join('')
 a.seen=Array.from(a.t,ch=>ch!='?')
 glide.from={};glide.road={};glide.t=performance.now()
 // the last move of each ship, in tiles; view.mjs works out which way that looks on screen
 const move=(key,at)=>{const o=prevAt[key];if(o!=null&&o!=at){glide.from[key]=o;const [x,y]=xy(o),[u,w]=xy(at);course[key]=[u-x,w-y]}prevAt[key]=at}
 a.ships.forEach((p,k)=>{
 if(!p.cart)return move(k,p.at)
 const to=R.driven(p),was=drove[k];if(was&&Math.hypot(was[0]-to[0],was[1]-to[1])<3)glide.road[k]=was
 drove[k]=to;if(p.path.length){const [x,y]=xy(p.at),[u,w]=xy(p.path[0]);course[k]=[u-x,w-y]}
 });if(a.merchant)move('trader',a.merchant.at)
 // each world remembers which company this browser plays; w0 is the world from before saves
 if(!s||s.id!==a.id){
 me=localStorage.getItem('saltpine.co@'+a.id)??(a.id=='w0'?localStorage.getItem('saltpine.co'):null)
 if(s){shipSel=-1;isleSel=-1;draft=null;ring=-1;prevAt.length=drove.length=0;delete prevAt.trader;for(const k in course)delete course[k];$('worlds').hidden=true}
 }
 const first=!s||s.id!==a.id,old=s;s=a;R.christen(s);ready=true
 if(!first&&!late&&!document.hidden&&!house.page)for(const [name,o] of changes(old,s,me,earshot))play(name,o)
 if(!s.co[me])joinDialog();else $('join').hidden=true
 if(first)home()
 news();hud();firstSteps()
 // redraw the side panel live, except while you are typing in one of its fields
 // (a clicked button keeps focus, so a plain focus test froze the panel after Give, Load and the like)
 const typing=menuEl.contains(document.activeElement)&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)
 if(!pressing&&!dirty&&!typing)panel()
}

// --- joining ------------------------------------------------------------------------
function joinDialog(){
 const j=$('join');if(!j.hidden&&j.dataset.n==Object.keys(s.co).length)return
 j.hidden=false;j.dataset.n=Object.keys(s.co).length
 const list=Object.entries(s.co).filter(([,c])=>!c.ai).map(([id,c])=>'<button data-id="'+id+'"><i class=dot style="background:'+c.color+'"></i>'+esc(c.name)+'<small>'+R.census(s,id).all+' residents · '+(k=>k+(k==1?' island':' islands'))(R.islands(s,id).length)+'</small></button>').join('')
 const big=s.big,free=s.bigFree||0
 j.querySelector('.box').innerHTML='<h2>Saltpine Isles</h2><p>'+(alone?'Settle an island, build a town, sail and trade. You run a company of your own, and computer companies can join you as neighbors. In the end you light the Great Beacon.':'Settle an island, build a town, sail and trade. You run one company; everyone here has their own, with its own islands and coin. In the end you light the Great Beacon together.')+'</p>'+(list?'<div class=cap>Play as an existing company</div><div class=list>'+list+'</div>':'')+'<div class=cap>Found a new company</div><form><input id=coname maxlength=24 placeholder="Company name" required><button class=go>Found</button></form><div class=row><small title="Only how your buildings look; change it any time under Company">Looks (only looks, change any time)</small>'+Object.entries(R.cultures).map(([k,n],q)=>'<label class=fine style="display:flex;gap:4px;align-items:center"><input type=radio name=costyle style="flex:none;width:auto" value='+k+(q?'':' checked')+'>'+n+'</label>').join('')+'</div>'+(!big?'':'<div class=row><small>Start beside</small>'+[['','an island of your own'],['corner',big?'a corner of '+big+' ('+free+' of 4 free)':'']].filter(([,n])=>n).map(([k,n],q)=>'<label class=fine style="display:flex;gap:4px;align-items:center"><input type=radio name=cowhere style="flex:none;width:auto" value="'+k+'"'+(q?free?'':' disabled':' checked')+'>'+n+'</label>').join('')+'</div>')+'<div class=row><small>Begin with</small>'+[['village','a small village and a guide'],['shore','an empty shore']].map(([k,n])=>'<label class=fine style="display:flex;gap:4px;align-items:center" title="'+(k=='village'?'Sail in, see your people, then a checklist of first steps. The village is paid for from the coin and goods everybody starts with':'For those who know the way: only your boat and its cargo')+'"><input type=radio name=cobegin style="flex:none;width:auto" value='+k+((k=='village')==!localStorage.getItem('saltpine.knows')?' checked':'')+'>'+n+'</label>').join('')+'</div><p class=fine>'+(alone?'No account, nothing to install: your world is kept in this browser.':'No accounts: this browser remembers your choice.')+'</p>'+(alone?'<details><summary class=fine>Play with others</summary>'+elsewhere+'</details>':'')
 j.querySelectorAll('button[data-id]').forEach(b=>b.onclick=()=>pick(b.dataset.id))
 if(alone)visit(j)
 j.querySelector('form').onsubmit=async e=>{e.preventDefault();const village=j.querySelector('input[name=cobegin]:checked')?.value=='village',out=await order({kind:'join',name:$('coname').value,style:j.querySelector('input[name=costyle]:checked')?.value,where:j.querySelector('input[name=cowhere]:checked')?.value,village});if(out?.id){keepSafe();pick(out.id);if(village&&offers('walk')&&sees3d())house.go('walk','#arrive')}}
}
// can this browser draw the walk at all?
const sees3d=()=>{try{return !!document.createElement('canvas').getContext('webgl2')}catch{return false}}
function pick(id){me=id;localStorage.setItem('saltpine.co',id);localStorage.setItem('saltpine.co@'+s.id,id);$('join').hidden=true;tab='build';shipSel=-1;home();panel();hud()}
$('switch').onclick=()=>{me=null;joinDialog()}

// --- worlds: save a copy, load, start new (host.mjs keeps an autosave before any change) ---------
$('worldbtn').onclick=()=>worldsDialog()
const ago=ms=>{const m=Math.round((Date.now()-ms)/6e4);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'}
const played=tick=>{const m=Math.round(tick/120);return m<60?m+' min played':Math.floor(m/60)+' h '+(m%60)+' min played'}
async function worldOp(data){
 try{
 const r=await ask('world',{method:'POST',body:JSON.stringify({who:me,...data})})
 if(!r.ok){toast(await r.text());return null}
 return await r.json()
 }catch{toast('No connection');return null}
}
// Playing together happens on a server that somebody runs (server/README.md). It hands out the game itself, so this page only
// goes there: the two never mix, and what is kept here stays out of its reach
const HOW='https://github.com/saltpine-isles/saltpine-isles.github.io/blob/main/server/README.md'
const elsewhere='<p class=fine>Friends play together on a server that one of you runs, on a computer at home for example. It is the same game, and free. <a href="'+HOW+'" target=_blank rel=noopener style="color:var(--gold)">How to run one</a>. A world of yours can come along: under World, keep it as a file, then open that file on the server.</p><form class=visit><input name=at placeholder="The server’s address" aria-label="The server’s address" autocapitalize=off spellcheck=false><button class=go>Go there</button></form><p class="fine neg" hidden></p>'
function visit(box){
 const f=box.querySelector('form.visit'),no=f.nextElementSibling;f.at.value=localStorage.getItem('saltpine.server')||''
 f.onsubmit=e=>{e.preventDefault();try{const to=serverAt(f.at.value);localStorage.setItem('saltpine.server',f.at.value.trim());location.assign(to)}catch(x){no.textContent=x.message;no.hidden=false}}
}
async function worldsDialog(){
 const box=$('worlds').querySelector('.box');$('worlds').hidden=false
 box.innerHTML='<h2>Worlds</h2><p>Loading…</p>'
 let L;try{L=await (await ask('worlds')).json()}catch{box.innerHTML='<h2>Worlds</h2><p>No connection</p>';return}
 const who=w=>w.companies.map(c=>'<span style="color:'+c.color+'">'+esc(c.name)+'</span>').join(', ')||'no companies yet'
 const row=(w,acts)=>'<div class=wrow><div class=what><b>'+esc(w.name)+(w.won?' · beacon lit':'')+'</b><small>'+who(w)+' · '+w.pop+' residents · '+played(w.tick)+(w.file?' · '+ago(w.when):'')+(w.ok?'':' · <span class=neg>older version</span>')+'</small></div>'+acts+'</div>'
 const load=w=>w.ok?'<button class=danger data-load="'+w.file+'">Load</button>':''
 const dl=w=>'<button data-dl="'+(w.file||'current')+'" title="Keep this world as a file, with the houses and people made for it">File</button>'
 const C=L.current
 box.innerHTML='<h2>Worlds</h2><p class=fine>'+(alone?'Your worlds are kept in this browser, on this device, and nowhere else. A browser may clear them when space runs short or when you clear its data, so keep a file of any world you care for. The world you leave is kept as an autosave first.':'Everyone on this server plays the same world. Loading or starting one changes it for all of them; the world you leave is kept as an autosave first.')+'</p>'
 +'<h3>Now playing</h3>'+row(C,dl(C))
 +'<form id=wsave><input id=wname maxlength=40 value="'+esc(C.name)+'"><button class=go>Save a copy</button><button type=button id=wrename title="Rename the world being played">Rename</button></form>'
 +'<h3>Saves</h3>'+(L.saves.map(w=>row(w,load(w)+dl(w)+'<button class=danger data-del="'+w.file+'" title="Delete this save">✕</button>')).join('')||'<p class=fine>None yet. Save a copy above.</p>')+(L.bring?'<div class=btns><button id=wbring>Open a world from a file</button><input id=wfile type=file accept=".json,application/json" hidden></div>':'')+'<label class=fine style="display:flex;gap:5px;align-items:center" title="A file holds the houses and people made in the workshop and the wardrobe. Company names are always in it"><input type=checkbox id=wnames style="flex:none;width:auto"'+(localStorage.getItem('saltpine.names')?' checked':'')+'>Files say who made each house and person</label>'
 +'<h3>Autosaves</h3><p class=fine>Every hour and before every load or new world; the newest '+L.keep+' are kept, plus the last one of each other world.</p>'+(L.autosaves.map(w=>row(w,load(w)+dl(w))).join('')||'<p class=fine>None yet.</p>')
 +'<h3>New world</h3><form id=wnew><input id=wnewname maxlength=40 placeholder="Name the new world"><label class=fine title="Companies the game plays. They trade with you, take islands of their own and never give to the beacon">Computer companies <select id=wai><option>0<option selected>1<option>2<option>3</select></label><label class=fine title="A step behind: they get each charter after the leading player leaves it, and stay smaller. Their own pace: they grow as fast as they can">They grow <select id=wpace><option value="">a step behind you<option value=1>at their own pace</select></label><label class=fine style="display:flex;gap:5px;align-items:center" title="A people already living on an island of their own: trade with them, make friends, live beside them"><input type=checkbox id=wfolk checked>Island people</label><button class=danger>Start new world</button></form>'
 +(alone?'<h3>Play with others</h3>'+elsewhere:'')+'<p style="text-align:right;margin-top:14px"><button id=wclose>Close</button></p>'
 if(alone)visit(box)
 $('wnames').onchange=e=>{if(e.target.checked)localStorage.setItem('saltpine.names',1);else localStorage.removeItem('saltpine.names')}
 box.querySelectorAll('button[data-dl]').forEach(b=>b.onclick=async()=>{
  try{const r=await ask('files/'+($('wnames').checked?'names/':'')+b.dataset.dl);if(!r.ok)throw Error(await r.text())
   const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='saltpine-'+(b.dataset.dl=='current'?C.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'world':b.dataset.dl.split('/')[1])+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)
  }catch(e){toast(e.message)}
 })
 if(L.bring){$('wbring').onclick=()=>$('wfile').click();$('wfile').onchange=async()=>{const f=$('wfile').files[0];if(!f)return;const out=await worldOp({op:'bring',text:await f.text()});if(out){const got=[[out.designs,'house'],[out.people,'person']].filter(([n])=>n).map(([n,k])=>n+' '+(n==1?k:k=='person'?'people':k+'s')).join(' and ');toast((out.file?out.name+' is among your saves: press Load to play it':got?'Taken in':'Everything in that file is here already')+(got?' · '+got+' came with it':'')+(out.lost?' · '+out.lost+' could not be read':''),true);worldsDialog()}}}
 // load, delete and new ask for a second click
 const twice=(b,label,fn)=>{let armed=false;b.onclick=e=>{e.preventDefault();if(!armed){armed=true;b.textContent=label;return}fn()}}
 box.querySelectorAll('button[data-load]').forEach(b=>twice(b,alone?'Load it?':'Load for everyone?',async()=>{if(await worldOp({op:'load',file:b.dataset.load}))toast('World loaded')}))
 box.querySelectorAll('button[data-del]').forEach(b=>twice(b,'Delete?',async()=>{if(await worldOp({op:'delete',file:b.dataset.del}))worldsDialog()}))
 twice($('wnew').querySelector('button'),alone?'Start it?':'Start it for everyone?',async()=>{if(await worldOp({op:'new',name:$('wnewname').value,rivals:+$('wai').value,pace:!!$('wpace').value,folk:$('wfolk').checked}))toast('A new archipelago')})
 $('wnew').onsubmit=e=>e.preventDefault()
 $('wsave').onsubmit=async e=>{e.preventDefault();if(await worldOp({op:'save',name:$('wname').value})){toast('Saved');worldsDialog()}}
 $('wrename').onclick=async()=>{if(await worldOp({op:'rename',name:$('wname').value})){toast('Renamed');worldsDialog()}}
 $('wclose').onclick=()=>$('worlds').hidden=true
}

// --- helpers ---------------------------------------------------------------------
const mine=()=>s.ships.map((p,k)=>p.owner===me?k:-1).filter(k=>k>=0)
const myShip=()=>{const m=mine();if(!m.includes(shipSel))shipSel=m[0]??-1;return shipSel}
// the ship for what a cart cannot do: the one at the helm, or the first
const sailer=()=>{const k=myShip();return s.ships[k]?.cart?mine().find(j=>!s.ships[j].cart)??-1:k}
const isles=()=>R.islands(s,me)
const thing=i=>{const a=R.derive(s).occ[i];return a>=0?a:null}
function title(i){
 const a=thing(i)
 if(a!=null){const o=s.b[a];return o.n=='logger'?R.lodges[R.grove(s,a)]:o.n=='house'?tiers[o.tier].name+(o.tier==2?'’ house':o.lv>1?' stone house':' house'):R.nameOf(o)}
 if(s.roads[i])return s.t[i]=='='?'Bridge':R.ROADS[R.gradeAt(s,i)].name
 const g=s.t[i]
 if(g=='T'&&s.young?.[i]!=null)return R.treeNames[R.treeAt(s,i)]+' saplings · grown in '+Math.max(1,Math.ceil((R.GROW-(s.tick-s.young[i]))/120))+' min'
 if(g=='T')return R.treeNames[R.treeAt(s,i)]+' wood'
 if(g=='^')return near(i).filter(j=>'^*'.includes(s.t[j])).length>3?'Mountain':'Rocky ground'
 return R.ground[g]
}
function home(){
 // a reloaded page looks where it looked before
 try{const o=JSON.parse(sessionStorage.getItem('saltpine.view')||'null');sessionStorage.removeItem('saltpine.view');if(o&&o.id==s.id&&o.me==me){Object.assign(v,{x:o.x,y:o.y,zoom:o.zoom});return}}catch{}
 const hall=Object.keys(s.b).find(a=>s.b[a].n=='hall'&&s.isles[s.isle[a]]?.owner===me)
 const k=myShip()
 center(hall!=null?+hall:k>=0?s.ships[k].at:R.at(W>>1,H>>1))
}
addEventListener('pagehide',()=>{if(s&&me)sessionStorage.setItem('saltpine.view',JSON.stringify({id:s.id,me,x:v.x,y:v.y,zoom:v.zoom}))})
function center(i){[v.x,v.y]=xy(i);v.focus=i}
// turn the camera a quarter, about the middle of the screen
// --- first steps (guide.mjs) ----------------------------------------------------------------
// What this browser has seen done stays done, though a market burn or a house go: kept per company and world
const firstKey=()=>'saltpine.first@'+s.id+'.'+me,firstDid=()=>new Set((localStorage.getItem(firstKey())||'').split(' ').filter(Boolean))
let firstOn=null,moved_=false,zoomed_=false
function did(...ids){if(!s?.co[me]?.guide)return;const d=firstDid(),n=d.size;ids.forEach(i=>d.add(i));if(d.size>n){localStorage.setItem(firstKey(),[...d].join(' '));firstSteps()}}
function firstSteps(){
 const box=$('first'),g=s.co[me]?.guide,off=!g||localStorage.getItem(firstKey()+'.off');box.hidden=!!off;if(off)return
 const d=firstDid(),l=steps(s,me,d),fresh=l.filter(x=>x.done&&!d.has('*'+x.id)),open=l.filter(x=>!x.done)
 if(fresh.length){localStorage.setItem(firstKey(),[...d,...fresh.map(x=>'*'+x.id)].join(' '));if(fresh.some(x=>x.id==firstOn))firstOn=null;if(box.dataset.h&&open.length)toast('✓ '+fresh.map(x=>x.name).join(', '))}
 const now=l.find(x=>x.id==firstOn)||open[0],end=!open.length;if(end)localStorage.setItem('saltpine.knows','1')
 const h='<header><b>First steps</b><span>'+(l.length-open.length)+' of '+l.length+'</span></header><ol>'+l.map(x=>'<li data-f='+x.id+' class="'+(x.done?'done':'')+(x===now&&!end?' on':'')+'"><i>'+(x.done?'✓':x===now?'▸':'·')+'</i>'+x.name+'</li>').join('')+'</ol><p>'+(end?'<b>You know the ropes.</b> What to do next always stands at the top of the Build page. Good luck!':now.text)+'</p><div class=btns>'+(end?'':'<button id=fshow class=go>Show me</button>')+'<button id=foff>'+(end?'Done':'Put away')+'</button></div>'
 if(box.dataset.h===h)return;box.dataset.h=h;box.innerHTML=h
 box.querySelectorAll('li').forEach(e=>e.onclick=()=>{firstOn=e.dataset.f;firstSteps()})
 if($('fshow'))$('fshow').onclick=()=>{
 const w=now.show;if(w.at!=null){center(+w.at);if(v.zoom<.9)v.zoom=.9}
 if(w.tab){tab=w.tab;if(tab=='fleet')shipTab='status';if(tab=='island')isleSel=g.k;tool=null}
 if(w.tool){tab='build';buildCat=buildings[w.tool].cat;hoverN=lastN=readN=null;tool={name:w.tool};if(w.rot!=null){rot=w.rot;ghostCache={}}}
 panel();info();if(now.id=='look')toast('Drag the map, turn the wheel, or use the buttons at the top right',true)
 }
 $('foff').onclick=()=>{localStorage.setItem(firstKey()+'.off','1');firstSteps();if(!end)toast('Put away. Info → First steps brings it back',true)}
}
function turn(by){v.turn=(v.turn+by+4)%4;localStorage.setItem('saltpine.turn',v.turn);ghostCache={};popup.hidden=true;if(s&&!detailMap())minimap(map,s,v);info()}
// where building n goes when tile i is pointed at, and how it is turned. A fishery finds the
// shoreline by itself: point at the beach or at the water beside it
function spotFor(i,n){
 // a stone house goes on open ground, or onto the wooden house pointed at
 if(n=='stonehouse'){const a=thing(i);if(a!=null&&s.b[a].n=='house')return {i:a,rot:s.b[a].rot||0}}
 if(buildings[n].site=='pier'){const p=R.pierAt(s,i,rot);if(p)return p}
 return {i:anchorFor(i,n),rot}
}
const anchorFor=(i,n)=>{const [w,h]=size(n,rot),[x,y]=xy(i);return R.at(Math.max(0,x-Math.floor((w-1)/2)),Math.max(0,y-Math.floor((h-1)/2)))}

// --- HUD -----------------------------------------------------------------------------
// The top bar has two halves: your company as a whole, then one island by name: the one in the
// middle of the screen, or your main island when you look at open sea.
const mainIsle=()=>{const h=Object.keys(s.b).find(a=>s.b[a].n=='hall'&&s.isles[s.isle[a]]?.owner===me);return h!=null?s.isle[h]:isles()[0]??-1}
function inView(){
 const x=Math.round(v.x),y=Math.round(v.y);let best=-1,bd=9
 for(let q=-8;q<=8;q++)for(let p=-8;p<=8;p++){const j=R.at(x+p,y+q);if(j<0||s.t[j]=='?'||s.t[j]=='~'||s.isle[j]<0)continue;const d=Math.hypot(p,q);if(d<bd){bd=d;best=s.isle[j]}}
 return best
}
// everything edible in one number: rations in store and their change a minute
const larder=(I,F)=>[Object.entries(R.foods).reduce((n,[g,k])=>n+(I.stock[g]||0)*k,0),Object.entries(R.foods).reduce((n,[g,k])=>n+((F.made[g]||0)-(F.used[g]||0))*k,0)]
let viewed=-2
function hud(){
 const co=s.co[me]
 const bots=Object.values(s.co).filter(c=>c.ai&&!c.folk)
 $('crew').innerHTML=(alone?'':'<i>●</i> '+s.online+' online')+(bots.length?' <i class=ai>◆</i> '+bots.length+' AI':'')
 $('crew').title=s.online+(s.online==1?' person':' people')+' connected'+(bots.length?' · played by the game: '+bots.map(c=>c.name).join(', '):'')
 if(!co){$('stock').innerHTML='';return}
 const f=R.finance(s,me),pop=R.census(s,me),next=levels[co.level+1],own=isles().length
 let h='<div class=who id=corp title="Click for your main island. '+esc(co.name)+' · '+(own==1?'1 island':own+' islands')+' · '+(next?next.name+' at '+next.n+' '+tiers[next.tier].name.toLowerCase()+(next.tier?' or better':''):'The highest charter')+'"><small><i style="color:'+co.color+'">'+esc(co.name)+'</i></small><b>'+levels[co.level].name+(next?'<em>'+pop.atLeast(next.tier)+'/'+next.n+'</em>':'')+'</b></div>'
 +'<div class="fig coin">'+gi('coin')+'<div><small>Coin</small><b title="'+fmt(co.coin)+' coin">'+(co.coin<1e5?fmt(co.coin):fmt(co.coin/1e3)+'k')+'<em class='+(f.net<0?'neg':'')+'>'+plus(f.net)+'</em></b></div></div>'
 +'<div class="fig people"><div><small>People</small><b>'+pop.all+'</b></div><div class=mix>'+tiers.map((T,k)=>'<span title="'+T.name+'"'+(pop.by[k]?'':' class=none')+'>'+gi(['settlers','townsfolk','merchants'][k])+pop.by[k]+'</span>').join('')+'</div></div>'
 const seen_=inView(),k=viewed=seen_>=0?seen_:mainIsle(),I=s.isles[k]
 if(I){
 const o=s.co[I.owner],F=R.flows(s,k),chip=(g,n,d,name)=>'<div class=fig title="'+(name||goods[g].name)+' on '+I.name+'">'+gi(g)+'<div><small>'+(name||goods[g].name)+'</small><b>'+fmt(n)+(d==null?'':'<em class='+(d<-.05?'neg':'')+'>'+(Math.abs(d)<.05?'±0':plus(Math.round(d*10)/10))+'</em>')+'</b></div></div>'
 h+='<div class=isleseg id=isleseg title="Open this island"><div class=who><small>'+(k==mainIsle()?'Main island':'Island in view')+'</small><b>'+(o?'<i class=dot style="background:'+o.color+'"></i>':'<i class="dot free"></i>')+I.name+'</b></div>'
 if(I.owner===me){
 const [n,d]=larder(I,F);h+=chip('food',n,d,'Food')
 for(const g of ['timber','stone','tools'])h+=chip(g,I.stock[g]||0,Math.abs((F.made[g]||0)-(F.used[g]||0))<.05?null:(F.made[g]||0)-(F.used[g]||0))
 h+='<button id=hold class="hold'+(I.held?' on':'')+'" title="'+(I.held?'Nobody on '+I.name+' moves up now, except houses you pick by hand. Click to let everyone rise again':'Stop the houses on '+I.name+' from rising to the next kind, which wants more goods. You can still pick a house by hand')+'">'+(I.held?'Upgrades<br>paused':'Pause<br>upgrades')+'</button>'
 }else h+='<div class=note>'+(o?'Held by '+esc(o.name)+(I.shared&&!o.folk?' · room for others':''):(R.barred(s,me,k)||'Free to claim')+' · '+(I.shared?'room for several companies':I.four?'one of four corners':I.kind.toLowerCase())+(I.crops.length?' · good for '+I.crops.map(R.cropName).join(', '):''))+'</div>'
 h+='</div>'
 }
 if($('stock').dataset.h!==h){
 $('stock').dataset.h=h;$('stock').innerHTML=h
 }
 if(s.won===false)$('won').dataset.dark=1;else if(s.won&&$('won').dataset.dark&&!$('won').dataset.shown){$('won').hidden=false;$('won').dataset.shown=1}
 if(!detailMap())minimap(map,s,v)
 info()
}
function news(){
 const fresh=[]
 if(!seenLog&&s.log[0])seenLog=s.log[0].t+s.log[0].m // a page just opened does not repeat old news
 for(const L of s.log){const key=L.t+L.m;if(key==seenLog)break;if(L.c==null||L.c===me)fresh.push(L.m)}
 if(s.log[0])seenLog=s.log[0].t+s.log[0].m
 if(fresh.length&&ready&&fresh.length<5)toast(fresh[0],true)
}
function info(){
 if(!s)return
 if(tool&&buildings[tool.name]&&s.co[me]&&!R.menuOf(s,me).includes(tool.name))tool=null
 const i=v.over>=0?v.over:v.focus,known=i>=0&&s.t[i]!='?',a=known?thing(i):null,g=tool&&buildings[tool.name]&&tool.name!='road'?ghost():null
 // first line: what is under the pointer, or what is in hand. Second line: what a click does
 let head=known?title(i)+(s.isles[s.isle[i]]?' · '+s.isles[s.isle[i]].name:''):i>=0?'Uncharted sea':s.name,hint,bad=false
 if(tool?.name=='sail'){const p=s.ships[shipSel];head=(p?.cart?'Driving the cart ':'Sailing the ')+(p?.name||'ship')+(known?' → '+(s.isles[s.isle[i]]?.name||'open sea'):'');hint=p?.cart?'Click a road, or a place whose store a road leads to · Esc cancels':'Click where she should go · Esc cancels'}
 else if(tool?.name=='reclaim')hint='Click a building or road to take it down for half its materials · Esc stops'
 else if(tool&&works[tool.name]){head=works[tool.name].name;hint='Drag over an area, let go to do it · Esc stops'}
 else if(tool?.name=='road'){head='Road';hint='Press where it starts, drag, let go to build · Esc stops'}
 else if(tool){const z=size(tool.name,rot).join('×');head=buildings[tool.name].name+(z=='1×1'?'':' · '+z+' · R turns it');bad=!!g?.err;hint=g?.err||(g?.note?g.note:'Click to build')+' · Esc stops'}
 else hint=a!=null&&s.b[a].st?s.b[a].st+' · click for more':known?'Click to look closer · right-click for actions':'Right-click to send a ship exploring'
 const html='<b>'+esc(head)+'</b><span'+(bad?' class=neg':'')+'>'+esc(hint)+'</span>'
 if($('info').dataset.h!==html){$('info').dataset.h=html;$('info').innerHTML=html}
}

// --- side panel ----------------------------------------------------------------------
const tabs={build:'Build',island:'Islands',fleet:'Fleet',company:'Company'}
// panels redraw only when their HTML changes, so live updates never swallow a click
let lastHTML=''
function setHTML(h){if(h===lastHTML)return false;lastHTML=h;menuEl.innerHTML=h;return true}
let pressing=false
menuEl.addEventListener('pointerdown',()=>pressing=true);addEventListener('pointerup',()=>setTimeout(()=>pressing=false,50))
function panel(){
 if(tab!='build'&&tool&&tool.name!='sail'){tool=null;stroke=null;info()} // tools stay on the Build page
 if(!s)return
 const th=Object.entries(tabs).map(([k,t])=>'<button data-t='+k+(tab==k?' class=on':'')+'>'+t+'</button>').join('')
 if($('tabs').dataset.h!==th){$('tabs').innerHTML=th;$('tabs').dataset.h=th}
 $('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;if(tab!='build'&&tool?.name!='sail')tool=null;dirty=false;draft=null;panel()})
 menuEl.classList.toggle('build',tab=='build'&&!!s.co[me])
 if(!s.co[me]){setHTML('<p>Choose a company to play.</p>');return}
 ;({build:buildPanel,island:islandPanel,fleet:fleetPanel,company:companyPanel})[tab]()
}
// Build: four parts that keep their place and size: the goal, the categories, the cards (which
// scroll) and the details of the card pointed at. Each is redrawn only when it changes.
let buildCat=null
const iconImg=n=>iconURL(n)&&(quality.style=='simple'||!files.has('art/icons/'+n+'.png'))?'<img class=px src="'+iconURL(n)+'" alt="">':files.has('art/icons/'+n+'.png')?'<img src="'+src('art/icons/'+n+'.png')+'" alt="">':''
const FORGAMES=new Set(['gamehall','palisade','tower']) // built for the games on the walk
const onMenu=()=>R.menuOf(s,me).filter(n=>offers('games')||!FORGAMES.has(n))
const catName={Maritime:'Transport'} // as shown; pictures and saves know the old name
const catHue={Infrastructure:'#c9a36a',Residential:'#e0906c',Public:'#b79ae0','Raw goods':'#9fb3bd',Farms:'#a3c85e',Workshops:'#e6a83f',Maritime:'#5fb3d4',Ornaments:'#f6dc93',Tools:'#7fd0b8'}
function part(id,html){const el=$(id);if(el.dataset.h===html)return false;el.dataset.h=html;const y=el.scrollTop;el.innerHTML=html;el.scrollTop=y;return true}
function goalHTML(){
 const g=nextStep(),shut=localStorage.getItem('saltpine.goal')=='shut'
 return '<button class=goalhead id=goalhead title="'+(shut?'Show':'Hide')+' what to do next"><b>'+g.name+'</b><span>'+(g.of?Math.min(g.n,g.of)+' / '+g.of+' '+g.what:'')+'</span><i>'+(shut?'▸':'▾')+'</i></button><div class=meter><i style="width:'+(g.of?Math.min(100,g.n/g.of*100):100)+'%"></i></div>'+(shut?'':'<div class=goalbody>'+(s.co[me].guide&&!s.co[me].level&&!$('first').hidden?'Follow the <b>First steps</b> on the map: “Show me” leads to the place or the button. Put them away, and what to do next stands here.':pointed(g.body))+neighbour()+'</div>')
}
function buildPanel(){
 const first=!isles().length,cats={}
 for(const n of onMenu())(cats[buildings[n].cat]??=[]).push(n)
 if(!first)cats.Tools=Object.keys(works)
 const names=Object.keys(catHue).filter(k=>cats[k])
 if(!names.includes(buildCat))buildCat=names[0]
 setHTML('<div id=goal class=goal></div><div id=cats class=cats></div><div id=cards class=cards></div><div id=bdetail class=detail></div>')
 if(part('goal',goalHTML())){
 $('goal').classList.toggle('shut',localStorage.getItem('saltpine.goal')=='shut')
 $('goalhead').onclick=()=>{localStorage.setItem('saltpine.goal',localStorage.getItem('saltpine.goal')=='shut'?'open':'shut');panel()}
 $('goal').querySelectorAll('a[data-go]').forEach(a=>a.onclick=()=>{const n=a.dataset.go;buildCat=buildings[n].cat;hoverN=lastN=readN=null;tool={name:n};panel();info()})
 }
 // every category in its own cell of a three by three grid; a count only while some are still locked
 if(part('cats',names.length<2?'':names.map(k=>{const all=cats[k].length,open=cats[k].filter(n=>works[n]||R.unlocked(s,me,n)).length;return '<button data-cat="'+k+'" style="--k:'+catHue[k]+'" class="'+(k==buildCat?'on':'')+(open?'':' lock')+'"'+(open<all?' title="'+open+' of '+all+' open so far"':'')+'>'+iconImg('cat-'+k.toLowerCase().replace(' ','-'))+'<span>'+(catName[k]||k)+'</span>'+(open<all?'<small>'+open+'/'+all+'</small>':'')+'</button>'}).join('')))
 $('cats').querySelectorAll('button').forEach(b=>b.onclick=()=>{buildCat=b.dataset.cat;hoverN=lastN=readN=null;tool=null;$('cards').scrollTop=0;panel();info()})
 let h=''
 for(const n of cats[buildCat]){
 if(works[n]){h+='<button class="tile'+(tool?.name==n?' on':'')+(n=='reclaim'?' danger':'')+'" data-n='+n+'><canvas width=96 height=72></canvas><b>'+works[n].name+'</b><strong><small>'+works[n].short+'</small></strong></button>';continue}
 const d=buildings[n],lock=!R.unlocked(s,me,n)
 h+='<button class="tile'+(tool?.name==n?' on':'')+(lock?' lock':'')+(readN==n?' read':'')+'" data-n='+n+'><canvas width=96 height=72></canvas><b>'+d.name+'</b><strong>'+(lock?'<small>'+(d.beacon?'100 merchants':d.after?'After the beacon':levels[d.lvl].name)+'</small>':costHTML(d.cost)+(d.ship?costHTML(d.ship):''))+'</strong></button>'
 }
 if(part('cards',h+'<!--'+styleOf(s,me)+'-->')||artFresh){
 artFresh=false
 $('cards').style.setProperty('--k',catHue[buildCat])
 $('cards').querySelectorAll('button[data-n]').forEach(b=>{
 const n=b.dataset.n,cv=b.querySelector('canvas');works[n]?toolIcon(cv,works[n].sign,n):icon(cv,n,0,styleOf(s,me))
 b.onclick=()=>{if(b.classList.contains('lock')){readN=readN==n?null:n;tool=null;panel();info();return}readN=null;tool=tool?.name==n?null:{name:n};panel();info()}
 })
 }
 // (asked of the whole grid: its cards are made anew now and then, also under the pointer)
 const over=n=>{if(n==hoverN)return;hoverN=n;if(n)lastN=n;showDetail(n)}
 $('cards').onpointerover=e=>over(e.target.closest('button[data-n]')?.dataset.n??null);$('cards').onpointerleave=()=>over(null)
 showDetail(hoverN)
}
let artFresh=false // sprites arrived: draw the cards' pictures again
// the card under the pointer, the last one that was, and a locked one clicked to read about: it cannot be built yet
let hoverN=null,lastN=null,readN=null
// a card made anew under the pointer may never tell that the pointer left it
addEventListener('pointerover',e=>{if(hoverN&&!e.target.closest?.('#cards')){hoverN=null;showDetail(null)}})
const lockText=n=>{const d=buildings[n];return d.beacon?BEACON.merchants+' merchants across the archipelago ('+R.census(s).by[2]+' now)':d.after?'the lighting of the Great Beacon':levels[d.lvl].name+' ('+levels[d.lvl].n+' '+tiers[levels[d.lvl].tier||0].name.toLowerCase()+')'}
// tools that work on what is already there; all but Reclaim take an area, dragged from corner to corner
const roadCost=g=>Object.entries(R.ROADS[g].cost).map(([k,x])=>x+' '+(k=='coin'?'coin':goods[k].name.toLowerCase())).join(' and ')
const works={
 upgrade:{name:'Upgrade',short:'to next level',sign:'⬆',text:'Drag a box: wooden houses in it become stone houses and warehouses gain a level, as far as your stores reach. Nothing is lost and everyone stays at home.'},
 pave:{name:'Pave roads',short:'coin and stone',sign:'▦',text:'Drag a box: the poorest roads in it get one step better. Gravel takes '+roadCost(2)+' a tile and a '+levels[R.ROADS[2].lvl].name+' charter, cobbles '+roadCost(3)+' and a '+levels[R.ROADS[3].lvl].name+' charter. Carts and people get on faster.'},
 clear:{name:'Clear trees',short:'+2 timber each',sign:'🪓',text:'Drag a box: every tree in it is felled, for 2 timber a tile while there is room in store.'},
 plant:{name:'Plant trees',short:'2 coin each',sign:'🌱',text:'Drag a box: saplings go in on every open grass tile that no farm works. They count as forest after three minutes.'},
 unroad:{name:'Remove roads',short:'free',sign:'⛏',text:'Drag a box: every road and bridge of yours in it is removed. Buildings stay.'},
 reclaim:{name:'Reclaim',short:'half back',sign:'⤺',text:'Click a building to take it down for half its materials back. Halls, outposts and the beacon are permanent.'}
}
const toolArt={}
function toolIcon(cv,sign,n){
 const g=cv.getContext('2d'),f='art/icons/tool-'+n+'.png';g.clearRect(0,0,cv.width,cv.height)
 const px=(quality.style=='simple'||!files.has(f))&&iconURL('tool-'+n)
 if(px||files.has(f)){
 const im=toolArt[n+!!px]??=Object.assign(new Image(),{src:px||'/'+src(f)}),draw=()=>{g.clearRect(0,0,cv.width,cv.height);const k=Math.min(cv.width/im.width,cv.height/im.height)*.92;g.drawImage(im,(cv.width-im.width*k)/2,(cv.height-im.height*k)/2,im.width*k,im.height*k)}
 if(im.complete&&im.width)return draw()
 im.addEventListener('load',draw,{once:true})
 }
 g.font='34px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#e7c78a';g.fillText(sign,cv.width/2,cv.height/2)}
// What stands between you and a charter: how many people of the right kind there are, what the houses below them wait
// for, and where of yours that lies already
function hurdle(n){
 const l=levels[n],pop=R.census(s,me),have=pop.atLeast(l.tier),T=tiers[l.tier].name.toLowerCase(),below=l.tier?pop.by[l.tier-1]:0
 let h='<b>'+have+' of '+l.n+' '+T+'</b> so far'+(below?'; your '+below+' '+tiers[l.tier-1].name.toLowerCase()+' do not count yet':'')+'.'
 const held=stuck(l.tier);if(held)h+=' '+held
 return h
}
function stuck(tier){
 if(!tier)return ''
 const wait={},at={}
 for(const [a,o] of Object.entries(s.b)){const k=s.isle[a];if(o.n!='house'||o.tier!=tier-1||s.isles[k]?.owner!==me)continue
 const m=(o.st||'').match(/^Ready to rise · needs (.*)/);if(m)for(const x of m[1].split(', ')){wait[x]=(wait[x]||0)+1;(at[x]??={})[k]=1}}
 const still=Object.entries(s.b).filter(([a,o])=>o.n=='house'&&o.tier==tier-1&&s.isles[s.isle[a]]?.owner===me&&/^Held back/.test(o.st||''))
 const top=Object.entries(wait).sort((a,b)=>b[1]-a[1])[0]
 if(!top||still.length>top[1])return still.length?'<b>'+still.length+(still.length==1?' house is':' houses are')+' held back</b>: upgrades are paused on '+[...new Set(still.map(([a])=>s.isles[s.isle[a]].name))].join(' and ')+'.':''
 const [x,n]=top;let h='<b>'+n+(n==1?' house waits':' houses wait')+' for '+esc(x)+'</b>'+(Object.keys(at[x]).length==1?' on '+s.isles[Object.keys(at[x])[0]].name:'')+'.'
 const g=Object.keys(tiers[tier].needs).find(g=>g!='food'&&R.needName(g)==x)
 if(g){const l=isles().filter(k=>!at[x][k]).flatMap(k=>R.either(g).map(q=>[Math.floor(s.isles[k].stock[q]||0),q,k])).sort((a,b)=>b[0]-a[0])[0]
 if(l?.[0]>=5)h+=' <b>'+l[0]+' '+goods[l[1]].name.toLowerCase()+' lie on '+s.isles[l[2]].name+'</b>: bring them over.'}
 return h
}
// the details box: what a building does, its footprint, upkeep, cost and what it needs
function showDetail(n){
 const el=$('bdetail');if(!el)return
 // off the cards it stays on the one picked, or on the last one pointed at, so that one can go and scroll it
 n??=[tool?.name,readN,lastN].find(k=>k&&menuEl.querySelector('#cards button[data-n="'+k+'"]'))??menuEl.querySelector('#cards button[data-n]')?.dataset.n
 const put=h=>{if(el.shown==h)return;el.shown=h;el.innerHTML=h;if(el.of!=n)el.scrollTop=0;el.of=n} // scrolled down it stays so
 if(!n)return put('')
 if(works[n])return put('<b>'+works[n].name+'</b><small>Tool · '+works[n].short+'</small><p>'+works[n].text+'</p>')
 const d=buildings[n],[w,hh]=size(n,0),lock=!R.unlocked(s,me,n)
 let h='<b>'+d.name+'</b><small>'+(catName[d.cat]||d.cat)+' · '+w+'×'+hh+(d.upkeep?' · upkeep '+d.upkeep+'/min':'')+'</small>'
 h+='<div class=costs>'+(lock?'<span class=warn>Unlocks at '+lockText(n)+'</span>':costHTML(d.cost)+(d.ship?costHTML(d.ship)+' <small>from ship</small>':''))+'</div>'
 if(lock&&d.lvl&&!d.beacon&&!d.after)h+='<p class=hurdle>'+hurdle(d.lvl)+'</p>'
 h+='<p>'+d.desc+'</p>'
 if(d.make){const e=60/d.make.dur;h+='<p class=fine>'+Object.entries(d.make.in||{}).map(([g,v])=>gi(g)+(v*e).toFixed(1)).join(' + ')+(d.make.in?' → ':'')+Object.entries(d.make.out).map(([g,v])=>gi(g)+(v*e).toFixed(1)).join(' ')+' a minute at full work</p>'}
 const twin=d.make&&!d.brand&&Object.keys(d.make.out).map(g=>R.either(goods[g].as||g)).find(l=>l.length>1)
 if(twin)h+='<p class=fine>Residents and the beacon take '+twin.map(g=>gi(g)+goods[g].name.toLowerCase()).join(' or ')+' alike</p>'
 if(d.serve)h+='<p class=fine>Reaches houses within '+d.serve+' tiles</p>'
 if(d.deco)h+='<p class=fine>Needs no road. Homes within '+R.CHARM.reach+' tiles pay 1 % more for every different kind near them, up to '+R.CHARM.most+' %</p>'
 if(d.depot)h+='<p class=fine>Storage +'+d.depot+' each good · road hub'+(d.site=='shore'||n=='warehouse'?' · ships moor within 4 tiles on a coast':'')+'</p>'
 for(const u of d.ups||[])h+='<p class=fine>Then '+u.name+(u.depot?' (+'+u.depot+')':'')+': '+costHTML(u.cost)+(u.lvl?' from '+levels[u.lvl].name:'')+'</p>'
 put(h)
}
// where the crops and ore are, for hints
const where=what=>{
 // islands you hold or could still settle come first; one that belongs to somebody else is no advice
 const l=s.isles.map((I,k)=>[I,k]).filter(([I,k])=>I.crops.includes(what)&&s.isle.includes(k)&&(I.owner===me||(!I.owner||R.open(s,me,k))&&I.of==null&&!R.barred(s,me,k))).sort((a,b)=>(b[0].owner===me)-(a[0].owner===me)).map(([I])=>I.name)
 return l.length>4?l.slice(0,4).join(', ')+' and more':l.join(', ')||'an island still to be found'
}
// buildings named in the advice are links to their cards, ready to place
const named=Object.keys(buildings).filter(n=>n!='beacon'&&n!='hall').map(n=>[buildings[n].name.toLowerCase(),n]).sort((a,b)=>b[0].length-a[0].length)
function pointed(html){
 const done=new Set(),re=new RegExp('\\b('+named.map(e=>e[0]).join('|')+')(s?)\\b','gi')
 return html.split(/(<[^>]*>)/).map(x=>x[0]=='<'?x:x.replace(re,m=>{const n=(named.find(e=>e[0]==m.toLowerCase())||named.find(e=>e[0]+'s'==m.toLowerCase())||[])[1];if(!n||done.has(n)||!R.unlocked(s,me,n))return m;done.add(n);return '<a class=go data-go='+n+' title="Show it">'+m+'</a>'})).join('')
}
function nextStep(){
 const co=s.co[me],have=(...ns)=>Object.entries(s.b).some(([a,o])=>ns.includes(o.n)&&s.isles[s.isle[a]]?.owner===me),pop=R.census(s,me)
 const up=levels[co.level+1],step=body=>up?{name:levels[co.level].name+' → '+up.name,n:pop.atLeast(up.tier),of:up.n,what:tiers[up.tier].name.toLowerCase(),body}:{name:s.won?levels[co.level].name:levels[co.level].name+' → Great Beacon',n:R.census(s).by[2],of:BEACON.merchants,what:'merchants',body}
 if(!isles().length)return {name:'Landfall',body:'Sail your ship beside a free island, then place your <b>Hall</b> on grass touching the sea within 4 tiles of the ship. The ship\'s cargo pays for it.'}
 if(!have('market'))return step('<b>Next:</b> place a Market near your hall, then Houses within 8 tiles of it. Drag roads so every building touches one that reaches the hall.')
 const loose=Object.entries(s.b).find(([a,o])=>s.isles[s.isle[a]]?.owner===me&&!buildings[o.n].depot&&!buildings[o.n].deco&&!R.derive(s).conn.has(+a))
 if(loose)return step('<b>Next:</b> link the '+R.nameOf(loose[1])+' to your hall: pick Road, press on the '+R.nameOf(loose[1])+' and drag to the hall. Nothing works without a road.')
 if(!have('fishery','pigfarm','orchard','ranch','grainfarm','goatfarm','sheepfarm'))return step('<b>Next:</b> feed your people. Any food will do: a Fishery on the shoreline (half on the beach, half over the water), or a Pig farm beside a wood.')
 if(!have('logger'))return step('<b>Next:</b> build a Logger on a forest tile with more forest around it for timber.')
 if(co.level==0){const homes_=Object.entries(s.b).filter(([a,o])=>o.n=='house'&&s.isles[s.isle[a]]?.owner===me),full=homes_.length&&homes_.every(([,o])=>o.pop>=R.capOf(o)-.01);return {...step('<b>Next:</b> '+(full?'every house is full: build more Houses. They are free.':'let your houses fill. They do when there is food and a market near.')),n:pop.all,what:'residents'}}
 // From here on a checklist: only what is still to do, the first four things.
 // Two ways up, equal in worth: which is nearer depends on your islands.
 const ways=(a,b)=>'<br>&nbsp;&nbsp;· '+a+'<br>&nbsp;&nbsp;· '+b
 const home_=mainIsle(),I=s.isles[home_],mine=(...ns)=>Object.keys(s.b).filter(a=>ns.includes(s.b[a].n)&&s.isles[s.isle[a]]?.owner===me)
 const some=(...gs)=>gs.some(g=>(I?.stock[g]||0)>=1),carried=(what,makers,...gs)=>[!mine(...makers).length||mine(...makers).some(a=>s.isle[a]==home_)||some(...gs)||s.ships.some(p=>p.owner===me&&p.route.on&&p.route.stops.some(q=>q.all=='take'||gs.some(g=>q.load[g]))),'carry the '+what+' home: Fleet → Route → <b>Bring everything home</b>']
 const stone=Object.values(s.b).some(o=>o.n=='house'&&o.lv>1)
 const list=(goal,items)=>{const held=up?.tier?stuck(up.tier):'',left=[.../ lie on | held back/.test(held)?[[0,held]]:[],...items.filter(([done])=>!done)].slice(0,4);return {...goal,body:(left.length?'<ul>'+left.map(([,x])=>'<li>'+x+'</li>').join('')+'</ul>':waits())}}
 if(co.level==1)return list(step(),[
 [have('quarry'),'a Quarry on any rock, for stone'],
 [have('chapel'),'a Chapel within 8 tiles of your houses'],
 [have('weaver','knitter')&&have('cottonfarm','sheepfarm'),'clothes, one way or the other:'+ways('cotton farm → weaver, on '+where('cotton'),'sheep farm → knitting house, on '+where('wool'))],
 [R.islands(s,me).length>1||have('weaver','knitter'),'an Outpost on that island: Fleet → Harbor → <b>Load outpost kit</b>, then sail there'],
 carried('clothes',['weaver','knitter'],'cloth','woollens'),
 [stone,'Stone houses: they sleep more. Tools → <b>Upgrade</b> does a whole street']
 ])
 if(co.level==2){
 const ore=[...new Set([...s.t].flatMap((ch,i)=>ch=='*'&&s.isle[i]>=0?[s.isles[s.isle[i]].name]:[]))]
 return list(step(),[
 [have('bakery','dairy','ranch','pigfarm'),'more food for more people, of any kind (each further kind lifts taxes 5 %):'+ways('grain farm → windmill → bakery, on '+where('grain'),'goat farm → dairy, on '+where('milk')+', or cattle farm, on '+where('meat'))],
 [have('toolsmith')||(I?.stock.tools||0)>=8||I?.buy.tools,'tools, from the trader at double price: Islands → '+(I?.name||'your island')+' → <b>Suggest</b> → Save trade orders'],
 [have('shipyard'),'a Shipyard, for a second ship'],
 [have('mine'),'an Iron mine: ore '+(ore.length?'lies on '+ore.join(', '):'hides in mountains still to be found')],
 [have('smelter')&&have('toolsmith'),'Smelter → toolsmith, to make your own tools'],
 [stone,'Stone houses: they sleep more, and merchants will want them']
 ])
 }
 const lamp=Object.keys(s.b).find(a=>s.b[a].n=='beacon'),open=R.beaconOpen(s)
 if(s.won)return {name:'The Great Beacon is lit',body:'Play on as long as you like: more islands, more neighbors, a finer town.'+waits()}
 return list(lamp!=null?{name:'The Great Beacon on '+s.isles[s.isle[lamp]].name}:{name:'Port town → Great Beacon',n:R.census(s).by[2],of:BEACON.merchants,what:'merchants'},[
 [!open||lamp!=null,'the <b>Great Beacon</b>, on any coast of yours: Build → Public'],
 [lamp==null,'coin, stone, tools and finery or furniture for the Beacon: Company → <b>Give</b>. Every company can help'],
 [have('tavern'),'a Tavern within 8 tiles of your houses'],
 [stone,'Stone houses: merchants live in no other. Tools → <b>Upgrade</b>'],
 [have('refinery','apiary'),'something sweet:'+ways('cane farm → sugar works, on '+where('cane'),'an apiary by any wood')],
 [have('artisan','cabinet'),'something fine:'+ways('cloth and sugar → finery workshop','timber and honey → cabinetmaker')],
 carried('sweets',['refinery','apiary'],'sugar','honey'),carried('fine goods',['artisan','cabinet'],'finery','furniture'),
 [have('distillery'),'for the merchants’ taxes: Glassworks by the sea → Distillery. Every island’s spirit is a brand of its own']
 ])
}
// the bar is written anew whenever a number changes, so it listens for the press itself: a click could fall between two
$('stock').onpointerdown=e=>{
 if(e.button)return
 if(e.target.closest('#hold'))hold(viewed)
 else if(e.target.closest('#corp'))home()
 else if(e.target.closest('#isleseg')){isleSel=viewed;tab='island';dirty=false;panel()}
}
$('stock').onkeydown=e=>{if((e.key=='Enter'||e.key==' ')&&e.target.id=='hold'){e.preventDefault();hold(viewed)}}
async function hold(k){
 const I=s.isles[k],on=!I.held
 if(await order({kind:'hold',isle:k,on}))toast(on?'Upgrades on '+I.name+' are paused. To let one house rise, click it.':'The houses on '+I.name+' rise again when they can')
}
// what most of your houses are waiting for, in their own words
function waits(){
 const n={};let all=0
 for(const [a,o] of Object.entries(s.b))if(o.n=='house'&&s.isles[s.isle[a]]?.owner===me){all++;const m=(o.st||'').match(/^(?:Ready to rise · needs|Wants|Empty · wants) (.*)/);if(m)for(const x of m[1].split(', '))n[x]=(n[x]||0)+1}
 const top=Object.entries(n).sort((a,b)=>b[1]-a[1]).slice(0,3)
 return ' '+(top.length?'Your houses wait for: '+top.map(([x,c])=>'<b>'+esc(x)+'</b> ('+c+' of '+all+')').join(', ')+'.':'Everyone is content: build more Houses, or upgrade them to stone.')
}
// what the neighbor has and wants just now, as a nudge to trade
function neighbour(){
 const id=Object.keys(s.co).find(c=>s.co[c].ai&&!s.co[c].folk),k=id?R.islands(s,id)[0]:null;if(k==null)return ''
 const best=(o,dir)=>Object.keys(o).filter(g=>R.offer(s,k,g,dir)>=3).sort((a,b)=>goods[b].price-goods[a].price).slice(0,3).map(g=>gi(g)+goods[g].name.toLowerCase()+' '+(dir>0?priceOf(k,g):gi('coin')+goods[g].price)).join(' '),I=s.isles[k],a=best(I.sell,1),b=best(I.buy,-1)
 return a||b?'<div class=near><b>'+esc(s.co[id].name)+'</b> on '+I.name+(a?' sells '+a:'')+(a&&b?' and':'')+(b?' buys '+b:'')+'.</div>':''
}
// Islands: an overview first, grouped by holder (yours, each other company, unclaimed), then one
// island's details. isleSel −1 is the overview; clicking an island on the map opens it.
function isleSummary(){
 const known=s.isles.map((I,k)=>k).filter(k=>s.isle.includes(k)),total=s.isles.length
 const by=new Map([[me,[]]]);for(const c in s.co)if(!by.has(c))by.set(c,[]);by.set(null,[])
 for(const k of known)by.get(s.isles[k].owner??null).push(k)
 const res=k=>{let n=0;for(const [a,b] of Object.entries(s.b))if(b.n=='house'&&s.isle[a]==k)n+=b.pop;return n}
 let h='<p class=fine>'+known.length+' of '+total+' islands charted</p>'
 for(const [c,list] of by){
 if(c!==me&&!list.length)continue
 const co=s.co[c],pop=list.reduce((t,k)=>t+res(k),0)
 h+='<div class=cap>'+(c===me?'Yours':co?esc(co.name)+(co.folk?' · island people':co.ai?' · neighbor':''):'Unclaimed')+' <span class=n>'+list.length+(co?' · '+pop+' residents':'')+'</span></div>'
 if(!list.length)h+='<p class=fine>'+(c===me?'None yet: found a Hall from your ship.':'')+'</p>'
 for(const k of list){
 const I=s.isles[k],cap=R.derive(s).cap[k],n=res(k)
 h+='<button class="isle'+(k==isleSel?' on':'')+'" data-k='+k+'>'+(co?'<i class=dot style="background:'+co.color+'"></i>':'<i class="dot free"></i>')+'<span><b>'+I.name+'</b><small>'+I.kind+(I.crops.length?' · '+I.crops.map(R.cropName).join(', '):'')+'</small></span><em>'+(co?n+' res'+(cap?' · '+cap+' store':''):'free')+'</em></button>'
 }
 }
 return h
}
// Running averages. The orders table shows the five-minute average beside each rate; the Trends page
// has the store's course over the last half hour and averages over a chosen span.
let isleTab='orders',span=+localStorage.getItem('saltpine.span')||5,trendOf=null
const sign=n=>Math.abs(n)<.05?'0':plus(Math.round(n*10)/10),tone=n=>n<-.05?'neg':n>.05?'pos':''
function avgOf(k,g){const a=R.average(s,k,g,5);return '<small class="avg '+(a?tone(a.rate):'')+'"'+(a?' title="Last '+a.n+' min: made minus used '+sign(a.rate)+'/min · store changed '+sign(a.change)+'/min with ships and trade · average stock '+Math.round(a.stock)+'"':'')+'>'+(a?'⌀ '+sign(a.rate):'')+'</small>'}
// what you ask for a good: a click goes from normal to expensive to cheap
const TURN={fair:'dear',dear:'cheap',cheap:'fair'}
// what the trader pays this company: more while it is far behind (HELP, rules.mjs)
const traderPays=g=>R.traderPays(g,s.co[me]?.help)
const tagTitle=(g,t)=>R.TAGS[t].name+': '+R.priceTag(g,t)+' coin each to other companies. The trader '+(t=='dear'?'leaves expensive goods':'pays '+traderPays(g))+'.&#10;Click for '+R.TAGS[TURN[t]].name.toLowerCase()+' ('+R.priceTag(g,TURN[t])+')'
const tagButton=(k,g,t=R.tagOf(s,k,g))=>'<button class="price '+t+'" data-tag='+t+' data-pg='+g+' title="'+tagTitle(g,t)+'">'+R.priceTag(g,t)+'</button>'
// a price others ask, in the colour of its tag
const priceOf=(k,g)=>{const t=R.tagOf(s,k,g);return '<span class="price '+t+'" title="'+R.TAGS[t].name+(t=='fair'?' price':' · normally '+goods[g].price)+'">'+gi('coin')+R.priceAt(s,k,g)+'</span>'}
// a good's name for a narrow column: a bottle's, with its island's before it, takes two lines
const tag=g=>'<span class="nm'+(goods[g].name.length>12?' two':'')+'" title="'+esc(goods[g].name)+'">'+esc(goods[g].name)+'</span>'
// the store over time as a line, against storage (the top edge)
function spark(list,cap,w,h){
 const n=R.HISTORY,x=i=>(w-3)*(n-list.length+i)/(n-1)+1,y=v=>h-2-(h-4)*Math.min(1,v/Math.max(1,cap)),pts=list.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1))
 return '<svg class=spark width='+w+' height='+h+' viewBox="0 0 '+w+' '+h+'">'+(pts.length>1?'<polygon points="'+x(0).toFixed(1)+','+(h-1)+' '+pts.join(' ')+' '+x(list.length-1).toFixed(1)+','+(h-1)+'"/><polyline points="'+pts.join(' ')+'"/>':'')+(pts.length?'<circle cx='+pts.at(-1).split(',')[0]+' cy='+pts.at(-1).split(',')[1]+' r=1.8 />':'')+'</svg>'
}
function trends(k,cap,flow){
 const I=s.isles[k],H_=I.hist?.s||{},list=R.wares(s).filter(g=>H_[g]||I.stock[g]>=1)
 let h='<div class="btns small">'+[5,15,30].map(w=>'<button data-w='+w+(w==span?' class=on':'')+' title="Average over '+w+' minutes">'+w+' min</button>').join('')+'</div>'
 if(!Object.keys(H_).length)return h+'<p class=fine>The first averages appear after a minute of play.</p>'
 h+='<table class=trend><tr><th></th><th title="The store over the last 30 minutes, up to full storage">Store, 30 min</th><th title="Made minus used right now">Now</th><th title="Made minus used a minute, averaged">Avg</th><th title="How the store really changed a minute, with ships and trade">Store ±</th></tr>'
 for(const g of list){
 const a=R.average(s,k,g,span),f=flow[g]||0
 h+='<tr data-tg='+g+(trendOf==g?' class=on':'')+'><td title="'+esc(goods[g].name)+'">'+gi(g)+tag(g)+'</td><td>'+spark(H_[g]||[],cap,68,20)+' '+Math.floor(I.stock[g]||0)+'</td><td class='+tone(f)+'>'+sign(f)+'</td>'+(a?'<td class='+tone(a.rate)+'>'+sign(a.rate)+'</td><td class='+tone(a.change)+'>'+sign(a.change)+'</td>':'<td></td><td></td>')+'</tr>'
 if(trendOf==g&&H_[g]){
 const S=H_[g],left=a&&a.change<-.5?Math.floor((I.stock[g]||0)/-a.change):null,full=a&&a.change>.5?Math.ceil((cap-(I.stock[g]||0))/a.change):null
 h+='<tr class=big><td colspan=5>'+spark(S,cap,300,70)+'<p class=fine>Last '+S.length+' min: lowest '+Math.min(...S)+', average '+Math.round(S.reduce((t,v)=>t+v,0)/S.length)+', highest '+Math.max(...S)+' of '+cap+' storage. '+[5,15,30].filter(w=>w==5||S.length>w/2).map(w=>w+' min '+sign(R.average(s,k,g,w).rate)+'/min').join(' · ')+'.'+(left!=null&&left<60?' <span class=warn>At this pace it runs out in about '+left+' min.</span>':full!=null&&full>0&&full<60?' At this pace it is full in about '+full+' min.':'')+'</p></td></tr>'
 }
 }
 return h+'</table>'
}
// the island people: how well they know you, and what that opens
function folkHTML(o){
 const g=R.goodwill(s,me),m=R.mood(s,me),n=R.FRIEND[m+1]
 return '<div class=cap>Island people</div><p><b>'+R.FRIEND[m].name+'</b>'+(n?' · '+Math.floor(g)+' of '+n.at+' goodwill to '+n.name.toLowerCase():'')+'</p><div class=bar><span style="width:'+Math.min(100,g/(n?.at||g||1)*100)+'%"></span></div>'
}
function islandPanel(){
 const known=s.isles.map((I,k)=>k).filter(k=>s.isle.includes(k))
 if(!known.includes(isleSel))isleSel=-1
 if(isleSel<0){
 if(!setHTML(isleSummary()+(known.length?'':'<p>Nothing charted yet.</p>')))return
 menuEl.querySelectorAll('button.isle').forEach(b=>b.onclick=()=>{isleSel=+b.dataset.k;const list=s.isle.flatMap((x,i)=>x===isleSel?[i]:[]);if(list.length)center(list[Math.floor(list.length/2)]);panel()})
 return
 }
 let h='<button id=allisles class=back>← All islands</button>'
 const k=isleSel,I=s.isles[k],o=s.co[I.owner],ours=I.owner===me,cap=R.derive(s).cap[k],flow=R.rates(s,k),F=R.flows(s,k)
 h+='<h3>'+I.name+'</h3><p class=fine>'+(I.four?'A corner of '+I.four+', one to a company':I.kind)+(I.shared?' island, room for several companies':'')+(I.of!=null?' · shared with '+[...new Set(s.isles.filter((J,j)=>j!=k&&(J.of??j)==I.of&&J.owner&&J.owner!=I.owner).map(J=>esc(s.co[J.owner].name)))].join(', '):'')+' · '+(o?'held by <b style="color:'+o.color+'">'+esc(o.name)+'</b>':'unclaimed')+' · fertile for '+(I.crops.length?I.crops.map(R.cropName).join(', '):'no crops')+(cap?' · storage '+cap+' each':'')+'</p>'
 if(ours){
 const pop=[0,0,0],want={}
 for(const [a,b] of Object.entries(s.b))if(b.n=='house'&&s.isle[a]==k){pop[b.tier]+=b.pop;const m=(b.st||'').match(/^(?:Ready to rise · needs|Wants|Empty · wants) (.*)/);for(const x of m?m[1].split(', '):/^No road/.test(b.st||'')?['a road']:[])want[x]=(want[x]||0)+1}
 h+='<p>'+tiers.map((T,t)=>pop[t]+' '+T.name.toLowerCase()).join(' · ')+'</p>'
 // two lines at most and always as tall, so the table under it stays where it is
 const W_=Object.entries(want).sort((a,b)=>b[1]-a[1]).map(([x,n])=>'<b>'+esc(x)+'</b> '+n)
 h+='<div class=wants title="Houses waiting, by what they lack">'+(W_.length?'Houses lack: '+W_.join(' · '):'<span class=pos>Every house has what it needs.</span>')+'</div>'
 {
 const D_=R.dishes(I),c_=R.cheer(I)
 h+='<p class=fine>On the table: '+(D_.length?D_.map(g=>gi(g)+goods[g].name.toLowerCase()).join(' '):'only what is raw')+(c_?' · <span class=pos>varied food lifts taxes'+(R.reckoned(s,k)?': '+pc(c_):'')+'</span>':D_.length==1?' · a second kind would lift taxes 5 %':'')+'</p>'
 const B_=R.cellar(s,I);if(pop[2]||B_.length)h+='<p class=fine>In the cellar: '+(B_.length?B_.map(g=>gi(g)+esc(goods[g].name)).join(' ')+' · <span class=pos>merchants pay more tax'+(R.reckoned(s,k)?': '+pc(R.relish(s,I)):'')+'</span>':'no spirits yet; a distillery’s bottle would lift merchants’ taxes 10 %')+'</p>'
 if(!I.shared&&!I.four)h+='<label class=fine style="display:flex;gap:6px;align-items:center;margin:4px 0"><input type=checkbox id=welcome'+(I.open?' checked':'')+' style="width:auto">Let other companies settle here too (they keep '+R.SHARE.apart+' tiles from your buildings)</label>'
 }
 const [lo,hi]=(k=>k?.[0]=='['?JSON.parse(k):[20,80])(localStorage.getItem('saltpine.board'))
 h+='<div class="btns sub">'+[['orders','Stock & orders'],['trends','Trends']].map(([id,l])=>'<button data-it='+id+(isleTab==id?' class=on':'')+'>'+l+'</button>').join('')+'</div>'
 if(isleTab=='trends')h+=trends(k,cap,flow)
 else{
 h+='<div class=btns><button id=suggest title="Fills the table from stock, storage, flows and your routes; Save to use it">Suggest</button><button id=clearorders title="Empties the table; Save to stop all trade">Clear</button></div>'
 h+='<div class="row allrows"><small>All rows:</small><label class=buys>buy to <input id=lo class=pct value='+lo+' inputmode=numeric>%</label><label class=sells>sell over <input id=hi class=pct value='+hi+' inputmode=numeric>%</label><button id=board>Apply</button></div><p class=fine id=why hidden></p>'
 h+='<div class=wants id=bill title="The trader fills every order to buy on each call, at double price"></div>'
 h+='<table class="wares orders"><colgroup><col><col style="width:40px"><col style="width:46px"><col style="width:46px"><col style="width:46px"><col style="width:46px"></colgroup><tr><th></th><th>Stock</th><th title="Made minus used a minute; below it, the average over the last 5 minutes">/min</th><th title="What others pay you for one. Click a price: cheap, normal or expensive">Price</th><th class=sells title="The trader and other companies may buy what is above this">Sell over</th><th class=buys title="The trader (at double price) and other companies may sell to you up to this">Buy to</th></tr>'
 for(const g of R.wares(s)){
 const n=I.stock[g]||0,f=flow[g]||0
 if(!n&&!f&&!(g in I.sell)&&!(g in I.buy)&&!['timber','tools','fish','stone'].includes(g))continue
 h+='<tr><td>'+gi(g)+tag(g)+'</td><td'+(n>=cap?' class=neg title="Store full"':'')+'>'+Math.floor(n)+'</td><td class='+(f<-.01?'neg':f>.01?'pos':'')+' title="made '+(F.made[g]||0).toFixed(1)+' · used '+(F.used[g]||0).toFixed(1)+' a minute">'+sign(f)+avgOf(k,g)+'</td><td>'+tagButton(k,g)+'</td><td class=sells><input data-o=sell data-g='+g+' value="'+(I.sell[g]??'')+'" inputmode=numeric></td><td class=buys><input data-o=buy data-g='+g+' value="'+(I.buy[g]??'')+'" inputmode=numeric></td></tr>'
 }
 h+='</table><div class=stick><button id=saveorders class=go disabled>Save trade orders</button></div>'
 }
 }else if(o){
 // the same table as in the harbor, whether or not a ship of yours is there to trade
 const here=mine().filter(j=>!s.ships[j].path.length&&R.dockedAt(s,s.ships[j].at)==k),q=here.includes(shipSel)?shipSel:here[0]??-1
 h+=q>=0?'<p class=fine>The '+s.ships[q].name+(s.ships[q].cart?' stands':' is moored')+' here.</p>':myShip()>=0?'<button id=sendship class="go wide">Send the '+s.ships[myShip()].name+' here to trade</button>':''
 h+=market(k,q)
 if(o.folk)h+=folkHTML(o)
 else if(R.open(s,me,k))h+='<p class=pos>You may settle here beside them: bring a ship with timber 8 and tools 3 and build an Outpost at least '+R.SHARE.apart+' tiles from their buildings.</p>'
 }else if(R.barred(s,me,k))h+='<p>'+R.barred(s,me,k)+'. This one waits for another company.</p>'
 else h+='<p>Free to claim. Bring a ship with timber 8 and tools 3 within 4 tiles of its coast, then build '+(isles().length?'an Outpost':'your Hall')+'.</p>'
 if(!setHTML(h))return
 bindTrade(k)
 if($('sendship'))$('sendship').onclick=()=>{const port=Object.keys(s.b).find(a=>s.isle[a]==k&&buildings[s.b[a].n].ship);if(port!=null)sailTo(+port)}
 $('allisles').onclick=()=>{isleSel=-1;dirty=false;panel()}
 if($('welcome'))$('welcome').onchange=async e=>{const on=e.target.checked;e.target.blur();if(await order({kind:'welcome',isle:k,on}))toast(on?'Other companies may settle on '+I.name:'New companies stay off '+I.name)}
 menuEl.querySelectorAll('button[data-it]').forEach(b=>b.onclick=()=>{isleTab=b.dataset.it;dirty=false;panel()})
 menuEl.querySelectorAll('button[data-w]').forEach(b=>b.onclick=()=>{span=+b.dataset.w;localStorage.setItem('saltpine.span',span);panel()})
 menuEl.querySelectorAll('tr[data-tg]').forEach(r=>r.onclick=()=>{trendOf=trendOf==r.dataset.tg?null:r.dataset.tg;panel()})
 const save=$('saveorders')
 if(save){
 const no=R.needless(s,k)
 // what the orders as they are filled in would cost at the trader's next call, and which are for nothing
 const bill=()=>{
 let vain=0;const l=[]
 menuEl.querySelectorAll('input[data-o=buy]').forEach(e=>{const g=e.dataset.g,v=parseInt(e.value)||0,n=goods[g].brand?0:Math.min(R.TRADER.cap,Math.max(0,Math.ceil(v-(I.stock[g]||0)))),w=v>0&&no[g];e.classList.toggle('vain',!!w);e.title=w||'';vain+=!!w;if(n>=3)l.push([n*R.traderAsks(g),g])})
 l.sort((a,b)=>b[0]-a[0]);const all=l.reduce((t,x)=>t+x[0],0)
 $('bill').innerHTML=(all?'Trader’s next call: up to <b>'+fmt(Math.min(all,R.purse(s.co[me])))+'</b> coin'+(vain?'':' · '+l.slice(0,3).map(([c,g])=>gi(g)+fmt(c)).join(' ')):'<span class=pos>Nothing to pay at the trader’s next call.</span>')+(vain?'<br><b>'+vain+' in orange:</b> not needed. Point at one to see why.':'')
 }
 const edited=()=>{dirty=true;save.disabled=false;bill()};bill()
 menuEl.querySelectorAll('input:not(#welcome)').forEach(e=>e.oninput=edited)
 const fill=(o,why)=>{menuEl.querySelectorAll('input[data-o]').forEach(e=>e.value=o[e.dataset.o][e.dataset.g]??'');const w=$('why');w.hidden=!why;w.innerHTML=why||'';edited()}
 $('suggest').onclick=()=>{const o=R.suggestOrders(s,k);fill(o,o.notes.map(esc).join('<br>'))}
 $('clearorders').onclick=()=>fill({sell:{},buy:{}})
 menuEl.querySelectorAll('button[data-pg]').forEach(b=>b.onclick=()=>{const g=b.dataset.pg,t=TURN[b.dataset.tag];b.dataset.tag=t;b.className='price '+t;b.textContent=R.priceTag(g,t);b.title=tagTitle(g,t).replace('&#10;','\n');edited()})
 $('board').onclick=()=>{
 const lo=Math.max(0,Math.min(100,parseInt($('lo').value)||0)),hi=Math.max(lo,Math.min(100,parseInt($('hi').value)||0)),o={sell:{},buy:{}}
 localStorage.setItem('saltpine.board',JSON.stringify([lo,hi]))
 menuEl.querySelectorAll('input[data-o=buy]').forEach(e=>{if(!no[e.dataset.g]&&lo)o.buy[e.dataset.g]=Math.round(cap*lo/100);o.sell[e.dataset.g]=Math.round(cap*hi/100)})
 fill(o,'Sell above '+hi+' % of storage'+(lo?', and buy up to '+lo+' % of what this island uses and runs short of':'')+'. Clear a box to leave that deal out.')
 }
 save.onclick=async()=>{
 const o={sell:{},buy:{},tag:{...I.tag}}
 menuEl.querySelectorAll('button[data-pg]').forEach(b=>o.tag[b.dataset.pg]=b.dataset.tag)
 menuEl.querySelectorAll('input[data-o]').forEach(e=>{if(e.value.trim()!=='')o[e.dataset.o][e.dataset.g]=Math.max(0,Math.min(999,parseInt(e.value)||0))})
 dirty=false;if(await order({kind:'orders',isle:isleSel,...o})){toast('Trade orders saved');lastHTML='';panel()}
 }
 }
}
// What another port sells and buys, as one table each: blue is what you buy, green is what you sell.
// It looks the same on their island's page and in the harbor; with ship q moored there the buttons work.
function market(k,q){
 const I=s.isles[k],p=q>=0?s.ships[q]:null,folk=!!s.co[I.owner]?.folk
 // why goods g cannot come aboard, if they cannot
 const full=g=>R.cargoRoom(p,g)>0?null:p.cargo[g]?'The hold is full of it: '+R.hullOf(p).cap+' at most':'All '+R.hullOf(p).slots+' places in the hold are taken'
 const btn=(cls,g,n,label,on,why)=>{why=p?why:'Bring a ship or a cart here first';return '<button class='+cls+' data-c='+g+' data-n='+n+(why||!on?' disabled':'')+(why?' title="'+why+'"':'')+'>'+label+'</button>'}
 const cols='<colgroup><col><col style="width:58px"><col style="width:48px"><col style="width:100px"></colgroup>'
 const sells=R.wares(s).map(g=>[g,g in I.sell?R.offer(s,k,g,1):0]).filter(x=>x[1]>0),buys=R.wares(s).map(g=>[g,g in I.buy?R.offer(s,k,g,-1):0]).filter(x=>x[1]>0)
 let h='<div class="deal buys"><h4>They sell <small>you buy</small></h4>'+(sells.length?'<table class=wares>'+cols+'<tr><th></th><th>In store</th><th>Each</th><th></th></tr>'+sells.map(([g,n])=>{const why=p&&(full(g)||(s.co[me].coin<R.priceAt(s,k,g)?'Not enough coin':null));return '<tr><td>'+gi(g)+tag(g)+'</td><td>'+n+'</td><td>'+priceOf(k,g)+'</td><td><div class=btns>'+btn('buy',g,5,'+5',1,why)+btn('buy',g,30,'+30',1,why)+'</div></td></tr>'}).join('')+'</table>':'<p class=fine>Nothing for sale just now.</p>')+'</div>'
 h+='<div class="deal sells"><h4>They buy <small>you sell</small></h4>'+(buys.length?'<table class=wares>'+cols+'<tr><th></th><th>Wanted</th><th>Each</th><th></th></tr>'+buys.map(([g,n])=>{const have=Math.floor(p?.cargo[g]||0),m=Math.min(have,n);return '<tr><td>'+gi(g)+tag(g)+'</td><td>'+n+'</td><td>'+gi('coin')+goods[g].price+'</td><td><div class=btns>'+btn('sell',g,-999,m?'Sell '+m:'Sell',m>0,m?null:'None aboard')+'</div></td></tr>'}).join('')+'</table>':'<p class=fine>Nothing wanted just now.</p>')+'</div>'
 const gifts=folk&&p?R.wares(s).filter(g=>p.cargo[g]>=1):[]
 if(gifts.length)h+='<div class="deal gifts"><h4>Give away <small>worth four times the goodwill</small></h4><table class=wares>'+cols+gifts.map(g=>'<tr><td>'+gi(g)+tag(g)+'</td><td>'+p.cargo[g]+'</td><td></td><td><div class=btns><button data-gift='+g+'>Give '+Math.min(10,p.cargo[g])+'</button></div></td></tr>').join('')+'</table></div>'
 return h
}
let sure={} // the large purchase clicked once
// the buttons of a trading table or a store table, for the ship moored at island k
function bindTrade(k){
 const q=[shipSel,...mine()].find(j=>j>=0&&s.ships[j]?.owner===me&&!s.ships[j].path.length&&R.dockedAt(s,s.ships[j].at)==k)??-1,p=s.ships[q],I=s.isles[k]
 if(!p)return
 menuEl.querySelectorAll('button[data-gift]').forEach(b=>b.onclick=()=>order({kind:'gift',ship:q,good:b.dataset.gift,n:Math.min(10,p.cargo[b.dataset.gift]||0)}))
 menuEl.querySelectorAll('button[data-c]').forEach(b=>{const g=b.dataset.c,n=+b.dataset.n,each=I.owner!==me&&n>0?R.priceAt(s,k,g):0,m=each&&Math.min(n,R.offer(s,k,g,1),R.cargoRoom(p,g),Math.max(0,Math.floor(s.co[me].coin/each))),cost=Math.round(m*each)
 if(each)b.title=m+' for '+fmt(cost)+' coin'
 b.onclick=()=>{
 // a purchase that takes a big part of the treasury asks for a second click
 if(cost>200&&cost>s.co[me].coin*.4&&!(sure.key==g+n&&Date.now()-sure.at<6000)){sure={key:g+n,at:Date.now()};return toast(m+' '+goods[g].name.toLowerCase()+' cost '+fmt(cost)+' of your '+fmt(s.co[me].coin)+' coin · click again to buy')}
 sure={};order({kind:'cargo',ship:q,good:g,n})}})
}
// Fleet: your ships, then the chosen ship: its hold (always shown, six slots), the controls, and
// three pages that keep their place whatever the ship does: Status, Route and Harbor
let shipTab='status'
function fleetPanel(){
 const list=mine(),k=myShip()
 if(!list.length){setHTML('<p>You have no ships. Build a Shipyard to launch one.</p>');return}
 let h='<div class=ships>'+list.map(j=>{const p=s.ships[j];return '<button class="sh'+(j==k?' on':'')+'" data-s='+j+'><canvas width=48 height=40></canvas><span><b>'+p.name+'</b><small>'+esc(p.st)+'</small></span></button>'}).join('')+'</div>'
 const p=s.ships[k],hull=R.hullOf(p),cart=!!p.cart,dock=p.path.length?-1:R.dockedAt(s,p.at)
 // the hold: up to 30 in each place (20 in a cart); a boat's page shows a big ship's row too, so nothing moves
 const held=Object.entries(p.cargo).filter(([,n])=>n>0)
 h+='<div class=hold>'+Array.from({length:R.HULLS.ship.slots},(_,j)=>{const x=held[j];return j>=hull.slots?'<div class="slot none" title="A ship from the shipyard has '+R.HULLS.ship.slots+' places"></div>':x?'<div class=slot title="'+goods[x[0]].name+'">'+gi(x[0])+'<b>'+x[1]+'</b><i style="width:'+Math.round(x[1]/hull.cap*100)+'%"></i></div>':'<div class="slot empty"></div>'}).join('')+'</div>'
 h+='<div class=btns><button id=sailmode class="go'+(tool?.name=='sail'?' on':'')+'" title="'+(cart?'Then click a road, or a place whose store a road leads to':'Then click the sea, a port or the dark uncharted sea')+'">'+(cart?tool?.name=='sail'?'Driving…':'Drive':tool?.name=='sail'?'Sailing…':'Sail')+'</button><button id=centership>Find</button><button id=anchor'+(p.path.length||p.route.on?'':' disabled')+'>'+(cart?'Stop here':'Drop anchor')+'</button></div>'
 const harbor=dock>=0?s.isles[dock].name:null
 h+='<div class="btns sub">'+[['status','Status'],['route','Route'+(p.route.on?' ●':'')],['harbor',cart?'Store':'Harbor']].map(([id,l])=>'<button data-st='+id+(shipTab==id?' class=on':'')+(id=='harbor'&&!harbor&&shipTab!=id?' style="opacity:.6"':'')+'>'+l+'</button>').join('')+'</div>'
 if(shipTab=='status'){
 const [x,y]=xy(p.at),end=p.path.length?p.path[p.path.length-1]:null,near_=R.dockedAt(s,p.at)
 h+='<table class=facts><tr><td>Doing</td><td>'+esc(p.st)+'</td></tr><tr><td>Where</td><td>'+(near_>=0?(cart?'At a store on ':'Moored at ')+s.isles[near_].name:(cart?'On the road (':'At sea (')+x+', '+y+')')+'</td></tr>'
 if(end!=null)h+='<tr><td>Heading</td><td>'+p.path.length+' tiles to go'+(R.dockedAt(s,end)>=0?' · '+s.isles[R.dockedAt(s,end)].name:'')+'</td></tr>'
 h+='<tr><td>Route</td><td>'+(p.route.stops.length?p.route.stops.map(st=>s.isles[st.isle].name).join(' → ')+(p.route.on?' <span class=pos>running</span>':' <span>stopped</span>'):'none')+'</td></tr>'
 h+='<tr><td>Hold</td><td>'+held.length+'/'+hull.slots+' goods, '+hull.cap+' each</td></tr><tr><td>Class</td><td>'+hull.name+': routes of up to '+hull.stops+(cart?' stops, by road':' harbors')+'</td></tr><tr><td>Upkeep</td><td>'+hull.upkeep+'/min</td></tr></table>'
 const no=R.unsaleable(s,me,p);h+='<div class="btns sub"><button id=sellship class=danger'+(no?' disabled':'')+'>Sell for '+hull.sale+' coin</button></div><p class=fine>'+(no?no+'.':'Makes room for another: '+R[cart?'CART':'SHIP'].max+(cart?' carts':' ships')+' at most.')+'</p>'
 }else if(shipTab=='harbor'){
 if(dock>=0){
 const I=s.isles[dock],ours=I.owner===me,folk=!!s.co[I.owner]?.folk
 h+='<h3>'+harbor+'</h3><p class=fine>'+(ours?'Your store · holds '+R.derive(s).cap[dock]+' of each good':(cart?'Store of ':'Port of ')+esc(s.co[I.owner].name))+'</p>'
 if(ours){
 // three buttons in every row, greyed where there is nothing to move, so the table keeps its shape
 const b=(g,n,l,on)=>'<button data-c='+g+' data-n='+n+(on?'':' disabled')+'>'+l+'</button>'
 h+='<table class="wares store"><colgroup><col><col style="width:44px"><col style="width:50px"><col style="width:128px"></colgroup><tr><th></th><th>Store</th><th>Aboard</th><th>Load · unload</th></tr>'
 for(const g of R.wares(s)){const n=Math.floor(I.stock[g]||0),c=p.cargo[g]||0;if(n<1&&!c)continue
 h+='<tr><td>'+gi(g)+tag(g)+'</td><td>'+n+'</td><td>'+(c||'')+'</td><td><div class=btns>'+b(g,5,'+5',n&&R.cargoRoom(p,g)>0)+b(g,30,'+30',n&&R.cargoRoom(p,g)>0)+b(g,-999,'−all',c)+'</div></td></tr>'}
 h+='</table><div class=btns><button id=kit'+(cart?' disabled':'')+' title="24 timber, 4 tools and 10 food, as far as the store has them: enough for an outpost and its first buildings">Load outpost kit</button><button id=empty'+(Object.values(p.cargo).some(n=>n>=1)?'':' disabled')+'>Unload all</button></div>'
 }else h+=market(dock,k)
 if(folk)h+=folkHTML(s.co[I.owner])
 }else h+=cart?'<p class=fine>Not at a store. Drive to a hall, outpost or warehouse with a road at its door (click its island while driving) to load and unload here.</p>':'<p class=fine>Not moored. Sail within 4 tiles of a hall, outpost or coastal warehouse (or click its island while sailing) to load and unload here.</p>'
 }else{
 // route editor
 if(!draft||draft.ship!==k)draft={ship:k,stops:JSON.parse(JSON.stringify(p.route.stops)),on:p.route.on}
 const settled=s.isles.map((I,j)=>j).filter(j=>s.isles[j].owner&&s.isle.includes(j)&&(!cart||draft.stops.some(q=>q.isle==j)||R.trail(s,p.at,R.doors(s,j)))) // only islands somebody has charted, and for a cart those a road leads to
 h+='<div class=btns><button id=autoroute title="Up to five ideas: goods one port can spare and another lacks, by value and distance. Press again for the next">'+(draft.ideas?'Next idea':'Suggest a route')+'</button><button id=homeward'+(settled.filter(j=>s.isles[j].owner===me).length>1?'':' disabled')+' title="Go there, take all that island can spare, unload it at your main island, and again. What its people and workshops need stays">Bring everything home</button></div><p class=fine>'+(p.route.on?'<span class=pos>● Running</span>':'○ Stopped')+'</p><p class=fine id=routewhy'+(draft.why?'':' hidden')+'>'+(draft.why||'')+'</p>'
 if(draft.ideas)h+='<div class=ideas>'+draft.ideas.map((x,n)=>{const [a,b]=x.stops,l=(st)=>Object.keys(st.load).map(gi).join('');return '<button data-idea='+n+(n==draft.idea?' class=on':'')+' title="'+esc(x.notes.join('\n'))+'"><span><b>'+s.isles[a.isle].name+' ⇄ '+s.isles[b.isle].name+'</b><em>'+(x.supplies?'supplies · ':'')+x.secs+' s a leg</em></span><small>'+(l(a)?'→ '+l(a):'')+(l(b)?' ← '+l(b):'')+'</small></button>'}).join('')+'</div>'
 draft.stops.forEach((st,n)=>{
 h+='<div class=stop><div class=row><b>'+(n+1)+'.</b><select data-stop='+n+'>'+settled.map(j=>'<option value='+j+(j==st.isle?' selected':'')+'>'+s.isles[j].name+(s.isles[j].owner===me?'':' ('+esc(s.co[s.isles[j].owner].name)+')')+'</option>').join('')+'</select><button data-del='+n+' class=x title="Remove this stop">✕</button></div>'
 if(st.all)h+='<p class="fine all">'+(st.all=='take'?'Takes all this island can spare, the fullest stores first. What its people and workshops need stays.':'Unloads everything here, as far as there is room.')+'</p>'
 else for(const kind of ['unload','load']){
 h+='<div class=lane><small>'+(kind=='load'?'Load hold to':'Unload island to')+'</small>'+Object.entries(st[kind]).map(([g,v])=>'<span class=chip>'+gi(g)+'<input data-stop='+n+' data-kind='+kind+' data-g='+g+' value='+v+' inputmode=numeric><button data-x='+n+' data-kind='+kind+' data-g='+g+'>✕</button></span>').join('')+'<select data-add='+n+' data-kind='+kind+'><option value="">+ good</option>'+R.wares(s).filter(g=>!(g in st[kind])).map(g=>'<option value='+g+'>'+goods[g].name+'</option>').join('')+'</select></div>'
 }
 h+='</div>'
 })
 // the stops still free, and on a boat's page those only a ship has: what a route can hold is seen at a glance
 for(let n=draft.stops.length;n<(cart?hull:R.HULLS.ship).stops;n++)h+=n<hull.stops?'<div class="stop free"><div class=row><b>'+(n+1)+'.</b><select data-new='+n+(settled.length?'':' disabled')+'><option value="">Choose '+(cart?'a store':'a harbor')+'…</option>'+settled.map(j=>'<option value='+j+'>'+s.isles[j].name+(s.isles[j].owner===me?'':' ('+esc(s.co[s.isles[j].owner].name)+')')+'</option>').join('')+'</select></div></div>':'<div class="stop shut"><div class=row><b>'+(n+1)+'.</b><span>Needs a ship from the Shipyard</span></div></div>'
 h+='<div class="btns stick"><button id=stoproute class=danger'+(p.route.on?'':' disabled')+'>Stop</button><button id=saveroute class=go>'+(draft.stops.length?'Save & run':'Clear route')+'</button></div>'
 }
 if(!setHTML(h))return
 menuEl.querySelectorAll('button[data-s]').forEach(b=>{icon(b.querySelector('canvas'),s.ships[+b.dataset.s].cart?'wagon':s.ships[+b.dataset.s].boat?'boat':'ship');b.onclick=()=>{shipSel=+b.dataset.s;draft=null;dirty=false;center(s.ships[shipSel].at);panel()}})
 menuEl.querySelectorAll('button[data-st]').forEach(b=>b.onclick=()=>{shipTab=b.dataset.st;dirty=false;panel()})
 $('sailmode').onclick=()=>{tool=tool?.name=='sail'?null:{name:'sail'};panel();info()}
 $('centership').onclick=()=>center(p.at)
 $('anchor').onclick=()=>order({kind:'anchor',ship:k})
 if(dock>=0&&shipTab=='harbor')bindTrade(dock)
 if($('sellship'))$('sellship').onclick=async()=>{
 if(!(sure.key=='sell'+k&&Date.now()-sure.at<6000)){sure={key:'sell'+k,at:Date.now()};return toast('Sell the '+p.name+' for '+hull.sale+' coin? Click again')}
 sure={};if(await order({kind:'sell',ship:k})){shipSel=-1;draft=null;dirty=false;panel()}
 }
 if($('kit'))$('kit').onclick=async()=>{
 if(await order({kind:'kit',ship:k}))toast('An outpost kit is aboard the '+p.name)
 }
 if($('empty'))$('empty').onclick=async()=>{for(const g of Object.keys(p.cargo))await order({kind:'cargo',ship:k,good:g,n:-999})}
 if(shipTab!='route')return
 const touch=()=>{dirty=true}
 const take=n=>{draft.idea=n;draft.stops=structuredClone(draft.ideas[n].stops);draft.why='Pick one, adjust it below if you like, then Save & run.';touch();lastHTML='';artFresh=true;panel()}
 // again: the next of them, and after the last a fresh look at the islands
 $('autoroute').onclick=()=>{if(draft.idea+1<draft.ideas?.length)return take(draft.idea+1);const r=R.suggestRoutes(s,me,p);if(r.err)return toast(r.err);draft.ideas=r.ideas;take(0)}
 // from the island with the most to spare to the main one; another can be picked in the stop's list
 $('homeward').onclick=()=>{
 const own=isles().filter(j=>!cart||R.trail(s,p.at,R.doors(s,j))),home=own.includes(mainIsle())?mainIsle():own[0],lot=j=>Object.values(R.surplus(s,j)).reduce((a,b)=>a+b,0)
 const from=own.filter(j=>j!=home).sort((a,b)=>lot(b)-lot(a))[0];if(from==null)return toast('You need a second island first')
 draft.stops=[{isle:from,load:{},unload:{},all:'take'},{isle:home,load:{},unload:{},all:'give'}];delete draft.ideas;delete draft.idea
 draft.why='From '+s.isles[from].name+' to '+s.isles[home].name+'. Pick another island below if you like, then Save & run.';touch();lastHTML='';panel()
 }
 menuEl.querySelectorAll('button[data-idea]').forEach(b=>b.onclick=()=>take(+b.dataset.idea))
 menuEl.querySelectorAll('select[data-stop]').forEach(e=>e.onchange=()=>{draft.stops[+e.dataset.stop].isle=+e.value;touch()})
 menuEl.querySelectorAll('input[data-stop]').forEach(e=>e.oninput=()=>{draft.stops[+e.dataset.stop][e.dataset.kind][e.dataset.g]=Math.max(0,Math.min(999,parseInt(e.value)||0));touch()})
 menuEl.querySelectorAll('button[data-x]').forEach(b=>b.onclick=()=>{delete draft.stops[+b.dataset.x][b.dataset.kind][b.dataset.g];touch();panel()})
 menuEl.querySelectorAll('select[data-add]').forEach(e=>e.onchange=()=>{if(e.value){draft.stops[+e.dataset.add][e.dataset.kind][e.value]=e.dataset.kind=='load'?hull.cap:40;touch();panel()}})
 menuEl.querySelectorAll('button[data-del]').forEach(b=>b.onclick=()=>{draft.stops.splice(+b.dataset.del,1);touch();panel()})
 // an empty stop is filled by choosing its island; it goes before the one that unloads everything
 menuEl.querySelectorAll('[data-new]').forEach(e=>e.onchange=()=>{if(e.value==='')return;const end=draft.stops.findIndex(q=>q.all=='give'),st={isle:+e.value,load:{},unload:{}};if(end>=0)draft.stops.splice(end,0,{...st,all:'take'});else draft.stops.push(st);touch();panel()})
 $('saveroute').onclick=async()=>{const ok=await order({kind:'route',ship:k,on:true,stops:draft.stops});if(ok){dirty=false;draft=null;toast(p.name+' route saved');panel()}}
 $('stoproute').onclick=async()=>{await order({kind:'route',ship:k,on:false,stops:p.route.stops});draft=null;dirty=false;panel()}
}
function companyPanel(){
 const co=s.co[me],f=R.finance(s,me),L=co.fin.last,pop=R.census(s,me)
 let h='<div class=cap>Books · last minute</div><table>'
 for(const [k,t] of [['tax','Taxes'],['sales','Sales'],['upkeep','Building upkeep'],['ships','Ship upkeep'],['imports','Purchases'],['build','Construction'],['beacon','Beacon gifts'],['gifts','Gifts between players']])if(L[k])h+='<tr><td>'+t+'</td><td class='+(L[k]<0?'neg':'pos')+'>'+plus(L[k])+'</td></tr>'
 h+='</table><p class=fine>Running now: taxes '+plus(f.tax)+', upkeep −'+fmt(f.upkeep)+', ships −'+fmt(f.ships)+' = <b class='+(f.net<0?'neg':'pos')+'>'+plus(f.net)+'/min</b></p>'
 h+='<div class=cap>Keep back from trade orders</div><div class="btns sub">'+[0,500,1000,2500,5000].map(n=>'<button data-keep='+n+((co.keep||0)==n?' class=on':'')+' title="'+(n?'Standing orders stop buying when you are down to '+fmt(n)+' coin':'Standing orders may spend everything')+'">'+(n?fmt(n):'None')+'</button>').join('')+'</div>'
 h+='<div class=cap>Charter</div>'
 levels.forEach((l,n)=>{
 if(!n)return
 const got=co.level>=n,count=pop.atLeast(l.tier)
 h+='<div class="lvlrow'+(got?' done':'')+'"><b>'+l.name+'</b> <small>'+(got?'reached':count+'/'+l.n+' '+tiers[l.tier].name.toLowerCase()+(l.tier?' or higher':''))+'</small><span>'+Object.values(buildings).filter(d=>d.lvl==n&&!d.beacon&&!d.after&&!d.folk).map(d=>d.name).join(', ')+(n==1?' · townsfolk, Warehouse II':n==2?', Warehouse III':n==3?' · merchants':'')+'</span></div>'
 })
 const all=R.census(s),beacon=Object.keys(s.b).find(a=>s.b[a].n=='beacon')
 h+='<div class=cap>The Great Beacon · shared</div>'
 if(beacon==null)h+='<p>'+(R.beaconOpen(s)?'<b class=pos>Open!</b> Any company can lay its foundation on its own coast.':'Opens when the archipelago has '+BEACON.merchants+' merchants: '+all.by[2]+' now.')+'</p>'
 else{
 const o=s.b[beacon]
 h+='<p>On '+s.isles[s.isle[beacon]].name+(o.lit?' · <b class=pos>lit!</b>':'')+'</p>'
 const n0=v=>Math.round(v).toLocaleString()
 for(const [g,need] of Object.entries(BEACON.goal)){
 const got=o.fund[g]||0,open=got<need&&!o.lit
 // offers you can make now, each labelled with its amount; the bar says where they come from
 const src=open&&R.giveable(s,me,+beacon,g),steps=g=='coin'?[100,500]:[5,10]
 h+='<div class=bar><span style="width:'+Math.min(100,got/need*100)+'%"></span><label>'+gi(g)+n0(got)+'/'+n0(need)+(src.from?' · from '+esc(src.from):'')+'</label></div>'
 if(!open)continue
 const amounts=[...new Set([...steps.filter(v=>v<src.n),src.n])].filter(v=>v>0)
 h+='<div class="btns gives">'+(amounts.length?amounts.map(v=>'<button class=go data-give='+g+' data-n='+v+' title="From '+esc(src.from)+'">Give '+(v==src.n&&v>steps[0]?'all ':'')+n0(v)+'</button>').join(''):'<small class=fine>'+(src.from?'None in '+esc(src.from):'To give '+goods[g].name.toLowerCase()+', '+esc(src.why))+'</small>')+'</div>'
 }
 // everyone's gifts so far
 const by=Object.entries(o.by||{})
 if(by.length)h+='<p class=fine>Given so far: '+by.map(([c,G])=>'<b style="color:'+(s.co[c]?.color||'#fff')+'">'+esc(s.co[c]?.name||'?')+'</b> '+Object.entries(G).map(([g,v])=>n0(v)+' '+(g=='coin'?'coin':goods[g].name.toLowerCase())).join(', ')).join(' · ')+'</p>'
 }
 h+='<div class=cap>Companies</div>'+Object.entries(s.co).filter(([id])=>!s.co[id].folk||R.islands(s,id).some(k=>s.isle.includes(k))).map(([id,c])=>'<div class=corow><i class=dot style="background:'+c.color+'"></i><b>'+esc(c.name)+'</b>'+(c.ai?' <small style="width:auto">'+(c.folk?'island people':'neighbor')+' · plays itself</small>':'')+'<small>'+R.census(s,id).all+' residents · '+R.islands(s,id).map(k=>s.isles[k].name).join(', ')+'</small></div>'+(c.ai||id==me?'':'<div class="btns sub">'+[100,500,1000].map(n=>'<button data-present='+id+' data-n='+n+(co.coin<n?' disabled':'')+' title="Give '+esc(c.name)+' '+fmt(n)+' coin">Give '+fmt(n)+'</button>').join('')+'</div>')).join('')
 h+='<div class=cap>Building style</div><div class=btns>'+Object.entries(R.cultures).map(([k,n])=>'<button data-style='+k+((co.style||'european')==k?' class=on':'')+'>'+n+'</button>').join('')+'</div>'
 h+='<div class=cap>Log</div><div class=log>'+s.log.filter(L=>L.c==null||L.c===me).slice(0,12).map(L=>'<div><small>'+Math.floor(L.t/120)+'m</small> '+esc(L.m)+'</div>').join('')+'</div>'
 if(!setHTML(h))return
 menuEl.querySelectorAll('button[data-keep]').forEach(b=>b.onclick=()=>order({kind:'purse',n:+b.dataset.keep}))
 menuEl.querySelectorAll('button[data-present]').forEach(b=>b.onclick=()=>order({kind:'present',to:b.dataset.present,n:+b.dataset.n}))
 menuEl.querySelectorAll('button[data-style]').forEach(b=>b.onclick=()=>order({kind:'style',style:b.dataset.style}))
 menuEl.querySelectorAll('button[data-give]').forEach(b=>b.onclick=async()=>{if(await order({kind:'give',i:+beacon,good:b.dataset.give,n:+b.dataset.n}))toast('Gave '+b.dataset.n+' '+(b.dataset.give=='coin'?'coin':goods[b.dataset.give].name.toLowerCase())+' to the Great Beacon')})
}

// --- placement preview --------------------------------------------------------
// the tile a building was just placed from: no preview over it until the pointer moves on
let ghostCache={},placed=-1
// where the building would stick out over the sea, a road or a neighbor, slide it to the nearest
// spot that fits and still lies under the pointer or right beside it
function nudge(a,n,q0){
 if(buildings[n].size[0]*buildings[n].size[1]<2||buildings[n].site=='pier')return null
 const [x,y]=xy(a),[px,py]=xy(v.over),list=[]
 // as it is turned now, or failing that a quarter further round
 for(const q of buildings[n].size[0]==buildings[n].size[1]?[q0]:[q0,(q0+1)%4]){
 const [w,h]=size(n,q)
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
 const [X,Y]=[x+dx,y+dy];if(px<X-1||px>X+w||py<Y-1||py>Y+h)continue
 const inside=px>=X&&px<X+w&&py>=Y&&py<Y+h;list.push([Math.hypot(dx,dy)+(inside?0:1)+(q==q0?0:.8),R.at(X,Y),q])
 }
 }
 // failing that, one that fits the ground: then the reason given is the one that matters
 let near=null
 for(const [,j,q] of list.sort((p,q)=>p[0]-q[0]))if(j>=0){const r=R.canBuild(s,me,n,j,q);if(!r.err)return {a:j,r,q};if(!r.bad)near??={a:j,r,q}}
 return near
}
// how much a new workplace would make of its land, where somebody keeps the books
const share_=(g,f)=>R.reckoned(s,s.isle[g.anchor])?' · '+Math.round(f*100)+' % output':f<.98?' · less than average':''
function ghost(){
 if(placed!=v.over)placed=-1
 if(!tool||!buildings[tool.name]||v.over<0||stroke||placed>=0)return null
 // a road may start on a building: pointing at one is no mistake
 if(tool.name=='road'&&(thing(v.over)!=null||s.roads[v.over]))return null
 const key=tool.name+rot+v.over+s.ver+s.tick
 if(ghostCache.key==key)return ghostCache.g
 const n=tool.name,at_=spotFor(v.over,n);let a=at_.i,r=R.canBuild(s,me,n,a,at_.rot);const d=buildings[n]
 if(r.bad){const q=nudge(a,n,at_.rot);if(q){a=q.a;r=q.r;at_.rot=q.q}}
 const g={name:n,rot:at_.rot,anchor:a,tiles:r.tiles||R.footprint(a,n,at_.rot)||[],ok:!r.err,far:r.far,kit:r.kit,err:r.far&&myShip()>=0?'Too far from your ship · click and she comes here':r.kit>=0&&n=='outpost'?r.err+' · click to fetch an outpost kit':r.err}
 const [w,h]=size(n,at_.rot),[x,y]=xy(a)
 if(d.zone){g.zone=d.zone;g.center=[x+(w-1)/2,y+(h-1)/2]}
 // an ornament: the arena it may stand in, and the homes it pleases
 if(d.deco){
  const D=R.derive(s),hall=Object.keys(s.b).find(b=>buildings[s.b[b].n].zone&&s.isle[b]===s.isle[a]);if(hall!=null){const o=s.b[hall],[u,q]=size(o.n,o.rot),[p,r_]=xy(+hall);g.zone=buildings[o.n].zone;g.center=[p+(u-1)/2,r_+(q-1)/2]}
  if(g.ok){const l=new Set(R.near(a,R.CHARM.reach).map(j=>D.occ[j]).filter(b=>b>=0&&s.b[b].n=='house'&&s.isle[b]===s.isle[a])),m=[...l].filter(b=>!D.charm.get(b)?.has(n)&&(D.charm.get(b)?.size||0)<R.CHARM.most).length;g.note=!l.size?'No home near':m?'Pleases '+m+(m>1?' homes':' home')+' · +1 % tax':'The homes here have enough of that'}
 }
 if(d.serve){g.radius=d.serve;g.center=[x+(w-1)/2,y+(h-1)/2]}
 if(d.fields&&g.tiles.length){
 // exactly the tiles the farm will claim, and the ground it can choose from
 const D=R.derive(s),claimed=new Uint8Array(R.N);for(const j of Object.values(D.fields).flat())claimed[j]=1
 g.fields=R.fieldsFor(s,D.occ,claimed,a,n,at_.rot);g.want=d.fields
 g.ring=R.fieldRing(a,n,at_.rot)
 g.crop=d.crop
 if(g.ok)g.note=g.fields.length+' of '+d.fields+(['wool','milk','meat'].includes(d.crop)?' pastures':' fields')+share_(g,g.fields.length/d.fields)
 }
 if(d.house&&g.ok&&r.over==null){
 // which services reach a house here: the market is what fills it
 const got=R.services(s,a);g.note=got.has('market')?['market','chapel','tavern'].filter(x=>got.has(x)).map(x=>buildings[x].name).join(' · ')+' in reach':'No market within '+buildings.market.serve+' tiles · it will not fill';g.warn=!got.has('market')
 }
 if(r.over!=null)g.note='Upgrade to stone · everyone stays'
 if(d.forest&&g.ok){const f=R.woodsAround(s,R.derive(s).occ,a,n,at_.rot).length;g.note=f+' of '+d.forest+' forest tiles'+share_(g,Math.min(1,f/d.forest))}
 ghostCache={key,g}
 return g
}

// --- canvas input -------------------------------------------------------------------
let drag
const scale=()=>tileOf(v,sea.clientWidth,sea.clientHeight)
// board tiles for a distance on screen, whichever way the camera looks
const ground_=(dx,dy,k=scale())=>unspinDir(v.turn,...(v.flat?[dx/k,dy/k]:[(dy+dx/2)/k,(dy-dx/2)/k]))
// a distance on the board in tiles, on screen: the other way round
const across=(dx,dy,k=scale())=>{const [a,b]=spinDir(v.turn,dx,dy);return v.flat?[a*k,b*k]:[(a-b)*k,(a+b)*k/2]}
const inMap=([x,y])=>[Math.max(0,Math.min(W-1,x)),Math.max(0,Math.min(H-1,y))]
// The middle of the screen may leave the map, as long as some of the map stays on the screen.
function shows(x,y){
 const w=sea.clientWidth/2-40,h=sea.clientHeight/2-40,apart=(l,lo,hi)=>Math.max(...l)<lo||Math.min(...l)>hi
 const view=[[-w,-h],[w,-h],[w,h],[-w,h]].map(p=>ground_(...p)),land=[[0,0],[W-1,0],[W-1,H-1],[0,H-1]].map(([a,b])=>across(a-x,b-y))
 return !(apart(view.map(p=>x+p[0]),0,W-1)||apart(view.map(p=>y+p[1]),0,H-1)||apart(land.map(p=>p[0]),-w,w)||apart(land.map(p=>p[1]),-h,h))
}
function look(x,y){
 if(!shows(x,y)){const [a,b]=inMap([x,y]);let lo=0,hi=1;for(let k=0;k<14;k++){const f=(lo+hi)/2;shows(a+(x-a)*f,b+(y-b)*f)?lo=f:hi=f}x=a+(x-a)*lo;y=b+(y-b)*lo}
 v.x=x;v.y=y
}
sea.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.12:1/1.12,e.offsetX,e.offsetY)}
// Zoom about a point of the screen: what is under the pointer stays there, at the edge of the map too. With the
// pointer beside the map, the nearest bit of the map is held instead. On the way out, a map that has become smaller
// than the screen drifts to where all of it shows.
function zoom(f,x=sea.clientWidth/2,y=sea.clientHeight/2){
 const w=sea.clientWidth,h=sea.clientHeight;let dx=x-w/2,dy=y-h/2,[a,b]=ground_(dx,dy)
 const [p,q]=inMap([v.x+a,v.y+b]);if(p!=v.x+a||q!=v.y+b){const [X,Y]=across(p-v.x,q-v.y);dx=Math.max(40-w/2,Math.min(w/2-40,X));dy=Math.max(40-h/2,Math.min(h/2-40,Y));[a,b]=ground_(dx,dy)}
 v.zoom=Math.min(3,Math.max(v.flat?.15:.085,v.zoom*f));zoomed_=true;if(moved_)did('look')
 const [c,d]=ground_(dx,dy);v.x+=a-c;v.y+=b-d
 if(f<1){
  const land=[[0,0],[W-1,0],[W-1,H-1],[0,H-1]].map(([m,n])=>across(m-v.x,n-v.y)),off=(l,size_)=>{const lo=Math.min(...l),hi=Math.max(...l),room=Math.max(size_/2-20,Math.min(size_,hi-lo)/2);return hi-lo>size_?0:lo<-room?-room-lo:hi>room?room-hi:0}
  const [m,n]=ground_(off(land.map(e=>e[0]),w)*.3,off(land.map(e=>e[1]),h)*.3);v.x-=m;v.y-=n
 }
 look(v.x,v.y)
}
// A road, or an area tool, pressed and not yet let go: from tile a to tile b. Nothing is ordered
// until the button comes up, and what is shown blinking is what will be built.
let stroke=null
// the painted coast reaches out over the sea tiles beside it: a road pressed or let go there means
// the ground next to it
const ashore=(i,x,y)=>{
 if(tool?.name!='road'||s.t[i]!='~')return i
 const [u,w]=xy(i);let best=i,bd=1e9
 for(let q=-1;q<=1;q++)for(let p=-1;p<=1;p++){const j=R.at(u+p,w+q);if(j<0||s.t[j]=='~'||s.t[j]=='?')continue;const [X,Y]=v.screen(j),d=Math.hypot(X-x,(Y-y)*2);if(d<bd){bd=d;best=j}}
 return best
}
const drags=()=>tool&&(tool.name=='road'||works[tool.name]&&tool.name!='reclaim')
let planCache={}
// why there is nothing to pave from a to b
function unpaved(a,b){
 const l=R.areaOf(s,me,'unroad',a,b).filter(i=>s.t[i]!='='),g=l.length?Math.min(...l.map(i=>R.gradeAt(s,i))):0;if(!g)return 'No roads of yours here'
 const next=R.ROADS[g+1];return next?next.name+'s need a '+levels[next.lvl].name+' charter':'All cobbled already'
}
function plan(){
 if(!stroke||!tool)return null
 const {a,b}=stroke,key=[tool.name,a,b,s.ver,s.tick].join()
 if(planCache.key==key)return planCache.p
 const list=(o,n,one)=>n?[n+' '+one+(n>1?'s':'')]:[]
 let p
 if(tool.name=='road'){
 // past the coast, or onto something in the way: the last road that did work stays on offer
 let r=R.planRoad(s,me,a,b),end=b
 if(r.err&&!r.tiles&&stroke.good!=null&&stroke.good!=b){end=stroke.good;r=R.planRoad(s,me,a,end)}else if(r.tiles)stroke.good=b
 const n=r.tiles?.length||0
 p={end,tiles:r.tiles||[],path:r.path,err:r.err,at:b,label:r.err||(n?[n+(n>1?' tiles':' tile'),...Object.entries(r.cost).map(([g,x])=>x+' '+(g=='coin'?'coin':goods[g].name.toLowerCase())),...list(r,r.bridges,'bridge'),...(r.trees?['fells '+r.trees]:[]),...(r.joined?[]:['not joined to a hall yet'])].join(' · '):'There is a road already')}
 if(!p.tiles.length&&a!==b)p.tiles=[]
 }else{
 const op=tool.name,todo=R.areaOf(s,me,op,a,b),n=todo.length,cost={}
 if(op=='upgrade')for(const j of todo)for(const [g,x] of Object.entries(R.nextGrade(s.b[j]).cost))cost[g]=(cost[g]||0)+x
 const G=op=='pave'&&n?R.gradeAt(s,todo[0])+1:0;if(G)for(const [g,x] of Object.entries(R.ROADS[G].cost))cost[g]=x*n
 const bill=()=>Object.entries(cost).map(([g,x])=>x+' '+(g=='coin'?'coin':goods[g].name.toLowerCase())).join(', ')
 const text={pave:G&&n+(n==1?' tile':' tiles')+' to '+['gravel','cobbles'][G-2]+' · '+bill(),clear:n+(n==1?' tree tile':' tree tiles')+' · +'+2*todo.filter(j=>s.young?.[j]==null).length+' timber',plant:n+' sapling'+(n==1?'':'s')+' · '+n*R.PLANT.coin+' coin',unroad:n+' road tile'+(n==1?'':'s'),upgrade:n+' building'+(n==1?'':'s')+' · '+bill()}[op]
 p={op,at:b,tiles:op=='upgrade'?todo.flatMap(j=>R.footprint(j,s.b[j].n,s.b[j].rot)):todo,label:n?text:{pave:unpaved(a,b),clear:'No trees of yours here',plant:'No open grass of yours here',unroad:'No roads of yours here',upgrade:'Nothing of yours to upgrade here'}[op],box:[a,b]}
 }
 planCache={key,p};return p
}
async function letGo(){
 const {a,b}=stroke,name=tool.name,p=plan();stroke=null
 if(p.err||!p.tiles.length){play('no');return toast(p.label)}
 const out=await order(name=='road'?{kind:'road',a,b:p.end}:{kind:'area',op:name,a,b})
 if(out&&name!='road'){const r=out.id||{};toast(works[name].name+': '+(r.n??p.tiles.length)+' done'+(r.why?' · stopped there: '+r.why[0].toLowerCase()+r.why.slice(1):''))}
}
sea.onpointerdown=e=>{
 if(e.button==1)e.preventDefault()
 if(e.button>1)return
 sea.setPointerCapture(e.pointerId)
 if(e.button==0&&drags()&&ready&&v.pick){const i=ashore(v.pick(e.offsetX,e.offsetY),e.offsetX,e.offsetY);if(i>=0){stroke={a:i,b:i};v.over=i}return}
 drag={x:e.offsetX,y:e.offsetY,a:v.x,b:v.y,button:e.button}
}
sea.onpointermove=e=>{
 if(!v.pick)return
 if(stroke){const i=ashore(v.pick(e.offsetX,e.offsetY),e.offsetX,e.offsetY);if(i>=0)stroke.b=v.over=i;return}
 if(drag){
 const dx=e.offsetX-drag.x,dy=e.offsetY-drag.y
 if(Math.hypot(dx,dy)>4){drag.moved=moved_=true;if(zoomed_)did('look')}
 const [p,q]=ground_(dx,dy);look(drag.a-p,drag.b-q)
 }
 v.over=v.pick(e.offsetX,e.offsetY);info()
}
sea.onpointercancel=()=>{drag=null;stroke=null}
sea.onpointerleave=()=>{if(!stroke){v.over=-1;info()}}
sea.onpointerup=e=>{
 if(stroke&&e.button==0){letGo();return}
 const d=drag;drag=null
 if(e.button!==0||!ready||!d||d.moved||!v.pick)return
 click(e)
}
function click(e){
 const i=v.pick(e.offsetX,e.offsetY),hit=v.hitShip(e.offsetX,e.offsetY)
 v.focus=i;v.over=i // touch screens have no hover: place where tapped
 if(i>=0&&s.isle[i]>=0)isleSel=s.isle[i]
 // your own ship: open her page and take the helm; the next click says where to. Clicking the
 // ship you are already steering lets go of the helm.
 if(hit>=0&&s.ships[hit].owner===me&&(!tool||tool.name=='sail')){
 tool=tool&&shipSel===hit?null:{name:'sail'}
 if(shipSel!==hit){shipSel=hit;draft=null}
 tab='fleet';dirty=false;panel();info();return
 }
 if(!tool&&hit<0&&i>=0)poke(i)
 if(!tool&&(hit>=0||v.hitTrader(e.offsetX,e.offsetY))){aboard(hit,e);return}
 if(tool?.name=='sail'){if(i>=0)sailTo(i);return}
 if(tool?.name=='reclaim'){if(i>=0)order({kind:'remove',i});return}
 if(tool){const g=ghost();if(g?.ok){placed=v.over;order({kind:'build',name:tool.name,i:g.anchor,rot:g.rot});if(buildings[tool.name].ship||buildings[tool.name].beacon)tool=null;panel()}else if(g?.far){if(!offerKit(g,sailer(),e))fetchShip(g)}else if(g&&!(g.kit>=0&&offerKit(g,g.kit,e)))toast(g.err);return}
 const a=i>=0?thing(i):null
 // a hall or outpost opens its island: people, stock, trends and trade orders
 if(a!=null&&buildings[s.b[a].n].ship){popup.hidden=true;isleSel=s.isle[a];tab='island';draft=null;dirty=false;panel();info();return}
 if(a!=null)inspect(a,e)
 else if(tab=='island')panel()
}

// whose ship this is, where it is bound and what it carries (hit −1: the trader)
function aboard(hit,e){
 const p=hit>=0?s.ships[hit]:s.merchant,co=hit>=0?s.co[p.owner]:null,held=Object.entries(p.cargo||{}).filter(([,n])=>n>=1)
 show(e,'<b>'+(hit>=0?p.name:'The Tern & Gull trader')+'</b><small>'+(co?esc(co.name):'sails between the islands and the mainland')+'</small><p>'+esc(p.st||'')+'</p>'+(hit<0&&held.length?'':'<p>'+(held.map(([g,n])=>gi(g)+Math.floor(n)).join(' ')||'<span class=fine>Empty hold</span>')+'</p>')+(hit>=0?'':(held.length?'<table class=wares>'+held.map(([g,n])=>'<tr><td>'+gi(g)+tag(g)+'</td><td>'+Math.floor(n)+'</td><td>'+gi('coin')+R.traderAsks(g)+'</td></tr>').join('')+'</table>':'')+'<p class=fine>For emergencies: charges double, and pays '+Math.round(80+20*(s.co[me]?.help||0))+' % for what you sell.</p>'),
 hit>=0&&p.owner===me?[[p.cart?'Cart controls':'Ship controls',()=>{shipSel=hit;tab='fleet';draft=null;panel()}]]:[])
}
// the site is fine, but what an outpost takes is not aboard: she can fetch it and come back here
function offerKit(g,j,e){
 const p=s.ships[j];if(g.name!='outpost'||!p||Object.entries(buildings.outpost.ship).every(([q,n])=>(p.cargo[q]||0)>=n))return false
 const k=R.kitPort(s,me,p),[x,y]=xy(g.anchor),sea=near(g.anchor,4).filter(j=>s.t[j]=='~'&&s.seen[j]).sort((a,b)=>{const d=j=>Math.hypot(xy(j)[0]-x-1,xy(j)[1]-y-1);return d(a)-d(b)})[0]
 const need=costHTML(buildings.outpost.ship),acts=[];if(sea==null)return false
 if(k>=0)acts.push(['Fetch an outpost kit from '+s.isles[k].name+' <small>'+R.KIT.timber+' timber, '+R.KIT.tools+' tools, '+R.KIT.food+' food, then back here</small>',async()=>{if(await order({kind:'kit',ship:j,i:sea}))toast('The '+p.name+' fetches a kit and comes back here. Then place the outpost.',1)}])
 if(g.far)acts.push(['Come here without one',()=>fetchShip(g)])
 show(e,'<b>An outpost here</b><p>It takes '+need+' from the hold of the '+p.name+'.'+(k<0?' <span class=neg>None of your ports has that to spare.</span>':'')+'</p>',acts)
 return true
}
// the site is fine but the ship is elsewhere: send her to the water beside it
async function fetchShip(g){
 const k=sailer();if(k<0)return toast(g.err)
 const [x,y]=xy(g.anchor),sea=near(g.anchor,4).filter(j=>s.t[j]=='~').sort((a,b)=>{const d=j=>Math.hypot(xy(j)[0]-x-1,xy(j)[1]-y-1);return d(a)-d(b)})
 if(!sea.length)return toast(g.err)
 if(await order({kind:'sail',ship:k,i:sea[0]}))toast(s.ships[k].name+' is on her way. Build when she is there.')
}
// one destination per click on Sail or on a ship, so the next click on a building inspects it again
async function sailTo(i){
 const k=myShip();if(k<0)return
 if(await order({kind:'sail',ship:k,i})){
 const I=s.t[i]!='~'&&s.isles[s.isle[i]]
 toast(s.ships[k].name+(s.ships[k].cart?' sets out'+(I?' for '+I.name:''):I?' sails for '+I.name:s.t[i]=='?'?' sails into the unknown':' sets sail'))
 if(tool?.name=='sail')tool=null
 panel();info()
 }
}

// --- inspector and context menu -------------------------------------------------
const popup=$('context')
document.addEventListener('pointerdown',e=>{if(!popup.contains(e.target))popup.hidden=true})
window.addEventListener('resize',()=>popup.hidden=true)
function show(e,html,actions){
 popup.innerHTML=html
 // destructive actions come last, set apart, and ask for a second click
 const risky=actions.filter(a=>a[2]?.danger)
 for(const [label,fn,opt] of [...actions.filter(a=>!a[2]?.danger),...risky]){
 if(opt?.pick){
  const l=document.createElement('label');l.innerHTML=label+'<select>'+opt.pick.map(([k,n])=>'<option value="'+k+'"'+(k==opt.now?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select>'
  l.lastChild.onchange=e=>{popup.hidden=true;fn(e.target.value)};popup.append(l);continue
 }
 const b=document.createElement('button');b.innerHTML=label
 if(opt?.danger){
 if(!popup.querySelector('hr'))popup.append(document.createElement('hr'))
 b.className='danger';let armed=false
 b.onclick=()=>{if(!armed){armed=true;b.innerHTML='Click again to '+opt.danger;return}popup.hidden=true;fn()}
 }else b.onclick=()=>{popup.hidden=true;fn()}
 popup.append(b)
 }
 popup.hidden=false
 popup.style.left=Math.max(0,Math.min(innerWidth-popup.offsetWidth-6,e.clientX))+'px'
 popup.style.top=Math.max(0,Math.min(innerHeight-popup.offsetHeight-6,e.clientY))+'px'
}
const pc=v=>(v<0?'−':'+')+Math.abs(Math.round(v*100))+' %',lean=v=>v>.02?'pos':v<-.02?'neg':''
// what helps and what holds back, a line each
const ledger=why=>why.length?'<table class="facts ledger">'+why.map(([m,v])=>'<tr><td>'+esc(m)+'</td><td class='+(v<0?'neg':'pos')+'>'+pc(v)+'</td></tr>').join('')+'</table>':''
function describe(a){
 const o=s.b[a],d=buildings[o.n],k=s.isle[a],own=s.co[s.isles[k].owner],D=R.derive(s),books=R.reckoned(s,k)
 let h='<b>'+title(a)+'</b><small>'+s.isles[k].name+(own?' · '+esc(own.name):'')+'</small>'
 const st=(o.st||'').replace(/ · (more|less) than average$/,'')  // the Output line below says that part
 if(st)h+='<p class='+(/Working$|Growing|Thriving|Upgraded/.test(st)?'pos':'warn')+'>'+esc(st)+'</p>'
 if(o.fell)h+='<p class=fine>'+tiers[o.fell.from].name+' lived here. They left because they went without '+esc(o.fell.why.join(', '))+'. The house stands ready for them.</p>'
 if(o.n=='house'){
 const T=tiers[o.tier],sv=R.services(s,a)
 h+='<p>'+o.pop+'/'+R.capOf(o)+' '+T.name.toLowerCase()+' · tax '+(books?o.pop*T.tax*(o.bad?.5:1)*R.levies(s,k,o.tier,a).reduce((t,[,v])=>t+v,1):o.pop*T.tax).toFixed(books?1:0)+'/min</p>'+(books?ledger([...R.levies(s,k,o.tier,a),...(o.bad?[['Going without',-.5]]:[])]):'')+'<p class=fine>Needs '+Object.keys(T.needs).map(g=>g=='food'?gi('food')+'food of any kind':R.either(g).map(gi).join('')+R.needName(g)).join(' ')+' · '+T.services.map(x=>(sv.has(x)?'✓ ':'✗ ')+buildings[x].name.toLowerCase()).join(', ')+(T.likes?' · enjoy '+gi('spirit')+'spirits':'')+'</p>'
 // whose home this is, and where they work
 const w=homes(s).get(a)
 if(o.trade)h+='<p>🏠 '+R.callings[o.trade]+'’s home · '+(w?'works at the '+R.nameOf(s.b[w.at]).toLowerCase():'<span class=warn>no '+R.callings[o.trade].toLowerCase()+'’s work free within '+R.QUALITY.reach+' tiles</span>')+'</p>'
 const made=designOf(a);if(made)h+='<p class=fine>“'+esc(made.name)+'”, made by '+esc(made.by)+'</p>'
 const U=tiers[o.tier+1];if(U)h+='<p class=fine>Next: '+U.name+' (needs '+Object.keys(U.needs).map(R.needName).join(', ')+', '+U.services.map(x=>buildings[x].name.toLowerCase()).join(', ')+'; costs '+Object.entries(U.up).map(([g,n])=>n+' '+g).join(', ')+(U.stone&&!(o.lv>1)?'; and a stone house':'')+')</p>'
 }else if(d.make){
 h+='<p>'+Object.entries(d.make.in||{}).map(([g,n])=>n+gi(g)).join(' + ')+(d.make.in?' → ':'')+Object.entries(R.yields(s,a)).map(([g,n])=>n+gi(g)).join(' ')+' every '+d.make.dur+' s · upkeep '+R.upkeepOf(o)+'/min</p>'
 // the books say how much and why; without them there is only a word for it
 const O=R.output(s,a),idle=o.off||!D.conn.has(a),out=Object.entries(R.yields(s,a))
 if(books)h+='<p>'+out.map(([g,n])=>gi(g)+'<b>'+(idle?0:n*60/d.make.dur*O.e).toFixed(1)+'/min</b>').join(' ')+' · output <b class='+lean(O.e-1)+'>'+Math.round(O.e*100)+' %</b></p>'+ledger(O.why)
 else h+='<p>Output: <b class='+lean(O.e-1)+'>'+R.standing(O.e)+'</b></p>'+(R.standing(O.e)=='less than average'?'<p class=fine>A bookkeeper on this island could tell you why</p>':'')
 if(R.trades[o.n])h+='<p class=fine>Homes of '+R.callings[R.trades[o.n]].toLowerCase()+'s: '+(D.crew.get(a)?.length||0)+' of '+R.QUALITY.crew+'</p>'
 // what the island makes and uses of this workshop's goods, so "made but all used" shows
 const F=R.flows(s,k),gs=[...Object.keys(R.yields(s,a)),...Object.keys(d.make.in||{}).flatMap(g=>goods[g]?g:R.either(g).filter(x=>F.made[x]||F.used[x]))]
 h+='<p class=fine>'+s.isles[k].name+' per minute: '+gs.map(g=>gi(g)+'+'+(F.made[g]||0).toFixed(1)+(F.used[g]>.04?' −'+F.used[g].toFixed(1):'')).join(' · ')+'</p>'
 if(d.fields)h+='<p class=fine>'+D.fields[a].length+'/'+d.fields+' fields</p>'
 if(d.forest)h+='<p class=fine>'+D.forest[a]+' forest tiles nearby (wants '+d.forest+')</p>'
 }else if(d.serve){
 const [ww,hh]=size(o.n,o.rot),[x,y]=R.xy(a),r=[...reach(s,o.n,[x+(ww-1)/2,y+(hh-1)/2],k).values()],ok=r.filter(Boolean).length
 h+='<p class=fine>Serves houses within '+d.serve+' tiles · upkeep '+d.upkeep+'/min</p><p>Reaches '+ok+' house'+(ok==1?'':'s')+(r.length>ok?' · <span class=warn>'+(r.length-ok)+' that need it are out of reach</span>':'')+'</p>'
 }
 else if(d.one)h+='<p class=fine>'+(D.clerks[k][o.n]!==a?'No road leads here yet':d.after?'Go for a walk with friends and press G there to play':d.books?'Right-click any workplace or house on '+s.isles[k].name+' for its numbers':'Every house on '+s.isles[k].name+' pays '+Math.round(d.dues*100)+' % more')+(d.upkeep?' · upkeep '+d.upkeep+'/min':'')+'</p>'
 else if(d.depot)h+='<p class=fine>Storage +'+R.depotOf(o)+' · road hub'+(D.dock[k].size?' · ships moor within 4 tiles':'')+'</p>'
 if(d.deco)h+='<p class=fine>'+d.desc+'. Homes within '+R.CHARM.reach+' tiles pay 1 % more for every different kind of ornament near them, up to '+R.CHARM.most+' %</p>'
 if(!D.conn.has(a)&&!d.depot&&!d.beacon&&!d.deco)h+='<p class=warn>Not linked by road to a hall, outpost or warehouse</p>'
 return h
}
// the buildings the workshop has a model for, and what is on the shelf for one
const fitting=n=>Object.values(bases).some(b=>b.of.includes(n)),savedFor=n=>[...shelf.all.values()].filter(h=>bases[h.design.base].of.includes(n))
const workshop=at=>house.go('workshop','#'+at)
// a little person set down at tile i, or in your own town (walk.mjs)
const walk=i=>house.go('walk','#'+xy(i).join(','))
function actionsFor(a){
 const o=s.b[a],d=buildings[o.n],ours=s.isles[s.isle[a]]?.owner===me,list=[]
 const up=ours&&R.nextGrade(o)
 if(up){const u=R.canUpgrade(s,me,a),more=up.depot?' · storage '+R.depotOf(o)+' → '+up.depot:'';list.push([(o.n=='house'?'Upgrade to a stone house':'Upgrade to '+up.name)+more+' '+(u.err&&!u.short?'<small class=neg>'+esc(u.err)+'</small>':costHTML(up.cost)),()=>u.err?toast(u.err):order({kind:'upgrade',i:a})])}
 if(ours&&d.make)list.push([o.off?'Resume':'Pause (¼ upkeep)',()=>order({kind:'pause',i:a})])
 if(ours&&o.n=='shipyard')list.push(['Launch ship · '+costHTML(SHIP.cost)+'<small>woollens do as well as cloth</small>',()=>order({kind:'launch',i:a})])
 if(ours&&o.n=='cartwright')list.push(['Build a cart · '+costHTML(R.CART.cost)+'<small>'+R.HULLS.cart.slots+' goods, '+R.HULLS.cart.cap+' of each, by road</small>',async()=>{if(await order({kind:'launch',i:a})){shipSel=s.ships.length;tab='fleet';panel()}}])
 if(o.n=='beacon'&&!o.lit){list.push(['Contribute…',()=>{tab='company';panel()}]);const w=myShip();if(s.ships[w]?.cart)list.push(['Drive the cart '+s.ships[w].name+' here',()=>order({kind:'sail',ship:w,i:a})])}
 if(d.zone)list.push([ring===a?'Hide the arena':'Show the arena',()=>{ring=ring===a?-1:a}])
 if(d.serve)list.push([ring===a?'Hide circle of influence':'Circle of influence',()=>{ring=ring===a?-1:a}])
 if(o.n=='house'){
  if(ours&&tiers[o.tier+1]&&s.isles[s.isle[a]].held)list.push([(o.rise?'Hold this house back again':'Let this house rise to '+tiers[o.tier+1].name.toLowerCase())+'<small>'+(o.rise?'it is picked to rise':'one step, once it has what they need')+'</small>',()=>order({kind:'rise',i:a,on:!o.rise})])
 if(ours)list.push(['Trade',v=>order({kind:'trade',i:a,trade:v||null}),{pick:tradesFor(a),now:o.trade||''}])
 }
 // anyone may dress a building, except the island people's
 if(fitting(o.n)&&!s.co[s.isles[s.isle[a]]?.owner]?.folk){const h=shelf.all.get(o.look);list.push(['Open in the workshop <small>'+(h?'“'+esc(h.name)+'”':'change how it looks')+'</small>',()=>workshop((h?h.id:'')+'@'+s.id+':'+a+'~'+likeOf(s,a))],['Choose a saved design <small>'+savedFor(o.n).length+'</small>',()=>looksDialog(a)])}
 list.push(['Walk around here',()=>walk(a)])
 if(ours&&!d.ship&&!d.beacon)list.push(['Reclaim · half materials back',()=>order({kind:'remove',i:a}),{danger:'reclaim '+R.nameOf(o).toLowerCase()}])
 return list
}
// the callings a home may take up: those with work in reach first, and how many already work there
function tradesFor(a){
 const work={},D=R.derive(s);for(const [w,q] of Object.entries(s.b)){const t=R.trades[q.n];if(t&&R.within(s,+w,a))work[t]=(work[t]||0)+R.QUALITY.crew-(D.crew.get(+w)?.length||0)}
 const T=Object.entries(R.callings),say=([k,n])=>[k,n+' · '+(k in work?work[k]?work[k]+(work[k]>1?' places':' place')+' open':'all places taken':'no work near')]
 return [['','No trade'],...T.filter(([k])=>k in work).map(say),...T.filter(([k])=>!(k in work)).map(say)]
}
// every house on the shelf, to put on the house at a
function looksDialog(a){
 const o=s.b[a],world=s.id,box=$('looks').querySelector('.box'),card=(id,img,n,by)=>'<button data-h="'+id+'"'+((o.look||'')==id?' class=on':'')+'><img src="'+img+'" alt=""><b>'+esc(n)+'</b><small>'+esc(by)+'</small></button>'
 box.innerHTML='<header><h2>Choose a design</h2><button id=lclose>Close</button></header><div class=homes>'+card('',iconURL(o.n=='house'?'house-'+o.tier:o.n=='logger'?'logger-pine':['fishery','pearler'].includes(o.n)?'fishery-pier':o.n),'The usual look','')+savedFor(o.n).map(h=>card(h.id,iconURL((shelf.sizes.get(wearing({...o,look:h.id}))||h).pic),h.name,'by '+h.by)).join('')+'</div>'
 $('looks').hidden=false;$('lclose').onclick=()=>$('looks').hidden=true
 box.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{$('looks').hidden=true;order({kind:'dress',i:a,world,look:b.dataset.h||null})})
}
function inspect(a,e){if(s.b[a].n=='house'&&s.isles[s.isle[a]]?.owner===me)did('house');show(e,describe(a),actionsFor(a))}
sea.oncontextmenu=e=>{
 e.preventDefault();drag=null
 if(!ready||!v.pick)return
 if(stroke){stroke=null;return} // giving up a road half drawn keeps the tool
 if(tool){tool=null;panel();info();return}
 const hit=v.hitShip(e.offsetX,e.offsetY),i=v.pick(e.offsetX,e.offsetY)
 if(hit>=0||v.hitTrader(e.offsetX,e.offsetY))return aboard(hit,e)
 if(i<0)return
 if(s.t[i]=='?'){const k=sailer();if(k>=0)show(e,'<b>Uncharted</b><p>Nobody has sailed here yet.</p>',[['Explore here with the '+s.ships[k].name,()=>order({kind:'sail',ship:k,i})]]);return}
 v.focus=i
 const a=thing(i)
 if(a!=null)return inspect(a,e)
 const acts=[],k=sailer(),w=myShip()
 if(s.roads[i]&&s.ships[w]?.cart)acts.push(['Drive the cart '+s.ships[w].name+' here',()=>order({kind:'sail',ship:w,i})])
 if(s.t[i]=='~'){if(k>=0)acts.push(['Sail the '+s.ships[k].name+' here',()=>order({kind:'sail',ship:k,i})])}
 else if(s.roads[i]){
 const G=R.gradeAt(s,i)+1;if(R.areaOf(s,me,'pave',i,i).length)acts.push(['Pave with '+['gravel','cobbles'][G-2]+' '+costHTML(R.ROADS[G].cost),()=>order({kind:'area',op:'pave',a:i,b:i})])
 if(s.isles[s.isle[i]]?.owner===me)acts.push(['Remove road',()=>order({kind:'remove',i}),{danger:'remove the road'}])}
 else{
 if(s.t[i]=='T'&&s.isles[s.isle[i]]?.owner===me)acts.push(['Clear forest · +2 timber',()=>order({kind:'remove',i})])
 for(const n of onMenu()){
 if(!R.unlocked(s,me,n))continue
 for(const r0 of [rot,(rot+1)%4]){
 const P=buildings[n].site=='pier'?R.pierAt(s,i,r0):{i,rot:r0};if(!P)break
 const r=P.rot,c=R.canBuild(s,me,n,P.i,r)
 if(c.err&&!c.short)continue
 acts.push([(n=='logger'?R.lodges[R.grove(s,i)]:buildings[n].name)+(size(n,r).join('×')!='1×1'?' <small>'+size(n,r).join('×')+'</small>':'')+(c.short?' <small class=neg>'+esc(c.err)+'</small>':' '+costHTML(buildings[n].cost)),()=>{if(c.short)return toast(c.err);order({kind:'build',name:n,i:P.i,rot:r})}])
 break
 }
 }
 }
 if('.T='.includes(s.t[i]))acts.push(['Walk around here',()=>walk(i)])
 acts.push(['Center here',()=>center(i)])
 show(e,'<b>'+title(i)+'</b><small>'+(s.isles[s.isle[i]]?.name||'Open sea')+' · tile '+xy(i).join(', ')+'</small>',acts)
}

// --- keys, buttons and frame loop --------------------------------------------------
function rotateBuilding(){if(!tool||!buildings[tool.name])return toast('Pick a building first; Q and E turn the camera');rot=(rot+1)%4;ghostCache={};info()}
window.onkeydown=e=>{
 if(house.page)return
 if(e.target.matches?.('input,select,textarea'))return
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key=='Escape'&&stroke){stroke=null;return}
 if(e.key=='Escape'){popup.hidden=true;for(const d of ['worlds','settings','info-box','looks'])$(d).hidden=true;tool=null;ring=-1;panel();info()}
 const key=e.key.toLowerCase()
 if(key=='r')tool&&buildings[tool.name]?rotateBuilding():turn(1)
 if(key=='?'||key=='i')guideDialog()
 if(key=='h'&&me)home()
 if(key=='q')turn(-1)
 if(key=='e')turn(1)
 if(key=='+'||key=='=')zoom(1.2)
 if(key=='-')zoom(1/1.2)
 const go={arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0],arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1]}[key]
 if(go){e.preventDefault();const [p,q]=ground_(go[0]*90,go[1]*70);look(v.x+p,v.y+q)}
 if(e.key>='1'&&e.key<='4'){tab=Object.keys(tabs)[+e.key-1];panel()}
}
$('legend').onclick=()=>{localStorage.setItem('saltpine.key',localStorage.getItem('saltpine.key')=='1'?'0':'1');setMode()}
function setMode(){
 map.classList.toggle('detail',detailMap());$('mapmode').hidden=v.flat;$('mapmode').textContent=detailMap()?'World':'Detail'
 if(!detailMap()&&(map.width!=320||map.height!=320)){map.width=320;map.height=320}
 if(s&&!detailMap())minimap(map,s,v)
 $('legend').hidden=v.plain!='facts';const key=localStorage.getItem('saltpine.key')=='1';$('legend').classList.toggle('shut',!key);$('legend').textContent=!key?'Key ▸':'Key ▾\n♠ forest  ⸙ sapling  ^ rock  * ore\n~ sea  ≈ river  ‡ bridge  " field\n@ ship  c cart  $ trader  H1–3 house\n# dirt  % gravel  & cobbled road\n'+legend}
setMode()
// --- settings: how the board looks on this browser (the game is the same) ---
$('setbtn').onclick=()=>settingsDialog()
// the boards seen from straight above: the same game on a plain chart
const boards={flat:['Flat','Simple shapes: roofs, trees and hills as they look from the air. Very light'],facts:['Facts','Letters and signs instead of pictures, with a key. Very light']}
function settingsDialog(){
 const plain=v.plain
 const box=$('settings').querySelector('.box');$('settings').hidden=false
 const opt=(name,val,cur,[label,tip],off)=>'<label class="opt'+(off?' off':'')+'"><input type=radio name='+name+' value='+val+(val==cur?' checked':'')+(off?' disabled':'')+'><b>'+label+'</b><small>'+tip+'</small></label>'
 box.innerHTML='<h2>Settings</h2><p class=fine>How the game looks and sounds in this browser. Everyone plays the same game whatever they pick.</p>'
 +'<h3>Sound</h3>'+controls()
 +(artful?'<h3>Art style</h3>':'')+Object.entries(styles).map(([k,v])=>opt('style',k,plain?'':quality.style,v)).join('')
 +(!offers('above')?'':(artful?'<h3>From above</h3>':'<h3>The board</h3>')+Object.entries(boards).map(([k,e])=>opt('style',k,plain,e)).join(''))
 +'<p><button id=sclose>Close</button></p>'
 box.querySelectorAll('input[name=style]').forEach(r=>r.onchange=()=>{setLook(r.value);settingsDialog()})
 wire(box);$('sclose').onclick=()=>$('settings').hidden=true
}
// --- info: how everything works, in one place ----------------------------------------------------
let guidePage=null
const guide={
 'First steps':()=>s?.co[me]?.guide?'<p>A checklist for a new company: a dozen things to try, up to the first townsfolk. It lies on the map and ticks itself.</p><p><button id=fback class=go>Show the first steps</button></p>':'<p>A new company can begin with a small village and a checklist of first steps: choose “a small village and a guide” when founding it (Switch, at the top right). It is paid for from the coin and goods everybody starts with.</p>',
 'Moving around':[['Drag','pans the map'],['Wheel, + and −','zoom'],['Arrows or W A S D','move the map'],['H','back to your main island; a click on your company’s name does the same'],['Fleet','pick a ship there to go and see it'],['Q and E','turn the camera'],['R','turns the building in hand'],['Click','opens what is there: a building, a ship, a hall’s island'],['Right-click','lists everything you can do there'],['Esc','puts the tool down'],['1 to 4','switch the side panel’s tabs'],['I','opens this window']],
 'Building':['Every building must touch a road that reaches a hall, outpost or warehouse, or stand right beside one. Badges over a building say what it lacks.','Road: press where it starts, drag to where it should go, let go to build. The blinking line shows the way round and the price. Right-click while dragging gives it up.','The preview slides to the nearest spot that fits. A fishery stands half on the beach, half over the water.','<b>Hauling</b>: every workplace has one cart. It takes one batch at a time to the nearest hall, outpost or warehouse, and nothing more is made than it can carry off. Watch the carts: one that rests at home keeps up, one that never stops has too long a road. Pave the road, build a warehouse closer, or build right beside a store, where no cart is needed.','<b>Bookkeeper</b>: without one you only read that a workplace does more or less than average. With one on the island, a right-click lists in percent what helps and what holds back.','Farms want open grass of the right kind; the preview says how much of it a spot has.','Lived-in homes within four tiles of a workshop lift its output, up to 20 %.','Trades: right-click one of your houses and pick its trade. Up to three homes of the right trade work at each workplace within four tiles, and each adds 5 % more on top, as long as somebody lives there and they lack nothing. A home works at one place.','Remove roads, Clear trees and Plant trees work on one tile with a click or on an area with a drag.'],
 'Upgrade or reclaim':['<b>Upgrade</b> improves what stands, and nobody moves out: a wooden house becomes a stone house, a warehouse goes to level II and III. Find it under Build → Tools, or by right-clicking the building.','<b>Reclaim</b> takes a building down and gives half its materials back. It is red, and in the right-click menu it asks twice.','Halls, outposts and the beacon are permanent.'],
 'People':['A house costs 2 timber, and a logger only coin, so wood is the way to start anywhere. Houses fill when there is food and a market within 8 tiles.','Settlers become townsfolk, and townsfolk merchants, when their needs are met. Merchants live only in stone houses.','Any food feeds them: fish, meat, apples, bread or cheese. Each further kind lifts taxes by 5 %.','Some goods are as good as each other: cloth or woollens, sugar or honey, finery or furniture or pearls.','Merchants enjoy spirits: any on the island lifts their taxes by 10 %, and each further island’s brand by 5 % more, up to 20 %. A Distillery makes them from glass and anything sweet, and names them after its island, so another island’s bottles are worth fetching.','Taverns, chapels and markets: right-click → Circle of influence shows which houses they reach.'],
 'Stock and orders':['<b class=sells>Sell over</b>: others may buy what you have above this number. <b class=buys>Buy to</b>: others may sell to you until you have this many. Blank means no deal.','<b>Price</b> is what others pay you for one. Click it to change it: <span class="price cheap">cheap</span> (80 %) draws the neighbor to buy more, <span class="price">normal</span>, or <span class="price dear">expensive</span> (150 %), when the neighbor buys only what it must and the trader nothing.','The trader fills your orders too, but charges double. Living on bought goods costs more than the taxes they bring.','Suggest fills the table for you. Nothing changes until you press Save.','/min is what the island makes minus what it uses right now; the small ⌀ below it is the average over the last five minutes.','<b>Trends</b>: Store ± is how the store really changed, ships and trade included. A good that makes +3 while its store stays flat is being shipped or sold. Click a row for a chart.'],
 'Prices':()=>'<p>Coin for one. Set your own on the island page: click the price. The trader is for emergencies, but kind to whoever is far behind: once somebody has merchants, a company that takes in less than half the taxes of the leading one is paid better, and gets a small present on each voyage.</p><table class=pricelist><tr><th></th><th class="price cheap">Cheap</th><th>Normal</th><th class="price dear">Expensive</th><th>Trader pays</th><th>Trader charges</th></tr>'+R.wares(s).map(g=>'<tr><td>'+gi(g)+tag(g)+'</td>'+['cheap','fair','dear'].map(t=>'<td class="price '+t+'">'+R.priceTag(g,t)+'</td>').join('')+'<td>'+traderPays(g)+'</td><td>'+(goods[g].brand?'–':R.traderAsks(g))+'</td></tr>').join('')+'</table>',
 'Ships':['Click your ship to take the helm, then click where she should go: open water, an island (she moors at its port, or off that coast) or the dark sea to explore.','Sail round something and everything inside your circle is charted. A ship takes a short cut through the dark when the charted way is a quarter longer or more, and turns aside if she meets land.','With the helm in hand the corner map shows the whole world, and a click on it sails there.','Moor within 4 tiles of a hall, outpost or coastal warehouse to load, unload or trade.','A new island needs an outpost: 8 timber and 3 tools aboard, and 300 coin. Harbor → Load outpost kit packs that and a little more; or point at the spot first, and she fetches a kit and comes back there.','You start with a boat: '+R.HULLS.boat.slots+' kinds of goods, '+SHIP.cap+' of each, and routes between '+R.HULLS.boat.stops+' harbors. A Shipyard launches bigger ships: '+R.HULLS.ship.slots+' kinds, and routes of up to '+R.HULLS.ship.stops+' harbors. A company may have four in all.'],
 'Carts':['A Cartwright builds carts, up to '+R.CART.max+' for a company. A cart is part of your fleet like a ship: '+R.HULLS.cart.slots+' kinds of goods, '+R.HULLS.cart.cap+' of each, two stops, a third of the upkeep.','It goes wherever roads and bridges go, over the border too. Build your road up to the border, have your neighbor do the same, and carts of either of you can trade at both stores.','A cart can be driven to the Great Beacon too, once a road touches it, and what it carries can be given there.','The road sets the pace: a cart on gravel is a third faster than on dirt, on cobbles two thirds. Pave roads is under Build, Tools, or right-click a road.','It loads and unloads on the road beside a hall, outpost or warehouse. Trade works as in a harbor: Sell over, Buy to and prices.','It cannot settle an island: that still takes a ship.','<b>The big island</b> in the middle of the sea has four corners with mountains between them, and a pass through each ridge. A company gets one corner and no more, and the companies the game plays get none. When you found a company you may start beside it.'],
 'Trade routes':['A ship repeats its stops for as long as the route runs.','At each stop she first unloads until the <b>island</b> holds the number set, then loads until her <b>hold</b> holds the number set.','Bring everything home goes to one island, takes all it can spare and unloads it at your main one. What the people and workshops there need stays, and what they begin to make later comes along by itself.','Stops at other companies’ ports trade through their orders.','Suggest a route lists up to five ideas, the best first: what one port can spare and another lacks. Click one, or press the button again for the next, adjust it, then Save & run. Timber, stone and tools come as ideas of their own, or fill a way that would be sailed empty.'],
 'Neighbors':['The top bar counts people (● online) and companies the game plays (◆ AI).','A neighbor sells what it makes and buys what you make. It stays one charter behind the leading company and smaller, but it may settle a second island when plenty are free. It never gives to the beacon.','A new world can have up to three of them, or let them grow at their own pace: Worlds → New world.','On another company’s island, <b class=buys>blue</b> is what they sell and you can buy, <b class=sells>green</b> is what they buy and you can sell.','The island people were here first. Every trade earns goodwill and a gift counts four times. Friends let you settle beside them; kin send you pearls.','The Tern & Gull trader sails between the islands and the mainland, and loads there what standing orders ask for. It is the emergency way out: double price for what it brings, 80 % for what it takes.','On the island page you can let other companies settle beside you.'],
 'Money':['Taxes come in from every resident. A <b>Tax keeper</b> lifts them by 5 % on its island.','Buildings and ships cost upkeep; a paused building costs a quarter of it.','To help another player, <b>give them coin</b>: Company, under Companies.','People who rise pay more and want more. <b>Pause upgrades</b>, in the top bar beside the island’s name, keeps everybody on that island the kind they are; click a house to let just that one rise.','Orders to buy are the dear way: the trader fills them up again on every call, at double price. An order in orange is not needed: nobody there uses the good, more is made than used, or your own ship carries it away. Company → Keep back from trade orders sets coin they may not touch.','With less than nothing in the treasury, everything works at half pace.'],
 'The Great Beacon':['It opens when the archipelago has '+BEACON.merchants+' merchants. One company lays it on its coast and every company can give to it: Company → Give.','When it is lit, everyone wins together, and play goes on.'+(offers('games')?' Every company can then build a <b>Game hall</b>.':'')],
 ...(offers('games')?{'Games':['A <b>Game hall</b> opens once the Great Beacon is lit. It does nothing for your books: it is there for the walk.','Its <b>arena</b> reaches 9 tiles round. Right-click the hall → Show the arena; placing an ornament shows it too. When you start a game you choose the arena, or all over town.','<b>Ornaments</b> (Build → Ornaments) make an arena worth it: hedges to hide behind, walls and crates to climb on. They need no road. Homes within '+R.CHARM.reach+' tiles pay 1 % more for every different kind near them, up to '+R.CHARM.most+' %.','Go for a walk (right-click a spot, or Walk in the Info window), press G and choose: tag, hide-and-seek, hide the pig, or a race or a pig hunt you can also play alone.','Everybody else out walking is asked to join. Easy stays close to the hall and gives the hidden away with a light now and then; Impossible lets you roam anywhere.','When the <b>sea serpent</b> is called, <b>firework towers</b> near the shore fire at it by themselves, and <b>palisades</b> between the sea and your houses catch its water.']}:{'Ornaments':['Hedges, flower beds, a fountain, a statue and more, under Build → Ornaments. They need no road.','Homes within '+R.CHARM.reach+' tiles pay 1 % more for every different kind near them, up to '+R.CHARM.most+' %.','Hedges and walls set side by side join into rows and corners.']}),
 'Looks':artful?['Settings has the look of the board in this browser: Modelled builds every house in 3D, Simple is pixel art.',...(offers('above')?['<b>From above</b>, at the top, shows the islands on a chart: Flat in simple shapes, or Facts in letters and signs (Settings says which). You can do the same things on every one of them.']:[]),'Building style, on the Company page, changes how your buildings look to everyone, and nothing else.','The workshop is where people design buildings: right-click any building to open it there as it stands, or to choose a design somebody saved. <b>Workshop</b>, at the top, opens it as you left it.','<b>Walk</b>, at the top, sets you down in your town, to wander the streets on foot; right-click any spot on land to begin there.'+(offers('wardrobe')?' <b>Wardrobe</b> dresses the person you walk as.':'')+' <b>Game</b> brings you back, and the game has gone on meanwhile.','A building keeps its look for good: through upgrades, and whatever is built around it. Only a person changes it. New houses get a saved cottage now and then, if its maker allows, and a home that takes up a trade gets one made for that trade.']:['Settings has two ways to show the board: Flat in simple shapes, or Facts in letters and signs.','Building style, on the Company page, changes the shape of your roofs on the Flat board, and nothing else.'],
 'About':['Saltpine Isles is made by Mechanacor3 together with AI coding agents. <a href="https://github.com/saltpine-isles" target=_blank rel=noopener style="color:var(--gold)">github.com/saltpine-isles</a>','The base game is open source, under the <a href="'+asset('LICENSE.txt')+'" target=_blank style="color:var(--gold)">Apache License 2.0</a>.'+(artful?' The models, the looks built on them, the walk and the workshop are free for any noncommercial use, under the <a href="'+asset('art/LICENSE.md')+'" target=_blank style="color:var(--gold)">PolyForm Noncommercial License</a>. Copyright 2026 Mechanacor3.':''),'What you make here, worlds, houses and people, is yours.']
}
const pageFor=()=>tab=='build'?'Building':tab=='island'?(isleSel>=0&&s?.isles[isleSel]?.owner!==me?'Neighbors':'Stock and orders'):tab=='fleet'?(shipTab=='route'?'Trade routes':'Ships'):'Money'
function guideDialog(page){
 guidePage=page||pageFor()
 const box=$('info-box').querySelector('.box'),rows=guide[guidePage];$('info-box').hidden=false
 box.innerHTML='<header><h2>How it works</h2><button id=iclose>Close</button></header><nav>'+Object.keys(guide).map(k=>'<button data-p="'+k+'"'+(k==guidePage?' class=on':'')+'>'+k+'</button>').join('')+'</nav><article><h3>'+guidePage+'</h3>'+(typeof rows=='function'?rows():Array.isArray(rows[0])?'<table>'+rows.map(([a,b])=>'<tr><td><b>'+a+'</b></td><td>'+b+'</td></tr>').join('')+'</table>':'<ul>'+rows.map(x=>'<li>'+x+'</li>').join('')+'</ul>')+'</article>'
 box.querySelectorAll('button[data-p]').forEach(b=>b.onclick=()=>guideDialog(b.dataset.p))
 $('iclose').onclick=()=>$('info-box').hidden=true
 if($('fback'))$('fback').onclick=()=>{localStorage.removeItem(firstKey()+'.off');$('first').dataset.h='';$('info-box').hidden=true;firstSteps()}
}
$('infobtn').onclick=()=>guideDialog()
for(const d of ['worlds','settings','info-box','looks'])$(d).addEventListener('pointerdown',e=>{if(e.target===$(d))$(d).hidden=true})
function setLook(k){
 const above=k in boards;if(above){localStorage.setItem('saltpine.above',k);if(!v.plain)localStorage.setItem('saltpine.below',quality.style)}else localStorage.removeItem('saltpine.below')
 v.plain=above?k:'';v.flat=above;localStorage.setItem('saltpine.plain',v.plain)
 if(artful&&(!above||quality.style!='simple'))setArtStyle(above?'simple':k) // nothing to load for these
 setMode();house.mark(v.plain&&artful?'above':'game')
}
function setArtStyle(style){
 setStyle(style)
 if(style!='simple')loadArt(()=>{lastHTML='';artFresh=true;panel()})
 if(style!='simple')veil()
 lastHTML='';artFresh=true;panel()
}
// self-test, once per browser: if the Islands view runs below about five frames a second,
// offer the simple style (Settings can switch it back at any time)
const perf={t0:0,n:0,prev:0}
function selfTest(t){
 if(v.flat||!s||localStorage.getItem('saltpine.slow')||quality.style=='simple'||!Object.keys(art).length)return
 // start counting a few seconds in, and start again after a pause (hidden tab, dialog)
 if(!perf.t0||t-perf.prev>1500){perf.t0=t+3000;perf.n=0}
 perf.prev=t
 if(t<perf.t0)return
 perf.n++
 if(t-perf.t0<6000)return
 const fps=perf.n*1000/(t-perf.t0)
 localStorage.setItem('saltpine.slow',fps<5?'asked':'ok')
 if(fps>=5)return
 const box=$('slow')
 box.innerHTML='<p>The Islands view runs at about '+Math.max(1,Math.round(fps))+' frames a second on this machine. Switch to the simple style? It loads no art and draws its own plain pixel pictures. Settings can switch it back any time.</p><button id=slowyes>Simple style</button><button id=slowno>Keep it</button>'
 box.hidden=false
 $('slowyes').onclick=()=>{box.hidden=true;setLook('simple')}
 $('slowno').onclick=()=>box.hidden=true
}
// the corner map: the whole world, or in the Islands view a close-up of the Facts board around
// the middle of the screen (houses, workshops, roads and their labels)
$('mapmode').onclick=()=>{mapDetail=!mapDetail;localStorage.setItem('saltpine.inset',mapDetail?'detail':'world');setMode()}
function inset(t){
 if(!detailMap()||t-lastInset<250)return
 lastInset=t
 iv.x=v.x;iv.y=v.y;iv.turn=v.turn;iv.focus=v.focus;iv.over=v.over;iv.zoom=map.clientWidth/13/29
 draw(map,s,iv,t/1000,{me,inset:true})
}
$('plus').onclick=()=>zoom(1.2);$('minus').onclick=()=>zoom(1/1.2)
$('rotate').onclick=rotateBuilding;$('turnl').onclick=()=>turn(-1);$('turnr').onclick=()=>turn(1)
$('won').onclick=()=>$('won').hidden=true
// a click there looks at that place, or with Sail in hand sends the ship to it
map.onclick=e=>{
 const i=detailMap()?iv.pick?.(e.offsetX,e.offsetY)??-1:Math.floor(e.offsetX/map.clientWidth*W)+Math.floor(e.offsetY/map.clientHeight*H)*W
 if(i>=0)tool?.name=='sail'?sailTo(i):center(i)
}
loadArt(()=>{lastHTML='';artFresh=true;panel()})
let hudAt=0,mapWas=null
function frame(t){
 requestAnimationFrame(frame) // first, so that a mistake further down costs a frame and never the board
 if(s&&mapWas!==detailMap()){mapWas=detailMap();setMode()} // Sail in hand shows the whole world in the corner
 if(s&&!house.page&&t-last>(!$('curtain').hidden?settled()?30:1000:v.plain=='facts'&&!stroke?60:30)){ // behind the curtain the time goes to the pictures
 if(ring>=0&&!s.b[ring])ring=-1
 draw(sea,s,v,t/1000,{me,ring,tooled:!!tool,held:!!drag,ghost:ghost(),ship:shipSel,path:s.ships[shipSel]?.owner===me?s.ships[shipSel].path:null,goal:s.ships[shipSel]?.owner===me?s.ships[shipSel].goal:null,course,plan:plan(),glide:{from:glide.from,road:glide.road,f:Math.min(1,(performance.now()-glide.t)/500)}})
 last=t
 // the board shows itself once every picture it needs is here, so nothing on it changes under your eyes
 if(!$('curtain').hidden){calm=v.plain||settled()?calm+1:0;if(calm>1||t-drawnAt>15000)$('curtain').hidden=true}
 selfTest(t);inset(t)
 $('rotate').hidden=!(tool&&buildings[tool.name]&&tool.name!='road')
 // the island half of the top bar follows the view
 if(t-hudAt>350){hudAt=t;const k=inView();if((k>=0?k:mainIsle())!=viewed)hud()}
 }
}
requestAnimationFrame(frame)
// opened again on one of the pages (/#walk): the board waits under it
house.go(house.asked(),'',false)
// `go` is how the pages ask for another view; the rest is a read-only for debugging from the browser console
window.saltpine={go:house.go,sounds:lately,stats,plan,turn,get s(){return s},v,get me(){return me},get tool(){return tool},ghost:()=>ghost()}
