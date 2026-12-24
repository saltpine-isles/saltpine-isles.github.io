// What the board shows beyond plain shapes and signs comes from the art part. art/js/page.mjs puts its pictures and
// styles in here before the board starts, and with it comes the island seen from the side, which enters itself in
// view.mjs. Without it these stand-ins hold, and the game is played on the two boards seen from above, Flat and Facts.
// Nothing under js/ imports anything of art/.
const shut=()=>{}
export let artful=false // is the art part here?
export let art={},files=new Map(),styles={},quality={style:'none'},bases={},crafted={n:0,all:new Map(),sizes:new Map(),by:new Map()}
export let src=()=>null,iconURL=()=>'',wearing=()=>'',setStyle=shut,halt=shut,awaited=()=>false,settled=()=>true,loadArt=async()=>{},loadHomes=async()=>{},loadPeople=async()=>{}
export function wear(k){artful=true;({art,files,styles,quality,bases,crafted,src,iconURL,wearing,setStyle,halt,awaited,settled,loadArt,loadHomes,loadPeople}=k)}
