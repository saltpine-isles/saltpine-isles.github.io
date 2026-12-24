// The game's folder on http://localhost:8000, for trying changes. Any static file server does as well.
//   node tools/serve.mjs [port]
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const root=path.resolve(import.meta.dirname,'../site'),port=+process.argv[2]||8000
const kinds={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png','.ogg':'audio/ogg','.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'}
http.createServer((req,res)=>{
 let f;try{f=path.join(root,decodeURIComponent(new URL(req.url,'http://x').pathname))}catch{f=''}
 if(f.endsWith(path.sep))f+='index.html'
 if(!path.extname(f)&&fs.existsSync(path.join(root,'art',path.basename(f)+'.html'))){res.writeHead(302,{Location:'/art/'+path.basename(f)+'.html'});return res.end()}
 if(!f.startsWith(root+path.sep)||!kinds[path.extname(f)]||!fs.existsSync(f)){res.writeHead(404);return res.end('Missing')}
 res.writeHead(200,{'Content-Type':kinds[path.extname(f)],'Cache-Control':'no-store'});fs.createReadStream(f).pipe(res)
}).listen(port,'127.0.0.1',()=>console.log('http://localhost:'+port))
