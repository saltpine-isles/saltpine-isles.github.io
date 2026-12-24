// A stranger's world, spoiled in every kind of place. Whatever
// disarm lets through must be harmless in any part of a page. PART=n/m does a share. Run: node test/harm.mjs world.json
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {disarm,launder,Host} from '../site/js/host/host.mjs'
import {Store} from '../site/js/host/store.mjs'
import {fresh,act,advance,canBuild} from '../site/js/world/rules.mjs'
// a world with a village and its guide, a second boat sold, ornaments, a kit on its way, and a present from the trader
const own=()=>{
 const s=fresh(5),me=act(s,{kind:'join',name:"O'Neil and Sons",village:true}),A=c=>act(s,{who:me,...c}),other=act(s,{kind:'join',name:'Neighbor'}),co=s.co[me],k=co.guide.k
 for(let n=0;n<600;n++)advance(s)
 for(const n of ["flowers","bench","hedge"])A({kind:"build",name:n,i:[...s.isle.keys()].find(i=>s.isle[i]==k&&!canBuild(s,me,n,i,0).err),rot:0})
 A({kind:'hold',isle:k,on:true});A({kind:'purse',n:50});co.help=.5;const house=Object.values(s.b).find(o=>o.n=='house');house.rise=true;house.fell={from:1,why:['cloth'],t:1}
 const boat=s.ships.find(p=>p.owner===me);s.ships.push({...structuredClone(boat),name:'Old boat',owner:null,sold:true,hidden:true,cargo:{},path:[],route:{stops:[],on:false,k:0},wait:0,st:'Sold'})
 boat.route={stops:[{isle:k,load:{},unload:{},all:'take'},{isle:k,load:{timber:5},unload:{}}],on:false,k:0};boat.errand={k,to:boat.at};s.merchant.crates=[{k,c:me,box:{timber:3}}]
 return s}
const w=JSON.parse(process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):JSON.stringify(own())),fields=new Map()
const walk=(o,p,sig)=>{if(o&&typeof o=='object')for(const k of Object.keys(o))walk(o[k],[...p,k],sig+'/'+(/^\d+$/.test(k)?'#':k));else if(!fields.has(sig))fields.set(sig,p)}
walk(w,[],'')
const spoil=(l,v)=>{const c=structuredClone(w);for(const p of l){let t=c;for(const k of p.slice(0,-1))t=t[k];t[p.at(-1)]=v}return c}
const nasty=['x onmouseover=alert(1)',"' onx='a",'"><img src=x onerror=alert(1)>','</b><script>alert(1)</script>','red;background:url(//x)','&lt;img&gt;','\u2028x=1']
// what a text may be: one plain word, or, in the known places, words without any sign that could start or end markup or an attribute
const safe=(o,path='')=>{if(typeof o=='string')assert.ok(/^[\w~=*^?.#/+-]*$/.test(o)||!/[<>"`=\\]/.test(o)&&/\/(name|kind|four|big|st|m|brands\/.+)$/.test(path),path+' let in: '+o);else if(o&&typeof o=='object')for(const [k,v] of Object.entries(o)){assert.ok(/^[\w.-]+$/.test(k));safe(v,path+'/'+k)}}
assert.ok(launder(JSON.stringify(w)).isles.length,'a true world is let in')
for(const v of nasty)safe(disarm(spoil(fields.values(),v))) // all of them at once
safe(disarm(w));assert.throws(()=>disarm({a:Infinity}));for(const k of ['constructor','toString','a b','x=1'])assert.throws(()=>disarm({[k]:1}));assert.throws(()=>disarm(JSON.parse('{"__proto__":{"a":1}}')))
// wrong kinds: refused, or let in and still running
const [n,m]=(process.env.PART||'1/4').split('/').map(Number),l=[...fields].filter((_,i)=>i%m==n-1);let refused=0,ran=0
for(const [sig,p] of l)for(const v of ['word',null]){
 let c;try{c=launder(JSON.stringify(spoil([p],v)))}catch{refused++;continue}
 const h=new Host(new Store(),{log(){}});h.s=c;h.enter({from:'a',say(){}});try{for(let k=0;k<6;k++)h.step()}catch(e){assert.fail(sig+' = '+v+' was let in and broke the game: '+e.message)}ran++
}
// a world kept from before that cannot be opened does not keep the game from starting
// one from a newer version stops an old page, and stays as it was
const later=new Store();later.put('world',{...w,v:99});assert.throws(()=>new Host(later,{log(){}}),/older than your saved world/);assert.equal(later.get('world').v,99);assert.equal(later.names('autosave').length,0)
const st=new Store();st.put('world',{v:w.v??4,co:{}});assert.ok(new Host(st,{log(){}}).s.isles.length>5);assert.equal(st.names('autosave/set-aside').length,1)
console.log('Strangers’ worlds ok · '+fields.size+' kinds of field; part '+n+' of '+m+': '+refused+' refused, '+ran+' let in and running')
