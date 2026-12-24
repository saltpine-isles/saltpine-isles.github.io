// The site as it goes on the web: every version in a folder of its own, and pages at the top that lead into the newest.
// A page somebody has open keeps finding the files it began with, and browsers never mix files of two versions.
//   node tools/publish.mjs <out> <site> [<site> …]      oldest first; the last one is what visitors get
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
const [out,...sites]=process.argv.slice(2);if(!out||!sites.length)throw Error('publish.mjs <out> <site> [<site> …]')
if(fs.existsSync(out)&&fs.readdirSync(out).length)throw Error(out+' is not empty')
const files=d=>fs.readdirSync(d,{recursive:true}).filter(f=>fs.statSync(path.join(d,f)).isFile()).sort()
for(const site of sites){
 const sum=createHash('sha256');for(const f of files(site))sum.update(f).update(fs.readFileSync(path.join(site,f)))
 const build=sum.digest('hex').slice(0,10),to=path.join(out,'v',build);fs.cpSync(site,to,{recursive:true})
 const conf=path.join(to,'js/config.mjs'),fill=(k,v)=>{const t=fs.readFileSync(conf,'utf8'),line=new RegExp('^export const '+k+'=.*$','m');if(!line.test(t))throw Error('config.mjs has no '+k);fs.writeFileSync(conf,t.replace(line,'export const '+k+"='"+v+"'"))}
 fill('build',build);fill('pages','../../../../')
 // a page keeps its place, and those of the art part get a short address besides: /workshop
 for(const f of files(site).filter(f=>f.endsWith('.html')))for(const as of new Set([f,path.basename(f)])){
  const up='../'.repeat(as.split('/').length-1),dir=path.dirname(f)
  const t=fs.readFileSync(path.join(site,f),'utf8').replace(/\b(src|href)=("?)((?:\.\.\/)?(?:js\/|icon\.svg))/g,(m,a,q,p)=>a+'='+q+up+path.posix.join('v',build,dir,p));if(!t.includes('v/'+build+'/'))throw Error(f+' starts no module')
  fs.mkdirSync(path.dirname(path.join(out,as)),{recursive:true});fs.writeFileSync(path.join(out,as),t)
 }
 console.log(build,'from',site)
}
fs.writeFileSync(path.join(out,'.nojekyll'),'')
