// A little filing cabinet for the host (host.mjs): JSON under names like 'saves/first-light'. Everything is held in
// memory as text, so reading never waits and whoever reads gets a copy of their own. What is written is passed on to
// `keep`, which puts it somewhere lasting: IndexedDB in a browser (worker.mjs), files on a server.
export class Store{
 // entries: [name, {text, when}] …; keep(name, {text, when}) or keep(name, null) for one that goes
 constructor(entries=[],keep=()=>{},clock=Date.now){this.all=new Map(entries);this.keep=keep;this.clock=clock}
 has(name){return this.all.has(name)}
 get(name){const e=this.all.get(name);if(!e)return null;try{return JSON.parse(e.text)}catch{return null}}
 put(name,o){const e={text:JSON.stringify(o),when:this.clock()};this.all.set(name,e);this.keep(name,e)}
 del(name){if(this.all.delete(name))this.keep(name,null)}
 when(name){return this.all.get(name)?.when??0}
 names(start=''){return [...this.all.keys()].filter(k=>k.startsWith(start))}
}

// The browser's cabinet. Writes are gathered: of several to one name only the last one is made.
const open=()=>new Promise((yes,no)=>{const r=indexedDB.open('saltpine',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)})
export async function browserStore(trouble=console.error){
 const db=await open(),read=()=>new Promise((yes,no)=>{
  const t=db.transaction('files'),f=t.objectStore('files'),k=f.getAllKeys(),v=f.getAll()
  t.oncomplete=()=>yes(k.result.map((n,i)=>[n,v.result[i]]));t.onerror=()=>no(t.error)
 })
 const late=new Map();let busy=false
 const flush=()=>{
  if(busy||!late.size)return;busy=true
  const now=[...late];late.clear()
  const t=db.transaction('files','readwrite'),f=t.objectStore('files')
  for(const [n,e] of now)e?f.put(e,n):f.delete(n)
  t.oncomplete=()=>{busy=false;flush()}
  t.onabort=()=>{busy=false;for(const [n,e] of now)if(!late.has(n))late.set(n,e);trouble(t.error);setTimeout(flush,5000)}
 }
 return new Store(await read(),(n,e)=>{late.set(n,e);flush()})
}
