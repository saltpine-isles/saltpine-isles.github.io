// One window for everything: the bar at the top of the game (ui.mjs) turns between the board, the board from above,
// and three pages that lie over it in frames of their own: the walk, the wardrobe and the workshop. A page left
// rests, and is there again at once when one comes back; after some minutes its memory is given back, and it
// starts anew where one left off. Each page still opens by its own address too, without the bar. Which of them there
// are is said in config.mjs.
import {asset,page} from '../host/link.mjs'
import {offers,art} from '../config.mjs'

// --- a page's side: whether it is resting, and how it asks for another view ------------------------------------------
const host=()=>{try{return parent!==globalThis&&parent.saltpine?.go?parent.saltpine:null}catch{return null}}
export let away=false
// view: one of `views`; at: what to show there, as the page's address would say it (#…)
export const go=(view,at='')=>{const h=host();if(h)h.go(view,at);else location.href=view in PAGES?page('art/'+view+'.html')+at:page('')}
let turned=null
export const onTurn=f=>{turned=f}
if(typeof window!='undefined')globalThis.pane={turn(on,at=''){away=!on;turned?.(on,at)}}

// --- the game's side ---------------------------------------------------------------------------------------------------
const offered=o=>Object.fromEntries(Object.entries(o).filter(([k])=>k=='game'||offers(k)&&(art||k!='above')))
export const PAGES=offered({walk:'Walk',wardrobe:'Wardrobe',workshop:'Workshop'})
export const views=offered({game:['Game','The islands, to build and to trade'],above:['From above','The same game on a plain chart, seen from straight above'],walk:['Walk','Wander your town, the size of the people in it'],wardrobe:['Wardrobe','Dress yourself for the walk, and the townspeople'],workshop:['Workshop','Design a building yourself']})
const REST=5*60e3 // so long a page left keeps its memory
// bar and box: where the buttons and the frames go. board(kind, at) shows the board, cover(on) hears whether a page lies over it
export function roof(bar,box,{board,cover}){
 const frames={};let page=''
 bar.innerHTML=Object.entries(views).map(([k,[name,tip]])=>'<button data-view='+k+' title="'+tip+'">'+name+'</button>').join('')
 const mark=k=>{for(const b of bar.children){b.classList.toggle('on',b.dataset.view==k);b.setAttribute('aria-pressed',b.dataset.view==k)}document.title=page?'Saltpine Isles • '+PAGES[page]:'Saltpine Isles • Island Companies'}
 const tell=(k,on,at)=>{try{frames[k].el.contentWindow.pane?.turn(on,at)}catch(e){console.error(e)}}
 function rest(k){
  const f=frames[k];tell(k,false);f.el.classList.remove('up')
  // what it had open is in its address; everything else it keeps by itself (drafts, where one stood)
  f.till=setTimeout(()=>{try{f.at=f.el.contentWindow.location.hash}catch{}f.el.remove();f.el=null},REST)
 }
 function lift(k,at){
  const f=frames[k]??={at:''};clearTimeout(f.till)
  if(f.el)tell(k,true,at)
  else{
   const el=f.el=document.createElement('iframe');el.title=PAGES[k];el.src=asset('art/'+k+'.html')+(at||f.at);el.allow='autoplay; fullscreen'
   // left again before it was there: it rests from the start
   el.onload=()=>{if(page==k)el.contentWindow.focus();else if(f.el==el)tell(k,false)};box.append(el)
  }
  f.el.classList.add('up');f.el.focus();f.el.contentWindow?.focus()
 }
 // k: one of `views`, or '' for the board as it was. past: false when the browser's Back button asked, so that nothing is added to its history
 function go(k,at='',past=true){
  const to=k in PAGES?k:'',was=page
  if(was&&was!=to)rest(was)
  page=to;box.hidden=!to
  if(past&&was!=to)history.pushState(null,'',to?'#'+to:location.pathname)
  if(to){mark(to);if(!was)cover(true);lift(to,at)}else{if(was){document.activeElement?.blur();window.focus();cover(false)}board(k,at)}
 }
 bar.onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.view)}
 const asked=()=>{const k=location.hash.slice(1);return k in PAGES?k:''}
 addEventListener('popstate',()=>{const k=asked();if(k!=page)go(k,'',false)})
 return {go,mark,asked,get page(){return page}}
}
