// The page where one listens to everything and chooses the animals: /sounds
import {titles,animals,play,call,choose,set,controls,wire,voices} from '../sound/sound.mjs'
const $=id=>document.getElementById(id)
$('controls').innerHTML=controls();wire($('controls'))
function beasts(){
 $('beasts').innerHTML=Object.entries(animals).map(([k,q])=>{const now=Math.max(0,q.takes.findIndex(t=>t[1]==set.takes[k]));return '<div class=beast><b>'+q.name+'</b><div class=takes>'+q.takes.map((t,i)=>'<div class=take><button data-k='+k+' data-i='+i+'>▶ '+t[0]+'</button><button class="'+(i==now?'on':'')+'" data-k='+k+' data-use='+i+'>'+(i==now?'In use':'Use this one')+'</button></div>').join('')+'</div></div>'}).join('')
 $('beasts').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>call(b.dataset.k,{},+b.dataset.i))
 $('beasts').querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>{choose(b.dataset.k,animals[b.dataset.k].takes[b.dataset.use][1]);call(b.dataset.k);beasts()})
}
beasts()
$('all').innerHTML=Object.entries(titles).map(([k,t])=>'<button data-v='+k+'>▶ '+t+'</button>').join('')
let grade=0;$('all').querySelectorAll('button').forEach(b=>b.onclick=()=>play(b.dataset.v,b.dataset.v=='road'?{kind:grade++%3+1}:{size:4}))
globalThis.sounds={voices,animals}
