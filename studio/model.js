const art=artwork()
const categories={A:'Hrdinové',P:'Plošiny',C:'Poklady',H:'Nebezpečí',E:'Nepřátelé',S:'Start',F:'Cíle',D:'Dekorace'}
const tiles={P:'Plošina',C:'Poklad',H:'Nebezpečí',E:'Nepřítel',S:'Start',F:'Cíl',D:'Dekorace','.':'Guma'}
const ranges={speed:['Rychlost',90,250,10],jump:['Výška skoku v políčkách',1,5,1],gravity:['Gravitace',400,1600,100],lives:['Počáteční životy',1,99,1]}
const events={C:'seberu poklad',E:'potkám nepřítele',H:'se dotknu nebezpečí',F:'dorazím do cíle',complete:'mám všechny poklady',score:'získám dost bodů',time:'vyprší čas',empty:'dojdou životy'}
const actions={none:'Nic se nestane',points:'Přičti body',life:'Přidej život',lose:'Uber život a vrať mě',speed:'Zrychli mě',jump:'Zvyš můj skok',reset:'Vrať mě na start',open:'Otevři cíl',next:'Další úroveň',win:'Vyhraju hru',end:'Ukonči hru'}
const choices={
  C:['points','life','speed','jump','reset','open','next','win','end','none'],
  E:['lose','reset','points','life','speed','jump','open','next','win','end','none'],
  H:['lose','reset','jump','end','none'], F:['next','win','end','reset','none'],
  complete:['none','open','next','win','life','speed','jump','points','end'],
  score:['none','open','next','win','life','speed','jump','end'],
  time:['end','win','next','lose','reset','open'],empty:['end','win','next','reset']
}
const preset=new Set(Object.entries(art.catalog).flatMap(([r,list])=>list.map((_,i)=>art.code(r,i))))
const modes={platform:'Plošinovka',up:'Let nahoru',right:'Let doprava',top:'Dobrodružství shora'}
const canScroll=g=>(g.mode==='up'||g.mode==='right')&&(g.width>21||g.height>12)
const lengths=[5,15,30,60]
function sizes(mode){
  const small=[[14,8],[21,12]],wide=[[42,8],...lengths.map(n=>[n*14,8])],tall=[[14,24],...lengths.map(n=>[14,n*8])]
  // Pro starší mapy 21 × 12 ponech cestu ke zvětšení bez oříznutí.
  if(mode==='up')return [...small,...tall,[21,60]]
  if(mode==='right')return [...small,...wide,[105,12]]
  return [...small,...wide,...tall,[42,24],[70,24],[84,40],[140,48]]
}
function sizeTitle(w,h){
  const screens=w*h/(w===21||h===12?252:112)
  const name={1:'Malá hra',3:'Výlet',5:'Krátké dobrodružství',9:'Krajina',15:'Velký svět',30:'Obrovský svět',60:'Mega svět'}[screens]
  const shape=screens===1?'':w>h&&h<=12?' →':h>w?' ↑':' ▦'
  return name+shape+' · '+screens+' obr. · '+w+' × '+h
}
function sizeMenu(mode){
  return sizes(mode).map(([w,h])=>[w+' × '+h,sizeTitle(w,h)])
}
function resizeMaps(g,width,height){
  // Zachovej spodní hranu plošinovek a start letů vzhůru.
  const shift=['platform','up'].includes(g.mode)?height-g.height:0
  return g.maps.map(m=>{
    const out=Array(width*height).fill('.')
    m.forEach((t,i)=>{
      if(t==='.')return
      const x=i%g.width,y=Math.floor(i/g.width)+shift
      if(x>=width||y<0||y>=height)throw Error('Na mapě by chyběly dílky. Zvol větší velikost.')
      out[y*width+x]=t
    })
    return out
  })
}
const goalNames={
  finish:'Dojdi do cíle',loot:'Seber všechny poklady',items:'Nasbírej předměty',points:'Získej body',
  all:'Poraz všechny nepřátele',kills:'Poraz nepřátele',boss:'Poraz všechny bossy',
  stay:'Vydrž ve hře',limit:'Stihni to včas',clean:'Neztrať život',zones:'Navštiv části mapy'
}
function areas(g){
  const size=gameSize(g)
  return Math.ceil(g.width/size[0])*Math.ceil(g.height/size[1])
}
function gameSize(g){
  return g.width===21||g.height===12?[21,12]:[14,8]
}
function goalFields(g){
  return {items:['Kolik předmětů?',999],points:['Kolik bodů?',9999],kills:['Kolik nepřátel?',999],
    stay:['Kolik sekund vydržet?',3600],limit:['Limit v sekundách',3600],zones:['Kolik částí mapy?',areas(g)]}
}
function validGoals(g,raw){
  need(record(raw))
  const fields=goalFields(g),goals={}
  for(const [k,v] of Object.entries(raw)){
    need(Object.hasOwn(goalNames,k)&&between(v,1,fields[k]?.[1]||1))
    goals[k]=v
  }
  if(goals.stay&&goals.limit)need(goals.limit>goals.stay)
  if(goals.zones)need(goals.zones>=2)
  if(goals.limit||goals.clean)need(Object.keys(goals).some(k=>k!=='limit'&&k!=='clean'))
  return goals
}
function foe(g,boss=false){
  return {move:'still',speed:60,lives:boss?6:g.enemyLives,reward:boss?10:1,
    fire:g.enemyShot.control==='auto',power:g.enemyShot.power,boss,wave:1}
}
const movements={still:'Stojí',route:'Hlídá řadu',sway:'Ze strany na stranu',fly:'Letí přímo',chase:'Jde za mnou'}
function readExtras(raw,p,known){
  need(['next','win'].includes(raw.goalAction))
  p.goalAction=raw.goalAction;p.goals=validGoals(p,raw.goals)
  p.foes=readFoes(raw.foes,p,known)
  if(raw.foeLevels!==undefined){
    need(Array.isArray(raw.foeLevels)&&raw.foeLevels.length<=raw.maps.length)
    p.foeLevels=raw.foeLevels.map(f=>f===null?null:readFoes(f,p,known))
  }
  for(const k of ['stars','recent']){
    need(Array.isArray(raw[k])&&raw[k].length<=(k==='stars'?256:12))
    need(raw[k].every(t=>known.has(t)&&t===art.look(t)))
    p[k]=[...new Set(raw[k])]
  }
}
function readFoes(raw,p,known){
  need(record(raw)&&Object.keys(raw).length<=256)
  const foes={}
  for(const [t,f] of Object.entries(raw)){
    need(known.has(t)&&art.role(t,p)==='E'&&record(f))
    need(typeof f.move==='string'&&Object.hasOwn(movements,f.move)&&[30,60,90,120].includes(f.speed))
    need(between(f.lives,1,99)&&between(f.reward,0,999)&&between(f.power,1,3)&&between(f.wave,1,9))
    need(typeof f.fire==='boolean'&&typeof f.boss==='boolean')
    const {move,speed,lives,reward,fire,power,boss,wave}=f
    const interval=f.interval
    need(interval===undefined||[250,500,1000,2000].includes(interval))
    foes[t]={move,speed,lives,reward,fire,power,boss,wave,...(interval===undefined?{}:{interval})}
  }
  return foes
}
const enemyEvents={
  E:'se dotknu nepřítele',stomp:'skočím nepříteli na hlavu',hit:'trefím nepřítele střelou',
  struck:'mě trefí střela nepřítele',defeat:'nepříteli dojdou životy',clear:'zmizí poslední nepřítel'
}
Object.assign(actions,{
  touch:'Jako při dotyku',hurt:'Uber mi život',damage:'Uber život nepříteli',
  remove:'Odstraň nepřítele',bounce:'Odraz mě'
})
const effects=['hurt','lose','reset','points','life','bounce','open','next','win','end','none']
const versus=['damage','remove',...effects]
const enemyChoices={
  E:[...versus,'speed','jump'],stomp:['touch',...versus],hit:versus,
  struck:versus,defeat:effects,clear:effects
}
const bonuses=['none','points','life','open','bounce']
const shotOptions={
  speed:[120,240,360],interval:[250,500,1000,2000],power:[1,2,3]
}
function shot(enemy){
  return {control:'off',direction:enemy?'aim':'move',speed:enemy?120:240,
    interval:enemy?1000:500,power:1,image:enemy?'H2':'C2'}
}
const musicChoices=[['off','Bez hudby'],['arcade','Retro arkáda'],['space','Vesmírná mise'],['jungle','Džungle v pohybu'],['boss','Velký souboj'],['ice','Ledová jízda'],['factory','Robotí továrna']]
const rewardFields=[['points','Body',9999],['coins','Mince',9999],['lives','Životy navíc',99]]
const defaultTreasureRewards=()=>Object.fromEntries(art.treasures.map((id,i)=>[
  id,{points:[1,5,10,15,20,25,35,100,50,60,80,150][i],coins:[1,3,5,10,15,20,30,100,40,50,75,150][i],lives:[0,0,0,0,0,0,0,1,0,0,1,2][i]}
]))
const legacyShop=()=>({enabled:false,items:[
  {kind:'skin',image:art.shopHeroes[0],price:20,name:'Ponožkový ninja'},
  {kind:'skin',image:art.shopHeroes[1],price:35,name:'Banánový rytíř'},
  {kind:'skin',image:art.shopHeroes[5],price:45,name:'Robot v trenkách'},
  {kind:'tint',tint:12,price:15,name:'Žvýkačkový nátěr'},
  {kind:'speed',price:25,name:'Turbo ponožky'},
  {kind:'jump',price:30,name:'Žabí tenisky'},
  {kind:'shield',price:20,name:'Bublinková helma'},
  {kind:'life',price:50,name:'Nouzový hambáč'}
]})
const isLegacyShop=items=>{
  const signature=xs=>JSON.stringify(xs.map(o=>[o.kind,o.price,o.image||'',o.tint||0,o.name||'',o.amount||0,o.seconds||0]))
  return signature(items)===signature(legacyShop().items)
}
const SHOP_LIMIT=16
const defaultShop=()=>({enabled:false,items:[
  {kind:'life',price:5,name:'Nouzový hambáč',amount:1},
  {kind:'life',price:13,name:'Pizza první pomoci',amount:3},
  {kind:'life',price:20,name:'Mega svačina',amount:5},
  {kind:'shield',price:8,name:'Bublinková helma',seconds:5},
  {kind:'shield',price:15,name:'Brnění z alobalu',seconds:10},
  {kind:'speed',price:12,name:'Turbo ponožky'},
  {kind:'jump',price:15,name:'Žabí tenisky'},
  {kind:'skin',image:art.shopHeroes[0],price:10,name:'Ponožkový ninja'},
  {kind:'skin',image:art.shopHeroes[1],price:18,name:'Banánový rytíř'},
  {kind:'skin',image:art.shopHeroes[2],price:25,name:'Kuře v helmě'},
  {kind:'skin',image:art.shopHeroes[5],price:35,name:'Robot v trenkách'},
  {kind:'tint',tint:12,price:7,name:'Žvýkačkový nátěr'}
]})
function fresh(){
  const rules=Object.fromEntries(Object.keys(events).map(k=>[k,choices[k][0]]))
  Object.assign(rules,{stomp:'touch',hit:'damage',struck:'hurt',defeat:'none',clear:'none'})
  return {version:5,maxLives:20,treasures:defaultTreasureRewards(),audio:{track:'arcade',musicVolume:35,effectsVolume:65,levels:[]},shop:defaultShop(),goals:{},goalAction:'next',foes:{},stars:[],recent:[],
    name:'Moje hra',world:0,hero:'A',heroName:'',tint:0,speed:160,jump:3,gravity:900,lives:3,
    reward:1,all:false,art:[],names:{},width:14,height:8,maps:[],rules,
    mode:'platform',auto:false,enemyLives:1,playerShot:shot(false),enemyShot:shot(true),
    bonus:Object.fromEntries(Object.keys(enemyEvents).map(k=>[k,'none'])),
    timer:0,threshold:5,patrol:0,showScore:true,useLives:true,gravities:[]}
}
// Souřadnice ukázek začínají vlevo dole. Prázdná mapa nemá povinný příběh ani cíl.
function levelMap(g,style='blank',hazard='.'){
  const {width:w,height:h,mode}=g
  const m=Array(w*h).fill('.')
  if(style==='blank')return m
  const at=(x,y,t)=>{m[(h-1-y)*w+x]=t}
  if(mode!=='platform'){
    const vertical=mode==='up'||h>w
    const length=vertical?h:w,center=Math.floor((vertical?w:h)/2)
    const put=(along,offset,t)=>vertical?at(center+offset,along,t):at(along,center+offset,t)
    put(1,0,'S');put(length-2,0,'F1')
    for(let i=2;i<length-2;i+=3){
      const offset=style==='stairs'?(i%2?1:-1):0
      put(i,offset,'C1')
      if(style==='stairs')put(i,-offset,'P')
    }
    put(4,1,hazard)
  }else{
    for(let i=0;i<w;i++)at(i,0,'P')
    at(1,1,'S')
    if(h>12){
      let side=0
      for(let y=2;y<h-2;y+=2){
        const x=side?6:2
        for(let i=0;i<3;i++)at(x+i,y,'P')
        at(x+1,y+1,y+2>=h-2?'F1':'C1')
        side=1-side
      }
      at(6,1,hazard)
    }else{
      at(w-2,1,'F1')
      if(style==='stairs'){
        for(let x=3;x<w-3;x+=3){
          const y=(x/3-1)%3+1
          at(x,y,'P');at(x+1,y,'P');at(x,y+1,'C2')
        }
        at(6,1,hazard)
      }else{
        for(let i=3;i<w-2;i+=4)at(i,1,'C1')
        at(5,1,hazard)
      }
    }
  }
  return m
}
function board(width,style,hazard){
  return levelMap({width,height:width*4/7,mode:'platform'},style,hazard)
}
function readShot(raw,enemy,known){
  need(record(raw)&&known.has(raw.image))
  need((enemy?['off','auto']:['off','auto','manual']).includes(raw.control))
  need(['left','right','up','down',enemy?'aim':'move'].includes(raw.direction))
  const result={control:raw.control,direction:raw.direction,image:raw.image}
  for(const [k,allowed] of Object.entries(shotOptions)){
    need(allowed.includes(raw[k]))
    result[k]=raw[k]
  }
  return result
}
function readMode(raw,p,known){
  need(typeof raw.mode==='string'&&Object.hasOwn(modes,raw.mode))
  need(sizes(raw.mode).some(([w,h])=>w===raw.width&&h===raw.height))
  need(typeof raw.auto==='boolean'&&between(raw.enemyLives,1,9)&&record(raw.bonus))
  p.mode=raw.mode;p.height=raw.height;p.auto=raw.auto;p.enemyLives=raw.enemyLives
  need(!p.auto||canScroll(p))
  p.playerShot=readShot(raw.playerShot,false,known)
  p.enemyShot=readShot(raw.enemyShot,true,known)
  for(const [k,allowed] of Object.entries(enemyChoices)){
    need(allowed.includes(raw.rules[k])&&bonuses.includes(raw.bonus[k]))
    if(['none','touch'].includes(raw.rules[k]))need(raw.bonus[k]==='none')
    else need(raw.bonus[k]!==raw.rules[k])
    p.rules[k]=raw.rules[k];p.bonus[k]=raw.bonus[k]
  }
}
function need(ok){if(!ok)throw Error('Neplatná záloha')}
function between(v,min,max){return Number.isInteger(v)&&v>=min&&v<=max}
function short(s){return typeof s==='string'&&s.length<=40}
function record(v){return v&&typeof v==='object'&&!Array.isArray(v)}
function edition(raw={}){
  const out={}
  for(const [key,size] of Object.entries({author:24,story:400,goal:240,number:12}))
    out[key]=typeof raw?.[key]==='string'?raw[key].trim().slice(0,size):''
  out.number ||= '1.0'
  out.level=['Lehká','Střední','Těžká'].includes(raw?.level)?raw.level:'Střední'
  out.cover=raw?.cover==='map'?'map':'hero'
  out.music=musicChoices.some(([id])=>id===raw?.music)?raw.music:'off'
  return out
}
function suggestedGoal(p){
  const q=p.goals,r=p.rules
  const tasks={finish:'Dojdi do cíle',loot:'Posbírej všechny poklady',items:'Nasbírej předměty ('+q.items+')',points:'Získej '+q.points+' bodů',kills:'Poraz nepřátele ('+q.kills+')',all:'Poraz všechny nepřátele',boss:'Poraz všechny bosse',zones:'Prozkoumej části mapy ('+q.zones+')',stay:'Vydrž '+q.stay+' s',clean:'Neztrať život',limit:'Časový limit je '+q.limit+' s'}
  if(Object.keys(q).length)return Object.keys(tasks).filter(k=>q[k]).map(k=>tasks[k]).join('. ')+'.'
  const ways={complete:tasks.loot,score:'Získej '+p.threshold+' bodů',time:'Vydrž '+p.timer+' s',clear:tasks.all,defeat:'Poraz nepřítele',C:'Seber poklad',E:'Dotkni se nepřítele',F:tasks.finish}
  const options=Object.keys(ways).filter(k=>['win','next'].includes(r[k])&&(k!=='time'||p.timer))
  if(p.requiredTreasure){ways.complete='Seber všechny předměty: '+art.label(p.requiredTreasure,p);if(p.all&&options.includes('F'))ways.F=ways.complete+' a dojdi do cíle'}
  else if(p.all&&options.includes('F'))ways.F=tasks.loot+' a dojdi do cíle'
  const unlock=Object.keys(ways).filter(k=>r[k]==='open').map(k=>ways[k])
  return (unlock.length?'Odemkni cíl. '+unlock.join(' nebo ')+'. ':'')+(options.map(k=>ways[k]).join(' / ')||'Prozkoumej svět')+'.'
}
function project(raw){
  need(record(raw)&&[1,2,3,4,5].includes(raw.version)&&short(raw.name))
  const p=fresh()
  for(const [k,[,min,max,step]] of Object.entries(ranges)){
    need(between(raw[k],min,k==='lives'&&raw.version<5?9:max)&&raw[k]%step===0)
    p[k]=raw[k]
  }
  need([1,5,10].includes(raw.reward)&&typeof raw.all==='boolean')
  if(raw.edition)p.edition=edition(raw.edition)
  p.reward=raw.reward;p.all=raw.all;p.name=raw.name.trim()?raw.name:'Moje hra'
  need(Array.isArray(raw.maps)&&between(raw.maps.length,1,30))
  if(raw.version===1){
    need(between(raw.hero,0,2)&&between(raw.world,0,3))
    p.hero=art.code('A',raw.hero)
    for(const m of raw.maps)need(Array.isArray(m)&&m.every(t=>['P','C','H','E','S','F','.'].includes(t))&&m.includes('S')&&m.includes('F'))
  }else{
    need((raw.version>=3||[14,21].includes(raw.width))&&between(raw.world,0,art.worlds.length-1))
    need(short(raw.heroName)&&between(raw.tint,0,15))
    need(between(raw.timer,0,300)&&between(raw.threshold,1,999)&&[0,30,60,90].includes(raw.patrol))
    need(typeof raw.showScore==='boolean'&&typeof raw.useLives==='boolean')
    for(const k of ['width','hero','heroName','tint','timer','threshold','patrol','showScore','useLives'])p[k]=raw[k]
    need(record(raw.rules)&&record(raw.names))
    for(const k of Object.keys(events)){
      if(k==='E'&&raw.version>=3)continue
      need(choices[k].includes(raw.rules[k]))
      p.rules[k]=raw.rules[k]
    }
    for(const [t,name] of Object.entries(raw.names)){
      need(preset.has(t)&&short(name))
      p.names[t]=name
    }
    need(Array.isArray(raw.art)&&raw.art.length<=40)
    p.art=raw.art.map(a=>{
      need(record(a)&&typeof a.role==='string'&&Object.hasOwn(categories,a.role)&&short(a.name)&&a.name.trim())
      need(typeof a.pixels==='string'&&/^[0-9a-f]{256}$/.test(a.pixels)&&/[1-9a-f]/.test(a.pixels))
      return {role:a.role,name:a.name,pixels:a.pixels}
    })
    need(Array.isArray(raw.gravities)&&raw.gravities.length<=raw.maps.length)
    p.gravities=raw.gravities.map(v=>{need(v===null||(between(v,400,1600)&&v%100===0));return v})
  }
  p.world=raw.world
  if(raw.backdrop!==undefined){
    const b=raw.backdrop
    need(record(b)&&['world','color','paint'].includes(b.mode)&&between(b.strength,0,2))
    need(typeof b.color==='string'&&/^#[a-f0-9]{6}$/i.test(b.color))
    need(typeof b.pixels==='string'&&/^[.0-9a-f]{448}$/.test(b.pixels))
    p.backdrop={mode:b.mode,color:b.color,pixels:b.pixels,strength:b.strength}
  }
  const known=new Set([...preset,...p.art.map((_,i)=>'U'+i)])
  if(raw.version>=4){
    for(const t of [...known]){
      if(art.role(t,p)==='S')continue
      for(const r of ['A','E','H','P','C','F','D'])known.add(art.assign(t,r,p))
    }
  }
  if(raw.version>=3){
    readMode(raw,p,known)
    if(raw.version>=4)readExtras(raw,p,known)
    if(p.mode!=='platform')need(!Object.values(p.rules).includes('jump'))
  }
  else p.height=p.width*4/7
  need(known.has(p.hero)&&art.role(p.hero,p)==='A')
  p.maps=raw.maps.map(m=>{
    need(Array.isArray(m)&&m.length===p.width*p.height)
    need(m.every(t=>t==='.'||(known.has(t)&&art.role(t,p)!=='A')))
    for(const r of ['S','F'])need(m.filter(t=>art.role(t,p)===r).length<=1)
    return m.slice()
  })
  if(raw.version>=5)readEconomy(raw,p,known)
  else {
    p.maxLives=99;p.treasures={};p.audio.track='off';p.audio.effectsVolume=0
  }
  if(raw.requiredTreasure!==undefined){
    need(typeof raw.requiredTreasure==='string'&&known.has(raw.requiredTreasure)&&art.role(raw.requiredTreasure,p)==='C')
    p.requiredTreasure=raw.requiredTreasure
  }
  if(raw.rewardCounters!==undefined){
    const counters=raw.rewardCounters
    need(Array.isArray(counters)&&counters.length<=4&&new Set(counters).size===counters.length)
    need(counters.every(t=>t==='all'||known.has(t)&&art.role(t,p)==='C'))
    p.rewardCounters=counters.slice()
  }
  return p
}
function readEconomy(raw,p,known){
  need(between(raw.maxLives,p.lives,99))
  p.maxLives=raw.maxLives
  need(record(raw.treasures)&&Object.keys(raw.treasures).length<=256)
  p.treasures={}
  for(const [t,reward] of Object.entries(raw.treasures)){
    need(known.has(t)&&art.role(t,p)==='C'&&record(reward))
    const entry={}
    for(const [k,,max] of rewardFields){need(between(reward[k],0,max));entry[k]=reward[k]}
    p.treasures[t]=entry
  }
  const a=raw.audio
  need(record(a)&&musicChoices.some(([id])=>id===a.track)&&between(a.musicVolume,0,100)&&between(a.effectsVolume,0,100))
  need(Array.isArray(a.levels)&&a.levels.length<=p.maps.length&&a.levels.every(t=>t===null||musicChoices.some(([id])=>id===t)))
  p.audio={track:a.track,musicVolume:a.musicVolume,effectsVolume:a.effectsVolume,levels:a.levels.slice()}
  need(record(raw.shop)&&typeof raw.shop.enabled==='boolean'&&Array.isArray(raw.shop.items)&&raw.shop.items.length<=SHOP_LIMIT)
  p.shop={enabled:raw.shop.enabled,items:raw.shop.items.map(o=>{
    need(record(o)&&['life','skin','tint','speed','jump','shield','weapon','accessory'].includes(o.kind)&&between(o.price,1,9999))
    need(o.name===undefined||short(o.name));const item={kind:o.kind,price:o.price,name:o.name||''}
    if(o.kind==='weapon'){need(typeof o.weapon==='string'&&Object.hasOwn(art.weapons,o.weapon));item.weapon=o.weapon}
    if(o.kind==='accessory'){need(typeof o.accessory==='string'&&Object.hasOwn(art.accessories,o.accessory));item.accessory=o.accessory}
    if(o.kind==='skin'){need(known.has(o.image)&&art.role(o.image,p)==='A');item.image=o.image}
    if(o.kind==='tint'){need(between(o.tint,1,15));item.tint=o.tint}
    if(o.kind==='life'&&o.amount!==undefined){need(between(o.amount,1,5));item.amount=o.amount}
    if(o.kind==='shield'&&o.seconds!==undefined){need(between(o.seconds,5,15));item.seconds=o.seconds}
    return item
  })}
}
function playable(p,from){
  for(let i=from;i<p.maps.length;i++){
    const roles=p.maps[i].map(t=>art.role(t,p))
    if(!roles.includes('S'))return 'Do úrovně '+(i+1)+' dej start.'+(p.mode==='platform'?' Pod něj postav plošinu.':'')
  }
  return ''
}

// Záloha uchová celou knihovnu. Do veřejné hry přenes jen použité obrázky.
function publication(p){
  const used=new Map(),drawings=[],names={}
  function include(t){
    if(t[1]===':')return t.slice(0,2)+include(art.look(t))
    if(t[0]!=='U'){
      if(p.names[t])names[t]=p.names[t]
      return t
    }
    if(!used.has(t)){
      used.set(t,'U'+drawings.length)
      drawings.push(p.art[Number(t.slice(1))])
    }
    return used.get(t)
  }
  const hero=include(p.hero)
  const maps=p.maps.map(m=>m.map(include))
  // Nezveřejňuj kresbu přiřazenou jen k vypnuté střelbě.
  function visible(config,enemy){
    return config.control==='off'?shot(enemy):{...config,image:include(config.image)}
  }
  const playerShot=visible(p.playerShot,false),enemyShot=visible(p.enemyShot,true)
  const foes={}
  for(const m of p.maps)for(const t of m)if(p.foes[t])foes[include(t)]=p.foes[t]
  const foeLevels=p.foeLevels?.map((row,i)=>row===null?null:Object.fromEntries(Object.entries(row).filter(([t])=>p.maps[i].includes(t)).map(([t,f])=>[include(t),f])))
  const treasures={}
  for(const m of p.maps)for(const t of m)if(p.treasures[t])treasures[include(t)]=p.treasures[t]
  const shop={enabled:p.shop.enabled,items:p.shop.enabled?p.shop.items.map(o=>o.kind==='skin'?{...o,image:include(o.image)}:{...o}):[]}
  const counters=p.rewardCounters?.map(t=>t==='all'?'all':include(t))
  const requiredTreasure=p.requiredTreasure?include(p.requiredTreasure):undefined
  return {...p,hero,maps,art:drawings,names,playerShot,enemyShot,foes,treasures,shop,...(foeLevels?{foeLevels}:{}),...(requiredTreasure?{requiredTreasure}:{}),...(counters?{rewardCounters:counters}:{}),recent:[],stars:[]}
}
