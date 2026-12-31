// Tipy mění jen nabídku. Funkci přiřazujeme až při výběru dílku.
const tips={
  platform:{world:[0,2,4,5,9,10],A:['A','A1','A13','A12','A51','A56','A61','A63'],
    E:['E','E1','E2','A57','A58','A53'],H:['H','H1','H3','P5','P6','H2']},
  up:{world:[1,5,7,8],A:['A16','A17','A18','A22','A29','A34','A41','A33'],
    E:['A23','A24','A25','A19','A38','E1'],H:['H4','H5','H6','H7','H8','D6']},
  right:{world:[2,1,5,8,7],A:['A26','A28','A30','A31','A20','A35','A37','A55'],
    E:['A17','A24','A32','A38','A39','A56'],H:['D12','H2','H4','H8','P6','D7']},
  top:{world:[8,3,0,6,5],A:['A42','A43','A44','A45','A46','A49','A34','A62'],
    E:['A50','A48','A57','A65','E3','E4'],H:['P7','P5','D10','D2','H6','H3']}
}
const flying=g=>['up','right'].includes(g.mode)
function suggestions(g,r){
  const list=tips[g.mode]
  if(list[r])return list[r]
  if(r==='C'||r==='shot')return ['C1','C2','C5','C13','C14','C15','C16','C17','H2','D4']
  if(r==='P')return ['P','P1','P2','P3','P4','P5','P6','P7']
  if(r==='F')return ['F','F1','F2','F3','F4','F5','F6']
  if(r==='S')return ['S','S1','S2']
  return flying(g)?['D6','D7','D8','D11','D12','D3']:['D','D1','D2','D9','D10','D13']
}
function artworkPicker(host,g,role,current,choose){
  const worlds=role==='world',all=worlds?art.worlds.map((_,i)=>i):[...preset,...g.art.map((_,i)=>'U'+i)]
  const lists={'Doporučené':suggestions(g,role),'Všechny':all}
  if(worlds)lists['Jemné světy']=all.slice(art.firstQuiet)
  if(!worlds){
    Object.assign(lists,{'★ Oblíbené':g.stars,'Naposledy použité':g.recent},art.groups)
    for(const [r,name] of Object.entries(categories))lists[name]=all.filter(t=>art.role(t,g)===r)
    lists['Moje obrázky']=all.filter(t=>t[0]==='U')
  }
  const filters=node(host,'div','','filters')
  const body=node(host,'div')
  const select=menu(filters,'Ukázat',Object.keys(lists).map(k=>[k,k]),'Doporučené',show)
  button(filters,'Všechny',()=>{select.value='Všechny';show('Všechny')})
  function show(k){
    body.replaceChildren()
    const options=lists[k].filter(t=>worlds||role==='S'||art.role(t,g)!=='S')
    gallery(body,role,g,current,t=>{
      choose(t)
      const sheet=host.closest('#sheet')
      if(sheet)sheet.scrollTop=0
    },options)
  }
  show('Doporučené')
}
function recent(g,t){
  const id=art.look(t)
  g.recent=[id,...g.recent.filter(a=>a!==id)].slice(0,12)
}
function tasks(g){
  const flight=flying(g),top=g.mode==='top'
  const finish=flight?'Doleť na konec trasy':top?'Najdi východ':'Dostaň se na konec'
  const catalog={
    finish:[finish,['finish']],
    free:['Bez cíle – vymyslím vlastní pravidla',[]],
    loot:[flight?'Sesbírej všechnu energii':'Najdi všechny klíče',['loot']],
    items:[flight?'Nasbírej zásoby':'Nasbírej předměty',['items']],
    points:['Získej body',['points']],
    all:['Poraz všechny nepřátele',['all']],
    kills:['Poraz vybraný počet nepřátel',['kills']],
    boss:['Poraz bosse',['boss']],
    stay:['Vydrž ve hře',['stay']],
    race:[flight?'Doleť do cíle včas':top?'Zajeď závod na čas':'Doběhni do cíle včas',['finish','limit']],
    clean:[flight?'Dokonči let bez zásahu':'Dojdi do cíle bez ztráty života',['finish','clean']],
    unlock:[flight?'Nasbírej energii a přistaň':'Najdi všechny klíče a dojdi do cíle',['loot','finish']],
    rush:['Nasbírej body včas',['points','limit']],
    guard:['Poraz všechny a najdi cíl',['all','finish']],
    zones:['Prozkoumej části mapy',['zones']]
  }
  const order=flight?'finish free kills all stay items loot boss clean race points unlock rush guard zones':
    top?'finish free loot unlock zones race items points stay clean kills all boss guard rush':
      'finish free loot items points all boss race clean unlock kills stay guard rush zones'
  return order.split(' ').filter(k=>k!=='zones'||areas(g)>1).map(k=>[k,...catalog[k]])
}
function countInput(host,title,value,min,max,change){
  const input=node(node(host,'label',title),'input')
  Object.assign(input,{type:'number',inputMode:'numeric',min,max,value})
  input.onchange=()=>{
    if(!between(input.valueAsNumber,min,max))input.value=value
    else{value=input.valueAsNumber;change(value)}
  }
  return input
}
function defaults(g){
  return {items:2,points:2,kills:2,limit:Math.min(3600,Math.ceil(Math.max(g.width,g.height)*.8)+15),
    stay:20,zones:Math.min(areas(g),3)}
}
function describeGoals(g){
  return Object.entries(g.goals).map(([k,v])=>goalNames[k]+(goalFields(g)[k]?' ('+v+')':'')).join(' + ')
}
// Ukázka přidá dílky jen do volných polí. Vlastní prázdnou mapu nevyplňujeme.
function example(g,style,hazard='.',enemy='.'){
  const m=levelMap(g,style,hazard)
  if(style==='blank')return m
  const q=g.goals
  const prize=q.loot?(flying(g)?'C14':'C5'):q.items&&flying(g)?'C16':'C1'
  const needEnemy=q.kills||(q.all||q.boss?1:0)
  const type=enemy==='.'?Object.keys(g.foes).find(t=>g.foes[t].boss)||'E':enemy
  const vertical=g.mode==='up'||g.mode!=='platform'&&g.height>g.width
  const start=m.indexOf('S'),step=vertical?-g.width:1
  const path=[]
  for(let i=1;i<(vertical?g.height:g.width)-3;i++){
    const j=start+i*step
    if(m[j]==='.'||m[j][0]==='C')path.push(j)
  }
  for(let i=0;i<m.length;i++){
    if(m[i][0]==='C'&&(q.loot||q.items))m[i]=prize
    if(m[i]==='F1'&&!q.finish&&g.rules.F==='none')m[i]='.'
  }
  let enemies=Math.max(needEnemy,enemy==='.'?0:1)
  if(q.boss)enemies=1
  const used=new Set()
  for(let i=0;i<enemies&&i<path.length;i++){
    const index=q.boss?path.length-1:Math.floor((i+1)*path.length/(enemies+1))
    const j=path[index]
    m[j]=type;used.add(j)
  }
  let missing=Math.max(q.loot?1:0,q.items||0,Math.ceil((q.points||0)/g.reward))-m.filter(t=>art.role(t,g)==='C').length
  for(const i of path)if(missing>0&&m[i]==='.'){m[i]=prize;missing--}
  if(used.size<enemies||missing>0)throw Error('Na ukázkové trase je málo místa. Zmenši počet nebo vyber delší mapu.')
  return m
}
function prepare(g,style,task,values,win,hazard,enemy){
  const option=tasks(g).find(([id])=>id===task)
  const keys=option[2]
  g.goalAction=win
  // Jednoduchá cesta používá původní pravidlo cíle, aby šlo dál přímo měnit.
  g.rules.F=task==='finish'?win:'none'
  g.goals=task==='finish'?{}:Object.fromEntries(keys.map(k=>[k,values[k]??1]))
  if(keys.some(k=>['kills','boss','all'].includes(k))){
    if(enemy==='.')enemy=art.assign(tips[g.mode].E[0],'E',g)
    if(g.playerShot.control==='off'){
      g.rules.E=task==='boss'?'damage':'remove'
      if(task==='boss')g.bonus.E='bounce'
    }
    if(task==='boss')g.foes[enemy]=foe(g,true)
  }
  g.maps=[example(g,style,hazard,enemy)]
  return enemy
}
function goalWarning(g,m){
  const q=g.goals,roles=m.map(t=>art.role(t,g))
  if(q.finish&&!roles.includes('F'))return 'Přidej cíl.'
  if(Math.max(q.loot||0,q.items||0)>roles.filter(t=>t==='C').length)return 'Přidej další poklady.'
  if(Math.max(q.all||0,q.kills||0)>roles.filter(t=>t==='E').length)return 'Přidej další nepřátele.'
  if(q.boss&&!m.some(t=>(g.foeLevels?.[g.maps.indexOf(m)]?.[t]||g.foes[t])?.boss))return 'Označ nepřítele jako bosse.'
  return ''
}
