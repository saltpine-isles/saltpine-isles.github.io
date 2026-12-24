// Everything one hears, in the board and on a walk. Nearly all of it is made here with Web Audio, without a file; a few
// animals also have a recording (sound/, free of rights, see its CREDITS.md), and /sounds lets everybody pick by ear.
// A voice is a function (a, out, t, o): it sets up its nodes on the audio context a, sounding into out from time t.
// o: {size, pitch, kind}. It returns how long it lasts. Nothing here is told to the server.
import {asset} from '../host/link.mjs'
const R=Math.random,TAU=Math.PI*2
let noise_=new WeakMap()
function noise(a){let b=noise_.get(a);if(!b){b=a.createBuffer(1,a.sampleRate*3,a.sampleRate);const d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1;noise_.set(a,b)}return b}
// --- the parts sounds are made of --------------------------------------------------------------------------------
const gain=(a,out,v=1)=>{const g=a.createGain();g.gain.value=v;g.connect(out);return g}
// up to v in `rise` seconds, then dying away over `fall`
const swell=(a,out,t,v,rise,fall)=>{const g=gain(a,out,0);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+rise);g.gain.exponentialRampToValueAtTime(v*.001,t+rise+fall);return g}
const filter=(a,out,type,f,q=1)=>{const n=a.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(out);return n}
function tone(a,out,t,f,v,rise,fall,type='sine',to=null,over=fall){
 const o=a.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+over);o.connect(swell(a,out,t,v,rise,fall));o.start(t);o.stop(t+rise+fall+.05);return o
}
function hiss(a,out,t,v,rise,fall,type,f,q=1,to=null){
 const s=a.createBufferSource();s.buffer=noise(a);s.loop=true;const n=filter(a,swell(a,out,t,v,rise,fall),type,f,q);if(to)n.frequency.exponentialRampToValueAtTime(to,t+rise+fall);s.connect(n);s.start(t,R()*2);s.stop(t+rise+fall+.05)
}
// something struck: a few tones that do not fit together, the higher the shorter
const struck=(a,out,t,f,v,fall,parts=[1,2.76,5.4,8.9],type='sine')=>parts.forEach((p,k)=>tone(a,out,t,f*p,v/(k*1.4+1),.002,fall/(k*.9+1),type))
// A throat: a buzz of pitch f0 = [[seconds, hertz], …] through the mouth's resonances [[hertz, sharpness, loudness], …]
// shake: how the voice trembles, {hz, pitch, loud}; rough: how much breath and rattle is in it; env: [[seconds, loudness], …]
function throat(a,out,t,{f0,mouth,env,shake,rough=0,type='sawtooth'}){
 const len=env.at(-1)[0],all=gain(a,out,0),o=a.createOscillator();o.type=type
 o.frequency.setValueAtTime(f0[0][1],t);for(const [s,f] of f0.slice(1))o.frequency.linearRampToValueAtTime(f,t+s)
 all.gain.setValueAtTime(0,t);for(const [s,v] of env)all.gain.linearRampToValueAtTime(v,t+s)
 const voice=a.createGain(),into=[];o.connect(voice)
 for(const [f,q,v,to] of mouth){const g=gain(a,all,v),n=filter(a,g,'bandpass',f,q);if(to){n.frequency.setValueAtTime(f,t);n.frequency.linearRampToValueAtTime(to,t+len*.55)}voice.connect(n);into.push(n)}
 if(rough){const s=a.createBufferSource();s.buffer=noise(a);s.loop=true;const b=a.createGain();b.gain.value=rough;for(const n of into)b.connect(n);s.connect(b);s.start(t,R());s.stop(t+len+.05)
  // the rattle: the buzz comes and goes many times a second
  const w=a.createOscillator(),d=gain(a,voice.gain,rough*.9);w.type='square';w.frequency.value=27+R()*9;w.connect(d);w.start(t);w.stop(t+len+.05)}
 if(shake){const w=a.createOscillator();w.frequency.value=shake.hz;w.connect(gain(a,o.frequency,shake.pitch));w.connect(gain(a,all.gain,shake.loud||0));w.start(t);w.stop(t+len+.05)}
 o.start(t);o.stop(t+len+.05);return len
}
// --- the voices ----------------------------------------------------------------------------------------------------
export const voices={
 // a building goes down on its plot: plop, deeper the bigger it is, and a bit of dust
 plop:(a,out,t,{size=1}={})=>{const k=1.25/(.8+size*.22);tone(a,out,t,430*k,.55,.004,.16,'sine',105*k,.1);tone(a,out,t+.075,250*k,.32,.003,.12,'sine',560*k,.06);hiss(a,out,t,.18,.004,.13,'lowpass',500*k,.6);hiss(a,out,t+.05,.05,.04,.35,'bandpass',1400,.5,500);return .5},
 road:(a,out,t,{kind=1,pitch=1}={})=>{ // a tile of road: patted earth, raked gravel, a cobble tapped home
  if(kind==1){tone(a,out,t,170*pitch,.35,.003,.08,'sine',90);hiss(a,out,t,.16,.003,.06,'lowpass',900)}
  else if(kind==2)for(let k=0;k<5;k++)hiss(a,out,t+k*.022+R()*.01,.13,.002,.045,'bandpass',2300+R()*1800,2)
  else{struck(a,out,t,820*pitch,.2,.06,[1,1.7,2.9]);hiss(a,out,t,.2,.001,.03,'bandpass',2600,1.4)}return .15},
 down:(a,out,t)=>{for(let k=0;k<6;k++){const u=t+k*.055+R()*.03;tone(a,out,u,(190-k*14)*(1+R()*.3),.22,.003,.1,'triangle',70);hiss(a,out,u,.16,.003,.1,'bandpass',700+R()*900,.8)}hiss(a,out,t+.1,.1,.08,.6,'lowpass',700,.5,200);return .9},
 better:(a,out,t)=>{[523,659,784].forEach((f,k)=>struck(a,out,t+k*.085,f,.2,.32,[1,3.9,9.2]));return .6},
 rise:(a,out,t)=>{[784,1047].forEach((f,k)=>struck(a,out,t+k*.1,f,.13,.4,[1,2,4.1]));return .6}, // a household moves up
 chop:(a,out,t)=>{for(const u of [0,.27]){tone(a,out,t+u,310,.3,.002,.07,'triangle',150);hiss(a,out,t+u,.28,.001,.05,'bandpass',1500,1.1)}hiss(a,out,t+.42,.12,.12,.5,'bandpass',2600,.6,1200);return 1.1},
 plant:(a,out,t)=>{for(let k=0;k<4;k++)hiss(a,out,t+k*.07,.1,.02,.08,'bandpass',2800+R()*1500,1);tone(a,out,t+.26,240,.2,.004,.09,'sine',140);return .4},
 no:(a,out,t)=>{for(const u of [0,.11])tone(a,out,t+u,196,.16,.006,.09,'triangle',165);return .25}, // that cannot be done
 bell:(a,out,t,{pitch=1}={})=>{struck(a,out,t,523*pitch,.22,2.4,[.5,1,1.19,1.56,2,2.74,4.1]);return 2.5},
 ship:(a,out,t)=>{struck(a,out,t,1180,.14,.8,[1,2.4,3.9]);struck(a,out,t+.24,1180,.12,.9,[1,2.4,3.9]);hiss(a,out,t+.15,.12,.3,1,'bandpass',600,.5,1100);return 1.5}, // two on the ship's bell, and off
 clang:(a,out,t)=>{for(const [u,v] of [[0,.2],[.34,.16],[.46,.08]])struck(a,out,t+u,1240,v,.5,[1,1.51,2.63,4.2]);return 1},
 splash:(a,out,t,{size=1}={})=>{hiss(a,out,t,.3*size,.01,.4,'bandpass',900,.6,2600);for(let k=0;k<5;k++)tone(a,out,t+.1+R()*.3,500+R()*500,.05,.004,.06,'sine',1100+R()*500);return .6},
 creak:(a,out,t)=>{const o=tone(a,filter(a,out,'bandpass',900,5),t,62,.5,.12,.6,'sawtooth',88);return o&&.8},
 cheers:(a,out,t)=>{for(const [u,f] of [[0,2100],[.05,2540],[.4,2280]])struck(a,out,t+u,f,.09,.35,[1,2.7,4.8]);for(let k=0;k<3;k++)throat(a,out,t+.1+k*.04,{f0:[[0,120+k*45],[.35,150+k*50]],mouth:[[500,5,.2],[1100,7,.12]],env:[[.05,.3],[.3,.22],[.5,0]]});return .8},
 // --- animals, made
 oink:(a,out,t,{pitch=1}={})=>{ // two or three grunts through the nose
  const n=2+(R()<.4);let u=0;for(let k=0;k<n;k++){const l=.13+R()*.08,f=(82+R()*22)*pitch,last=k==n-1;throat(a,out,t+u,{f0:[[0,f],[l*.4,f*1.35],[l,f*(last?1.7:.9)]],mouth:[[430*pitch,4,1.5,560*pitch],[1050*pitch,6,.9,1500*pitch],[2500,7,.35]],env:[[.015,.55],[l*.6,.5],[l,0]],rough:.55});u+=l+.05+R()*.05}return u},
 squeal:(a,out,t,{pitch=1}={})=>throat(a,out,t,{f0:[[0,520*pitch],[.12,1050*pitch],[.42,880*pitch],[.6,600*pitch]],mouth:[[1150,3,.8],[2300,5,.7],[3600,6,.3]],env:[[.03,.3],[.4,.26],[.62,0]],rough:.25}),
 baa:(a,out,t,{pitch=1}={})=>throat(a,out,t,{f0:[[0,215*pitch],[.12,262*pitch],[.55,248*pitch],[.8,205*pitch]],mouth:[[620,5,1.1,820],[1500,7,.8,1750],[2700,8,.5]],env:[[.05,.36],[.55,.32],[.82,0]],shake:{hz:8.5,pitch:13*pitch,loud:.11},rough:.12}),
 meh:(a,out,t,{pitch=1}={})=>throat(a,out,t,{f0:[[0,330*pitch],[.08,410*pitch],[.5,385*pitch],[.66,320*pitch]],mouth:[[760,5,1],[1850,7,.9],[3000,8,.4]],env:[[.03,.32],[.42,.28],[.68,0]],shake:{hz:13,pitch:20*pitch,loud:.14},rough:.15}),
 moo:(a,out,t,{pitch=1}={})=>throat(a,out,t,{f0:[[0,92*pitch],[.35,138*pitch],[1.1,128*pitch],[1.6,88*pitch]],mouth:[[270,3,1.4,520],[720,5,.7,980],[2300,7,.12]],env:[[.18,.5],[1,.46],[1.65,0]],rough:.07}),
 cluck:(a,out,t,{pitch=1}={})=>{let u=0;for(let k=0,n=3+Math.floor(R()*3);k<n;k++){const last=k==n-1&&R()<.5,l=last?.24:.055;throat(a,out,t+u,{f0:[[0,(last?440:380)*pitch],[l*.4,(last?760:520)*pitch],[l,430*pitch]],mouth:[[1100,4,.9],[2400,6,.6]],env:[[.008,.3],[l*.6,.24],[l,0]],rough:.12});u+=l+.09+R()*.13}return u},
 gull:(a,out,t,{pitch=1}={})=>{const n=2+Math.floor(R()*3);let u=0;for(let k=0;k<n;k++){const l=k?.2:.42,f=(k?1180:1000)*pitch;throat(a,out,t+u,{f0:[[0,f*.8],[l*.3,f*1.35],[l,f*.85]],mouth:[[1500,2.5,.5],[2900,5,.5],[4300,6,.25]],env:[[.03,.2],[l*.6,.15],[l,0]],rough:.1});u+=l+.08}return u},
 bird:(a,out,t)=>{ // a small song, another one every time
  const f=2300+R()*1900,n=2+Math.floor(R()*5),how=R();let u=0;for(let k=0;k<n;k++){const l=.05+R()*.09,g=f*(how<.4?1+(k%2)*.18:1-k*.035);tone(a,out,t+u,g*(how<.7?.86:1.16),.055,.012,l,'sine',g,l);u+=l+.05+(how>.7?.09:R()*.05)}return u},
 // --- on a walk
 step:(a,out,t,{kind='grass'}={})=>{
  const p=.9+R()*.2,q={grass:['bandpass',1900,.6,.035,.07],earth:['lowpass',620,.8,.09,.055],gravel:['bandpass',3000,1.1,.06,.05],stone:['bandpass',1700,1.6,.075,.03],wood:['lowpass',900,1.5,.1,.05],leaves:['bandpass',4200,.8,.05,.11]}[kind]||['lowpass',700,1,.08,.06]
  hiss(a,out,t,q[3],.004,q[4],q[0],q[1]*p,q[2]);if(kind=='gravel')hiss(a,out,t+.03,.035,.003,.04,'bandpass',3700*p,1.5);if(kind=='stone'||kind=='wood')tone(a,out,t,(kind=='wood'?150:240)*p,.06,.002,.04);return .12},
 hop:(a,out,t)=>{tone(a,out,t,260,.12,.01,.13,'sine',520);return .15},
 paddle:(a,out,t)=>{hiss(a,out,t,.1,.06,.3,'bandpass',700+R()*400,.8,1500);return .4},
 // --- games on a walk
 whistle:(a,out,t)=>{for(const [u,l] of [[0,.12],[.2,.45]]){const o=tone(a,out,t+u,2350,.1,.015,l),w=a.createOscillator();w.frequency.value=32;w.connect(gain(a,o.frequency,130));w.start(t+u);w.stop(t+u+l+.05)}return .8},
 found:(a,out,t)=>{[659,880,1319].forEach((f,k)=>struck(a,out,t+k*.07,f,.16,.4,[1,2,3]));return .6},
 caught:(a,out,t)=>{tone(a,out,t,300,.3,.004,.09,'triangle',640,.08);[880,660].forEach((f,k)=>struck(a,out,t+.12+k*.09,f,.14,.3,[1,2.7]));return .6},
 light:(a,out,t)=>{[1047,1319,1568,2093].forEach((f,k)=>tone(a,out,t+k*.09,f,.055,.05,1.1));return 1.6},
 tick:(a,out,t)=>{struck(a,out,t,1500,.08,.05,[1,2.3]);return .1},
 whoosh:(a,out,t)=>{hiss(a,out,t,.22,.02,.5,'bandpass',700,.8,3200);tone(a,out,t,180,.2,.004,.12,'sine',70);return .6},
 roar:(a,out,t)=>{throat(a,out,t,{f0:[[0,70],[.25,128],[.9,104],[1.5,58]],mouth:[[330,3,1.4,520],[820,4,1,1100],[1900,5,.4]],env:[[.12,.5],[1,.42],[1.6,0]],shake:{hz:17,pitch:9,loud:.2},rough:.5});hiss(a,out,t+.1,.12,.2,1.2,'lowpass',700,.6,260);return 1.7}, // the sea serpent
 burst:(a,out,t)=>{tone(a,out,t,120,.5,.003,.35,'sine',38);hiss(a,out,t,.32,.002,.3,'lowpass',1400,.6,220);for(let k=0;k<9;k++)hiss(a,out,t+.12+R()*.5,.05,.001,.03,'bandpass',4200+R()*3000,2);return .8},
 ending:(a,out,t)=>{[[0,523],[.14,659],[.28,784],[.46,1047]].forEach(([u,f],k)=>{struck(a,out,t+u,f,.17,k==3?1:.35,[1,2,3.01]);tone(a,out,t+u,f/2,.08,.01,k==3?.9:.2,'triangle')});return 1.6},
 // --- the Great Beacon is lit
 fanfare:(a,out,t)=>{const l=filter(a,out,'lowpass',2600,.5);for(const [u,f,d] of [[0,392,.2],[.22,392,.12],[.36,523,.3],[.7,659,.3],[1.04,784,.42],[1.5,659,.2],[1.72,784,.2],[1.95,1047,1.5]])for(const [m,v] of [[1,.09],[.5,.07],[.75,.04]])tone(a,l,t+u,f*m,v,.03,d+.12,'sawtooth');struck(a,out,t+1.95,1047,.14,2.4,[.5,1,1.19,2]);return 4.2}
}
// what the page of sounds calls them, in its order
export const titles={plop:'A building goes down',road:'Road',down:'Reclaimed',better:'Upgraded',rise:'A household moves up',chop:'Trees felled',plant:'Trees planted',no:'That does not work',ship:'A ship sets sail',bell:'Chapel',clang:'Smithy',creak:'Windmill',cheers:'Tavern',splash:'Water',gull:'Gull',bird:'Birdsong',cluck:'Hen',whistle:'A game begins',caught:'Caught',found:'Found',light:'The light',whoosh:'A rocket goes up',burst:'It bursts',roar:'The sea serpent',ending:'A game ends',fanfare:'The Great Beacon'}
// The animals one can choose for: a list of takes, [name, a voice or a file, its pitch]. The first is what is heard until somebody chooses
export const animals={
 pig:{name:'Pig',takes:[['Made: grunts','oink',1],['Made: squeal','squeal',1],['Recorded piglet','squeal.ogg',.8],['A man being a boar','boar.ogg',1]]},
 sheep:{name:'Sheep',takes:[['Made','baa',1],['Recorded sheep','sheep.ogg',1],['Recorded lamb','baa.ogg',.85]]},
 cow:{name:'Cow',takes:[['Made','moo',1],['Recorded calf, slowed','moo.ogg',.72]]},
 goat:{name:'Goat',takes:[['Made','meh',1],['Recorded kid','bleat.ogg',.85]]}
}
// --- the mixer --------------------------------------------------------------------------------------------------------
const store=globalThis.localStorage,read=(k,d)=>{try{return JSON.parse(store?.getItem(k))??d}catch{return d}}
export const set=Object.assign({on:true,loud:60,air:45,takes:{}},read('saltpine.sound',{}))
const keep=()=>{try{store?.setItem('saltpine.sound',JSON.stringify(set))}catch{}}
let A=null,main,air,files=new Map(),last={}
// browsers stay silent until the first click or key; from then on everything goes through one gentle limiter
let still=false;const quiet=()=>still||document.hidden // still: another page lies over this one (panes.mjs)
export const hush=on=>{still=on;mix()}
function wake(){
 if(!set.on||A||typeof AudioContext=='undefined')return A?.state=='suspended'&&set.on&&!quiet()?void A.resume():undefined
 A=new AudioContext();const lid=A.createDynamicsCompressor();lid.threshold.value=-14;lid.ratio.value=6;lid.connect(A.destination);main=gain(A,lid);air=gain(A,lid);mix()
}
const mix=()=>{if(!A)return;const t=A.currentTime;main.gain.setTargetAtTime((set.loud/100)**1.6*1.5,t,.05);air.gain.setTargetAtTime((set.air/100)**1.6*1.3,t,.1);set.on&&!quiet()?A.resume():A.suspend()}
if(typeof document!='undefined'){for(const e of ['pointerdown','keydown'])addEventListener(e,wake,{capture:true});document.addEventListener('visibilitychange',mix);addEventListener('storage',e=>{if(e.key=='saltpine.sound'){Object.assign(set,read('saltpine.sound',{}));mix()}})}
async function file(name){if(!files.has(name))files.set(name,fetch(asset('sound/'+name)).then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&A.decodeAudioData(b)).catch(()=>null));return files.get(name)}
// play a voice. o: {v loudness, pan −1 … 1, gap: seconds before it may sound again, wait, air: belongs to the surroundings} and what the voice takes
export function play(name,o={}){
 if(!A||!set.on||A.state!='running'||!(o.v??1))return;const t=A.currentTime+(o.wait||0),key=o.key||name;if(t-(last[key]??-9)<(o.gap??.03))return;last[key]=t;mark(name)
 const p=A.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,o.pan||0));p.connect(o.air?air:main);const g=gain(A,p,(o.v??1)*(LEVEL[name]||1))
 if(voices[name])voices[name](A,g,t+.01,o)
}
// an animal calls, in the take chosen for it; which: a certain take, for the page of sounds
export async function call(kind,o={},which=null){
 const l=animals[kind]?.takes,k=which??l?.findIndex(q=>q[1]==set.takes[kind]),[,what,pitch]=l?.[Math.max(0,k)]||[];if(!what)return play(kind=='hen'?'cluck':kind,o)
 const jig=which!=null?1:.92+R()*.16;if(voices[what])return play(what,{...o,key:kind,pitch:jig})
 if(!A||!set.on||A.state!='running')return;const t0=A.currentTime;if(t0-(last[kind]??-9)<(o.gap??.03))return;last[kind]=t0;mark(what)
 const b=await file(what);if(!b){const m=l.find(q=>voices[q[1]]);return m&&play(m[1],{...o,pitch:jig})}
 const s=A.createBufferSource(),p=A.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,o.pan||0));p.connect(o.air?air:main);s.buffer=b;s.playbackRate.value=pitch*jig;s.connect(gain(A,p,(o.v??1)*(LEVEL[what]||1)));s.start()
}
// brought level with each other, by measuring them: an animal comes to about .12 in its loudest twentieth of a second
const LEVEL={'sheep.ogg':1.25,'baa.ogg':.45,'moo.ogg':.55,'bleat.ogg':.85,'squeal.ogg':.46,'boar.ogg':.9,baa:1.7,meh:1.8,squeal:1.3,cluck:2.6,gull:2,bird:1.6,creak:2.4,step:5,paddle:2.5,splash:1.5,tick:1.6,no:1.5,whistle:1.5}
// --- what is always there: the sea, the wind in the trees ---------------------------------------------------------------
let beds=null
export const lately=[] // the last forty things played, for looking into it from the console: saltpine.sounds, walk.sounds
const mark=n=>{lately.push(n);if(lately.length>40)lately.shift()}
function bed(){
 const loop=(type,f,q)=>{const s=A.createBufferSource();s.buffer=noise(A);s.loop=true;s.playbackRate.value=.9+R()*.2;const g=gain(A,air,0),n=filter(A,g,type,f,q);s.connect(n);s.start(0,R()*2);return {g,n}}
 // two waves that roll in out of step, each with its own hiss of foam, and a wind that never blows evenly
 beds={sea:[loop('lowpass',420,.4),loop('lowpass',520,.4)],foam:[loop('bandpass',1900,.5),loop('bandpass',2400,.5)],wind:[loop('bandpass',430,.7)],leaves:[loop('bandpass',3300,.5)],hum:0}
}
// Told a few times a second what is round about: {sea, wood, high: 0 … 1, near: {id, kind, pan, v} or null, beasts: [{kind, pan, v}], works: [{name, pan, v}]}
let met,greeted,next={beast:0,bird:0,gull:0,work:0}
export function around(w){
 if(!A||!set.on||A.state!='running')return;if(!beds)bed();const t=A.currentTime,to=(b,v,s=.5)=>b.g.gain.setTargetAtTime(v,t,s)
 const roll=k=>{const p=(t/(k?9.7:7.9)+k*.45)%1;return p<.3?(p/.3)**2:(1-(p-.3)/.7)**1.6};for(const k of [0,1]){const r=roll(k);to(beds.sea[k],w.sea*(.05+.22*r));to(beds.foam[k],w.sea*.055*r*r)}
 const gust=.55+.3*Math.sin(t*.31)+.15*Math.sin(t*.83+1);to(beds.wind[0],(.02+.1*w.high)*gust,.8);beds.wind[0].n.frequency.setTargetAtTime(330+260*gust,t,1);to(beds.leaves[0],w.wood*.028*gust,.8)
 const wait=(k,lo,hi)=>{next[k]=t+lo+R()*(hi-lo)},due=k=>{if(!next[k])wait(k,1,5);return t>next[k]}
 // come close to a farm and its animals have something to say about it
 if(w.near?.id!==met){met=w.near?.id;if(w.near&&w.near.id!==greeted){greeted=w.near.id;call(w.near.kind,{v:w.near.v,pan:w.near.pan,air:true});wait('beast',4,9)}}
 if(due('bird')){if(w.wood+.25*(1-w.high)>R())play('bird',{v:.35+.5*w.wood,pan:R()*1.6-.8,air:true});wait('bird',2.5,9)}
 if(due('gull')){if(w.sea>R()*1.3)play('gull',{v:.12+.2*w.sea,pan:R()*1.8-.9,air:true});wait('gull',9,26)}
 if(due('beast')){const l=w.beasts;if(l.length){const b=l[Math.floor(R()*l.length)];call(b.kind,{v:b.v,pan:b.pan,air:true})}wait('beast',4,11)}
 if(due('work')){const l=w.works;if(l.length){const b=l[Math.floor(R()*l.length)];play(b.name,{v:b.v,pan:b.pan,air:true,pitch:1})}wait('work',5,14)}
}
// --- the controls, wherever they are shown -------------------------------------------------------------------------------
export const controls=()=>'<div class=sound><label><input type=checkbox data-snd=on'+(set.on?' checked':'')+'> <b>Sound</b></label><label>Effects <input type=range min=0 max=100 data-snd=loud value='+set.loud+'></label><label>Surroundings <input type=range min=0 max=100 data-snd=air value='+set.air+'></label><a href="sounds.html" target=saltpine-sounds>Listen and choose…</a></div>'
export function wire(box){
 box.querySelectorAll('[data-snd]').forEach(e=>e.oninput=()=>{const k=e.dataset.snd;set[k]=k=='on'?e.checked:+e.value;keep();if(k=='on'&&set.on)wake();mix();if(k=='loud')play('plop',{gap:.15})})
}
export const choose=(kind,what)=>{set.takes={...set.takes,[kind]:what};keep()}
