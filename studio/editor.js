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
  // I při čekání na zámek musí nová změna přepnout stav z Uloženo na Ukládám.
  if(!warning&&JSON.stringify(data)!==baseline){
    $('status').textContent='Ukládám…'
    window.addEventListener('beforeunload',confirmLeave)
  }
  if(pending)return
  // V podporovaných prohlížečích zamkni čtení i zápis pro současné změny ve dvou kartách.
  if(!warning&&navigator.locks){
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
  // Na velkých mapách drž počet snímků podle jejich skutečné velikosti.
  const budget=600000
  let cells=0
  for(let i=historyList.length-1;i>=0;i--){
    const game=historyList[i][0]
    cells+=game.width*game.height*game.maps.length
    if(cells>budget||historyList.length-i>60){historyList.splice(0,i+1);break}
  }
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
function shotPicker(key){
  const el=popup('sheet','Jak vypadá střela?')
  const select=t=>{remember();p[key].image=t;el.close();render()}
  button(el,'✎ Nakreslit střelu',()=>painter('D',-1,t=>{
    p[key].image=t;el.close();render()
  })).className='gold'
  artworkPicker(el,p,'shot',art.look(p[key].image),t=>{select(t);recent(p,t);save()})
}
function shooting(panel,key){
  const enemy=key==='enemyShot',config=p[key]
  const entries=[['off','Vypnuto'],['auto','Automaticky']]
  if(!enemy)entries.push(['manual','Tlačítkem nebo X'])
  menu(panel,enemy?'Střelba nepřátel':'Moje střelba',entries,config.control,v=>{
    remember();config.control=v;render()
  }).id=key
  if(config.control==='off')return
  const look=button(panel,'Změnit střelu',()=>shotPicker(key))
  look.className='shotLook';preview(look,config.image,p)
  const more=node(panel,'details')
  node(more,'summary','Nastavení střely')
  const change=(title,prop,options)=>menu(more,title,options,config[prop],v=>{
    remember();config[prop]=v;save()
  })
  change('Směr','direction',[enemy?['aim','Na mě']:['move','Kam se hýbu'],
    ['up','↑ Nahoru'],['right','→ Doprava'],['down','↓ Dolů'],['left','← Doleva']])
  change('Rychlost','speed',[[120,'Pomalá'],[240,'Střední'],[360,'Rychlá']])
  change('Jak často?','interval',[[250,'4× za sekundu'],[500,'2× za sekundu'],[1000,'Každou sekundu'],[2000,'Každé 2 sekundy']])
  change('Kolik životů ubere?','power',[[1,'1'],[2,'2'],[3,'3']])
  if(!enemy&&config.control==='manual')node(panel,'p','Drž směr a druhým prstem Střelbu. Na klávesnici drž X.')
}
function rulesPanel(panel){
  function row(k,event,allowed,enemy=false){
    const box=node(panel,'div','','rule')
    const label=node(box,'label')
    node(label,'span','KDYŽ ')
    label.append(event)
    node(label,'br')
    node(label,'span','POTOM')
    const select=node(label,'select')
    select.id='rule-'+k
    for(const action of allowed){
      if(action==='jump'&&p.mode!=='platform')continue
      select.add(new Option(actions[action],action,false,p.rules[k]===action))
    }
    const extra=enemy?node(box,'div'):null
    function update(){
      extra.replaceChildren()
      if(['touch','none'].includes(p.rules[k]))return
      function add(){
        extra.replaceChildren()
        menu(extra,'A ještě',bonuses.filter(a=>a!==p.rules[k]).map(a=>[a,actions[a]]),p.bonus[k],v=>{
          remember();p.bonus[k]=v;save()
          if(v==='none')update()
        }).id='bonus-'+k
      }
      if(p.bonus[k]==='none')button(extra,'＋ Další akce',add)
      else add()
    }
    select.onchange=()=>{
      remember();p.rules[k]=select.value
      if(enemy){
        if(['touch','none',p.bonus[k]].includes(select.value))p.bonus[k]='none'
        update()
      }
      save()
    }
    if(enemy)update()
  }
  row('E',enemyEvents.E,enemyChoices.E,true)
  button(panel,'👾 Druhy nepřátel',()=>foeSheet()).className='shortcut'
  button(panel,'🏁 Podmínky výhry',goalSheet).className='shortcut'
  if(Object.keys(p.goals).length)node(panel,'p','Společná výhra má přednost. '+describeGoals(p))
  node(panel,'p','Zkus „Odstraň nepřítele“ a přidej „Přičti body“.')
  button(panel,'✦ Střelba a životy',()=>openTab(5)).className='shortcut'
  for(const [k,event] of Object.entries(enemyEvents)){
    if(k==='E'||(k==='stomp'&&p.mode!=='platform')||
      (k==='hit'&&p.playerShot.control==='off')||(k==='struck'&&p.enemyShot.control==='off'))continue
    row(k,event,enemyChoices[k],true)
  }
  node(panel,'p','Když nepříteli dojdou životy, zmizí. „Odstraň“ ho smaže rovnou.')
  node(panel,'h3','Poklady, cíl a čas')
  button(panel,'🔢 Počítadlo odměn',counterSheet).className='shortcut'
  for(const [k,event] of Object.entries(events)){
    if(k==='E')continue
    row(k,k==='complete'&&p.requiredTreasure?'seberu všechny předměty: '+art.label(p.requiredTreasure,p):event,choices[k])
    if(k==='C'){adjust(panel,'reward','Kolik bodů?',[[1,'1 bod'],[5,'5 bodů'],[10,'10 bodů']]);button(panel,'🎁 Odměny za jednotlivé poklady',treasureSheet).className='shortcut'}
    if(k==='F'){
      const types=[...new Set(p.maps.flat().filter(t=>art.role(t,p)==='C'))]
      if(p.requiredTreasure&&!types.includes(p.requiredTreasure))types.push(p.requiredTreasure)
      menu(panel,'Co potřebuji k otevření cíle?', [['none','Nic'],['all','Všechny poklady'],...types.map(t=>[t,'Všechny: '+art.label(t,p)])],p.all?(p.requiredTreasure||'all'):'none',v=>{
        remember();p.all=v!=='none';if(v==='all'||v==='none')delete p.requiredTreasure;else p.requiredTreasure=v;render()
      }).id='requiredTreasure'
      if(p.requiredTreasure)node(panel,'p','Ostatní poklady jsou nepovinné. Pravidlo „mám všechny“ sleduje jen tento druh.')
    }
    if(k==='score')numberField(panel,'threshold','Bodů v úrovni',1,999)
    if(k==='time')numberField(panel,'timer','Sekund (0 vypne čas)',0,300)
  }
  node(panel,'p','„Otevři cíl“ ho zamkne, dokud nesplníš podmínku.')
}
function openTab(i){
  tab=i;if(i)brush=null;render()
  $('sidebar').scrollTop=0
  if(i&&$('panel').getBoundingClientRect().top>innerHeight-180)$('panel').scrollIntoView({block:'start'})
}
function numberField(panel,k,title,min,max){
  const input=node(node(panel,'label',title),'input')
  input.type='number';input.min=min;input.max=max;input.value=p[k]
  input.onchange=()=>{
    if(!between(input.valueAsNumber,min,max)){input.value=p[k];return}
    remember();p[k]=input.valueAsNumber;save()
  }
}
function economyNumber(parent,title,value,min,max,change){
  const input=node(node(parent,'label',title),'input')
  Object.assign(input,{type:'number',min,max,value})
  input.onchange=()=>{
    if(!between(input.valueAsNumber,min,max)){input.value=value;return}
    remember();value=input.valueAsNumber;change(value);save()
  }
  return input
}
function counterSheet(){
  const el=popup('sheet','Počítadlo odměn')
  node(el,'p','Vyber, které předměty chceš při hraní počítat. Hráč vždy uvidí, kolik mu jich zbývá z celkového počtu v aktuální úrovni.')
  const chosen=new Set(p.rewardCounters||[])
  const types=new Set([...chosen].filter(t=>t!=='all'))
  const here=new Map()
  p.maps.forEach((m,i)=>{
    for(const t of m)if(art.role(t,p)==='C'){
      types.add(t)
      if(i===n)here.set(t,(here.get(t)||0)+1)
    }
  })
  let total=0;for(const count of here.values())total+=count
  const demo=node(el,'p','Ukázka: Klíč · zbývá 3 z 5','counter-example')
  const notice=node(el,'p','','notice');notice.setAttribute('role','status')
  const options=[['all','Všechny poklady',total],...[...types].map(t=>[t,art.label(t,p),here.get(t)||0])]
  for(const [id,title,count] of options){
    const row=node(el,'div','','check')
    const label=node(row,'label')
    const input=node(label,'input');input.type='checkbox';input.checked=chosen.has(id);input.dataset.rewardCounter=id
    label.append(' '+title+' · v této úrovni '+count)
    input.onchange=()=>{
      if(input.checked&&chosen.size>=4){input.checked=false;notice.textContent='Vyber nejvýše čtyři počítadla, aby byla dobře vidět.';return}
      if(input.checked)chosen.add(id)
      else chosen.delete(id)
      notice.textContent=''
    }
  }
  if(!types.size)node(el,'p','Až na mapu přidáš konkrétní poklad, můžeš jej vybrat samostatně.')
  node(el,'p','Počítadlo nemění podmínky výhry. Ty nastavíš v Pravidlech.')
  button(el,'✓ Použít počítadla',()=>{
    remember();p.rewardCounters=[...chosen];el.close();render()
  }).className='gold'
}
function treasureSheet(){
  const el=popup('sheet','Odměny za poklady')
  node(el,'p','Každý druh pokladu může mít vlastní odměnu. Body, mince a životy lze kombinovat.')
  let selected=art.treasures[0]
  const entries=[...new Set([...art.treasures,...p.maps.flat().filter(t=>art.role(t,p)==='C'),
    ...Object.keys(p.treasures),...art.catalog.C.map((_,i)=>art.code('C',i)),...p.art.map((_,i)=>'U'+i).filter(t=>art.role(t,p)==='C')])]
  const form=node(el,'div')
  menu(el,'Vyber poklad',entries.map(t=>[t,art.label(t,p)]),selected,t=>{selected=t;drawReward()})
  const controls=node(el,'div')
  function drawReward(){
    controls.replaceChildren();form.replaceChildren()
    const previewBox=node(form,'div','', 'portrait');preview(previewBox,selected,p)
    node(previewBox,'strong',art.label(selected,p))
    const custom=p.treasures[selected]
    menu(controls,'Odměna',[['default','Podle společného pravidla'],['custom','Vlastní odměna']],custom?'custom':'default',value=>{
      remember()
      if(value==='default')delete p.treasures[selected]
      else if(Object.keys(p.treasures).length<256)p.treasures[selected]={points:p.reward,coins:1,lives:0}
      save();drawReward()
    })
    if(custom){
      for(const [k,title,max] of rewardFields)economyNumber(controls,title,custom[k],0,max,v=>custom[k]=v)
      node(controls,'p','Vlastní odměna nahradí společné přičtení bodů nebo života. Ostatní pravidla fungují dál.')
    }
  }
  drawReward()
}
let previewAudio=null
function stopPreview(){if(previewAudio){previewAudio.pause();previewAudio=null}}
function economyPanel(panel){
  node(panel,'h3','Hudba a zvuky')
  const config=p.audio
  menu(panel,'Hudba na pozadí',musicChoices,config.track,v=>{stopPreview();remember();config.track=v;render()})
  menu(panel,'Hudba pro úroveň '+(n+1),[['','Podle celé hry'],...musicChoices],config.levels[n]??'',v=>{
    remember();while(config.levels.length<=n)config.levels.push(null);config.levels[n]=v||null;render()
  })
  const track=config.levels[n]??config.track
  node(panel,'p','Poslech vybrané úrovně: '+musicChoices.find(([id])=>id===track)[1])
  button(panel,'▶ Poslechnout / zastavit',()=>{
    if(previewAudio){stopPreview();return}
    if(track==='off'||!config.musicVolume)return
    previewAudio=new Audio(AUDIO_ASSETS[track]);previewAudio.volume=config.musicVolume/100
    previewAudio.onended=()=>{previewAudio=null}
    previewAudio.play().catch(()=>stopPreview())
  }).disabled=track==='off'
  let effect='jump'
  menu(panel,'Zkus zvuk',[
    ['jump','Skok'],['collect','Poklad'],['life','Život'],['hurt','Zranění'],
    ['buy','Nákup'],['open','Otevření'],['win','Výhra'],['lose','Konec hry'],
    ['shoot','Laser'],['hit','Zásah'],['level','Další úroveň'],['equip','Převlek']
  ],effect,v=>{effect=v;stopPreview()})
  button(panel,'🔊 Přehrát zvuk',()=>{
    stopPreview();if(!config.effectsVolume)return
    const a=previewAudio=new Audio(AUDIO_ASSETS[effect]);a.volume=config.effectsVolume/100
    a.onended=()=>{if(previewAudio===a)previewAudio=null}
    a.play().catch(()=>stopPreview())
  })
  for(const [k,title] of [['musicVolume','Hlasitost hudby'],['effectsVolume','Hlasitost zvuků']]){
    const label=node(panel,'label',title+' (0–100) ')
    const value=node(label,'b',config[k]),input=node(label,'input')
    Object.assign(input,{type:'range',min:0,max:100,step:5,value:config[k]})
    input.oninput=()=>value.textContent=input.value
    input.onchange=()=>{remember();config[k]=+input.value;if(k==='musicVolume'&&previewAudio)previewAudio.volume=config[k]/100;save()}
  }
  button(panel,'🔔 Vyzkoušet zvuk pokladu',()=>{const a=new Audio(AUDIO_ASSETS.collect);a.volume=config.effectsVolume/100;a.play().catch(()=>{})})
  node(panel,'h3','Poklady a životy')
  button(panel,'🎁 Odměny za poklady',treasureSheet)
  button(panel,'🔢 Počítadlo odměn',counterSheet)
  economyNumber(panel,'Počáteční životy',p.lives,1,99,v=>{p.lives=v;p.maxLives=Math.max(p.maxLives,v);render()})
  economyNumber(panel,'Nejvyšší počet životů',p.maxLives,1,99,v=>{p.maxLives=v;p.lives=Math.min(p.lives,v);render()})
  node(panel,'h3','Obchůdek')
  menu(panel,'Obchůdek ve hře',[[false,'Vypnuto'],[true,'Zapnuto']],p.shop.enabled,v=>{remember();if(v&&!p.shop.enabled&&isLegacyShop(p.shop.items))p.shop.items=defaultShop().items;p.shop.enabled=v;render()})
  if(!p.shop.enabled)return
  node(panel,'p','Hráč platí jen mincemi ze hry. Štít si koupí do zásoby a zapne ho tlačítkem 🛡 při hraní.')
  const names=[['life','Životy navíc'],['shield','Štít do zásoby'],['speed','Rychlost +50'],['jump','Skok +1'],['skin','Jiný hrdina'],['tint','Jiná barva'],['accessory','Doplněk na hrdinu'],['weapon','Zbraň']]
  const heroes=[...new Set([...art.shopHeroes,...art.catalog.A.map((_,i)=>art.code('A',i)),
    ...p.art.map((_,i)=>'U'+i).filter(t=>art.role(t,p)==='A')])]
  const effectKey=o=>o.kind==='skin'?'skin:'+o.image:o.kind==='tint'?'tint:'+o.tint:o.kind==='life'?'life:'+(o.amount??1):o.kind==='shield'?'shield:'+(o.seconds??5):o.kind==='weapon'?'weapon:'+o.weapon:o.kind==='accessory'?'accessory:'+o.accessory:o.kind
  const newItem=kind=>{
    if(kind==='weapon'||kind==='accessory'){
      const options=kind==='weapon'?art.weapons:art.accessories
      const id=Object.keys(options).find(id=>!p.shop.items.some(o=>o.kind===kind&&o[kind]===id))||Object.keys(options)[0]
      return {kind,[kind]:id,price:options[id].price,name:options[id].name}
    }
    if(kind==='skin'){
      const image=heroes.find(t=>!p.shop.items.some(o=>o.kind==='skin'&&o.image===t))||heroes[0]
      return {kind,image,price:15,name:art.label(image,p)}
    }
    if(kind==='tint')return {kind,tint:[12,10,8,6,14,2].find(i=>!p.shop.items.some(o=>o.kind==='tint'&&o.tint===i))||12,price:7,name:'Nová barva'}
    return {kind,price:{life:5,shield:8,speed:12,jump:15}[kind],name:'',...(kind==='life'?{amount:1}:kind==='shield'?{seconds:5}:{})}
  }
  const quick=node(panel,'div','','pairs')
  button(quick,'✨ Nový pestrý vzor',()=>{
    if(!confirm('Nahradit nabídku novým vzorem? Vlastní ceny a položky se změní. Zpět je obnoví.'))return
    remember();p.shop.items=defaultShop().items;render()
  }).id='shopPreset'
  button(quick,'➕ Doplnit novinky',()=>{
    const seen=new Set(p.shop.items.map(effectKey))
    const extras=defaultShop().items.filter(o=>!seen.has(effectKey(o))).slice(0,SHOP_LIMIT-p.shop.items.length)
    if(!extras.length){alert('Není místo pro další novinky nebo už je nabídka obsahuje.');return}
    remember();p.shop.items.push(...extras);render()
  }).id='shopExtend'
  const cosmetics=p.shop.items.filter(o=>['skin','tint'].includes(o.kind))
  if(new Set(cosmetics.map(effectKey)).size<cosmetics.length){
    button(panel,'Sjednotit stejné převleky',()=>{
      if(!confirm('Nechat u každého stejného převleku či barvy jen nejlevnější nabídku?'))return
      remember()
      p.shop.items=p.shop.items.filter((o,i,items)=>!['skin','tint'].includes(o.kind)||!items.some((k,j)=>effectKey(k)===effectKey(o)&&(k.price<o.price||k.price===o.price&&j<i)))
      render()
    })
  }
  node(panel,'p',p.shop.items.length+' / '+SHOP_LIMIT+' nabídek · Ceny a účinky můžeš upravit.')
  p.shop.items.forEach((item,i)=>{
    const box=node(panel,'details')
    const text=()=> (item.name||names.find(([id])=>id===item.kind)[1])+' · '+item.price+' 🪙'
    const summary=node(box,'summary',text())
    const label=node(box,'label','Vtipný název ')
    const input=node(label,'input');input.maxLength=40;input.value=item.name||'';input.onchange=()=>{remember();item.name=input.value;summary.textContent=text();save()}
    menu(box,'Druh odměny',names,item.kind,v=>{
      remember();p.shop.items[i]={...newItem(v),price:item.price};render()
    })
    economyNumber(box,'Cena v mincích',item.price,1,9999,v=>{item.price=v;summary.textContent=text()})
    if(item.kind==='life')economyNumber(box,'Kolik životů',item.amount??1,1,5,v=>{item.amount=v})
    if(item.kind==='shield')economyNumber(box,'Délka štítu v sekundách',item.seconds??5,5,15,v=>{item.seconds=v})
    if(item.kind==='skin'){
      const pic=node(box,'div');preview(pic,item.image,p)
      menu(box,'Vzhled',heroes.map(t=>[t,art.label(t,p)]),item.image,v=>{remember();item.image=v;item.name=art.label(v,p);input.value=item.name;summary.textContent=text();pic.replaceChildren();preview(pic,v,p);save()})
    }
    if(item.kind==='weapon'||item.kind==='accessory'){
      const options=item.kind==='weapon'?art.weapons:art.accessories
      menu(box,'Typ',Object.entries(options).map(([id,o])=>[id,o.name]),item[item.kind],v=>{remember();item[item.kind]=v;item.name=options[v].name;input.value=item.name;summary.textContent=text();save()})
    }
    if(item.kind==='tint')swatches(box,item.tint,v=>{remember();item.tint=v;save()})
    button(box,'Odstranit nabídku',()=>{remember();p.shop.items.splice(i,1);render()})
  })
  let kind='skin'
  menu(panel,'Přidat druh nabídky',names,kind,v=>kind=v)
  button(panel,'＋ Přidat nabídku',()=>{remember();p.shop.items.push(newItem(kind));render()}).disabled=p.shop.items.length>=SHOP_LIMIT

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
function backgroundTools(panel){
  const blank='.'.repeat(448)
  const bg=p.backdrop||{mode:'world',color:'#354e70',pixels:blank,strength:1}
  function apply(change){set('backdrop',{...bg,...change})}
  menu(panel,'Pozadí hry',[['world','Krajina'],['color','Jedna barva'],['paint','Moje kresba']],bg.mode,mode=>apply({mode}))
  if(bg.mode!=='world'){
    const color=node(node(panel,'label','Barva pozadí'),'input')
    color.type='color';color.style.height='48px';color.value=bg.color
    color.onchange=()=>apply({color:color.value})
  }
  if(bg.mode!=='color')menu(panel,'Výraznost pozadí',[[0,'Velmi jemné'],[1,'Jemné'],[2,'Plné barvy']],bg.strength,strength=>apply({strength}))
  button(panel,'🎨 Nakreslit pozadí',()=>{
    const el=popup('sheet','Nakresli pozadí')
    const bar=el.querySelector('nav')
    let pixels=bg.pixels,ink='5',active=null,previous=null
    const history=[]
    button(bar,'✓ Použít',()=>{el.close();apply({mode:'paint',pixels})}).className='gold'
    const board=node(el,'canvas')
    board.width=448;board.height=256;board.setAttribute('aria-label','Kreslení pozadí')
    board.style.cssText='display:block;width:min(100%,85dvh);height:auto;margin:8px auto;touch-action:none;cursor:crosshair;outline:1px solid #939aba'
    const ctx=board.getContext('2d')
    const tools=node(el,'nav')
    const undo=button(tools,'↶ Zpět',()=>{if(history.length){pixels=history.pop();drawBoard()}})
    function rememberStroke(){if(history.length===60)history.shift();history.push(pixels)}
    button(tools,'Vyčistit',()=>{rememberStroke();pixels=blank;drawBoard()})
    const palette=node(el,'nav')
    palette.style.justifyContent='center'
    function brush(text,code,color){
      const b=button(palette,text,()=>{ink=code;mark()})
      b.dataset.ink=code
      if(color)b.style.cssText='min-width:44px;background:'+color
      b.setAttribute('aria-label',text||'Barva '+(parseInt(code,16)+1))
    }
    brush('Guma','.')
    art.paints.forEach((v,i)=>brush('',i.toString(16),v))
    function mark(){
      for(const b of palette.children){
        b.style.outline=b.dataset.ink===ink?'3px solid #ffd66c':''
        b.setAttribute('aria-pressed',String(b.dataset.ink===ink))
      }
    }
    function drawBoard(){
      art.paint(ctx).landscape(p.world,{...bg,mode:'paint',pixels,strength:2})
      ctx.fillStyle='#ffffff22'
      for(let x=0;x<448;x+=16)ctx.fillRect(x,0,1,256)
      for(let y=0;y<256;y+=16)ctx.fillRect(0,y,448,1)
      undo.disabled=!history.length
    }
    function stroke(e){
      if(active!==e.pointerId)return
      const r=board.getBoundingClientRect()
      const x=Math.floor((e.clientX-r.left)*28/r.width),y=Math.floor((e.clientY-r.top)*16/r.height)
      if(x<0||x>=28||y<0||y>=16){previous=null;return}
      const [a,b]=previous||[x,y],steps=Math.max(1,Math.abs(a-x),Math.abs(b-y))
      const next=pixels.split('')
      for(let i=1;i<=steps;i++)next[Math.round(b+(y-b)*i/steps)*28+Math.round(a+(x-a)*i/steps)]=ink
      previous=[x,y];pixels=next.join('');drawBoard()
    }
    board.onpointerdown=e=>{
      if(active!==null)return
      board.setPointerCapture(e.pointerId);active=e.pointerId;previous=null;rememberStroke();stroke(e)
    }
    board.onpointermove=stroke
    board.onlostpointercapture=board.onpointercancel=board.onpointerup=e=>{if(active===e.pointerId)active=null}
    mark();drawBoard()
  })
}

function render(){
  stopPreview();pointer=null
  canvas.style.touchAction=tab?'pan-y':'none'
  save()
  $('name').value=p.name
  $('level').replaceChildren(...p.maps.map((_,i)=>new Option('Úroveň '+(i+1),i,false,n===i)))
  $('add').disabled=false
  $('tabs').replaceChildren()
  const panel=$('panel')
  panel.replaceChildren()
  const names=['🔨 Stavění','🌍 Svět a hrdina','⚙ Pohyb','⚡ Pravidla','🚀 Mise','✦ Pokročilé','🎵 Zvuk a odměny']
  names.forEach((label,i)=>button($('tabs'),label,()=>openTab(i),tab===i))
  node(panel,'h3',['Co přidáš?','Vyber si','Jak se hýbu?','Nepřátelé','Zkus pokus','Střelba a životy','Zvuk, poklady a obchod'][tab])
  if(tab===0){
    mapTools(panel)
    button(panel,'▦ Knihovna',()=>library(tool==='.'?'C':art.role(tool,p))).className='wide active'
    button(panel,'✎ Nakreslit',()=>painter(tool==='.'?'D':art.role(tool,p))).className='wide'
    const grid=node(panel,'div','','tiles')
    for(const [r,label] of Object.entries(tiles)){
      const t=slots[r]
      const b=button(grid,label,()=>{tool=t;pan=false;brush=null;if(t!=='.')recent(p,t);render()},!pan&&!brush&&t===tool)
      preview(b,t,p)
      if(t!=='.')b.title=art.label(t,p)
    }
    button(panel,'⚡ Pravidla nepřátel',()=>openTab(3)).className='shortcut'
    if(!pan&&!brush)node(panel,'p',tool==='.'?'Klepni na dílek, který chceš smazat.':'Vybráno – '+art.label(tool,p)+'. Další obrázky najdeš v knihovně.')
    const hint=node(panel,'p','','hint')
    hint.id='hint'
    updateHint()
  }else if(tab===1){
    const world=button(panel,art.worlds[p.world],()=>{
      const el=popup('sheet','Vyber svět')
      const choose=i=>{
        el.close();remember();p.world=i
        if(p.backdrop)p.backdrop={...p.backdrop,mode:'world'}
        render()
      }
      node(el,'h3','Jemné světy')
      gallery(el,'world',p,p.world,choose,art.worlds.slice(art.firstQuiet).map((_,i)=>art.firstQuiet+i))
      node(el,'h3','Další světy')
      gallery(el,'world',p,p.world,choose,art.worlds.slice(0,art.firstQuiet).map((_,i)=>i))
    })
    world.className='portrait';preview(world,p.world,p)
    backgroundTools(panel)
    const hero=button(panel,p.heroName||art.label(p.hero,p),()=>library('A'))
    hero.className='portrait';preview(hero,p.hero,p)
    field(panel,'Jméno hrdiny',p.heroName,v=>{remember();p.heroName=v;hero.lastChild.textContent=v||art.label(p.hero,p);save()})
    const heroArt=art.look(p.hero)
    if(heroArt[0]==='A'){
      swatches(panel,p.tint,i=>set('tint',i))
      button(panel,'Původní barva',()=>set('tint',0))
    }else if(heroArt[0]==='U')button(panel,'✎ Překreslit',()=>painter(art.role(heroArt,p),Number(heroArt.slice(1)),render))
    button(panel,'✎ Nakreslit hrdinu',()=>painter('A'))
  }else if(tab===2){
    node(panel,'p',modes[p.mode]+' · '+p.width+' × '+p.height)
    if(canScroll(p))adjust(panel,'auto','Posun světa',scrollChoices)
    for(const [k,[title,min,max,step]] of Object.entries(ranges)){
      if(p.mode!=='platform'&&['jump','gravity'].includes(k))continue
      const l=node(panel,'label',title+' ')
      const value=node(l,'b',p[k])
      const input=node(l,'input')
      Object.assign(input,{type:'range',min,max,step,value:p[k]})
      input.oninput=()=>value.textContent=input.value
      input.onchange=()=>{remember();p[k]=+input.value;if(k==='lives')p.maxLives=Math.max(p.maxLives,p.lives);save()}
    }
    if(p.mode==='platform'){
      panel.append('Šipkou nahoru skočíš, šipkou dolů rychleji přistaneš. Silnější gravitace tě také rychleji stáhne dolů.')
      menu(panel,'Gravitace jen tady',[[null,'Jako ve hře'],...[400,700,900,1200,1600].map(v=>[v,String(v)])],p.gravities[n]??null,v=>{
        remember()
        while(p.gravities.length<=n)p.gravities.push(null)
        p.gravities[n]=v;save()
      })
    }else node(panel,'p','Použij čtyři šipky. Plošiny jsou zdi.')
  }else if(tab===3)rulesPanel(panel)
  else if(tab===4){
    for(const [title,text] of [...modeMissions(p),...missions]){
      if(p.mode!=='platform'&&['Gravitace','Oprava chyby'].includes(title))continue
      const d=node(panel,'details')
      node(d,'summary',title);node(d,'p',text)
    }
  }else if(tab===5){
    shooting(panel,'playerShot')
    shooting(panel,'enemyShot')
    numberField(panel,'enemyLives','Životy nepřítele',1,9)
    button(panel,'⚡ Pravidla nepřátel',()=>openTab(3)).className='shortcut'
    button(panel,'👾 Druhy nepřátel',()=>foeSheet()).className='shortcut'
    button(panel,'🏁 Podmínky výhry',goalSheet).className='shortcut'
    node(panel,'h3','Další možnosti')
    adjust(panel,'patrol','Pohyb nepřátel',[[0,'Stojí'],[30,'Pomalu'],[60,'Středně'],[90,'Rychle']])
    node(panel,'p','Nech vedle nepřítele prázdné místo, aby se mohl pohybovat.')
    adjust(panel,'showScore','Ukázat skóre?',[[true,'Ano'],[false,'Ne']])
    adjust(panel,'useLives','Počítat životy?',[[true,'Ano'],[false,'Ne']])
    numberField(panel,'timer','Sekund v úrovni (0 vypne čas)',0,300)
  }else economyPanel(panel)
  guide();draw()
}
function guide(){
  const el=$('guide')
  el.hidden=!data.tour||tab!==0||pan||!!brush
  el.textContent=['','1/3 Vyber dílek a klepni na mapu.','2/3 Máš start? Stiskni „Vyzkoušet hru“.','3/3 Hurá! Zkus změnit svět nebo si vyber misi.'][data.tour]
  button(el,data.tour===3?'Hotovo':'Přeskočit',()=>{data.tour=0;render()})
}
function updateHint(){
  if(!$('hint'))return
  const roles=p.maps[n].map(t=>art.role(t,p))
  let text=''
  if(brush&&!pan)text='Kopírování: žlutý rámeček je zdroj, zelený označuje poslední vložení.'
  else if(pan)text='V Posunu nic nekreslíš. Až budeš na místě, klepni na Stavět.'
  else if(!roles.includes('S'))text=p.mode==='platform'?'Postav plošinu a nad ni dej start.':'Dej na mapu start.'
  else if(Object.keys(p.goals).length)text=goalWarning(p,p.maps[n])||describeGoals(p)
  else if(roles.includes('E')&&['win','next'].includes(p.rules.clear))text='Odstraň všechny nepřátele.'
  else if(p.rules.F!=='none'&&!roles.includes('F'))text='Přidej cíl nebo si vyber jinou výhru v Pravidlech.'
  else if(!roles.includes('C')&&(p.rules.complete!=='none'||p.rules.score!=='none'))text='Přidej poklady, ať máš co sbírat.'
  else if(p.timer&&['win','next'].includes(p.rules.time))text='Vydrž '+p.timer+' s.'
  else if(['win','next'].includes(p.rules.score))text='Získej v úrovni '+p.threshold+' b.'
  else if(p.all||['win','next'].includes(p.rules.complete))text=p.requiredTreasure?'Sesbírej všechny předměty: '+art.label(p.requiredTreasure,p)+'.'+(p.all?' Pak dojdi do cíle.':''):p.all?'Sesbírej vše a dojdi do cíle.':'Sesbírej všechny poklady.'
  $('hint').textContent=text
}
// Posun a kreslení jsou samostatné nástroje. Přehled nikdy nemění mapu.
let offsetX=0,offsetY=0,pan=false,origin=null
function home(){
  zoom=1;brush=null;copiedRect=pastedRect=null
  const view=editView()
  const start=p.maps[n].findIndex(t=>art.role(t,p)==='S')
  offsetX=start<0?0:Math.min(view.dx,Math.max(0,start%p.width-3))
  offsetY=start<0?(p.mode==='up'||p.mode==='platform'?view.dy:0):
    Math.min(view.dy,Math.max(0,Math.floor(start/p.width)-view.rows+2))
  cursor=-1;pan=false
}
function scrollMap(col,row){
  const {dx,dy}=editView()
  offsetX=Math.max(0,Math.min(dx,Math.round(col)))
  offsetY=Math.max(0,Math.min(dy,Math.round(row)))
  cursor=-1;draw()
}
function mapTools(panel){
  const {cols,rows,dx,dy}=editView()
  const box=node(panel,'div','','mapTools')
  if(!dx&&!dy){navTools(box);return}
  const mini=node(box,'canvas')
  mini.id='overview';mini.width=420;mini.height=128
  if(dy&&!dx)mini.className='tall'
  mini.setAttribute('aria-label','Přehled mapy. Klepni, kam se chceš podívat.')
  const jump=e=>{
    const rect=mini.getBoundingClientRect()
    scrollMap((e.clientX-rect.left)*p.width/rect.width-cols/2,
      (e.clientY-rect.top)*p.height/rect.height-rows/2)
  }
  mini.onpointerdown=e=>{mini.setPointerCapture(e.pointerId);jump(e)}
  mini.onpointermove=e=>{if(mini.hasPointerCapture(e.pointerId))jump(e)}
  button(box,'✋ Posun',()=>{pan=true;render()},pan).id='pan'
  button(box,'✎ Stavět',()=>{pan=false;brush=null;render()},!pan&&!brush).id='build'
  node(box,'output').id='position'
  navTools(box)
}
function overview(){
  const mini=$('overview')
  if(!mini)return
  const {cols,rows}=editView()
  const c=mini.getContext('2d'),sx=mini.width/p.width,sy=mini.height/p.height
  const colors={P:'#888ab6',C:'#ffe374',S:'#53ffac',F:'#ff95ec',H:'#ff6565',E:'#ff9954',D:'#6395ff'}
  c.clearRect(0,0,mini.width,mini.height)
  p.maps[n].forEach((t,i)=>{
    if(t==='.')return
    c.fillStyle=colors[art.role(t,p)]
    c.fillRect(i%p.width*sx,Math.floor(i/p.width)*sy,Math.max(1,sx),Math.max(1,sy))
  })
  c.fillStyle='#92ebdb33';c.strokeStyle='#92ebdb';c.lineWidth=4
  const width=Math.min(p.width,cols)*sx,height=Math.min(p.height,rows)*sy
  c.fillRect(offsetX*sx,offsetY*sy,width,height)
  c.lineWidth=2
  c.strokeRect(offsetX*sx+1,offsetY*sy+1,Math.max(1,width-2),Math.max(1,height-2))
  $('position').textContent=pan?'Táhni mapu prstem':'X '+offsetX+'–'+(Math.min(p.width,offsetX+cols)-1)+' · Y '+offsetY+'–'+(Math.min(p.height,offsetY+rows)-1)
}
function draw(){
  game.draw(p,p.maps[n],true,offsetX*32,offsetY*32,zoom)
  overview();drawBrush()
  if(!tab&&cursor>=0){
    const c=canvas.getContext('2d'),size=448/editView().cols
    c.strokeStyle='white';c.lineWidth=2
    c.strokeRect((cursor%p.width-offsetX)*size+1,(Math.floor(cursor/p.width)-offsetY)*size+1,size-2,size-2)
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
  const {cols,rows}=editView()
  if(pan){
    scrollMap(origin.col+(origin.x-e.clientX)*cols/r.width,origin.row+(origin.y-e.clientY)*rows/r.height)
    return
  }
  const x=offsetX+Math.floor((e.clientX-r.left)*cols/r.width)
  const y=offsetY+Math.floor((e.clientY-r.top)*rows/r.height)
  if(x>=p.width||y>=p.height||x<offsetX||x>=offsetX+cols||y<offsetY||y>=offsetY+rows){lastCell=null;return}
  if(brush){
    if(e.type==='pointerdown')placeBrush(x,y)
    return
  }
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
  origin={col:offsetX,row:offsetY,x:e.clientX,y:e.clientY}
  cursor=-1;recorded=false;lastCell=null;pointer=e.pointerId;canvas.setPointerCapture(pointer);touch(e)
}
canvas.onpointermove=e=>{if(pointer===e.pointerId&&(pan||!'SF'.includes(art.role(tool,p))))touch(e)}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(e.pointerId===pointer)pointer=null
}
canvas.onkeydown=e=>{
  if($('edit').hidden||tab)return
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
  if(e.key in delta||['Enter',' '].includes(e.key)){
    e.preventDefault()
    const {cols,rows}=editView()
    if(cursor<0)cursor=offsetY*p.width+offsetX
    if(e.key in delta){
      const [dx,dy]=delta[e.key]
      if(pan)return scrollMap(offsetX+dx,offsetY+dy)
      const col=Math.max(0,Math.min(p.width-1,cursor%p.width+dx))
      const row=Math.max(0,Math.min(p.height-1,Math.floor(cursor/p.width)+dy))
      cursor=row*p.width+col
      offsetX=Math.max(col-cols+1,Math.min(col,offsetX))
      offsetY=Math.max(row-rows+1,Math.min(row,offsetY))
    }else if(!pan&&brush)placeBrush(cursor%p.width,Math.floor(cursor/p.width))
    else if(!pan){recorded=false;if(paint(cursor))save()}
    draw()
  }
}
$('undo').onclick=()=>{
  const previous=n,w=p.width,h=p.height
  brush=clipboardMap=null
  ;[p,n]=historyList.pop()
  if(previous!==n||w!==p.width||h!==p.height)home()
  data.items[data.current]=p;slots=defaultSlots();tool='P';render()
}
$('name').onfocus=()=>{$('name').select()}
$('name').oninput=e=>{remember();p.name=e.target.value.trim()?e.target.value:'Moje hra';save()}
$('name').onchange=()=>{$('name').value=p.name}
$('level').onchange=e=>{n=+e.target.value;home();render()}

function manageLevels(){
  const el=popup('sheet','Úrovně hry')
  const status=node(el,'div','','level-status')
  node(status,'p','Úroveň '+(n+1)+' z '+p.maps.length)
  const remove=button(status,'🗑 Smazat úroveň '+(n+1),()=>{
    if(p.maps.length<2)return
    if(!confirm('Smazat úroveň '+(n+1)+'? Ostatní úrovně zůstanou. Hned po smazání můžeš použít Zpět.'))return
    remember();p.maps.splice(n,1)
    for(const values of [p.gravities,p.audio.levels,p.foeLevels].filter(Array.isArray))values.splice(n,1)
    n=Math.min(n,p.maps.length-1)
    el.close();home();render()
  })
  remove.id='deleteLevel';remove.className='danger'
  remove.disabled=p.maps.length===1
  if(remove.disabled)remove.title='Hra musí mít alespoň jednu úroveň.'
  const create=(map,source=null)=>{
    if(p.maps.length>=30)return
    remember()
    const oldCount=p.maps.length
    if(source!==null){
      for(const values of [p.gravities,p.audio.levels,p.foeLevels].filter(Array.isArray)){
        if(values[source]!=null){
          const value=structuredClone(values[source])
          while(values.length<oldCount)values.push(null)
          values.push(value)
        }
      }
    }
    n=p.maps.push(map)-1;el.close();home();render()
  }
  node(el,'h3','Přidat novou úroveň')
  if(p.maps.length<30){
    const group=node(el,'div','','pairs level-copy')
    let source=n
    menu(group,'Kopírovat z:',p.maps.map((_,i)=>[i,'Úroveň '+(i+1)]),source,v=>source=v).id='levelSource'
    button(group,'📋 Celá kopie',()=>create(p.maps[source].slice(),source)).id='duplicateLevel'
    button(group,'🧱 Jen stavba',()=>{
      const map=p.maps[source].map(t=>['P','D','S','F'].includes(art.role(t,p))?t:'.')
      create(map,source)
    }).id='structureLevel'
    node(el,'p','Celá kopie: vše z vybrané úrovně. Jen stavba: zdi, plošiny, dekorace, start a cíl bez pokladů a nepřátel.')
    const quick=node(el,'div','','pairs')
    for(const [style,label] of [['blank','Prázdná'],['path','Rovná cesta'],['stairs',p.mode==='platform'?'Schody':'Slalom']]){
      button(quick,label,()=>{
        let m
        try{m=example(p,style)}catch(e){alert(e.message);return}
        create(m)
      })
    }
    if(p.mode==='top')button(quick,'▣ Ohraničené bludiště',()=>{
      const m=Array(p.width*p.height).fill('.')
      const wall=art.role(slots.P,p)==='P'?slots.P:'P'
      for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++){
        if(x===0||y===0||x===p.width-1||y===p.height-1)m[y*p.width+x]=wall
      }
      m[p.width+1]='S';m[(p.height-2)*p.width+p.width-2]='F1'
      create(m)
    }).id='mazeBorder'
  }else node(el,'p','Hra už má 30 úrovní. Další můžeš přidat po odstranění jedné z nich.')

}
$('add').onclick=manageLevels
function checkStart(from){
  const error=playable(p,from)
  if(error)alert(error)
  return !error
}
function mode(play,source=p,sample=false){
  pointer=null
  document.body.classList.toggle('playing',play)
  for(const el of [document.querySelector('header'),$('edit'),$('panel'),$('levels')])el.hidden=play
  $('hud').hidden=$('pad').hidden=!play
  if(play){
    if(!sample&&data.tour)data.tour=3
    stopPreview();if(!sample)save();game.start(source,sample?0:n);window.scrollTo(0,0)
  }else{game.stop();if(sample){if(p)draw()}else render()}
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
  cursor=-1;n=tab=0;historyList=[];clipboardMap=brush=null
  $('coords').textContent='Klepni do mapy'
  if(!p){
    $('name').value=''
    $('undo').disabled=true
    return
  }
  home()
  if(hazard!=='.')slots[art.role(hazard,p)]=hazard
  slots[art.role(tool,p)]=tool
  render()
}

function showLibrary(){
  const empty=data.items.length===0
  document.body.classList.toggle('empty',empty)
  $('empty').hidden=$('portal').hidden=!empty
  for(const id of ['close','currentTitle','download','publish','export'])$(id).hidden=empty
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
// Ukázka je součástí offline dílny. Každé otevření dostane nezávislá data.
for(const id of ['cat','octo','ghost']){
  function readSample(){
    return project(JSON.parse($(id+'Template').textContent))
  }
  $(id+'Copy').onclick=()=>{
    const item=readSample(),base=item.name
    for(let i=2;data.items.some(v=>v.name===item.name);i++)item.name=base+' ('+i+')'
    openGame(data.items.push(item)-1)
  }
  $(id+'Play').onclick=()=>{
    const item=readSample(),back=$('back'),previous=back.onclick
    dialog.close()
    document.body.classList.remove('empty')
    const leave=titleScreen(game,item,()=>mode(true,item,true),()=>{
      back.onclick=previous
      mode(false,item,true)
      showLibrary()
    })
    back.onclick=leave
  }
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
    if(file.size>2500000)throw Error()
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
// Stejná úvodní a závěrečná obrazovka v náhledu i v samostatném HTML.
function titleScreen(player,g,run,exit){
  const info=g.edition
  const box=document.createElement('dialog')
  document.body.append(box)
  box.className='premiere'
  let music
  function add(tag,label,action){
    const e=document.createElement(tag)
    e.textContent=label
    if(action)e.onclick=action
    box.append(e)
    return e
  }
  function hide(){music?.pause();box.close();box.replaceChildren()}
  function leave(){hide();box.remove();document.removeEventListener('gameover',over);exit?.()}
  function play(){hide();run()}
  function show(){
    if(exit)add('button','✕ Do dílny',leave)
    add('p','My Game Studio · v'+info.number+(info.author?' · '+info.author:''))
    add('h1',g.name)
    const pic=add('canvas','')
    if(info.cover==='hero'){
      pic.width=pic.height=96
      player.icon(pic,g.hero,g)
    }else{
      const board=document.querySelector('article canvas')
      player.draw(g,g.maps[0])
      pic.width=448;pic.height=256
      pic.getContext('2d').drawImage(board,0,0,448,256)
    }
    add('b',info.level+' · Počet úrovní '+g.maps.length)
    if(info.story)add('p',info.story)
    add('h3','🎯 Tvůj úkol')
    add('p',info.goal)
    add('h3','🎮 Ovládání')
    add('p',(g.mode==='platform'?'Pohyb ← →, skok ↑ nebo mezerník, rychlejší přistání ↓.':'Pohyb šipkami.')+(g.playerShot.control==='manual'?' Střelba klávesou X.':g.playerShot.control==='auto'?' Střílíš automaticky.':'')+(g.shop?.enabled&&g.shop.items.some(o=>o.kind==='shield')?' Štít ze zásoby: tlačítko 🛡 nebo B.':'')+(g.shop?.enabled&&g.shop.items.some(o=>o.kind==='weapon')?' Zbraně si kup za mince; potom střílej tlačítkem Střelba nebo X.':'')+' Na tabletu použij tlačítka na obrazovce.')
    add('button','▶ Hrát',play).className='gold'
    if(info.music!=='off'){
      music=new Audio(AUDIO_ASSETS[info.music]);music.loop=true;music.volume=g.audio.musicVolume/100
      const b=add('button','♪ Pustit hudbu',()=>{if(music.paused)music.play().catch(()=>{});else music.pause()})
      music.onplay=()=>b.textContent='♪ Zastavit hudbu'
      music.onpause=()=>b.textContent='♪ Pustit hudbu'
    }
    box.showModal();box.scrollTop=0
  }
  function over(e){
    add('h1',e.detail)
    add('p',g.name)
    add('p',document.getElementById('score').textContent)
    add('button','↻ Hrát znovu',play).className='gold'
    add('button','🏠 Úvod',()=>{hide();player.stop();show()})
    if(exit)add('button','Do dílny',leave)
    box.showModal()
  }
  document.addEventListener('gameover',over)
  box.oncancel=e=>{e.preventDefault();if(exit)leave()}
  show()
  return leave
}
function readyGame(){
  const g=publication(p)
  g.edition=edition(p.edition)
  g.edition.goal ||= suggestedGoal(p)
  return g
}
function publishing(){
  const box=document.createElement('dialog')
  box.className='publish'
  document.body.append(box)
  const info=edition(p.edition)
  const add=(tag,title)=>{const el=document.createElement(tag);el.textContent=title;box.append(el);return el}
  const action=(title,fn)=>{const b=add('button',title);b.onclick=fn;return b}
  action('✕ Zavřít',()=>box.close())
  add('h2','🚀 Vydání hry · '+p.name)
  add('p','Použij přezdívku. Do hry nepiš osobní údaje.')
  function field(k,title,size,options){
    const label=add('label',title)
    const input=document.createElement(options?'select':size>40?'textarea':'input')
    label.append(input)
    if(options)for(const [value,name] of options)input.add(new Option(name,value))
    else input.maxLength=size
    input.value=info[k]
    input.oninput=()=>{info[k]=input.value;p.edition=edition(info);save()}
    return input
  }
  field('author','Přezdívka autora',24)
  field('story','📖 Příběh',400)
  add('p','Návrh podle pravidel · '+suggestedGoal(p))
  field('goal','🎯 Vlastní cíl',240).placeholder='Nech prázdné pro automatický návrh.'
  field('level','Obtížnost',0,['Lehká','Střední','Těžká'].map(v=>[v,v]))
  field('cover','Titulní obrázek',0,[['hero','Hrdina'],['map','První úroveň']])
  field('music','Hudba v úvodu',0,musicChoices)
  field('number','Verze hry',12)
  function test(preview){
    if(!checkStart(0))return
    box.close();dialog.close();stopPreview()
    const g=readyGame(),old=n
    let close
    const back=()=>close()
    const run=()=>{n=0;mode(true,g);$('back').onclick=back}
    close=titleScreen(game,g,run,()=>{$('back').onclick=()=>mode(false);n=old;mode(false);publishing()})
    if(!preview)document.querySelector('.premiere .gold').click()
  }
  action('👁 Náhled',()=>test(true))
  action('🎮 Otestovat od začátku',()=>test(false))
  action('💌 Poslat mamince ke schválení',()=>{if(checkStart(0))familyBox(readyGame())}).className='gold'
  action('📦 Připravit k vydání',exportGame).className='gold'
  add('p','Stáhne se samostatná hra HTML. Na internet ji může dát maminka po vyzkoušení.')
  box.onclose=()=>box.remove()
  box.showModal()
}
$('publish').onclick=publishing
$('export').onclick=exportGame
function exportGame(){
  if(!checkStart(0))return
  const article=document.querySelector('article').cloneNode(true)
  article.querySelector('#levels').remove()
  article.querySelector('#back').remove()
  article.querySelector('[data-full]')?.remove()
  article.querySelectorAll('nav').forEach(el=>el.hidden=false)
  article.querySelector('#score').textContent=''
  const counter=article.querySelector('#treasure-hud');if(counter){counter.replaceChildren();counter.hidden=true}
  const shield=article.querySelector('#shield-use');if(shield){shield.hidden=true;shield.textContent='🛡'}
  const assets=Object.fromEntries(Object.entries(AUDIO_ASSETS).filter(([id])=>id===p.edition?.music||id===p.audio.track||p.audio.levels.includes(id)||!musicChoices.some(([key])=>key===id)))
  const json=JSON.stringify(readyGame()).replaceAll('<','\\u003c')
  download(`<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src data:; base-uri 'none'; form-action 'none'">
  <title>Hra</title>${document.querySelector('style').outerHTML}
  <body class="playing"><main>${article.outerHTML}</main>
  <script>const project=JSON.parse(${JSON.stringify(json)});document.title=project.name;${artwork.toString()}
const AUDIO_ASSETS=${JSON.stringify(assets)};
${gameSound.toString()}
const player=(${engine.toString()})();
(${titleScreen.toString()})(player,project,()=>player.start(project))</script></body></html>`,'html','text/html')
}
const familyHost='https://rodinna-herna.andrea-chalupska.workers.dev',studioId='games',deviceKey=key+'-device'
async function familyRequest(path,token,body){
  const headers={}
  if(token)headers.Authorization='Bearer '+token
  if(body)headers['Content-Type']='application/json'
  const response=await fetch(familyHost+path,{headers,method:body?'POST':'GET',body:body?JSON.stringify({...body,studio:studioId}):undefined,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
  const result=await response.json()
  if(!response.ok)throw Error(result.error||'Zkus to znovu.')
  return result
}
async function saveFamilyCopy(source,row){
  let item
  try{item=project(source)}catch{throw Error('Tahle hra není pro tuto dílnu nebo ji neumí přečíst. Popros maminku.')}
  const add=()=>{
    if(warning)throw Error('Nejdřív zkontroluj ukládání v dílně.')
    const base=item.name,suffix=['delivered','received'].includes(row.state)&&item.edition?.number?' – v'+item.edition.number:' – kopie'
    let label=base.slice(0,40-suffix.length)+suffix
    for(let i=2;data.items.some(v=>v.name===label);i++){
      const end=' ('+i+')';label=base.slice(0,40-suffix.length-end.length)+suffix+end
    }
    item.name=label
    const index=data.items.length,next={...data,items:[...data.items,item],current:index}
    try{if(!persist(JSON.stringify(next)))throw Error()}catch{throw Error('Kopii se nepodařilo uložit. Tvoje hry zůstaly zachované.')}
    data=next;report('',false);return index
  }
  return navigator.locks?await navigator.locks.request(key,add):add()
}
function familyBox(submission){
  const box=document.createElement('dialog')
  document.body.append(box)
  box.onclose=()=>box.remove()
  const add=(tag,title,action)=>{
    const el=document.createElement(tag)
    el.textContent=title
    if(action)el.onclick=async()=>{
      el.disabled=true
      try{await action()}catch(e){status.textContent=e instanceof TypeError?'Zkontroluj připojení k internetu.':e.message}
      finally{el.disabled=false}
    }
    box.append(el)
    return el
  }
  const status=add('p','')
  status.setAttribute('role','status')
  async function renderInbox(){
    const token=localStorage.getItem(deviceKey)
    box.replaceChildren()
    add('button','✕ Zavřít',()=>box.close())
    add('h2','💌 Rodinná schránka')
    box.append(status)
    if(!token){
      add('p','Popros maminku o kód pro tuto dílnu. Stačí ho zadat jednou.')
      const input=add('input','')
      input.placeholder='Kód z rodičovské schránky'
      input.autocomplete='off';input.maxLength=20
      add('button','Připojit tablet',async()=>{
        const code=input.value.replace(/\s/g,'').toLowerCase()
        if(!/^[a-f0-9]{16}$/.test(code))throw Error('Zkontroluj kód od maminky.')
        const paired=await familyRequest('/pair',code,{})
        localStorage.setItem(deviceKey,paired.key)
        status.textContent='Připojeno.'
        await renderInbox()
      })
      return
    }
    if(submission){
      add('h3',submission.name+' · v'+submission.edition.number)
      add('p','Maminka dostane kopii hry. Zkontroluj, že v ní nejsou osobní údaje. Na internetu se objeví až po schválení.')
      add('button','💌 Odeslat mamince',async()=>{
        await familyRequest('/send',token,{game:submission})
        submission=null
        status.textContent='Odesláno! Můžeš dál tvořit.'
        await renderInbox()
      }).className='gold'
    }
    add('button','Znovu spárovat',async()=>{
      if(confirm('Zapomenout přístup na tomto zařízení? Hry tu zůstanou.')){
        localStorage.removeItem(deviceKey);status.textContent='';await renderInbox()
      }
    })
    if(submission)return
    const rows=await familyRequest('/mine',token,{})
    if(!rows.length)add('p','Zatím tu nic není. V části Vydání hry můžeš poslat první hru.')
    add('button','🔄 Obnovit schránku',renderInbox)
    const incoming=rows.filter(row=>row.state==='delivered'||row.state==='received')
    const others=rows.filter(row=>!incoming.includes(row))
    if(incoming.length)add('h3','📨 Hry od maminky')
    for(const row of [...incoming,...others]){
      add('h3',row.title+' · v'+row.version)
      const delivery=row.state==='delivered'||row.state==='received'
      if(row===others[0]&&incoming.length)add('h3','Ostatní hry ve schránce')
      add('p',new Date(row.created).toLocaleString('cs')+' · '+({pending:'Čeká na schválení',returned:'Vráceno k úpravě',live:'Publikováno',delivered:'Nová hra od maminky',received:'Převzato – můžeš otevřít další kopii'})[row.state])
      if(row.state==='live')add('a','▶ Hrát').href=location.pathname+'#hra='+row.id
      const receive=add('button',row.state==='delivered'?'📥 Přijmout upravenou hru':'Otevřít jako novou kopii',async()=>{
        if(warning)throw Error('Nejdřív zkontroluj ukládání v dílně.')
        if(!confirm('Otevřít „'+row.title+'“ jako novou kopii? Tvoje původní hry zůstanou.'))return
        const source=await familyRequest('/restore',token,{id:row.id})
        const index=await saveFamilyCopy(source,row)
        let note=''
        if(delivery)try{await familyRequest('/accept',token,{id:row.id})}catch{note='Hra je uložená, ale schránce se nepodařilo potvrdit převzetí.'}
        box.close();openGame(index)
        if(note)alert(note)
      })
      if(row.state==='delivered')receive.className='gold'
    }
  }
  box.showModal()
  renderInbox().catch(()=>status.textContent='Spojení se nezdařilo. Zkontroluj internet a spárování.')
}
$('family').onclick=()=>familyBox(null)
async function sharedGame(params){
  const id=params.get('hra'),preview=params.get('nahled')
  if(preview)history.replaceState(null,'',location.pathname+'#hra='+id)
  document.body.classList.add('playing')
  for(const el of [document.querySelector('header'),$('edit'),$('panel'),$('levels'),$('back')])el.hidden=true
  try{
    if(!/^[a-f0-9]{32}$/.test(id))throw Error()
    const source=project(await familyRequest('/play?id='+id,preview))
    if(!source.edition||playable(source,0))throw Error()
    document.title=source.name
    $('hud').hidden=$('pad').hidden=false
    titleScreen(game,source,()=>game.start(source))
  }catch{
    const box=document.createElement('dialog')
    box.textContent='Hra není dostupná. Zkontroluj internet nebo požádej o nový odkaz. '
    const link=document.createElement('a');link.href=familyHost;link.textContent='Do herny'
    box.append(link);document.body.append(box);box.showModal()
  }
}
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#hra='))location.reload()})
const shareParams=new URLSearchParams(location.hash.slice(1))
if(shareParams.has('hra'))sharedGame(shareParams)
else if(saved===null&&!warning)wizard(true)
else if(!data.items.length)showLibrary()
else {home();render()}
