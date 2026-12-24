// How a page speaks to the host of its world. `ask` is fetch and `listen` is EventSource, whether the host is a server
// (config.mjs) or a worker in this browser (worker.mjs).
import {server,pages} from '../config.mjs'
export const alone=server==null // nobody else can join
export const asset=f=>new URL('../../'+f,import.meta.url).href // a file of the game, wherever it is served from
export const page=f=>new URL(pages+f,import.meta.url).href // a page as an address to go to: it always leads to the newest version
const base=alone?'':asset(server)
let ask_,listen_
if(!alone){
 ask_=(path,o)=>fetch(base+path,o)
 listen_=path=>new EventSource(base+path)
}else if(globalThis.navigator?.locks&&globalThis.BroadcastChannel&&globalThis.Worker){
 const wire=new BroadcastChannel('saltpine'),page='p'+Math.random().toString(36).slice(2,12),waiting=new Map(),lines=new Map();let n=0
 const tell=m=>wire.postMessage({by:'page',page,...m})
 wire.onmessage=({data:m})=>{
  if(m.by!='host'||m.to!=page&&m.to!='all')return
  if(m.trouble){console.error('Saltpine:',m.trouble);dispatchEvent(new CustomEvent('saltpine-trouble',{detail:m.trouble}));return}
  // a new host: whatever the old one did not answer is asked again, and every line is opened anew
  if(m.hello){for(const [id,l] of lines)l.open(id);for(const [id,w] of waiting)tell({do:'ask',id,ask:w.ask});return}
  if(m.reply){const w=waiting.get(m.id);if(!w)return;waiting.delete(m.id);w.yes(new Response(m.reply.body,{status:m.reply.status,headers:m.reply.type?{'Content-Type':m.reply.type}:{}}));return}
  const l=lines.get(m.id);if(!l)return
  if(m.opened)l.onopen?.()
  else if(m.event)for(const f of l.on[m.event]||[])f({data:m.text})
  else l.onmessage?.({data:m.text})
 }
 class Line{
  constructor(path){this.on={};this.walker=path.match(/walk=(\w+)/)?.[1]??null;this.id=++n;lines.set(this.id,this);this.open(this.id)}
  open(id){tell({do:'open',id,walker:this.walker})}
  addEventListener(e,f){(this.on[e]??=[]).push(f)}
  close(){if(lines.delete(this.id))tell({do:'shut',id:this.id})}
 }
 ask_=(path,{method='GET',body=''}={})=>new Promise(yes=>{const id=++n,ask={method,path,body};waiting.set(id,{yes,ask});tell({do:'ask',id,ask})})
 listen_=path=>new Line(path)
 setInterval(()=>tell({do:'alive'}),20e3)
 addEventListener('pagehide',()=>tell({do:'bye'}))
 addEventListener('pageshow',e=>{if(e.persisted)for(const [id,l] of lines)l.open(id)})
 // a page in the game's window (panes.mjs) leaves the hosting to the board under it
 let framed=false;try{framed=parent!==globalThis&&!!parent.saltpine?.go}catch{}
 if(!framed)new Worker(new URL('worker.mjs',import.meta.url),{type:'module',name:'saltpine'}).onerror=e=>dispatchEvent(new CustomEvent('saltpine-trouble',{detail:e.message||'The game could not start'}))
}else{
 const why='Saltpine needs a current browser, and a page opened over https or from localhost'
 ask_=async()=>{throw Error(why)};listen_=()=>({close(){},addEventListener(){}})
 setTimeout(()=>globalThis.dispatchEvent?.(new CustomEvent('saltpine-trouble',{detail:why})))
}
export const ask=ask_,listen=listen_
// where a server is, from what a person typed: 'gamebox.local:8742'. Names at home rarely have https, others always should
export function serverAt(text){
 const t=text.trim(),say=()=>{throw Error('That is no address of a server')};if(!t||/\s/.test(t))say()
 let u;try{u=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t)?t:'http://'+t)}catch{say()}
 if(!/^https?:$/.test(u.protocol)||u.username||u.password)say()
 const h=u.hostname,home=!h.includes('.')||/\.(local|lan|home|internal|home\.arpa)$/.test(h)||/^(127|10|192\.168|169\.254|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(h)
 if(!/:\/\//.test(t)&&!home)u.protocol='https:'
 return u.origin+'/'
}
// browsers may clear what a site keeps when space runs short, unless asked not to
export const keepSafe=()=>alone&&globalThis.navigator?.storage?.persist?.().catch(()=>false)
