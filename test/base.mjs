// The base game with the art part away: no module of it is even there. Rules, host, both boards, and the server.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn,execFileSync} from 'node:child_process'
const root=path.resolve(import.meta.dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'saltpine-'));for(const d of ['site','server'])fs.cpSync(path.join(root,d),path.join(tmp,d),{recursive:true,filter:f=>!f.startsWith(path.join(root,'site/art'))})
assert.ok(!fs.existsSync(tmp+'/site/art'))
{ // which license is whose, in every copy that goes out: the repository, the published site and what a server hands out
 const read=f=>fs.readFileSync(path.join(root,f),'utf8'),all=d=>fs.readdirSync(path.join(root,d),{recursive:true}).map(f=>d+'/'+f),line='SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0'
 assert.equal(read('site/LICENSE.txt'),read('LICENSE'));assert.match(read('LICENSE'),/Apache License\s+Version 2\.0/);for(const f of ['LICENSE-ART.md','tools/materials/LICENSE.md'])assert.equal(read(f),read('site/art/LICENSE.md'),f);assert.match(read('site/art/LICENSE.md'),/^# PolyForm Noncommercial License 1\.0\.0/)
 for(const f of ['site/art/NOTICE.txt','tools/materials/NOTICE.txt'])assert.match(read(f),/^Required Notice: Copyright \d{4} /)
 for(const f of [...all('site/art'),...all('tools/materials')])if(/\.(mjs|py|html)$/.test(f))assert.ok(read(f).slice(0,300).includes(line),f+' does not say its license')
 for(const f of all('site/js'))if(f.endsWith('.mjs')){assert.equal(read(f).includes(line),/board\/(view|life|terrain|motion)\.mjs$/.test(f),f+': whose is it?');assert.ok(!/(from|import)\s*\(?\s*['"`][^'"`]*\bart\//.test(read(f)),f+' leans on the art part')}
 const out=tmp+'/out';execFileSync(process.execPath,[path.join(root,'tools/publish.mjs'),out,path.join(root,'site')]);const v=out+'/v/'+fs.readdirSync(out+'/v')[0]
 for(const f of ['LICENSE.txt','NOTICE.txt','art/LICENSE.md','art/NOTICE.txt'])assert.equal(fs.readFileSync(v+'/'+f,'utf8'),read('site/'+f))
}
const conf=tmp+'/site/js/config.mjs';fs.writeFileSync(conf,fs.readFileSync(conf,'utf8').replace(/^export const art=.*$/m,'export const art=null'))
const {Host}=await import(tmp+'/site/js/host/host.mjs'),{Store}=await import(tmp+'/site/js/host/store.mjs'),{offers}=await import(tmp+'/site/js/config.mjs')
assert.deepEqual(['above','walk','workshop'].map(offers),[true,false,false])
const {fresh}=await import(tmp+'/site/js/world/rules.mjs'),store=new Store();store.put('world',fresh(5)) // always the same world
const h=new Host(store,{log(){}}),post=(p,o)=>h.ask({method:'POST',path:p,body:JSON.stringify(o)}),said=[]
h.enter({from:'a',say:(e,t)=>said.push(t)});const id=JSON.parse(post('act',{kind:'join',name:'Plain Folk',village:true}).body).id;assert.ok(id);for(let k=0;k<200;k++)h.step();assert.ok(said.length>200)
for(const p of ['designs','people','looks','outfits','worlds','files/current'])assert.equal(h.ask({path:p}).status,200,p)
assert.equal(post('designs',{op:'new',design:{}}).status,400);assert.equal(post('walk',{id:'wabcdefgh',at:[1,1,1,1,1]}).status,400)
// a world that wears designs keeps them, for the day it goes where they can be seen
const at=Object.keys(h.s.b).find(i=>h.s.b[i].n=='house'&&h.s.isles[h.s.isle[i]].owner==id);h.s.b[at].look='habcdefgh';const got=JSON.parse(post('world',{op:'bring',text:h.ask({path:'files/current'}).body}).body);assert.equal(h.store.get(got.file).b[at].look,'habcdefgh')
// the board: every building of the menu, and a whole world, on a canvas that takes note of what is drawn
let drawn=0;const pen=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:k=='measureText'?t=>({width:String(t).length*7}):/^create/.test(k)?()=>({addColorStop(){},data:new Uint8ClampedArray(4)}):k=='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):(...a)=>{for(const v of a)if(typeof v=='number')assert.ok(Number.isFinite(v),k+' of '+a);if(/^fill|^stroke|^draw/.test(k))drawn++},set:(o,k,v)=>(o[k]=v,true)})
const sheet=(w=300,q=150)=>{const c=pen();return {width:w,height:q,clientWidth:w,clientHeight:q,getContext:()=>c,style:{}}}
globalThis.document={createElement:()=>sheet(),hidden:false};globalThis.devicePixelRatio=1;globalThis.Image=class{};globalThis.OffscreenCanvas=class{constructor(w,h){return sheet(w,h)}}
const view=await import(tmp+'/site/js/board/view.mjs'),{buildings}=await import(tmp+'/site/js/world/rules.mjs'),{xy}=await import(tmp+'/site/js/world/rules.mjs'),snap=JSON.parse(said.findLast(t=>t.includes('"full"'))).full
for(const n of [...Object.keys(buildings),'ship','boat','wagon']){drawn=0;view.icon(sheet(96,72),n,0,null);assert.ok(drawn,'no picture of '+n)}
for(const plain of ['flat','facts']){drawn=0;view.draw(sheet(1200,700),snap,{x:xy(+at)[0],y:xy(+at)[1],zoom:1,turn:0,over:-1,focus:-1,plain,flat:true},1,{me:id,course:{}});assert.ok(drawn>50,plain+' drew '+drawn)}
// the server
fs.writeFileSync(conf,fs.readFileSync(path.join(root,'site/js/config.mjs')));const PORT=18743,p=spawn(process.execPath,[tmp+'/server/server.mjs'],{env:{PATH:process.env.PATH,PORT,DATA:tmp+'/data'},stdio:['ignore','pipe','inherit']})
await new Promise((yes,no)=>{p.stdout.on('data',d=>/base game alone/.test(d)&&yes());p.on('exit',()=>no(Error('it ended')))})
assert.match(await (await fetch('http://localhost:'+PORT+'/js/config.mjs')).text(),/^export const art=null$/m);assert.equal((await fetch('http://localhost:'+PORT+'/walk')).status,404)
p.removeAllListeners('exit');await new Promise(r=>{p.on('exit',r);p.kill()});fs.rmSync(tmp,{recursive:true});console.log('The base game stands by itself');process.exit()
