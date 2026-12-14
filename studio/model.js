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
function fresh(){
  return {version:2,name:'Moje hra',world:0,hero:'A',heroName:'',tint:0,speed:160,jump:3,gravity:900,lives:3,
    reward:1,all:false,art:[],names:{},width:14,maps:[],rules:Object.fromEntries(Object.keys(events).map(k=>[k,choices[k][0]])),
    timer:0,threshold:5,patrol:0,showScore:true,useLives:true,gravities:[]}
}
function board(width,style='blank',hazard='.'){
  const rows=width*4/7
  const m=Array(width*rows).fill('.')
  if(style==='blank')return m
  const at=(x,y,t)=>{m[(rows-1-y)*width+x]=t}
  for(let i=0;i<width;i++)at(i,0,'P')
  at(1,1,'S');at(width-2,1,'F1')
  if(style==='stairs'){
    for(let i=0;i<3;i++){
      const x=3+i*3
      at(x,i+1,'P');at(x+1,i+1,'P');at(x,i+2,'C2')
    }
    at(6,1,hazard)
  }else{
    for(let i=3;i<width-2;i+=4)at(i,1,'C1')
    at(5,1,hazard)
  }
  return m
}
function need(ok){if(!ok)throw Error('Neplatná záloha')}
function between(v,min,max){return Number.isInteger(v)&&v>=min&&v<=max}
function short(s){return typeof s==='string'&&s.length<=40}
function record(v){return v&&typeof v==='object'&&!Array.isArray(v)}
function project(raw){
  need(record(raw)&&[1,2].includes(raw.version)&&short(raw.name))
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
    need([14,21].includes(raw.width)&&between(raw.world,0,art.worlds.length-1))
    need(short(raw.heroName)&&between(raw.tint,0,15))
    need(between(raw.timer,0,300)&&between(raw.threshold,1,999)&&[0,30,60,90].includes(raw.patrol))
    need(typeof raw.showScore==='boolean'&&typeof raw.useLives==='boolean')
    for(const k of ['width','hero','heroName','tint','timer','threshold','patrol','showScore','useLives'])p[k]=raw[k]
    need(record(raw.rules)&&record(raw.names))
    for(const k of Object.keys(events)){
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
  need(known.has(p.hero)&&art.role(p.hero,p)==='A')
  p.maps=raw.maps.map(m=>{
    need(Array.isArray(m)&&m.length===p.width*p.width*4/7)
    need(m.every(t=>t==='.'||(known.has(t)&&art.role(t,p)!=='A')))
    for(const r of ['S','F'])need(m.filter(t=>art.role(t,p)===r).length<=1)
    return m.slice()
  })
  return p
}
function playable(p,from){
  for(let i=from;i<p.maps.length;i++){
    const roles=p.maps[i].map(t=>art.role(t,p))
    if(!roles.includes('S'))return 'Do úrovně '+(i+1)+' dej start. Pod něj postav plošinu.'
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
  return {...p,hero,maps,art,names}
}
