// Where the houses and the people anybody makes are kept, each on a shelf of its own in the store (store.mjs):
// <shelf>/<id>/<version>, one entry for every time somebody pressed Save, plus <shelf>/<id>/state (shown in the game or
// not, thrown out or not). No save ever writes over another, and throwing a house out only marks it, so nobody's work
// can be lost by a click. <shelf>/slots says which of the game's own looks somebody's design stands in for; taking it
// away brings the game's own back.

export class Clash extends Error{constructor(m,now){super(m);this.now=now}} // somebody else saved first
const KEEP=60 // versions of one house: the first, and the newest of the rest
const MOST=400 // houses
// clean: what a proper design is; fits(slot, design): may it stand in there, or a message why not; what: what it is called
export function shelf(store,name,clock=Date.now,{clean,fits=()=>'Unknown look',what='house'}={}){
 const at=(id,part)=>name+'/'+id+'/'+part,proper=id=>typeof id=='string'&&/^h[a-z0-9]{4,24}$/.test(id)
 const versions=id=>store.names(name+'/'+id+'/').map(k=>+k.match(/\/(\d+)$/)?.[1]).filter(Boolean).sort((a,b)=>a-b)
 const books=new Map() // id → what the lists show, so a list reads each entry once
 function load(id){
  const old=[];let last=null
  for(const v of versions(id)){const o=store.get(at(id,v));if(!o)continue;try{last={...o,design:clean(o.design)}}catch{continue}old.push({v,when:o.when,editor:o.editor,name:last.design.name})}
  if(!last)return books.delete(id)
  const st=store.get(at(id,'state'))||{}
  books.set(id,{id,v:last.v,when:last.when,editor:last.editor,made:old[0].when,use:st.use!==false,out:!!st.out,old:old.slice(0,-1).reverse(),design:last.design})
 }
 for(const id of new Set(store.names(name+'/').map(k=>k.split('/')[1])))if(proper(id))load(id)
 const slots=store.get(name+'/slots')||{},known=id=>proper(id)&&books.has(id)
 const api={
  clean,
  n:clock(), // changes whenever anything on the shelf does; browsers fetch the list again when it moves
  list:()=>[...books.values()].sort((a,b)=>b.when-a.when),
  get:id=>books.get(id)||null,
  // slot → {id, v} of the design that stands in for it; one thrown out gives its place back
  get slots(){return Object.fromEntries(Object.entries(slots).flatMap(([k,id])=>{const h=books.get(id);return h&&!h.out&&fits(k,h.design)===true?[[k,{id,v:h.v}]]:[]}))},
  version(id,v){if(!known(id)||!versions(id).includes(+v))return null;const o=store.get(at(id,+v));try{return o&&{...o,design:clean(o.design)}}catch{return null}},
  // {op: 'new' | 'save' | 'use' | 'out' | 'back' | 'stand' (slot, id or null)}; saving over a house names the version it was made from
  act(c){
   const done=id=>{load(id);api.n=Math.max(api.n+1,clock());return {id,v:books.get(id).v}}
   const put=(id,v,design,editor)=>store.put(at(id,v),{v,when:clock(),editor,design})
   if(c.op=='stand'){
    const k=String(c.slot);if(c.id!=null){const h=known(c.id)&&books.get(c.id);if(!h||h.out)throw Error('That '+what+' is not on the shelf');const y=fits(k,h.design);if(y!==true)throw Error(y);slots[k]=c.id}else{if(!Object.hasOwn(slots,k))throw Error('That look is the game’s own already');delete slots[k]}
    store.put(name+'/slots',slots);api.n=Math.max(api.n+1,clock());return {slot:k}
   }
   if(c.op=='new'||c.op=='save'){
    const d=clean(c.design);if(!d.name)throw Error('Give the '+what+' a name');if(!d.by)throw Error('Say who made it')
    const editor=String(c.editor||d.by).replace(/[\u0000-\u001f]/g,' ').trim().slice(0,24)
    if(c.op=='new'){
     if(books.size>=MOST)throw Error('The shelf is full')
     let id;do id='h'+clock().toString(36)+Math.random().toString(36).slice(2,6);while(store.names(name+'/'+id+'/').length)
     put(id,1,d,editor);if(c.use===false)store.put(at(id,'state'),{use:false});return done(id)
    }
    const now=known(c.id)&&books.get(c.id);if(!now)throw Error('That '+what+' is not on the shelf')
    if(now.v!==c.from)throw new Clash(now.editor+' saved this '+what+' while you were working',{v:now.v,editor:now.editor,when:now.when})
    d.by=now.design.by // whoever made it stays its maker
    const v=Math.max(...versions(c.id))+1;put(c.id,v,d,editor)
    store.put(at(c.id,'state'),{...store.get(at(c.id,'state')),use:c.use!==false,out:false})
    const all=versions(c.id);for(const k of all.slice(1,Math.max(1,all.length-KEEP+1)))store.del(at(c.id,k))
    return done(c.id)
   }
   if(!known(c.id))throw Error('That '+what+' is not on the shelf')
   const st=store.get(at(c.id,'state'))||{}
   if(c.op=='use')st.use=!!c.use;else if(c.op=='out')st.out=true;else if(c.op=='back')st.out=false;else throw Error('Unknown order')
   store.put(at(c.id,'state'),st);return done(c.id)
  },
 }
 return api
}
