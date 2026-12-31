import assert from 'node:assert/strict'
import worker from './worker.mjs'
import {dbForTests} from './db-test.mjs'
import {readFile} from 'node:fs/promises'
const db=dbForTests(),admin='test-only-'+crypto.randomUUID(),env={DB:db,ADMIN:admin},base='https://test.invalid'
const son='games',daughter='agnes-game-studio'
async function call(path,token='',data,code=200,which=worker,origin){
 const headers={...(token?{Authorization:'Bearer '+token}:{}),...(data?{'Content-Type':'application/json'}:{}),...(origin?{Origin:origin}:{})}
 const response=await which.fetch(new Request(base+path,{method:data?'POST':'GET',headers,body:data?JSON.stringify(data):undefined}),env)
 const body=await response.json();assert.equal(response.status,code,`${path}: ${JSON.stringify(body)}`);return body
}
const draft={version:5,name:'Zkušební hra',width:14,height:8,maps:[Array(112).fill('.')],edition:{number:'1.0'}}
draft.maps[0][15]='S';draft.maps[0][20]='F1'
// Simuluj existující nasazenou databázi, včetně původních řádků a spárování.
// Nejde o skutečná uživatelská data.
await call('/setup',admin,{})
const pair=async studio=>{const {code}=await call('/code',admin,{studio});return (await call('/pair',code,{studio})).key}
const st=await pair(son),dt=await pair(daughter)
const live=(await call('/send',st,{studio:son,game:draft})).id
await call('/decision',admin,{id:live,previous:'pending',state:'live'})
const pending=(await call('/send',dt,{studio:daughter,game:draft})).id
const preview=await call('/preview',admin,{id:pending})
assert.deepEqual(await call('/play?id='+pending,preview.key),draft)
await call('/setup',admin,{}) // opakovaný login nesmí přepsat nic
assert.deepEqual(await call('/play?id='+live),draft)
// Jen maminka může odeslat, nesprávná nebo cizí dílna nemá přístup.
await call('/deliver',st,{studio:son,game:draft},403)
await call('/deliver','',{studio:son,game:draft},403)
await call('/deliver',admin,{studio:'cizi',game:draft},403)
await call('/deliver',admin,{studio:son,game:{...draft,maps:[]}},400)
await call('/deliver',admin,{studio:son,game:{...draft,maps:[Array(111).fill('.')] }},400)
await call('/deliver',admin,{studio:son,game:draft},403,worker,'https://evil.invalid')
const moved=structuredClone(draft);moved.name='Upravená zkušební hra';moved.edition.number='1.1'
const id=(await call('/deliver',admin,{studio:son,game:moved})).id
const rows=await call('/list',admin);assert.equal(rows.find(r=>r.id===id).state,'delivered')
assert.deepEqual(await call('/public'),[rows.find(r=>r.id===live)])
await call('/play?id='+id,'',undefined,403);await call('/preview',admin,{id},403)
await call('/decision',admin,{id,previous:'delivered',state:'live'},403)
assert.equal((await call('/mine',st,{studio:son})).some(r=>r.id===id),true)
assert.equal((await call('/mine',dt,{studio:daughter})).some(r=>r.id===id),false)
await call('/restore',dt,{studio:daughter,id},403);await call('/restore',dt,{studio:son,id},403);await call('/accept',dt,{studio:daughter,id},403)
assert.deepEqual(await call('/restore',st,{studio:son,id}),moved)
assert.equal((await call('/list',admin)).find(r=>r.id===id).state,'delivered')
await call('/accept',st,{studio:son,id});await call('/accept',st,{studio:son,id});await call('/accept',st,{studio:son,id:live},403)
assert.equal((await call('/list',admin)).find(r=>r.id===id).state,'received')
await call('/play?id='+id,'',undefined,403);await call('/preview',admin,{id},403);await call('/decision',admin,{id,previous:'received',state:'live'},403)
await call('/remove',admin,{id});assert.equal((await call('/mine',st,{studio:son})).some(r=>r.id===id),false)
assert.deepEqual(await call('/play?id='+live),draft)
// Neveřejná rozehraná hra může postrádat vydavatelské údaje.
const raw=structuredClone(draft);delete raw.edition
const agid=(await call('/deliver',admin,{studio:daughter,game:raw})).id
assert.deepEqual(await call('/restore',dt,{studio:daughter,id:agid}),raw)
await call('/accept',dt,{studio:daughter,id:agid})
// Dítě může upravenou hru později odeslat ke schválení jako úplně novou publikaci.
const again=(await call('/send',dt,{studio:daughter,game:draft})).id
await call('/decision',admin,{id:again,previous:'pending',state:'live'})
assert.equal((await call('/public')).length,2)
// Ověř reálnou 30úrovňovou zálohu jen při explicitním lokálním testu.
if(process.argv[2]){const g=JSON.parse(await readFile(process.argv[2],'utf8'));const id=(await call('/deliver',admin,{studio:son,game:g})).id;assert.deepEqual(await call('/restore',st,{studio:son,id}),g);console.log('Přenos skutečné 30úrovňové zálohy: shoda všech dat.')}
// Limit schránky, platnost stávajícího párování, odstranění a veřejné/dětské přístupy.
for(let i=0;i<100;i++){const res=await worker.fetch(new Request(base+'/deliver',{method:'POST',headers:{Authorization:'Bearer '+admin,'Content-Type':'application/json'},body:JSON.stringify({studio:son,game:draft})}),env);if(res.status===409)break;assert.equal(res.status,200)}
await call('/deliver',admin,{studio:son,game:draft},409)
await call('/mine',st,{studio:son});await call('/mine',dt,{studio:daughter})
await call('/decision',admin,{id:live,previous:'live',state:'returned'});await call('/play?id='+live,'',undefined,403);await call('/remove',admin,{id:live})
console.log('Soukromí, správná dílna, staré hry, předchozí spárování, převzetí, publikování i limit schránky prošly.');db.close()
