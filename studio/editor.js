const $=id=>document.getElementById(id)
const game=engine(), canvas=document.querySelector('canvas'), dialog=document.querySelector('dialog')
const tools={P:'Plošina',C:'Mince',H:'Bodláky',E:'Nepřítel',S:'Start',F:'Cíl','.':'Guma'}
const ranges={speed:['Rychlost',90,250,10],jump:['Výška skoku v políčkách',1,5,1],gravity:['Gravitace',400,1600,100],lives:['Životy',1,9,1]}
function board(){
  const m=Array(98).fill('.').concat(Array(14).fill('P'))
  for(let i of [60,61,62,79,80])m[i]='P'
  for(let i of [45,65,87,94])m[i]='C'
  m[85]='S';m[96]='F'
  return m
}
function fresh(){
  return {version:1,name:'Moje dobrodružství',world:0,hero:0,speed:160,jump:3,gravity:900,lives:3,reward:1,all:false,maps:[board()]}
}
function valid(p){
  return p?.version===1&&typeof p.name==='string'&&p.name.length<=40&&
    [0,1,2,3].includes(p.world)&&[0,1,2].includes(p.hero)&&[1,5,10].includes(p.reward)&&typeof p.all==='boolean'&&
    Object.entries(ranges).every(([k,[,min,max,step]])=>Number.isInteger(p[k])&&p[k]>=min&&p[k]<=max&&p[k]%step===0)&&
    Array.isArray(p.maps)&&p.maps.length>0&&p.maps.length<=30&&p.maps.every(m=>Array.isArray(m)&&m.length===112&&
      m.every(t=>typeof t==='string'&&Object.hasOwn(tools,t))&&['S','F'].every(t=>m.filter(v=>v===t).length===1))
}
// Do souborů ani do historie nepřenášej neznámá pole z cizí zálohy.
const fields=Object.keys(fresh())
function project(item){
  if(!valid(item))throw Error()
  const clean=Object.fromEntries(fields.map(k=>[k,item[k]]))
  if(!clean.name.trim())clean.name='Moje hra'
  return clean
}
const key='herni-dilna-v1'
let data={items:[fresh()],current:0,tour:1}
let saved=null,warning='',pending=false
try{
  saved=localStorage.getItem(key)
  if(saved!==null){
    const d=JSON.parse(saved)
    if(!Array.isArray(d.items))throw Error()
    const items=d.items.filter(valid)
    if(items.length!==d.items.length||!items.length){
      // Zachovej původní záznam a umožni zálohovat čitelné hry.
      warning='Některé hry nejdou přečíst.'
    }
    if(items.length){
      data={items:items.map(project),current:Math.max(0,items.indexOf(d.items[d.current])),
        tour:[0,1,2,3].includes(d.tour)?d.tour:0}
    }
  }
}catch{warning='Hry nejdou načíst.'}
let p=data.items[data.current],n=0,tab=0,tool='C',historyList=[],cursor=-1
function confirmLeave(e){
  e.preventDefault()
  e.returnValue=''
}
function report(problem,unsaved){
  const el=$('status')
  el.textContent=problem?'⚠ '+problem+' Neuloženo! V Moje hry stáhni zálohu.':'✓ Uloženo'
  el.classList.toggle('error',!!problem)
  if(unsaved)window.addEventListener('beforeunload',confirmLeave)
  else window.removeEventListener('beforeunload',confirmLeave)
}
let baseline=JSON.stringify(data)
function write(){
  pending=false
  const next=JSON.stringify(data)
  try{
    // Starší karta nesmí obnovit smazané hry ani přepsat novější knihovnu.
    if(!warning&&localStorage.getItem(key)!==saved)warning='Hry se změnily jinde.'
    if(warning)return report(warning,next!==baseline)
    if(saved===null||next!==baseline){
      localStorage.setItem(key,next)
      saved=next
    }
    baseline=next
    report('',false)
  }catch{report('Uložení se nezdařilo.',next!==baseline)}
}
function save(){
  $('undo').disabled=!historyList.length
  if(pending)return
  // V podporovaných prohlížečích zamkni čtení i zápis pro současné změny ve dvou kartách.
  if(!warning&&navigator.locks){
    if(JSON.stringify(data)!==baseline){
      $('status').textContent='Ukládám…'
      window.addEventListener('beforeunload',confirmLeave)
    }
    pending=true
    navigator.locks.request(key,write).catch(()=>{
      pending=false
      report('Uložení se nezdařilo.',true)
    })
  }else write()
}
window.addEventListener('storage',e=>{
  if(e.key===key||e.key===null)save()
})
function remember(){
  historyList.push([structuredClone(p),n])
  if(historyList.length>60)historyList.shift()
}
function button(parent,label,action,active=false){
  const b=document.createElement('button')
  b.textContent=label;b.onclick=action
  if(active)b.className='active'
  parent.append(b)
  return b
}
function choose(k,value){
  remember();p[k]=value;render()
}
function select(title,k,names,values=names.map((_,i)=>i)){
  const label=document.createElement('label'),s=document.createElement('select')
  label.textContent=title
  names.forEach((v,i)=>s.add(new Option(v,i,false,p[k]===values[i])))
  s.onchange=()=>choose(k,values[s.selectedIndex])
  label.append(s);$('panel').append(label)
}
const missions=[
  'Gravitace táhne hrdinu dolů. Vyzkoušej malou a velkou gravitaci. Kdy dopadne rychleji?',
  'Souřadnice říkají, kde jsi. Dej minci na X 3, Y 2. Od nuly počítej doprava a dolů.',
  'Podmínka je otázka. Zapni v pravidlech „Mám všechny mince“. Co se stane u cíle, když jednu vynecháš?',
  'Událost je něco, co se stane. Seber minci a sleduj, co se změní.',
  'Skóre je součet bodů. Dej za minci 5 bodů. Kolik získáš za tři? Zkus to!',
  'Testování znamená zkoušet. Dojdi k vlajce dvěma různými cestami.',
  'Nejde vyskočit na plošinu? Posuň ji o políčko níž a zkus to znovu. Tak se opravuje chyba!'
]
function render(){
  pointer=null
  save()
  $('name').value=p.name
  $('level').replaceChildren(...p.maps.map((_,i)=>new Option('Úroveň '+(i+1),i,false,n===i)))
  $('add').disabled=p.maps.length>=30
  $('tabs').replaceChildren()
  const panel=$('panel')
  panel.replaceChildren()
  const names=['🔨 Stavění','🌍 Svět a hrdina','⚙ Pohyb','⚡ Pravidla','🚀 Mise']
  names.forEach((label,i)=>button($('tabs'),label,()=>{tab=i;render()},tab===i))
  const h=document.createElement('h3')
  h.textContent=['Co přidáš?','Vyber si','Jak se hýbu?','Když… tak…','Zkus pokus'][tab]
  panel.append(h)
  if(tab===0){
    const grid=document.createElement('div')
    grid.className='tiles';panel.append(grid)
    for(const [t,label] of Object.entries(tools)){
      const b=button(grid,label,()=>{tool=t;render()},t===tool)
      const icon=document.createElement('canvas')
      icon.width=icon.height=64;b.prepend(icon);game.icon(icon,t,p)
    }
    panel.insertAdjacentHTML('beforeend','<p>Táhni prstem po mapě. Start a cíl přemístíš jejich nástrojem.</p>')
  }else if(tab===1){
    select('Kde budu hrát?','world',['🌲 Les','🪐 Vesmír','🏰 Hrad','🌵 Poušť'])
    select('Kdo jsem?','hero',['Modrý Bzuk','Lišák Fík','Ušák Lístek'])
  }else if(tab===2){
    for(const [k,[title,min,max,step]] of Object.entries(ranges)){
      const l=document.createElement('label')
      l.innerHTML=title+' <b>'+p[k]+'</b><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+p[k]+'">'
      const input=l.lastChild
      input.oninput=()=>l.firstElementChild.textContent=input.value
      input.onchange=()=>{remember();p[k]=+input.value;save()}
      panel.append(l)
    }
    panel.append('Silnější gravitace tě rychleji stáhne dolů.')
  }else if(tab===3){
    select('Když seberu minci…','reward',['Přičti 1 bod','Přičti 5 bodů','Přičti 10 bodů'],[1,5,10])
    select('U vlajky postoupím, když…','all',['Jsem u ní','Mám všechny mince'],[false,true])
    panel.append('Když spadnu nebo se dotknu bodláků či nepřítele, ztratím život.')
  }else{
    missions.forEach((m,i)=>{
      const d=document.createElement('details')
      d.innerHTML='<summary style="cursor:pointer;padding:12px">'+['Gravitace','Souřadnice','Podmínka','Událost','Skóre','Testování','Oprava chyby'][i]+'</summary>'
      d.append(m);panel.append(d)
    })
  }
  guide();draw()
}
function guide(){
  const el=$('guide')
  el.hidden=!data.tour
  el.textContent=['','1/3 Vyber minci a klepni na volné místo v mapě.','2/3 Stiskni „Vyzkoušet hru“ a doběhni k vlajce.','3/3 Hurá! Zkus změnit svět nebo si vyber misi.'][data.tour]
  button(el,data.tour===3?'Hotovo':'Přeskočit',()=>{data.tour=0;render()})
}
function draw(){
  game.draw(p,p.maps[n])
  if(cursor>=0){
    const c=canvas.getContext('2d')
    c.strokeStyle='white';c.lineWidth=2;c.strokeRect(cursor%14*32+1,Math.floor(cursor/14)*32+1,30,30)
  }
}
let pointer=null,recorded=false,lastCell=null
function paint(i){
  const m=p.maps[n]
  $('coords').textContent='X '+i%14+' · Y '+Math.floor(i/14)
  if(m[i]===tool)return
  if('SF'.includes(m[i])){$('coords').textContent='Přesuň start či cíl';return}
  if(!recorded){remember();recorded=true}
  if('SF'.includes(tool))m[m.indexOf(tool)]='.'
  m[i]=tool
  if(data.tour===1&&tool==='C'){data.tour=2;guide()}
  return true
}
function touch(e){
  const r=canvas.getBoundingClientRect()
  const x=Math.floor((e.clientX-r.left)*14/r.width),y=Math.floor((e.clientY-r.top)*8/r.height)
  if(x<0||x>=14||y<0||y>=8){lastCell=null;return}
  // Při rychlém tahu nemusí tablet poslat událost pro každé políčko.
  const from=lastCell||{x,y}
  const dx=x-from.x,dy=y-from.y
  const steps=Math.max(1,Math.abs(dx),Math.abs(dy))
  let changed=false
  for(let i=1;i<=steps;i++){
    const col=Math.round(from.x+dx*i/steps),row=Math.round(from.y+dy*i/steps)
    if(paint(row*14+col))changed=true
  }
  lastCell={x,y}
  if(changed){save();draw()}
}
canvas.onpointerdown=e=>{
  if($('edit').hidden||tab||pointer!==null)return
  cursor=-1;recorded=false;lastCell=null;pointer=e.pointerId;canvas.setPointerCapture(pointer);touch(e)
}
canvas.onpointermove=e=>{if(pointer===e.pointerId&&!('SF'.includes(tool)))touch(e)}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(e.pointerId===pointer)pointer=null
}
canvas.onkeydown=e=>{
  if($('edit').hidden||tab)return
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-14,ArrowDown:14}
  if(e.key in delta||['Enter',' '].includes(e.key)){
    e.preventDefault()
    if(cursor<0)cursor=0
    if(e.key in delta)cursor=Math.min(111,Math.max(0,cursor+delta[e.key]))
    else {recorded=false;if(paint(cursor))save()}
    draw()
  }
}
$('undo').onclick=()=>{
  ;[p,n]=historyList.pop()
  data.items[data.current]=p;render()
}
$('name').onfocus=()=>{$('name').select()}
$('name').oninput=e=>{remember();p.name=e.target.value.trim()?e.target.value:'Moje hra';save()}
$('name').onchange=()=>{$('name').value=p.name}
$('level').onchange=e=>{n=+e.target.value;render()}
$('add').onclick=()=>{remember();n=p.maps.push(board())-1;render()}
function mode(play){
  pointer=null
  document.body.classList.toggle('playing',play)
  for(const el of [document.querySelector('header'),$('edit'),$('panel'),$('levels')])el.hidden=play
  $('hud').hidden=$('pad').hidden=!play
  if(play){
    if(data.tour===2)data.tour=3
    save();game.start(p,n);window.scrollTo(0,0)
  }else{game.stop();render()}
}
$('play').onclick=()=>mode(true)
$('back').onclick=()=>mode(false)
function openGame(i){
  data.current=i;p=data.items[i];n=tab=0;historyList=[];dialog.close();render()
}
$('library').onclick=()=>{
  $('list').replaceChildren()
  data.items.forEach((item,i)=>button($('list'),item.name,()=>openGame(i),i===data.current))
  dialog.showModal()
}
$('close').onclick=()=>dialog.close()
$('create').onclick=()=>{openGame(data.items.push(fresh())-1);$('name').focus()}
$('upload').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
    if(file.size>100000)throw Error()
    const item=project(JSON.parse(await file.text()))
    openGame(data.items.push(item)-1)
  }catch{alert('Tuhle zálohu neumím přečíst. Vyber soubor JSON z dílny.')}
}
function download(content,ext,type){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([content],{type}))
  a.download=(p.name.replace(/[^\p{L}\d_-]/gu,'_')||'hra')+'.'+ext
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('download').onclick=()=>download(JSON.stringify(p),'json','application/json')
$('export').onclick=()=>{
  const article=document.querySelector('article').cloneNode(true)
  article.querySelector('#levels').remove()
  article.querySelector('#back').remove()
  article.querySelectorAll('nav').forEach(el=>el.hidden=false)
  article.querySelector('#score').textContent=''
  const json=JSON.stringify(p).replaceAll('<','\\u003c')
  download(`<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>Hra</title>${document.querySelector('style').outerHTML}
  <body class="playing"><main>${article.outerHTML}</main>
  <script>const project=JSON.parse(${JSON.stringify(json)});document.title=project.name;(${engine.toString()})().start(project)</script></body></html>`,'html','text/html')
}
render()
