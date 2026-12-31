// Zvětšení a otisk úseku jsou dočasné nástroje editoru. Do hry ani zálohy nepatří.
let brush=null,clipboardMap=null,zoom=1
let copiedRect=null,pastedRect=null
const editView=()=>game.viewport(p,zoom)
function zoomMap(direction){
  const before=editView(),steps=[7,14,21,28,42,56]
  const max=Math.max(gameSize(p)[0],p.width,p.height*7/4)
  const next=steps[steps.indexOf(before.cols)+direction]
  if(!next||next>max)return
  zoom=gameSize(p)[0]/next
  const after=editView()
  if(!after.dx&&!after.dy)pan=false
  scrollMap(offsetX+(before.cols-next)/2,offsetY+(before.rows-after.rows)/2)
  render()
}
function brushText(){
  if(!brush||pan)return ''
  if(brush.type==='copy')return brush.corner?'2/3 Klepni na protější roh úseku.':'1/3 Klepni na první roh úseku.'
  const size=brush.width&&brush.height?' ('+brush.width+' × '+brush.height+')':''
  return (brush.message||'3/3 Klepni na levý horní roh místa pro vložení'+size+'.')+' '+(brush.replace?'Přepisuje vybrané pole.':'Jen do volných polí.')
}
function beginCopy(){pan=false;pastedRect=copiedRect=null;brush={type:'copy'};render()}
function beginPaste(){
  if(!clipboardMap)return
  pan=false;pastedRect=null;brush={type:'paste',...clipboardMap,replace:false};render()
}
function placeBrush(col,row){
  const m=p.maps[n]
  if(brush.type==='copy'){
    if(!brush.corner){
      brush.corner=[col,row];draw();return
    }
    const [x,y]=brush.corner
    const left=Math.min(x,col),top=Math.min(y,row),width=Math.abs(x-col)+1,height=Math.abs(y-row)+1
    const cells=[]
    for(let b=0;b<height;b++)for(let a=0;a<width;a++){
      const t=m[(top+b)*p.width+left+a]
      if(!['S','F'].includes(art.role(t,p)))cells.push([a,b,t])
    }
    copiedRect={level:n,left,top,width,height}
    clipboardMap={cells,width,height}
    brush={type:'paste',...clipboardMap,replace:false}
    pastedRect=null
    render()
    return
  }
  const edits=[]
  for(const [a,b,t] of brush.cells){
    if(col+a>=p.width||row+b>=p.height)continue
    const i=(row+b)*p.width+col+a
    if(['S','F'].includes(art.role(m[i],p))||m[i]===t)continue
    if(brush.replace||m[i]==='.'&&t!=='.')edits.push([i,t])
  }
  if(edits.length){
    remember()
    for(const [i,t] of edits)m[i]=t
    save();updateHint()
  }
  const width=brush.width||Math.max(...brush.cells.map(c=>c[0]+1))
  const height=brush.height||Math.max(...brush.cells.map(c=>c[1]+1))
  pastedRect={level:n,left:col,top:row,width:Math.min(width,p.width-col),height:Math.min(height,p.height-row)}
  brush.message=edits.length?'Vloženo '+edits.length+' dílků. Klepni jinam pro další kopii.':'Nic se nezměnilo. Vyber jiné místo nebo zapni přepis.'
  draw()
}
function drawBrush(){
  $('coords').classList.toggle('copyStatus',!!brush&&!pan)
  if(brush&&!pan)$('coords').textContent=brushText()
  else if($('coords').textContent.startsWith('1/3')||$('coords').textContent.startsWith('2/3')||$('coords').textContent.startsWith('3/3')||$('coords').textContent.startsWith('Vloženo')||$('coords').textContent.startsWith('Nic se nezměnilo'))$('coords').textContent='Klepni do mapy'
  if(tab||!brush)return
  const c=canvas.getContext('2d'),size=448/editView().cols
  function rect(r,color){
    if(!r||r.level!==n)return
    c.save();c.fillStyle=color+'38';c.strokeStyle=color;c.lineWidth=2.2
    const x=(r.left-offsetX)*size,y=(r.top-offsetY)*size
    c.fillRect(x,y,r.width*size,r.height*size)
    c.strokeRect(x+1,y+1,r.width*size-2,r.height*size-2);c.restore()
  }
  if(brush.type==='copy'&&brush.corner)rect({level:n,left:brush.corner[0],top:brush.corner[1],width:1,height:1},'#ffe080')
  if(brush.type==='paste'){
    rect(copiedRect,'#ffe080');rect(pastedRect,'#73f4cd')
  }
}
function mapSheet(){
  const el=popup('sheet','Úseky a velikost')
  function activate(action,message){
    brush=action;copiedRect=pastedRect=null;pan=false;el.close();render()
  }
  node(el,'p','Vyber první a protější roh. Žlutý rámeček ukáže kopii. Klepni na místo pro vložení. Start a cíl zůstanou v bezpečí.')
  button(el,'▣ Kopírovat úsek',()=>{el.close();beginCopy()}).id='copyArea'
  if(clipboardMap)button(el,'Vložit znovu',()=>{el.close();beginPaste()})
  node(el,'h3','Řady a šablony')
  const type=['S','F','.'].includes(art.role(tool,p))?'P':tool
  const options=[['across','Řada doprava'],['down','Řada dolů'],['stairs','Schody'],['gate','Brána s pokladem'],['road','Cesta mezi zdmi']]
  let kind='across',length=Math.min(14,p.width)
  const pair=node(el,'div','','pairs')
  menu(pair,'Co stavíš?',options,kind,v=>{kind=v;size.parentNode.hidden=!['across','down'].includes(v)})
  const size=countInput(pair,'Kolik polí?',length,1,Math.max(p.width,p.height),v=>length=v)
  node(el,'p','Dílek pro řadu – '+art.label(type,p)+'. Vkládáme jen do prázdných polí až k okraji.')
  button(el,'Připravit otisk',()=>{
    const cells=[]
    if(kind==='across'||kind==='down'){
      for(let j=0;j<length;j++)cells.push([kind==='across'?j:0,kind==='down'?j:0,type])
    }else if(kind==='stairs'){
      for(let j=0;j<4;j++)cells.push([j*2,3-j,'P'],[j*2+1,3-j,'P'])
    }else if(kind==='gate'){
      for(const j of [0,1,2,5,6,7])cells.push(p.mode==='up'?[j,0,'P5']:[0,j,'P5'])
      cells.push(p.mode==='up'?[3,0,'C14']:[0,3,'C14'])
    }else{
      for(let j=0;j<8;j++)cells.push([j,0,'P7'],[j,4,'P7'],[j,2,'D9'])
    }
    activate({type:'paste',cells},'Kam vložit?')
  }).id='stamp'
  node(el,'h3','Velikost celé hry')
  let sizeText=p.width+' × '+p.height
  menu(el,'Pro všechny úrovně',sizeMenu(p.mode),sizeText,v=>sizeText=v).id='resize'
  node(el,'p','Při zmenšení musí všechny dílky zůstat na mapě. U plošinovky a letu nahoru zůstává dolní okraj.')
  const notice=node(el,'p','','notice')
  notice.setAttribute('role','alert')
  button(el,'Změnit velikost',()=>{
    const [width,height]=sizeText.split(' × ').map(Number)
    if(p.goals.zones>areas({width,height})){notice.textContent='Sniž počet částí mapy v Podmínkách výhry.';return}
    let maps
    try{maps=resizeMaps(p,width,height)}catch(e){notice.textContent=e.message;return}
    remember();Object.assign(p,{width,height,maps})
    if(!canScroll(p))p.auto=false
    home();el.close();render()
  }).id='applySize'
}
function navTools(box){
  const {cols,rows,dx,dy}=editView()
  if(dx||dy){
    button(box,'Na start',()=>jump('S',0,p.mode==='top'?0:dy))
    button(box,'Na konec',()=>jump('F',dx,p.mode==='up'?0:dy))
  }
  function jump(role,col,row){
    const i=p.maps[n].findIndex(t=>art.role(t,p)===role)
    if(i<0)scrollMap(col,row)
    else scrollMap(i%p.width-cols/2,Math.floor(i/p.width)-rows/2)
  }
  button(box,'− Oddálit',()=>zoomMap(1)).disabled=cols===56||cols>=Math.max(p.width,p.height*7/4)
  button(box,'＋ Přiblížit',()=>zoomMap(-1)).disabled=cols===7
  button(box,'▣ Kopírovat úsek',beginCopy,brush?.type==='copy').id='quickCopy'
  button(box,'Vložit kopii',beginPaste,brush?.type==='paste').disabled=!clipboardMap
  button(box,'▦ Úseky a velikost',mapSheet).id='sections'
  if(brush){
    if(brush.type==='paste'&&brush.width){
      const overwrite=button(box,brush.replace?'☑ Přepsat i obsazená pole':'☐ Přepsat i obsazená pole',()=>{
        brush.replace=!brush.replace;brush.message='';render()
      },brush.replace)
      overwrite.classList.add('doneStamp')
      overwrite.title='Přepíná vložení do prázdných polí a přepis celého úseku bez startu a cíle'
    }
    button(box,'✓ Hotovo / stavět',()=>{brush=null;pan=false;render()}).className='gold doneStamp'
  }
}
function goalSheet(){
  const el=popup('sheet','Podmínky výhry')
  node(el,'p','Splň všechny zaškrtnuté podmínky v jedné úrovni. Nahradí výhru z Pravidel. Zruš všechna zaškrtnutí pro návrat k pravidlům.')
  const goals={...p.goals},fields=goalFields(p)
  if(!Object.keys(goals).length&&['next','win'].includes(p.rules.F))goals.finish=1
  const values={...defaults(p),...goals}
  for(const [key,title] of Object.entries(goalNames)){
    if(key==='zones'&&areas(p)<2)continue
    const row=node(el,'div','','check')
    const label=node(row,'label')
    const check=node(label,'input')
    check.type='checkbox';check.checked=!!goals[key];check.dataset.goal=key
    label.append(' '+title)
    const field=fields[key]
    let input
    if(field){
      input=countInput(row,field[0],values[key],key==='zones'?2:1,field[1],v=>{values[key]=v;goals[key]=v})
      input.parentElement.hidden=!check.checked
    }
    check.onchange=()=>{
      if(check.checked)goals[key]=values[key]||1
      else delete goals[key]
      if(input)input.parentElement.hidden=!check.checked
    }
  }
  let win=p.goalAction
  menu(el,'Po splnění',[['next','Další úroveň'],['win','Vyhrát hned']],win,v=>win=v)
  const notice=node(el,'p','','notice')
  button(el,'Použít podmínky',()=>{
    try{validGoals(p,goals)}catch{
      notice.textContent='Přidej úkol k limitu nebo ke hře bez ztráty života. Limit musí být delší než čas přežití.'
      return
    }
    remember();p.goals=goals;p.goalAction=win
    el.close();render()
  }).className='gold'
}
function foeSheet(selected=slots.E,local=!!p.foeLevels?.[n]?.[selected]){
  const el=popup('sheet','Druhy nepřátel')
  const ids=new Set([slots.E,...Object.keys(p.foes),...Object.keys(p.foeLevels?.[n]||{})])
  for(const m of p.maps)for(const t of m)if(art.role(t,p)==='E')ids.add(t)
  const grid=node(el,'div','','gallery')
  for(const t of ids){
    const b=button(grid,art.label(t,p),()=>foeSheet(t),t===selected)
    preview(b,t,p)
  }
  menu(el,'Kde platí nastavení?',[[false,'Celá hra'],[true,'Jen úroveň '+(n+1)]],local,v=>foeSheet(selected,v)).id='foeScope'
  node(el,'p',local?'Tato úroveň má vlastní nastavení.':'Nastavení platí pro tento druh ve všech úrovních bez vlastní výjimky.')
  const f={...((local?p.foeLevels?.[n]?.[selected]:null)||p.foes[selected]||foe(p))}
  const pair=node(el,'div','','pairs')
  menu(pair,'Pohyb',Object.entries(movements),f.move,v=>f.move=v)
  menu(pair,'Rychlost',[[30,'Pomalý'],[60,'Střední'],[90,'Rychlý'],[120,'Nejrychlejší']],f.speed,v=>f.speed=v)
  const hp=countInput(pair,'Životy',f.lives,1,99,v=>f.lives=v)
  menu(pair,'Boss?',[[false,'Ne'],[true,'Ano']],f.boss,v=>{
    f.boss=v
    if(v&&f.lives<6)hp.value=f.lives=6
  })
  countInput(pair,'Body za porážku',f.reward,0,999,v=>f.reward=v)
  countInput(pair,'Vlna',f.wave,1,9,v=>f.wave=v)
  menu(pair,'Střílí?',[[false,'Ne'],[true,'Ano']],f.fire,v=>{
    f.fire=v;power.parentNode.hidden=rate.parentNode.hidden=!v
  })
  const power=countInput(pair,'Síla střely',f.power,1,3,v=>f.power=v)
  const rate=menu(pair,'Četnost střelby',[[0,'Jako ve hře'],[2000,'Pomalá (2 s)'],[1000,'Střední (1 s)'],[500,'Rychlá'],[250,'Velmi rychlá']],f.interval||0,v=>{if(v)f.interval=v;else delete f.interval})
  power.parentNode.hidden=rate.parentNode.hidden=!f.fire
  node(el,'p','Další vlna přijde, až zmizí celá předchozí. Střelba nepřátel v Pokročilých je hlavní vypínač.')
  const note=node(el,'p','','notice')
  button(el,'Uložit druh',()=>{
    if(f.fire&&p.enemyShot.control==='off'&&!confirm('Zapnout i hlavní vypínač střelby nepřátel?')){
      note.textContent='Vyber „Nestřílí“ nebo zapni společnou střelbu.'
      return
    }
    remember();if(local){p.foeLevels??=[];while(p.foeLevels.length<=n)p.foeLevels.push(null);(p.foeLevels[n]??={})[selected]=f}else p.foes[selected]=f
    if(f.fire)p.enemyShot.control='auto'
    el.close();render()
  }).className='gold'
  if(local?p.foeLevels?.[n]?.[selected]:p.foes[selected])button(el,'Vrátit společné nastavení',()=>{remember();delete (local?p.foeLevels[n]:p.foes)[selected];el.close();render()})
}
function modeMissions(g){
  const list=[
    ['Kolize','Když se dva dílky potkají, je to kolize. Co udělá dotyk s nepřítelem? Zkus změnit pravidlo.'],
    ['Dva soupeři','Zvol v Knihovně dva různé nepřátele. V nabídce Druhy nepřátel nech jednoho stát a druhého hlídat řadu.'],
    ['Body za odvahu','Nastav těžšímu nepříteli vyšší bodovou odměnu. Připočítá se při porážce.'],
    ['Životy bosse','Životy říkají, kolik poškození nepřítel vydrží. Označ ho jako bosse a sleduj žlutý proužek.'],
    ['Podmínky výhry','Podmínka je to, co musí platit. Zaškrtni poklady i cíl. Stačí teď samotný cíl?'],
    ['Závod s časem','V Podmínkách výhry vyber cíl a časový limit. Kolik sekund potřebuješ?'],
    ['Vlastní pravidlo','Událost spustí akci. Vymysli, co se stane po porážce posledního nepřítele. Dá se tvá hra dohrát?']
  ]
  if(areas(g)>1)list.unshift(['Kamera','Kamera ukazuje jen kousek světa. Přesuň se přes přehled na konec a postav tam překvapení.'])
  else list.unshift(['Dlouhý svět','V nabídce Úseky a velikost zvětši svět. Zkopíruj kousek mapy a zopakuj ho.'])
  if(flying(g))list.unshift(['Můj létající stroj','Nakresli hrdinu. Zkus dát křídla něčemu, co normálně nelétá.'],
    ['Posun světa',canScroll(g)?'V Pohybu nastav Automaticky. Kamera teď jede sama. Jak se vyhneš zdi?':'Zvětši mapu, ať můžeš v Pohybu zapnout automatický posun.'])
  if(g.mode==='top')list.unshift(['Bludiště','Postav zdi a nech mezi nimi cestu. Najde kamarád východ?'])
  if(g.playerShot.control!=='off')list.unshift(['Vlastní střela','Vyber Změnit střelu a nakresli třeba hvězdu.'],
    ['Jak často?','Frekvence říká, kolikrát za sekundu vystřelíš. Porovnej dvě rychlosti opakování.'])
  if(g.playerShot.control!=='off'||g.enemyShot.control!=='off')list.push(['Bez střelby','Vypni obě střelby a vymysli cestu, kde vyhraje nejšikovnější závodník.'])
  return list
}
