// Two tabs of one browser: they share a world, and when the hosting tab closes the other goes on from there.
// Needs a Chromium with --remote-debugging-port=9222 and the game on http://localhost:8000 (tools/serve.mjs).
import assert from 'node:assert/strict'
const at='http://127.0.0.1:9222/json/',sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function tab(url){
 const t=await (await fetch(at+'new?'+encodeURIComponent(url),{method:'PUT'})).json(),ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r)
 let n=0;const wait={};ws.onmessage=e=>{const m=JSON.parse(e.data);wait[m.id]?.(m)}
 const run=x=>new Promise(r=>{const id=++n;wait[id]=m=>r(m.result?.result?.value);ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression:x,awaitPromise:true,returnByValue:true}}))})
 const until=async(x,what,ms=20e3)=>{for(let k=0;k<ms/200;k++){const v=await run(x);if(v)return v;await sleep(200)}throw Error('Waited too long for '+what)}
 return {run,until,close:async()=>{await fetch(at+'close/'+t.id);ws.close()}}
}
const page='http://localhost:8000/?tabs',tick='globalThis.saltpine?.s?.tick',a=await tab(page);await a.until(tick,'the first tab')
const b=await tab(page);await b.until(tick,'the second tab')
assert.equal(await a.run('saltpine.s.id'),await b.run('saltpine.s.id'),'both see one world')
const [p,q]=[await a.run(tick),await b.run(tick)];assert.ok(Math.abs(p-q)<=2,'they keep the same time: '+p+' '+q)
await a.run("import('./js/host/link.mjs').then(l=>l.ask('world',{method:'POST',body:JSON.stringify({op:'rename',name:'Two Tabs'})}))");await b.until("saltpine.s.name=='Two Tabs'",'the new name')
const before=await b.run(tick),t0=Date.now();await a.close()
await b.until('saltpine.s.tick>'+(before+4),'the clock after the first tab went');const took=((Date.now()-t0)/1e3).toFixed(1)
assert.equal(await b.run('saltpine.s.name'),'Two Tabs');await b.close()
console.log('Two tabs ok · the second was on its own feet after '+took+' s')
