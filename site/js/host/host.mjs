// The host of a world: it keeps the clock, judges every order and tells whoever is watching what changed. It knows
// nothing of browsers or networks. In the standalone game it runs in a worker (worker.mjs); a server wraps the same
// class in HTTP. Pages speak to either through link.mjs and cannot tell which it is.
//
// ask({method, path, body}) → {status, type, body}: the paths are the switch at the end of this file.
// A client is {say(event, text), from}: event is null for a snapshot or 'walk'; from tells people apart (counting tabs of
// one browser once).
import {buildings,act,newLook,derive,advance,migrate,fresh,usable,footprint,N,VERSION} from '../world/rules.mjs'
import {Store} from './store.mjs'
import {diff} from '../world/sync.mjs'
import {shelf,Clash} from './shelf.mjs'
import {pack,parts,unpack} from './share.mjs'
import {build} from '../config.mjs'

const KEEP=3 // autosaves, besides the newest of every other world
export const BIG=8e6 // characters in a world somebody brings along
const newSeed=()=>Math.floor(Math.random()*2**31)
const newId=()=>'w'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)
const slug=n=>String(n||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'world'
const named=w=>{w.id??=newId();w.name??='First archipelago';return w}
const isSave=f=>typeof f=='string'&&/^(saves|autosave)\/[a-z0-9-]+$/.test(f)
const json=(o,status=200)=>({status,type:'application/json',body:JSON.stringify(o)}),no=(m,status=400)=>({status,type:'text/plain',body:m})

// --- a world from a file: it may come from anybody ------------------------------------------------------------------------
// The pages put a world's values into their HTML, so what a file may hold is said here and nothing else gets in. Text with
// spaces lives in a few known places (FREE) and loses whatever could be markup. Every other text becomes one plain word,
// which can do no harm even where a number was expected. `disarm` does that; `launder` also sees that the world runs.
const FREE=/^\/(name|big|isles\/\d+\/(name|kind|four)|co\/\w+\/name|ships\/\d+\/(name|st)|b\/\d+\/st|merchant\/st|log\/\d+\/m|brands\/\w+(\/\w+)?)$/
const NOT='That file is not a Saltpine world'
export function disarm(o,path='',deep=0){
 if(deep>12)throw Error(NOT)
 if(typeof o=='string')return FREE.test(path)?o.replace(/[<>"`=\\\u0000-\u001f\u007f-\u009f\u2028\u2029]/g,'').slice(0,200):/^[\w~=*^?.#/+-]{0,60}$/.test(o)?o:o.replace(/[^\w.-]/g,'').slice(0,60)
 if(typeof o=='number'){if(!Number.isFinite(o))throw Error(NOT);return o}
 if(!o||typeof o!='object')return o
 if(Array.isArray(o)){if(o.length>N)throw Error(NOT);return o.map((v,i)=>disarm(v,path+'/'+i,deep+1))}
 const out={}
 for(const [k,v] of Object.entries(o)){if(!/^[\w.-]{1,40}$/.test(k)||k in Object.prototype)throw Error(NOT);out[k]=disarm(v,path+'/'+k,deep+1)}
 return out
}
// the shape of a world: what the game takes for granted everywhere. Fields that may be missing may not be of another kind
export function shapely(w){
 const is=(ok,v)=>{if(!ok(v))throw Error(NOT)},num=v=>typeof v=='number',whole=v=>Number.isInteger(v)&&v>=0,upto=n=>v=>whole(v)&&v<n,or=ok=>v=>v==null||ok(v),bool=v=>typeof v=='boolean'||v===1||v===0,text=v=>typeof v=='string',map=v=>!!v&&typeof v=='object'&&!Array.isArray(v),list=ok=>v=>Array.isArray(v)&&v.every(ok)
 const amounts=v=>map(v)&&Object.values(v).every(num),size=w.t?.length,tile=upto(size),books=ok=>v=>map(v)&&Object.values(v).every(x=>x==null||ok(x)||map(x)&&Object.values(x).every(ok)),who=v=>text(v)&&Object.hasOwn(w.co,v),tiles=(v,ok)=>map(v)&&Object.entries(v).every(([k,x])=>tile(+k)&&ok(x))
 const all=(o,m)=>{is(map,o);for(const [k,ok] of Object.entries(m))if(!ok(o[k]))throw Error(NOT,{cause:k})}
 all(w,{v:num,tick:whole,ver:or(num),seed:or(num),home:or(tile),won:or(bool),co:map,b:map,roads:v=>tiles(v,x=>x===true||whole(x)),young:or(v=>tiles(v,num)),isle:list(v=>Number.isInteger(v)&&v>=-1&&v<w.isles.length),t:list(v=>text(v)&&v.length==1),seen:list(v=>typeof v=='boolean'||v==null),isles:Array.isArray,ships:Array.isArray,merchant:map,log:or(Array.isArray),pins:or(list(text)),brands:or(map),rivals:or(upto(4)),name:or(text)})
 if(w.isle.length!=size||w.seen.length!=size)throw Error(NOT)
 for(const c of Object.values(w.co))all(c,{name:text,color:text,coin:num,level:upto(9),style:or(text),fin:or(books(num)),keep:or(num),help:or(num),guide:or(g=>map(g)&&upto(w.isles.length)(g.k)&&or(tile)(g.loose)&&Array.isArray(g.market)&&g.market.length==2&&tile(g.market[0])&&upto(4)(g.market[1])&&tile(g.at)&&whole(g.houses)&&whole(g.food)&&num(g.till))})
 for(const I of w.isles)all(I,{name:text,owner:or(who),stock:amounts,crops:or(list(text)),kind:or(text),of:or(upto(w.isles.length)),sell:or(amounts),buy:or(amounts),tag:or(map),mood:or(map),hist:or(books(list(num))),warn:or(amounts),held:or(bool)})
 for(const [i,o] of Object.entries(w.b)){is(tile,+i);all(o,{n:v=>Object.hasOwn(buildings,v),rot:or(upto(4)),since:or(num),pop:or(num),bad:or(num),tier:or(upto(3)),lv:or(upto(9)),v:or(whole),p:or(num),st:or(text),trade:or(text),look:or(text),off:or(bool),set:or(bool),who:or(num),fund:or(amounts),rise:or(bool),fell:or(f=>map(f)&&upto(3)(f.from)&&num(f.t)&&Array.isArray(f.why)&&f.why.every(text))})}
 for(const p of w.ships)all(p,{name:text,owner:v=>p.sold?v==null:who(v),sold:or(bool),hidden:or(bool),errand:or(e=>map(e)&&upto(w.isles.length)(e.k)&&tile(e.to)),at:tile,path:list(tile),cargo:amounts,st:or(text),goal:or(tile),cart:or(bool),boat:or(bool),run:or(num),route:or(r=>map(r)&&list(q=>map(q)&&upto(w.isles.length)(q.isle)&&or(amounts)(q.load)&&or(amounts)(q.unload)&&or(v=>v=='take'||v=='give')(q.all))(r.stops)),wait:or(num)})
 all(w.merchant,{at:tile,path:or(list(tile)),cargo:or(amounts),wait:or(num),st:or(text),calls:or(Array.isArray),crates:or(list(q=>map(q)&&upto(w.isles.length)(q.k)&&who(q.c)&&amounts(q.box)))})
 for(const l of w.log||[])all(l,{t:num,m:text})
 return w
}
// Throws a message for the player.
export function launder(text){
 if(typeof text!='string'||text.length>BIG)throw Error('That file is too large for a world')
 let w;try{w=JSON.parse(text)}catch{throw Error(NOT)}
 if(!w||Array.isArray(w)||typeof w!='object'||!usable(w))throw Error('That file is not a world this Saltpine can read')
 for(const c of Object.values(w.co||{}))if(c&&typeof c=='object')for(const k of ['plan','lines','quest','no'])delete c[k] // what computer companies jot down: they think again
 w=disarm(w);try{shapely(w)}catch{throw Error(NOT)}
 for(const c of Object.values(w.co||{})){if(!/^#[0-9a-f]{3,8}$/i.test(c?.color))throw Error(NOT);c.name=String(c.name||'Company').slice(0,24)}
 // it has to run before it is let in: a few seconds of it, told to somebody
 try{
  w=named(migrate(w));w.name=String(w.name).slice(0,40);if(!/^w[a-z0-9]{0,24}$/.test(w.id))w.id=newId()
  const h=new Host(new Store(),{log(){}});h.s=structuredClone(w);h.enter({say(){},from:'a trial'});for(let k=0;k<12;k++)h.step()
 }catch{throw Error('That world is damaged and cannot be played')}
 return w
}

// what the art part (art/js/kit.mjs) gives a host: designs, people and walks. Without it there are none, and nothing kept is touched
export const isWalker=id=>/^w[a-z0-9]{6,14}$/.test(id)
const away=()=>{throw Error('This Saltpine comes without the workshop and the walk')}
const empty={n:0,slots:{},list:()=>[],get:()=>null,version:()=>null,act:away,clean:away},nobody={tell(){},enter(){},leave(){},take:away,play:away}

export class Host{
 // kit: the art part, if this copy has one. bring: whether people may bring worlds from their own files; code: the version told to pages, which reload when it changes
 constructor(store,{bring=true,log=console.log,code=build,kit=null}={}){
  this.store=store;this.bring=bring;this.code=code;this.kit=kit;this.clients=new Set();this.last=null;this.seq=0;this.sinceFull=0
  const old=store.get('world')
  // an old copy of the game, left open in some tab, must not take a newer world for a broken one
  if(old?.v>VERSION)throw Error('This page is older than your saved world. Reload it, or try again in ten minutes')
  if(old&&old.v!==VERSION){store.put('autosave/version-'+(old.v||1)+'-'+Date.now(),old);log('Kept a copy of the version '+(old.v||1)+' world')}
  // a world that cannot be opened is set aside, so that the game still starts
  if(old)try{this.s=named(migrate(old,newSeed()));derive(this.s)}catch(e){log('Could not open the world: '+e.message);this.s=null;store.put('autosave/set-aside-'+Date.now(),old)}
  this.s??=this.begin({name:'First archipelago'})
  this.autoTick=this.s.tick // a restart alone is nothing new to save
  // what people make belongs to no world: loading or starting one leaves it alone
  this.homes=kit?shelf(store,'designs',Date.now,kit.homes):empty
  this.persons=kit?shelf(store,'people',Date.now,kit.persons):empty
  this.crowd=kit?kit.crowd():nobody;this.prune()
 }
 // --- the clock: it stands still while nobody is watching ---------------------------------------------------------
 start(){this.stop();this.clocks=[setInterval(()=>this.step(),500),setInterval(()=>this.crowd.tell(),100),setInterval(()=>{if(this.s.tick!==this.autoTick){this.autosave();this.autoTick=this.s.tick}},3600e3)]}
 stop(){for(const t of this.clocks||[])clearInterval(t);this.clocks=null}
 step(){if(!this.clients.size)return;advance(this.s);if(this.s.tick%20===0)this.save();this.send()}
 save(){this.store.put('world',this.s)}

 // --- who is watching ----------------------------------------------------------------------------------------------
 enter(client,walker=null){this.clients.add(client);this.send(true);if(isWalker(walker))this.crowd.enter(walker,client)}
 leave(client,walker=null){if(!this.clients.delete(client))return;if(isWalker(walker))this.crowd.leave(walker,client);this.save();this.send(true)}

 // Everyone shares one chart: unseen terrain, islands and the trader stay out of what is told. A full snapshot goes out
 // when anyone comes or leaves and once a minute; in between, only what changed since the last message (sync.mjs).
 // Terrain goes out as an array of tiles, so a cleared forest is a few changes and not the whole map.
 snapshot(){
  const s=this.s,seen=s.seen,known=o=>Object.fromEntries(Object.entries(o||{}).filter(([i])=>seen[i]))
  return JSON.parse(JSON.stringify({...s,code:this.code,seen:undefined,seed:undefined,home:undefined,late:undefined,
   co:Object.fromEntries(Object.entries(s.co).map(([id,c])=>[id,c.ai?{...c,...Object.fromEntries(['plan','called','quest','no','lines','looks','lacks'].map(k=>[k,undefined]))}:c])),
   // what stands, is planted or sails out of everyone's sight stays unknown too
   b:Object.fromEntries(Object.entries(s.b).filter(([a,o])=>footprint(+a,o.n,o.rot).some(j=>seen[j]))),roads:known(s.roads),young:known(s.young),
   ships:s.ships.map(p=>seen[p.at]?{...p,path:p.owner in s.co&&s.co[p.owner].ai?[]:p.path}:{...p,hidden:true,at:s.home,path:[],cargo:{},goal:null,st:'Out of sight'}),
   t:s.t.map((v,i)=>seen[i]?v:'?'),
   isle:s.isle.map((v,i)=>seen[i]?v:-1),
   ...(big=>big?{big,bigFree:s.isles.filter(I=>I.four&&!I.owner).length}:{})(s.isles.find(I=>I.four)?.four),
   merchant:seen[s.merchant.at]?{at:s.merchant.at,cargo:s.merchant.cargo||{},st:s.merchant.st}:null,
   ...(s.brands?{brands:Object.fromEntries(Object.entries(s.brands).filter(([g])=>s.isle.some((v,i)=>v===+g.slice(6)&&seen[i])))}:{}),
   designs:this.homes.n,looks:this.homes.slots,people:this.persons.n,outfits:this.persons.slots,online:new Set([...this.clients].map(c=>c.from)).size}))
 }
 send(full=false){
  const now=this.snapshot()
  full||=!this.last||++this.sinceFull>=120
  const msg=JSON.stringify(full?{seq:this.seq,full:{...now,t:now.t.join('')}}:{seq:this.seq,ops:diff(this.last,now)})
  if(full)this.sinceFull=0
  this.last=now;this.seq++
  for(const c of this.clients)c.say(null,msg)
 }

 // --- worlds: the one being played, named saves and autosaves ------------------------------------------------------
 // An autosave is made every hour and before every load or new world, so no button loses one. A world carries an id
 // (browsers remember their company per world) and a name.
 begin({name,rivals,pace,folk}={}){
  const s=fresh(newSeed());s.rivals=Number.isInteger(rivals)&&rivals>=0&&rivals<=3?rivals:1;if(!s.rivals)s.noai=true;if(pace===true)s.pace=true;if(folk===false)s.nofolk=true
  s.id=newId();s.name=name||'Archipelago '+new Date().toISOString().slice(0,10);return s
 }
 autosave(why){this.store.put('autosave/'+slug(this.s.name)+'-'+new Date().toISOString().slice(0,16).replace(/[-:]/g,'').replace('T','-')+(why?'-'+why:''),this.s);this.prune()}
 prune(){const seen=new Set();this.list('autosave').forEach((w,n)=>{if(n>=KEEP&&seen.has(w.id))this.store.del(w.file);seen.add(w.id)})}
 summary(w,file,when){
  return {file,id:w.id||'w0',name:w.name||'First archipelago',ok:!!usable(w),tick:w.tick||0,won:!!w.won,when,
   companies:Object.values(w.co||{}).map(c=>({name:c.name,color:c.color})),pop:Object.values(w.b||{}).reduce((a,o)=>a+(o.pop||0),0)}
 }
 list(dir){return this.store.names(dir+'/').flatMap(f=>{const w=this.store.get(f);return w?[this.summary(w,f,this.store.when(f))]:[]}).sort((a,b)=>b.when-a.when)}
 told(who,m){this.s.log=[{t:this.s.tick,m:(this.s.co[who]?.name||'Someone')+' '+m},...(this.s.log||[])].slice(0,30)}
 swap(w,why){this.autosave(why);this.s=w;this.autoTick=w.tick;this.save();this.last=null;this.send(true);return {id:w.id}}
 // one world operation; returns the reply, throws a message for the player
 world(c){
  const name=String(c.name||'').trim().slice(0,40),who=this.s.co[c.who]?.name||'Someone'
  if(c.op=='save'){if(!name)throw Error('Name the save');const f='saves/'+slug(name);this.store.put(f,{...this.s,name});this.told(c.who,'saved a copy: '+name);this.send();return {file:f}}
  if(c.op=='rename'){if(!name)throw Error('Name the world');this.s.name=name;this.told(c.who,'renamed the world '+name);this.save();this.send();return {}}
  if(c.op=='delete'){if(!isSave(c.file)||!c.file.startsWith('saves/')||!this.store.has(c.file))throw Error('No such save');this.store.del(c.file);return {}}
  if(c.op=='new'){const w=this.begin({...c,name});w.log=[{t:0,m:who+' started a new world: '+w.name},...w.log];return this.swap(w,'before-new')}
  if(c.op=='load'){
   if(!isSave(c.file)||!this.store.has(c.file))throw Error('No such save')
   const w=this.store.get(c.file);if(!usable(w))throw Error('That save is from an older Saltpine and cannot be loaded')
   const n=named(migrate(w));n.log=[{t:n.tick,m:who+' loaded '+n.name},...(n.log||[])].slice(0,30);return this.swap(n,'before-load')
  }
  // a world from somebody's own file goes among the saves; loading it is the next step
  if(c.op=='bring'){
   if(!this.bring)throw Error('This server takes no worlds from files')
   if(typeof c.text!='string'||c.text.length>2*BIG)throw Error('That file is too large')
   const o=parts(c.text),w=o.world&&launder(JSON.stringify(o.world)) // the world first: a file with a bad one leaves nothing behind
   const homes=unpack(this.homes,o.designs),persons=unpack(this.persons,o.people),out={designs:homes.added,people:persons.added,lost:homes.lost+persons.lost}
   if(out.designs||out.people)this.send()
   if(!w){if(!o.designs.length&&!o.people.length)throw Error('There is nothing in that file');return out}
   if(!o.bare&&this.kit)for(const b of Object.values(w.b))if(b.look){const id=homes.to.get(b.look);if(id)b.look=id;else{delete b.look;delete b.set}}
   let f='saves/'+slug(w.name),n=1;while(this.store.has(f))f='saves/'+slug(w.name).slice(0,36)+'-'+ ++n
   this.store.put(f,w);return {file:f,name:w.name,...out}
  }
  throw Error('Unknown world operation')
 }

 // an order from a company
 order(c){
  const s=this.s,homes=this.homes
  if(s.co[c.who]?.ai)throw Error('That company plays itself')
  if(c.kind=='dress'&&c.look!=null){
   const h=homes.get(c.look);if(!h||h.out)throw Error('That design is not on the shelf')
   const o=s.b[derive(s).occ[c.i]],B=this.kit.bases[h.design.base];if(o&&!B.of.includes(o.n=='stonehouse'?'house':o.n))throw Error('That design is for a '+B.name.toLowerCase())
  }
  const out=act(s,c)
  if(c.kind=='build'||c.kind=='trade')newLook(s,derive(s).occ[c.i],homes.list().filter(h=>h.use&&!h.out&&['house-0','house-0-'+s.co[c.who]?.style].includes(h.design.base)).map(h=>({id:h.id,job:h.design.job})))
  this.save();this.send();return {ok:true,id:out??null}
 }

 // --- what pages ask ---------------------------------------------------------------------------------------------------
 ask({method='GET',path,body=''}){
  try{
   if(method=='POST'){
    const c=JSON.parse(body)??{};if(path=='act'||path=='world')c.who=typeof c.who=='string'?c.who.slice(0,12):null // a company (on a walk it is a person)
    if(path=='act')return json(this.order(c))
    if(path=='world')return json({ok:true,...this.world(c)})
    if(path=='walk'){if(c.game)this.crowd.play(c.id,c.game,reach=>this.kit.place(this.s,c.game.hall,reach));else this.crowd.take(c);return {status:204,type:null,body:null}}
    if(path=='designs'||path=='people'){const out=(path=='people'?this.persons:this.homes).act(c);this.send();return json({ok:true,...out})}
    return no('Missing',404)
   }
   if(path=='designs'){const worn={};for(const o of Object.values(this.s.b))if(o.look)worn[o.look]=(worn[o.look]||0)+1 // in the world being played
    return json(this.homes.list().map(h=>({...h,worn:worn[h.id]||0})))}
   if(path=='people')return json(this.persons.list())
   if(path=='looks')return json(this.homes.slots)
   if(path=='outfits')return json(this.persons.slots)
   if(path=='worlds')return json({current:this.summary(this.s,null,Date.now()),saves:this.list('saves'),autosaves:this.list('autosave'),keep:KEEP,bring:this.bring})
   if(path=='worlds/current')return json(this.s)
   // a world to take along, with what was made for it (share.mjs)
   const take=path.match(/^files\/(names\/)?(.+)$/);if(take&&(take[2]=='current'||isSave(take[2])&&this.store.has(take[2])))return json(pack(take[2]=='current'?this.s:this.store.get(take[2]),this.homes,this.persons,{names:!!take[1]}))
   const save=path.match(/^worlds\/(.+)$/)?.[1];if(isSave(save)&&this.store.has(save))return json(this.store.get(save))
   const old=path.match(/^(designs|people)\/(h[a-z0-9]+)\/(\d{1,6})$/),o=old&&(old[1]=='people'?this.persons:this.homes).version(old[2],old[3]);if(o)return json(o)
   return no('Missing',404)
  }catch(e){return e instanceof Clash?json({error:e.message,now:e.now},409):no(e.message)}
 }
}
