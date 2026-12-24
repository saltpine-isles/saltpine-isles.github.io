// The standalone game's host, running beside the page. Every tab starts one of these; the first to get hold of the lock
// is the host for all of them, and when its tab closes the next one takes over from what was last kept. They speak over a
// channel (link.mjs has the other end).
import {Host} from './host.mjs'
import {browserStore} from './store.mjs'
import {art} from '../config.mjs'
const wire=new BroadcastChannel('saltpine')
navigator.locks.request('saltpine-host',async()=>{
 const tell=m=>wire.postMessage({by:'host',...m})
 const kit=art?(await import(new URL('../../'+art+'kit.mjs',import.meta.url))).kit:null,host=new Host(await browserStore(e=>tell({to:'all',trouble:String(e?.message||e)})),{kit}),lines=new Map() // page + line → client
 const drop=key=>{const c=lines.get(key);if(c){lines.delete(key);host.leave(c,c.walker)}}
 wire.onmessage=({data:m})=>{
  if(m.by!='page')return;const key=m.page+'/'+m.id
  for(const c of lines.values())if(c.page==m.page)c.heard=Date.now()
  if(m.do=='ask')tell({to:m.page,id:m.id,reply:host.ask(m.ask)})
  else if(m.do=='open'){drop(key);const c={page:m.page,walker:m.walker,from:'here',heard:Date.now(),say:(event,text)=>tell({to:m.page,id:m.id,event,text})};lines.set(key,c);tell({to:m.page,id:m.id,opened:true});host.enter(c,m.walker)}
  else if(m.do=='shut')drop(key)
  else if(m.do=='bye'){for(const [k,c] of lines)if(c.page==m.page)drop(k);host.save()}
 }
 // a tab that crashed says no goodbye. Browsers slow down the clocks of tabs in the background to one beat a minute
 setInterval(()=>{for(const [k,c] of lines)if(Date.now()-c.heard>150e3)drop(k)},10e3)
 host.start();tell({to:'all',hello:true})
 await new Promise(()=>{}) // for as long as the tab lives
}).catch(e=>wire.postMessage({by:'host',to:'all',trouble:String(e?.message||e)}))
