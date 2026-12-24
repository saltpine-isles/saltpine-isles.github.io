// A file to carry from one Saltpine to another: a world with the houses and people made for it, or designs alone.
//   {"saltpine":1, "world":{…}, "designs":[{id, use, stands:[…], design}], "people":[…]}
// Every part may be missing. A bare world, as older files are, is taken too. Who made a thing is only in the file when
// whoever saves it says so. What comes in may be from anybody: worlds go through launder (host.mjs), designs through `clean`.
export const FORMAT=1
export const NOBODY='Somebody'
const ROOM=6e6 // characters of designs and people that go along
const shelved=(shelf,names,first=()=>false)=>{
 const stands={};for(const [k,q] of Object.entries(shelf.slots))(stands[q.id]??=[]).push(k)
 let left=ROOM;const rank=h=>first(h.id)||stands[h.id]?0:1 // what is seen in the world goes first
 return shelf.list().filter(h=>!h.out).sort((a,b)=>rank(a)-rank(b)).flatMap(h=>{const design={...h.design,...(names?{}:{by:''})},e={id:h.id,use:h.use,...(stands[h.id]?{stands:stands[h.id]}:{}),design};left-=JSON.stringify(e).length;return left>0?[e]:[]})
}
export function pack(world,homes,persons,{names=false}={}){
 const worn=new Set(Object.values(world.b||{}).map(o=>o.look)),designs=shelved(homes,names,id=>worn.has(id)),people=shelved(persons,names)
 return {saltpine:FORMAT,world,...(designs.length?{designs}:{}),...(people.length?{people}:{})}
}
// the parts of a file, or a message for the player
export function parts(text){
 let o;try{o=JSON.parse(text)}catch{throw Error('That is not a Saltpine file')}
 if(!o||typeof o!='object'||Array.isArray(o))throw Error('That is not a Saltpine file')
 if(!Object.hasOwn(o,'saltpine'))return {bare:true,world:o,designs:[],people:[]}
 if(o.saltpine!==FORMAT)throw Error('That file is from a newer Saltpine')
 const list=v=>Array.isArray(v)?v.slice(0,400).filter(e=>e&&typeof e=='object'):[]
 return {world:o.world??null,designs:list(o.designs),people:list(o.people)}
}
// Puts what a file brings on a shelf. What is there already, down to the last pixel, is not put there twice, and nothing
// that is there is changed; a design takes the place of one of the game's own only where nobody's does yet.
// → old name → name here, how many are new, how many could not be taken
export function unpack(shelf,list){
 const bare=d=>JSON.stringify({...d,by:''}),have=new Map(shelf.list().filter(h=>!h.out).map(h=>[bare(h.design),h.id])),to=new Map();let added=0,lost=0
 for(const e of list)try{
  const d=shelf.clean({...e.design,by:e.design?.by||NOBODY});d.name||='Without a name';let id=have.get(bare(d))
  if(!id){id=shelf.act({op:'new',design:d,use:e.use!==false}).id;have.set(bare(d),id);added++}
  if(typeof e.id=='string')to.set(e.id,id)
  if(Array.isArray(e.stands))for(const k of e.stands.slice(0,200))if(typeof k=='string'&&!Object.hasOwn(shelf.slots,k))try{shelf.act({op:'stand',slot:k,id})}catch{}
 }catch{lost++}
 return {to,added,lost}
}
