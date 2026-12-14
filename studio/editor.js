const $=id=>document.getElementById(id)
const game=engine(), canvas=document.querySelector('canvas'), dialog=document.querySelector('dialog')
const key='herni-dilna-v1'
let data={items:[{...fresh(),maps:[board(14)]}],current:0,tour:1}
let saved=null,warning='',pending=false
try{
  saved=localStorage.getItem(key)
  if(saved!==null){
    const d=JSON.parse(saved)
    if(!Array.isArray(d.items))throw Error()
    const items=[]
    let selected=0
    d.items.forEach((value,i)=>{
      try{
        const item=project(value)
        if(i===d.current)selected=items.length
        items.push(item)
      }catch{ /* Zachovej původní záznam, čitelné hry lze zálohovat. */ }
    })
    if(items.length!==d.items.length||(!items.length&&d.current!==null)){
      // Zachovej původní záznam a umožni zálohovat čitelné hry.
      warning='Některé hry nejdou přečíst.'
    }
    if(items.length||!warning){
      data={items,current:items.length?selected:null,
        tour:[0,1,2,3].includes(d.tour)?d.tour:0}
    }
  }
}catch{warning='Hry nejdou načíst.'}
let p=data.items[data.current],n=0,tab=0,tool='P',historyList=[],cursor=-1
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
// Stejná kontrola změn pro automatické uložení i smazání pod zámkem knihovny.
function persist(next){
  if(!warning&&localStorage.getItem(key)!==saved)warning='Hry se změnily jinde.'
  if(warning)return false
  if(saved===null||next!==baseline){
    localStorage.setItem(key,next)
    saved=next
  }
  baseline=next
  return true
}
function write(){
  pending=false
  const next=JSON.stringify(data)
  try{
    if(!persist(next))return report(warning,next!==baseline)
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
const defaultSlots=()=>({P:'P',C:'C1',H:'H',E:'E',S:'S',F:'F1',D:'D','.':'.'})
let slots=defaultSlots()
function set(k,v){
  remember();p[k]=v;render()
}
function adjust(parent,k,title,entries){
  return menu(parent,title,entries,p[k],v=>set(k,v))
}
function rulesPanel(panel){
  node(panel,'p','Vyber, co se stane. Stejnou funkci mají všechny obrázky z jedné skupiny.')
  for(const [k,event] of Object.entries(events)){
    const row=node(panel,'label','','rule')
    node(row,'span','KDYŽ ')
    row.append(event)
    node(row,'br')
    node(row,'span','POTOM')
    const select=node(row,'select')
    for(const action of choices[k])select.add(new Option(actions[action],action,false,p.rules[k]===action))
    select.onchange=()=>{remember();p.rules[k]=select.value;save()}
    if(k==='C')adjust(panel,'reward','Kolik bodů?',[[1,'1 bod'],[5,'5 bodů'],[10,'10 bodů']])
    if(k==='F')adjust(panel,'all','Potřebuji všechny poklady?',[[false,'Ne'],[true,'Ano']])
    if(k==='score')numberField(panel,'threshold','Bodů v úrovni',1,999)
    if(k==='time')numberField(panel,'timer','Sekund (0 vypne čas)',0,300)
  }
  node(panel,'p','„Otevři cíl“ ho zamkne, dokud nesplníš podmínku. Při pádu se vrátíš a ztratíš život.')
}
function numberField(panel,k,title,min,max){
  const input=node(node(panel,'label',title),'input')
  input.type='number';input.min=min;input.max=max;input.value=p[k]
  input.onchange=()=>{
    if(!between(input.valueAsNumber,min,max)){input.value=p[k];return}
    remember();p[k]=input.valueAsNumber;save()
  }
}
const missions=[
  ['Gravitace','Gravitace tě táhne dolů. Nastav v další úrovni jinou gravitaci. Kde dopadneš dřív?'],
  ['Souřadnice','X počítej doprava a Y dolů. Začni nulou vlevo nahoře. Zkus X 3, Y 2.'],
  ['Podmínka','Podmínka je otázka. Zapni „Potřebuji všechny poklady?“ a zkus jeden vynechat.'],
  ['Událost','Událost je něco, co se stalo. Seber poklad. Co se změnilo?'],
  ['Skóre','Skóre je součet bodů. Dej za poklad 5 bodů. Kolik budou tři?'],
  ['Testování','Vyzkoušej dvě různé cesty k cíli.'],
  ['Oprava chyby','Nedoskočíš? Posuň plošinu níž a zkus to znovu.'],
  ['Můj hrdina','Vymysli jméno a barvy pro někoho, koho svět ještě neviděl.'],
  ['Z obrázku do hry','Vzhled je to, co vidíš. Funkce říká, co věc dělá. Nakresli mrak. Bude to plošina, nebo poklad?'],
  ['Superschopnost','Co kdyby tě nalezený předmět zrychlil? Zkus to v pravidlech.'],
  ['Moje výhra','Vymysli, jak vyhrát bez cílové vlajky. Co třeba vydržet určitý čas?'],
  ['Bez mincí','Zkus hru úplně bez mincí. Co v ní budeš dělat?'],
  ['Popletené světy','Spoj svět, hrdinu a pravidlo, které by spolu nikdo nečekal.'],
  ['Zkouška s kamarádem','Nech někoho hrát. Kde se zarazí? Zkus jednu věc vylepšit.']
]
function render(){
  pointer=null
  canvas.style.touchAction=tab?'pan-y':'none'
  save()
  $('name').value=p.name
  $('level').replaceChildren(...p.maps.map((_,i)=>new Option('Úroveň '+(i+1),i,false,n===i)))
  $('add').disabled=p.maps.length>=30
  $('tabs').replaceChildren()
  const panel=$('panel')
  panel.replaceChildren()
  const names=['🔨 Stavění','🌍 Svět a hrdina','⚙ Pohyb','⚡ Pravidla','🚀 Mise','✦ Pokročilé']
  names.forEach((label,i)=>button($('tabs'),label,()=>{
    tab=i;render()
    $('sidebar').scrollTop=0
    if(i&&panel.getBoundingClientRect().top>innerHeight-180)panel.scrollIntoView({block:'start'})
  },tab===i))
  node(panel,'h3',['Co přidáš?','Vyber si','Jak se hýbu?','Když… potom…','Zkus pokus','Další možnosti'][tab])
  if(tab===0){
    button(panel,'▦ Knihovna',()=>library(tool==='.'?'C':art.role(tool,p))).className='wide active'
    button(panel,'✎ Nakreslit',()=>painter(tool==='.'?'D':art.role(tool,p))).className='wide'
    const grid=node(panel,'div','','tiles')
    for(const [r,label] of Object.entries(tiles)){
      const t=slots[r]
      const b=button(grid,label,()=>{tool=t;render()},t===tool)
      preview(b,t,p)
      if(t!=='.')b.title=art.label(t,p)
    }
    node(panel,'p',tool==='.'?'Klepni na dílek, který chceš smazat.':'Vybráno – '+art.label(tool,p)+'. Další obrázky najdeš v knihovně.')
    const hint=node(panel,'p','','hint')
    hint.id='hint'
    updateHint()
  }else if(tab===1){
    const world=button(panel,art.worlds[p.world],()=>{
      const el=popup('sheet','Vyber svět')
      gallery(el,'world',p,p.world,i=>{el.close();set('world',i)})
    })
    world.className='portrait';preview(world,p.world,p)
    const hero=button(panel,p.heroName||art.label(p.hero,p),()=>library('A'))
    hero.className='portrait';preview(hero,p.hero,p)
    field(panel,'Jméno hrdiny',p.heroName,v=>{remember();p.heroName=v;hero.lastChild.textContent=v||art.label(p.hero,p);save()})
    if(p.hero[0]==='A'){
      swatches(panel,p.tint,i=>set('tint',i))
      button(panel,'Původní barva',()=>set('tint',0))
    }else button(panel,'✎ Překreslit',()=>painter('A',Number(p.hero.slice(1))))
    button(panel,'✎ Nakreslit hrdinu',()=>painter('A'))
  }else if(tab===2){
    for(const [k,[title,min,max,step]] of Object.entries(ranges)){
      const l=node(panel,'label',title+' ')
      const value=node(l,'b',p[k])
      const input=node(l,'input')
      Object.assign(input,{type:'range',min,max,step,value:p[k]})
      input.oninput=()=>value.textContent=input.value
      input.onchange=()=>{remember();p[k]=+input.value;save()}
    }
    panel.append('Silnější gravitace tě rychleji stáhne dolů.')
    menu(panel,'Gravitace jen tady',[[null,'Jako ve hře'],...[400,700,900,1200,1600].map(v=>[v,String(v)])],p.gravities[n]??null,v=>{
      remember()
      while(p.gravities.length<=n)p.gravities.push(null)
      p.gravities[n]=v;save()
    })
  }else if(tab===3)rulesPanel(panel)
  else if(tab===4){
    for(const [title,text] of missions){
      const d=node(panel,'details')
      node(d,'summary',title);node(d,'p',text)
    }
  }else{
    adjust(panel,'patrol','Pohyb nepřátel',[[0,'Stojí'],[30,'Pomalu'],[60,'Středně'],[90,'Rychle']])
    node(panel,'p','Nech vedle nepřítele prázdné místo, aby se mohl pohybovat.')
    adjust(panel,'showScore','Ukázat skóre?',[[true,'Ano'],[false,'Ne']])
    adjust(panel,'useLives','Počítat životy?',[[true,'Ano'],[false,'Ne']])
    numberField(panel,'timer','Sekund v úrovni (0 vypne čas)',0,300)
  }
  guide();draw()
}
function guide(){
  const el=$('guide')
  el.hidden=!data.tour
  el.textContent=['','1/3 Vyber dílek a klepni na mapu.','2/3 Máš start? Stiskni „Vyzkoušet hru“.','3/3 Hurá! Zkus změnit svět nebo si vyber misi.'][data.tour]
  button(el,data.tour===3?'Hotovo':'Přeskočit',()=>{data.tour=0;render()})
}
function updateHint(){
  if(!$('hint'))return
  const roles=p.maps[n].map(t=>art.role(t,p))
  let text=''
  if(!roles.includes('S'))text='Postav plošinu a nad ni dej start.'
  else if(p.rules.F!=='none'&&!roles.includes('F'))text='Přidej cíl nebo si vyber jinou výhru v Pravidlech.'
  else if(!roles.includes('C')&&(p.rules.complete!=='none'||p.rules.score!=='none'))text='Přidej poklady, ať máš co sbírat.'
  else if(p.timer&&['win','next'].includes(p.rules.time))text='Vydrž '+p.timer+' s.'
  else if(['win','next'].includes(p.rules.score))text='Získej v úrovni '+p.threshold+' b.'
  else if(p.all||['win','next'].includes(p.rules.complete))text=p.all?'Sesbírej vše a dojdi do cíle.':'Sesbírej všechny poklady.'
  $('hint').textContent=text
}
function draw(){
  game.draw(p,p.maps[n])
  if(!tab&&cursor>=0){
    const c=canvas.getContext('2d'),size=448/p.width
    c.strokeStyle='white';c.lineWidth=2;c.strokeRect(cursor%p.width*size+1,Math.floor(cursor/p.width)*size+1,size-2,size-2)
  }
}
let pointer=null,recorded=false,lastCell=null
function paint(i){
  const m=p.maps[n]
  $('coords').textContent='X '+i%p.width+' · Y '+Math.floor(i/p.width)

  if(m[i]===tool)return
  const role=art.role(tool,p),old=art.role(m[i],p)
  if((old==='S'||old==='F')&&role!==old&&role!=='.'){$('coords').textContent='Použij gumu';return}
  if(!recorded){remember();recorded=true}
  if(role==='S'||role==='F'){
    const previous=m.findIndex(t=>art.role(t,p)===role)
    if(previous>=0)m[previous]='.'
  }
  m[i]=tool
  updateHint()
  if(data.tour===1){data.tour=2;guide()}
  return true
}
function touch(e){
  const r=canvas.getBoundingClientRect()
  const x=Math.floor((e.clientX-r.left)*p.width/r.width),y=Math.floor((e.clientY-r.top)*(p.width*4/7)/r.height)
  if(x<0||x>=p.width||y<0||y>=p.width*4/7){lastCell=null;return}
  // Při rychlém tahu nemusí tablet poslat událost pro každé políčko.
  const from=lastCell||{x,y}
  const dx=x-from.x,dy=y-from.y
  const steps=Math.max(1,Math.abs(dx),Math.abs(dy))
  let changed=false
  for(let i=1;i<=steps;i++){
    const col=Math.round(from.x+dx*i/steps),row=Math.round(from.y+dy*i/steps)
    if(paint(row*p.width+col))changed=true
  }
  lastCell={x,y}
  if(changed){save();draw()}
}
canvas.onpointerdown=e=>{
  if($('edit').hidden||tab||pointer!==null)return
  cursor=-1;recorded=false;lastCell=null;pointer=e.pointerId;canvas.setPointerCapture(pointer);touch(e)
}
canvas.onpointermove=e=>{if(pointer===e.pointerId&&!('SF'.includes(art.role(tool,p))))touch(e)}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(e.pointerId===pointer)pointer=null
}
canvas.onkeydown=e=>{
  if($('edit').hidden||tab)return
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-p.width,ArrowDown:p.width}
  if(e.key in delta||['Enter',' '].includes(e.key)){
    e.preventDefault()
    if(cursor<0)cursor=0
    if(e.key in delta)cursor=Math.min(p.maps[n].length-1,Math.max(0,cursor+delta[e.key]))
    else {recorded=false;if(paint(cursor))save()}
    draw()
  }
}
$('undo').onclick=()=>{
  ;[p,n]=historyList.pop()
  data.items[data.current]=p;slots=defaultSlots();tool='P';render()
}
$('name').onfocus=()=>{$('name').select()}
$('name').oninput=e=>{remember();p.name=e.target.value.trim()?e.target.value:'Moje hra';save()}
$('name').onchange=()=>{$('name').value=p.name}
$('level').onchange=e=>{n=+e.target.value;render()}

$('add').onclick=()=>{
  const el=popup('sheet','Další úroveň')
  for(const [style,label] of [['blank','Prázdná'],['path','Rovná cesta'],['stairs','Schody']]){
    button(el,label,()=>{remember();n=p.maps.push(board(p.width,style).map(t=>p.rules.F==='none'&&t==='F1'?'.':t))-1;el.close();render()})
  }
}
function checkStart(from){
  const error=playable(p,from)
  if(error)alert(error)
  return !error
}
function mode(play){
  pointer=null
  document.body.classList.toggle('playing',play)
  for(const el of [document.querySelector('header'),$('edit'),$('panel'),$('levels')])el.hidden=play
  $('hud').hidden=$('pad').hidden=!play
  if(play){
    if(data.tour)data.tour=3
    save();game.start(p,n);window.scrollTo(0,0)
  }else{game.stop();render()}
}
$('play').onclick=()=>{if(checkStart(n))mode(true)}
$('back').onclick=()=>mode(false)
function openGame(i,firstTool='P',hazard='.'){
  document.body.classList.remove('empty')
  dialog.close()
  selectGame(i,firstTool,hazard)
}
function selectGame(i,firstTool='P',hazard='.'){
  data.current=i
  p=data.items[i]
  slots=defaultSlots()
  tool=firstTool
  cursor=-1;n=tab=0;historyList=[]
  $('coords').textContent='Klepni do mapy'
  if(!p){
    $('name').value=''
    $('undo').disabled=true
    return
  }
  if(hazard!=='.')slots[art.role(hazard,p)]=hazard
  slots[art.role(tool,p)]=tool
  render()
}

function showLibrary(){
  const empty=data.items.length===0
  document.body.classList.toggle('empty',empty)
  $('empty').hidden=$('portal').hidden=!empty
  for(const id of ['close','currentTitle','download','export'])$(id).hidden=empty
  const list=$('list')
  list.replaceChildren()
  data.items.forEach((item,i)=>{
    const row=node(list,'div','','gameRow')
    button(row,item.name,()=>openGame(i),i===data.current)
    const trash=button(row,'',()=>askRemove(item))
    trash.className='trash'
    trash.setAttribute('aria-label','Smazat hru '+item.name+' ('+(i+1)+')')
    trash.title='Smazat hru'
    trash.append($('trashIcon').content.cloneNode(true))
  })
  if(!dialog.open)dialog.showModal()
}
$('library').onclick=showLibrary
dialog.oncancel=e=>{if(!data.items.length)e.preventDefault()}
$('close').onclick=()=>dialog.close()
$('create').onclick=()=>{
  // Při zrušení průvodce musí jít z prázdné knihovny načíst záloha.
  if(data.items.length)dialog.close()
  wizard()
}

function askRemove(item){
  const confirm=$('remove')
  const index=data.items.indexOf(item)
  $('removeName').textContent=item.name
  $('removeInfo').textContent='Hra '+(index+1)+' z '+data.items.length+
    (item===p?' · Právě otevřená':'')+(data.items.length===1?' · Poslední v knihovně':'')
  $('removeError').hidden=true
  $('backupGame').onclick=()=>backup(item)
  $('keep').onclick=()=>confirm.close()
  const remove=$('confirmRemove')
  confirm.oncancel=e=>{if(remove.disabled)e.preventDefault()}
  remove.onclick=async()=>{
    remove.disabled=$('keep').disabled=true
    try{
      const commit=()=>deleteGame(item)
      if(navigator.locks)await navigator.locks.request(key,commit)
      else commit()
    }catch{
      $('removeError').textContent=(warning||'Změnu se nepodařilo uložit.')+' Hru jsme nesmazali.'
      $('removeError').hidden=false
      return
    }finally{
      remove.disabled=$('keep').disabled=false
    }
    confirm.close()
    showLibrary()
    $('create').focus({preventScroll:true})
  }
  confirm.showModal()
}

function deleteGame(item){
  // Rozliš i dvě hry se stejným názvem. Při chybě zápisu nech původní stav v paměti.
  const index=data.items.indexOf(item)
  if(index<0)throw Error()
  const items=data.items.filter(game=>game!==item)
  const current=!items.length?null:item===p?Math.min(index,items.length-1):items.indexOf(p)
  const next={...data,items,current}
  if(!persist(JSON.stringify(next)))throw Error()
  data=next
  report('',false)
  if(item===p)selectGame(current)
}
$('upload').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
    if(file.size>200000)throw Error()
    const item=project(JSON.parse(await file.text()))
    openGame(data.items.push(item)-1)
  }catch{alert('Tuhle zálohu neumím přečíst. Vyber soubor JSON z dílny.')}
}
function download(content,ext,type,name=p.name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([content],{type}))
  a.download=(name.replace(/[^\p{L}\d_-]/gu,'_')||'hra')+'.'+ext
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function backup(item){
  download(JSON.stringify(item),'json','application/json',item.name)
}
$('download').onclick=()=>backup(p)
$('export').onclick=()=>{
  if(!checkStart(0))return
  const article=document.querySelector('article').cloneNode(true)
  article.querySelector('#levels').remove()
  article.querySelector('#back').remove()
  article.querySelector('[data-full]')?.remove()
  article.querySelectorAll('nav').forEach(el=>el.hidden=false)
  article.querySelector('#score').textContent=''
  const json=JSON.stringify(publication(p)).replaceAll('<','\\u003c')
  download(`<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>Hra</title>${document.querySelector('style').outerHTML}
  <body class="playing"><main>${article.outerHTML}</main>
  <script>const project=JSON.parse(${JSON.stringify(json)});document.title=project.name;${artwork.toString()}
(${engine.toString()})().start(project)</script></body></html>`,'html','text/html')
}
if(saved===null&&!warning)wizard(true)
else if(!data.items.length)showLibrary()
else render()
