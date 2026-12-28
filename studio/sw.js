// Jedna ověřená sada souborů pro všechny otevřené karty téže verze.
importScripts('./release.js')
const scope=self.registration.scope
const prefix='herni-dilna:'+scope+':'
const cacheName=prefix+release.id
const files=new Map(Object.entries(release.files).map(([path,hash])=>[new URL(path,scope).href,hash]))

self.addEventListener('install',event=>{
  // addAll zapíše celou sadu až po úspěchu všech požadavků včetně kontroly SHA-256.
  // Při výpadku, chybě 404 či neúplném nasazení dál funguje starší sada.
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(
    Array.from(files,([url,integrity])=>new Request(url,{cache:'no-store',integrity,redirect:'error'}))
  )))
})

// Neukončuj běžící editor kvůli aktualizaci. Prohlížeč počká na uzavření starých karet.
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(
    keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key))
  )))
})

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const url=new URL(event.request.url)
  if(event.request.mode==='navigate'||url.search==='?v='+release.version)url.search=''
  const key=url.href===scope?scope+'index.html':url.href
  if(!files.has(key))return
  event.respondWith(caches.open(cacheName).then(async cache=>{
    const hit=await cache.match(key)
    if(hit)return hit
    return fetch(key,{cache:'no-store',integrity:files.get(key)})
  }))
})
