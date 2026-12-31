const origin='https://andyc-1111.github.io'
const uid=()=>crypto.randomUUID().replaceAll('-','')
// Soukromá záloha může být i rozehraná hra bez vydavatelských údajů.
// Úplnou kontrolu konkrétních obrázků a pravidel provede cílová dílna před uložením.
function validDelivery(g){
 if(!g||typeof g!=='object'||Array.isArray(g)||![1,2,3,4,5].includes(g.version)||typeof g.name!=='string'||!g.name.trim()||g.name.length>40)return false
 const w=g.version===1?14:g.width,h=g.version<=2?w*4/7:g.height
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>6720)return false
 if(!Array.isArray(g.maps)||g.maps.length<1||g.maps.length>30)return false
 return g.maps.every(m=>Array.isArray(m)&&m.length===w*h&&m.every(t=>typeof t==='string'&&t.length>=1&&t.length<=16))
}
async function digest(s){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}
export default {async fetch(req,env){
 const url=new URL(req.url), path=url.pathname
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'self'; base-uri 'none'; form-action 'none'"}
 const reply=(obj,status=200)=>Response.json(obj,{status,headers})
 const deny=()=>reply({error:'Přístup zamítnut nebo platnost kódu vypršela.'},403)
 const from=req.headers.get('Origin')
 if(from&&from!==origin&&from!==url.origin)return deny()
 if(from===origin)Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS'})
 if(req.method==='OPTIONS')return new Response(null,{headers,status:204})
 if(req.method==='GET'&&['/','/rodic','/app.js'].includes(path)){
  const js=path==='/app.js'
  headers['Content-Type']=(js?'text/javascript':'text/html')+'; charset=utf-8'
  return new Response(js?'('+portal.toString()+')()':html,{headers})
 }
 if(!env.DB||!env.ADMIN||env.ADMIN.length<24)return reply({error:'Chybí DB nebo rodičovský klíč ADMIN.'},503)
 const token=(req.headers.get('Authorization')||'').replace(/^Bearer /,'')
 const db=env.DB, sql=(s,...a)=>a.length?db.prepare(s).bind(...a):db.prepare(s)
 const admin=token.length>=24&&await digest(token)===await digest(env.ADMIN)
 const post=req.method==='POST'
 if(!post&&req.method!=='GET')return deny()
 if(post&&req.headers.get('content-type')!=='application/json')return deny()
 try{
 if(path==='/setup'&&post&&admin){
  await db.batch([
   sql('CREATE TABLE IF NOT EXISTS devices (studio TEXT PRIMARY KEY, pairing TEXT, expires INTEGER, device TEXT)'),
   sql('CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, studio TEXT, title TEXT, version TEXT, state TEXT, created INTEGER, body TEXT, preview TEXT, expires INTEGER)')])
  return reply({ok:true})
 }
 const now=Date.now()
 const info='id,studio,title,version,state,created'
 if(path==='/public'&&!post)return reply((await sql("SELECT "+info+" FROM games WHERE state='live' ORDER BY created DESC").all()).results)
 if(path==='/play'&&!post){
  const row=await sql("SELECT body FROM games WHERE id=? AND (state='live' OR (state IN ('pending','returned') AND preview=? AND expires>?))",url.searchParams.get('id')||'',await digest(token),now).first()
  return row?reply(JSON.parse(row.body)):deny()
 }
 if(!admin&&path!=='/pair'&&path!=='/send'&&path!=='/mine'&&path!=='/restore'&&path!=='/accept')return deny()
 if(Number(req.headers.get('Content-Length'))>1800000)return reply({error:'Hra je příliš velká.'},413)
 let data={}
 if(post){
  const raw=await req.text()
  if(new TextEncoder().encode(raw).length>1800000)return reply({error:'Hra je příliš velká.'},413)
  data=JSON.parse(raw)
 }
 const s=data.studio
 if(post&&['games','agnes-game-studio'].includes(s)){
  if(path==='/deliver'&&admin){
   const g=data.game
   if(!validDelivery(g))return reply({error:'Vyber platnou zálohu jedné hry z Herní dílny (JSON).'},400)
   const id=uid(),version=typeof g.edition?.number==='string'&&g.edition.number.trim()?g.edition.number.slice(0,12):'rozpracovaná'
   const result=await sql("INSERT INTO games(id,studio,title,version,state,created,body) SELECT ?,?,?,?,'delivered',?,? WHERE (SELECT count(*) FROM games WHERE studio=?)<100",id,s,g.name,version,now,JSON.stringify(g),s).run()
   return result.meta.changes?reply({id}):reply({error:'Schránka je plná. Odeber nepotřebnou kopii.'},409)
  }
  if(path==='/code'&&admin){
   const code=uid().slice(0,16)
   await sql('INSERT INTO devices(studio,pairing,expires) VALUES(?,?,?) ON CONFLICT(studio) DO UPDATE SET pairing=excluded.pairing,expires=excluded.expires',s,await digest(code),now+600000).run()
   return reply({code})
  }
  if(path==='/revoke'&&admin){
   await sql('DELETE FROM devices WHERE studio=?',s).run()
   return reply({ok:true})
  }
  if(path==='/pair'&&token.length===16){
   const key=uid()
   const result=await sql('UPDATE devices SET device=?,pairing=NULL WHERE studio=? AND pairing=? AND expires>?',await digest(key),s,await digest(token),now).run()
   return result.meta.changes?reply({key}):deny()
  }
  if(!admin){
   if(!token||!await sql('SELECT 1 FROM devices WHERE studio=? AND device=?',s,await digest(token)).first())return deny()
   if(path==='/mine')return reply((await sql('SELECT '+info+' FROM games WHERE studio=? ORDER BY created DESC',s).all()).results)
   if(path==='/accept'){
    const result=await sql("UPDATE games SET state='received' WHERE studio=? AND id=? AND state IN ('delivered','received')",s,data.id).run()
    return result.meta.changes?reply({ok:true}):deny()
   }
   if(path==='/restore'){
    const row=await sql('SELECT body FROM games WHERE studio=? AND id=?',s,data.id).first()
    return row?reply(JSON.parse(row.body)):deny()
   }
   if(path==='/send'){
    const g=data.game,id=uid()
    if(typeof g?.name!=='string'||!Array.isArray(g.maps)||!g.maps.length||!g.edition)return deny()
    const result=await sql("INSERT INTO games(id,studio,title,version,state,created,body) SELECT ?,?,?,?,'pending',?,? WHERE (SELECT count(*) FROM games WHERE studio=?)<100",id,s,g.name.slice(0,40),String(g.edition.number).slice(0,12),now,JSON.stringify(g),s).run()
    return result.meta.changes?reply({id}):reply({error:'Schránka je plná.'},409)
   }
  }
 }
 if(!admin)return deny()
 if(path==='/list'&&!post)return reply((await sql('SELECT '+info+' FROM games ORDER BY created DESC').all()).results)
 if(post&&typeof data.id==='string'){
  if(path==='/preview'){
   const key=uid()
   const r=await sql("UPDATE games SET preview=?,expires=? WHERE id=? AND state IN ('pending','returned')",await digest(key),now+600000,data.id).run()
   return r.meta.changes?reply({key}):deny()
  }
  if(path==='/decision'&&['live','returned'].includes(data.state)){
   const r=await sql("UPDATE games SET state=?,preview=NULL,expires=NULL WHERE id=? AND state=? AND (state='pending' OR (state='live' AND ?='returned'))",data.state,data.id,data.previous,data.state).run()
   return r.meta.changes?reply({ok:true}):deny()
  }
  if(path==='/remove'){
   await sql("DELETE FROM games WHERE id=? AND state IN ('returned','delivered','received')",data.id).run()
   return reply({ok:true})
  }
 }
 return deny()
 }catch{return reply({error:'Schránka není připravená nebo požadavek nelze zpracovat.'},400)}
}}
const html=`<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rodinná herna</title>
<style>body{background:#11152e;color:#f6f7ff;font:17px/1.55 system-ui;max-width:840px;margin:auto;padding:24px}article{background:#24294c;border:1px solid #474f82;border-radius:20px;padding:18px;margin:16px 0;overflow-wrap:anywhere}button,input,select,a{display:inline-block;padding:12px;margin:5px;border:0;border-radius:12px;background:#414982;color:white;font:inherit;cursor:pointer}a,button:first-of-type{color:#171633;background:#ffd772;font-weight:bold;text-decoration:none}p{white-space:pre-wrap;overflow-wrap:anywhere;color:#bde9ff}.delivery{background:#24294c;border:1px solid #474f82;border-radius:20px;padding:18px;margin:16px 0}.delivery label{display:block;color:#bde9ff}.delivery input,.delivery select{max-width:100%;box-sizing:border-box}.delivery button:disabled{opacity:.5;cursor:default}h1{line-height:1.15}</style>
<h1></h1><nav></nav><p role="status"></p><main></main><script src="/app.js"></script></html>`
function portal(){
 const parent=location.pathname==='/rodic',main=document.querySelector('main'),nav=document.querySelector('nav'),msg=document.querySelector('p')
 document.querySelector('h1').textContent=parent?'Schránka pro maminku':'🎮 Rodinná herna'
 let token=''
 function add(root,tag,label,fn){
  const el=document.createElement(tag);el.textContent=label;root.append(el)
  if(fn)el.onclick=async()=>{el.disabled=true;msg.textContent='';try{await fn()}catch(e){msg.textContent=e.message}finally{el.disabled=false}}
  return el
 }
 async function api(path,data){
  const res=await fetch('/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)})
  const out=await res.json();if(!res.ok)throw Error(out.error);return out
 }
 const names={games:'My Game Studio','agnes-game-studio':'Agnes Game Studio'}
 function parentUpload(){
  const box=document.createElement('section');box.className='delivery';nav.after(box)
  add(box,'h2','📨 Poslat hru do dílny')
  add(box,'p','Nahraj zálohu JSON z počítače. Hra bude soukromá, v tabletu se otevře jako nová kopie. Nic se nepublikuje ani nepřepíše.')
  const label=add(box,'label','Komu?')
  const destination=add(label,'select','');destination.id='deliveryStudio'
  destination.add(new Option('Vyber dílnu…',''))
  for(const [id,title] of Object.entries(names))destination.add(new Option(title,id))
  const fileLabel=add(box,'label','Záloha hry (.json)')
  const file=add(fileLabel,'input','');file.id='deliveryFile';file.type='file';file.accept='.json,application/json'
  const summary=add(box,'p','');summary.setAttribute('role','status')
  let game=null,busy=false
  function update(){send.disabled=busy||!game||!destination.value}
  const send=add(box,'button','Poslat soukromě do dílny',async()=>{
   if(busy||!game||!destination.value)return
   const studio=destination.value,copy=game
   if(!confirm('Poslat „'+copy.name+'“ do '+names[studio]+' jako novou soukromou kopii?'))return
   busy=true;update();file.disabled=destination.disabled=true
   try{
    await api('deliver',{studio,game:copy})
    game=null;file.value='';summary.textContent='';msg.textContent='Odesláno do '+names[studio]+'. V tabletu otevři Moje hry → Rodinná schránka.'
    try{await list()}catch{msg.textContent+=' Seznam obnov tlačítkem Obnovit.'}
   }finally{busy=false;file.disabled=destination.disabled=false;update()}
  });send.id='deliverySend';send.disabled=true
  const sendAction=send.onclick;send.onclick=async()=>{await sendAction();update()}
  destination.onchange=update
  file.onchange=async()=>{
   game=null;update();summary.textContent=''
   const chosen=file.files[0];if(!chosen)return
   try{
    if(chosen.size>2500000)throw Error()
    const parsed=JSON.parse(await chosen.text())
    if(file.files[0]!==chosen)return
    if(!parsed||typeof parsed.name!=='string'||!parsed.name.trim()||!Array.isArray(parsed.maps)||parsed.maps.length<1||parsed.maps.length>30)throw Error()
    game=parsed;summary.textContent='Připraveno: '+game.name+' · '+game.maps.length+' úrovní'
   }catch{if(file.files[0]===chosen)summary.textContent='Vyber zálohu jedné hry JSON staženou z dílny.'}
   update()
  }
 }
 async function list(){
  const rows=await api(parent?'list':'public')
  main.replaceChildren()
  if(!rows.length)add(main,'p',parent?'Schránka je prázdná.':'Brzy tu bude první hra.')
  for(const r of rows){
   const box=add(main,'article','')
   add(box,'small',names[r.studio]+' · v'+r.version)
   add(box,'h2',r.title)
   const url='https://andyc-1111.github.io/'+r.studio+'/studio/#hra='+r.id
   if(r.state==='live'){
    add(box,'a','▶ Hrát').href=url
    add(box,'button','Kopírovat odkaz',async()=>{await navigator.clipboard.writeText(url);msg.textContent='Odkaz zkopírován.'})
   }
   if(!parent)continue
   add(box,'p',({live:'Publikováno',pending:'Čeká na schválení',returned:'Vráceno',delivered:'Od maminky · čeká na převzetí',received:'Přijato v dílně'})[r.state]+' · '+new Date(r.created).toLocaleString('cs'))
   const id=r.id
   if(['delivered','received'].includes(r.state)){
    add(box,'p','Soukromá kopie · na veřejném webu není vidět.')
    add(box,'button','Odebrat ze schránky',async()=>{if(confirm('Odebrat soukromou zásilku? Už uložené hry na tabletu se nezmění.')){await api('remove',{id});await list()}})
    continue
   }
   if(r.state!=='live')add(box,'button','Připravit náhled',async()=>{
    const result=await api('preview',{id})
    const link=add(box,'a','Vyzkoušet na 10 minut');link.target='_blank';link.rel='noopener noreferrer';link.href=url+'&nahled='+result.key
   })
   const decide=state=>async()=>{
    if(!confirm((state==='live'?'Zveřejnit hru na internetu? Zkontroluj i přezdívku, obrázky a příběh.':'Vrátit hru k úpravě a stáhnout ji z herny?')+' '+r.title))return
    await api('decision',{id,state,previous:r.state});await list()
   }
   if(r.state==='pending')add(box,'button','Publikovat',decide('live'))
   if(r.state!=='returned')add(box,'button','Vrátit k úpravě',decide('returned'))
   else add(box,'button','Smazat kopii ze schránky',async()=>{if(confirm('Trvale smazat kopii ze schránky?')){await api('remove',{id});await list()}})
  }
 }
 if(!parent){list().catch(e=>msg.textContent=e.message);return}
 const field=add(nav,'input','');field.type='password';field.placeholder='Rodičovský klíč'
 add(nav,'button','Přihlásit se',async()=>{
  token=field.value;field.value=''
  await api('setup',{});await list();nav.replaceChildren()
  add(nav,'button','Obnovit',list);add(nav,'button','Odhlásit',()=>location.reload())
  add(nav,'a','Otevřít hernu').href='/'
  parentUpload()
  for(const studio of Object.keys(names)){
   const row=add(nav,'div',names[studio]+' ')
   add(row,'button','Připojit tablet',async()=>{const {code}=await api('code',{studio});msg.textContent=names[studio]+' · Kód na 10 minut: '+code.match(/.{4}/g).join(' ')+' · Spárováním se odpojí předchozí tablet.'})
   add(row,'button','Odpojit',async()=>{if(confirm('Odpojit tablet?')){await api('revoke',{studio});msg.textContent='Odpojeno.'}})
  }
 })
}
