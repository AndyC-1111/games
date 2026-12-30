import worker from './worker.mjs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
const env={ADMIN:crypto.randomUUID(),DB:{batch:arr=>arr.map(v=>v.run()),prepare(query){
 const st=db.prepare(query)
 let args=[]
 return {bind(...a){args=a;return this},first(){return st.get(...args)},all(){return {results:st.all(...args)}},run(){return {meta:st.run(...args)}}}
}}}
async function call(path,token='',body,status=200){
 const r=await worker.fetch(new Request('https://test.invalid/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body?JSON.stringify(body):undefined}),env)
 const data=await r.json()
 assert.equal(r.status,status,path+JSON.stringify(data));return data
}
const admin=env.ADMIN
await call('setup',admin,{})
for(const studio of ['games','agnes-game-studio']){
 const {code}=await call('code',admin,{studio})
 const {key}=await call('pair',code,{studio})
 await call('pair',code,{studio},403)
 const game={name:'Zkouška',edition:{number:'1.0'},maps:[['S']]}
 const {id}=await call('send',key,{studio,game})
 const url='play?id='+id
 await call(url,'',null,403)
 await call('mine',key,{studio:studio==='games'?'agnes-game-studio':'games'},403)
 await call('list',key,null,403)
 const decision={id,state:'live',previous:'pending'}
 await call('decision',key,decision,403)
 const preview=await call('preview',admin,{id})
 assert.deepEqual(await call(url,preview.key),game)
 assert.equal((await call('public')).length,0)
 await call('decision',admin,decision)
 assert.deepEqual(await call(url),game)
 assert.equal((await call('public')).length,1)
 await call('decision',admin,{id,state:'returned',previous:'live'})
 await call(url,preview.key,null,403)
 assert.deepEqual(await call('restore',key,{studio,id}),game)
 await call('revoke',admin,{studio})
 await call('mine',key,{studio},403)
 await call('remove',admin,{id})
 console.log(studio,'OK')
}
