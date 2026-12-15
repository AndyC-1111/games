const art=artwork()
const categories={A:'Hrdinové',P:'Plošiny',C:'Poklady',H:'Nebezpečí',E:'Nepřátelé',S:'Start',F:'Cíle',D:'Dekorace'}
const tiles={P:'Plošina',C:'Poklad',H:'Nebezpečí',E:'Nepřítel',S:'Start',F:'Cíl',D:'Dekorace','.':'Guma'}
const ranges={speed:['Rychlost',90,250,10],jump:['Výška skoku v políčkách',1,5,1],gravity:['Gravitace',400,1600,100],lives:['Životy',1,9,1]}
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
function sizes(mode){
  const small=[[14,8],[21,12]],wide=[[42,8],[70,8]],tall=[[14,24],[14,40]]
  if(mode==='up')return [...small,...tall]
  if(mode==='right')return [...small,...wide]
  return [...small,...wide,...tall,[42,24]]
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
function fresh(){
  const rules=Object.fromEntries(Object.keys(events).map(k=>[k,choices[k][0]]))
  Object.assign(rules,{stomp:'touch',hit:'damage',struck:'hurt',defeat:'none',clear:'none'})
  return {version:3,name:'Moje hra',world:0,hero:'A',heroName:'',tint:0,speed:160,jump:3,gravity:900,lives:3,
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
function project(raw){
  need(record(raw)&&[1,2,3].includes(raw.version)&&short(raw.name))
  const p=fresh()
  for(const [k,[,min,max,step]] of Object.entries(ranges)){
    need(between(raw[k],min,max)&&raw[k]%step===0)
    p[k]=raw[k]
  }
  need([1,5,10].includes(raw.reward)&&typeof raw.all==='boolean')
  p.reward=raw.reward;p.all=raw.all;p.name=raw.name.trim()?raw.name:'Moje hra'
  need(Array.isArray(raw.maps)&&between(raw.maps.length,1,30))
  if(raw.version===1){
    need(between(raw.hero,0,2)&&between(raw.world,0,3))
    p.hero=art.code('A',raw.hero)
    for(const m of raw.maps)need(Array.isArray(m)&&m.every(t=>['P','C','H','E','S','F','.'].includes(t))&&m.includes('S')&&m.includes('F'))
  }else{
    need((raw.version===3||[14,21].includes(raw.width))&&between(raw.world,0,art.worlds.length-1))
    need(short(raw.heroName)&&between(raw.tint,0,15))
    need(between(raw.timer,0,300)&&between(raw.threshold,1,999)&&[0,30,60,90].includes(raw.patrol))
    need(typeof raw.showScore==='boolean'&&typeof raw.useLives==='boolean')
    for(const k of ['width','hero','heroName','tint','timer','threshold','patrol','showScore','useLives'])p[k]=raw[k]
    need(record(raw.rules)&&record(raw.names))
    for(const k of Object.keys(events)){
      if(k==='E'&&raw.version===3)continue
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
  const known=new Set([...preset,...p.art.map((_,i)=>'U'+i)])
  if(raw.version===3){
    readMode(raw,p,known)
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
  return p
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
  const used=new Map(),art=[],names={}
  function include(t){
    if(t[0]!=='U'){
      if(p.names[t])names[t]=p.names[t]
      return t
    }
    if(!used.has(t)){
      used.set(t,'U'+art.length)
      art.push(p.art[Number(t.slice(1))])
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
  return {...p,hero,maps,art,names,playerShot,enemyShot}
}
