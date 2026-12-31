import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,dirname,extname,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import worker from './worker.mjs'
import {dbForTests} from './db-test.mjs'
const base=resolve(dirname(fileURLToPath(import.meta.url)),'..'),roots={games:process.env.FAMILY_GAMES_DIR||resolve(base,'games'),'agnes-game-studio':process.env.FAMILY_AGNES_DIR||resolve(base,'agnes-game-studio')},db=dbForTests(),env={DB:db,ADMIN:'local-test-only-not-a-real-password'}
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1:'+server.address().port)
  const match=url.pathname.match(/^\/(games|agnes-game-studio)\/studio\/(.*)$/)
  if(match){const root=resolve(roots[match[1]],'studio'),file=resolve(root,match[2]||'index.html');if(!file.startsWith(root+sep)){res.writeHead(404);res.end();return};const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(await readFile(file));return}
  const chunks=[];for await(const chunk of req)chunks.push(chunk)
  const headers=new Headers(req.headers)
  const body=chunks.length?Buffer.concat(chunks):undefined
  const r=await worker.fetch(new Request(url,{method:req.method,headers,body}),env)
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 }catch(e){res.writeHead(500);res.end(String(e))}
});server.listen(0,'127.0.0.1',()=>console.log(server.address().port))
