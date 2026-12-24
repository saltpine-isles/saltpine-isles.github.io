// What the board shows beyond plain shapes and signs comes from the art part (art/js/page.mjs), which puts its own in
// here before the board starts. Without it these stand-ins hold, and the game is played on the two boards seen from
// above, Flat and Facts. Nothing under js/ imports anything of art/.
const none=()=>null,shut=()=>{}
export let artful=false // is the art part here?
export let art={},byId={},files=new Map(),styles={},quality={style:'none'},coming={n:0,peaks:0,little:0,has:()=>false}
export let modelled=none,figure=none,summit=none,mill=none,little=none,src=none,wantStyle=shut,rehearse=shut,sharper=shut,setStyle=shut
export let awaited=()=>false,settled=()=>true,loadArt=async()=>{},loadHomes=async()=>{},loadPeople=async()=>{}
export let pixel=none,iconURL=()=>'',treeSize=()=>0,headings=[],crafted={n:0,all:new Map(),sizes:new Map(),by:new Map()},making={n:0},wearing=()=>''
export let paved=none,pixelPaved=none,onSkins=shut
export let bases={},SAILS=1
export function wear(k){
 artful=true;({art,byId,files,styles,quality,coming,modelled,figure,summit,mill,little,src,wantStyle,rehearse,sharper,setStyle,awaited,settled,loadArt,loadHomes,loadPeople,pixel,iconURL,treeSize,headings,crafted,making,wearing,paved,pixelPaved,onSkins,bases,SAILS}=k)
}
