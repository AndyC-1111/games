// Pro každou nabídnutou kombinaci necháme skutečný engine zahrát ukázku.
() => {
  const assert=(test,why)=>{if(!test)throw Error(why)}
  const base=(mode,width,height)=>Object.assign(fresh(),{mode,width,height})
  const read=()=>$('score').textContent
  const won=()=>read().includes('Výhra')
  // Zkontroluj i obě šablony pro každou velikost, včetně původních rozměrů.
  let generated=0
  for(const mode of Object.keys(modes))for(const [width,height] of sizes(mode)){
    const g=base(mode,width,height)
    for(const [id] of tasks(g))for(const style of ['path','stairs']){
      const d=structuredClone(g)
      prepare(d,style,id,defaults(d),'next','.','.')
      const result=project(publication(d)),m=result.maps[0]
      const error=playable(result,0)||goalWarning(result,m)
      assert(!error&&(id!=='finish'||m.includes('F1')),[mode,width,height,id,style,error].join(' '))
      generated++
    }
  }
  let played=0
  for(const [mode,w,h] of [['up',14,24],['right',42,8],['top',42,8],['platform',42,8]]){
    const sample=base(mode,w,h)
    assert(tasks(sample).length>=11,mode)
    for(const [id] of tasks(sample)){
      const d=base(mode,w,h)
      if(id==='boss'){
        d.playerShot.control='auto'
        d.playerShot.interval=250;d.playerShot.power=3;d.playerShot.speed=360
      }
      prepare(d,'path',id,{...defaults(d),items:4,kills:3,points:5,stay:2,zones:3},'next','.','.')
      game.start(project(publication(d)))
      advance(500)
      assert(!won(),id+' bez splnění')
      advance(11500,mode==='up'?'ArrowUp':'ArrowRight')
      assert(won()===(id!=='free'),mode+' '+id+' / '+read())
      game.stop()
      played++
    }
  }
  const d=base('right',42,8)
  const route=levelMap(d,'path')
  d.maps=[route]
  d.goals={finish:1,items:999}
  game.start(project(d))
  advance(9500,'ArrowRight')
  assert(!won(),'Nesmí stačit jen cíl')
  d.goals={finish:1,limit:2}
  game.start(project(d));advance(2500,'ArrowRight')
  assert(read().includes('Čas vypršel'),'Limit')
  d.goals={finish:1,clean:1}
  route[3*42+4]='H1'
  game.start(project(d));advance(1500,'ArrowRight')
  assert(read().includes('Ztráta života'),'Zásah')
  d.goals={all:1,boss:1}
  route[3*42+4]='E:A22';route[3*42+8]='E:A25'
  const first=foe(d),boss=foe(d,true)
  d.foes={'E:A22':{...first,reward:7},'E:A25':{...boss,wave:2,reward:11}}
  d.playerShot.control='auto';d.playerShot.interval=250
  d.maps[0]=route.map(t=>t==='C1'?'.':t)
  game.start(project(d))
  advance(600)
  assert(read().includes('Vlna 2')&&read().includes('Body 7')&&!won(),'Vlny '+read())
  advance(2500)
  assert(won()&&read().includes('Body 18'),'Boss '+read())
  for(const move of Object.keys(movements)){
    const a=base('top',14,8)
    a.maps=[levelMap(a)];a.maps[0][45]='S';a.maps[0][49]='E'
    a.foes.E={...foe(a),move,speed:120,fire:true,power:2}
    a.enemyShot.control='auto';a.enemyShot.interval=250;a.enemyShot.speed=360
    game.start(project(a));advance(800)
    assert(read().includes('♥ 1'),'Typ '+move+' / '+read())
    a.foes.E.fire=false
    game.start(project(a));advance(800)
    assert(read().includes('♥ 3'),'Vypnutí typu '+move)
  }
  game.stop()
  const original=base('up',14,24)
  original.maps=[levelMap(original,'path'),levelMap(original,'stairs')]
  const large=resizeMaps(original,14,480)
  assert(large.every((m,i)=>m.slice(-336).join()===original.maps[i].join()),'Zvětšení')
  let rejected=false
  try{resizeMaps(original,14,8)}catch{rejected=true}
  assert(rejected,'Oříznutí')
  const ids=new Set()
  const icon=document.createElement('canvas')
  icon.width=icon.height=64
  for(const t of preset){
    icon.getContext('2d').clearRect(0,0,32,32)
    game.icon(icon,t,d)
    assert(icon.getContext('2d').getImageData(0,0,64,64).data.some(v=>v),'Prázdný obrázek '+t)
    if(t[0]==='A')ids.add(icon.toDataURL())
  }
  assert(ids.size>=60,'Různé postavy')
  const previous=base('up',14,24)
  previous.version=3
  for(const field of ['goals','goalAction','foes','recent','stars'])delete previous[field]
  previous.auto=true
  previous.art=[{role:'C',name:'Moje střela',pixels:'1'.repeat(256)}]
  previous.playerShot={...previous.playerShot,image:'U0',control:'manual'}
  previous.maps=[levelMap(previous,'path')]
  const upgraded=project(previous)
  assert(upgraded.version===4&&upgraded.mode==='up'&&upgraded.auto&&upgraded.playerShot.image==='U0'&&
    upgraded.playerShot.control==='manual'&&upgraded.maps[0].join()===previous.maps[0].join(),'Přechod z verze 3')
  const raw=base('up',14,24)
  raw.art=['A','D','P'].map((role,j)=>({role,name:'Obrázek '+j,pixels:'1'.repeat(256)}))
  raw.hero='A:U2';raw.maps=[levelMap(raw,'path')];raw.maps[0][1]='E:U2'
  raw.foes['E:U2']=foe(raw,true)
  raw.stars=['U0'];raw.recent=['U1'];raw.playerShot.image='U0'
  const exported=project(publication(raw))
  assert(exported.art.length===1&&exported.hero==='A:U0'&&exported.foes['E:U0'].boss&&
    exported.maps[0][1]==='E:U0'&&!exported.recent.length&&!exported.stars.length,'Soukromí')
  for(const invalid of [{hero:'A:S'},{hero:'A:U5'},{foes:{'E:U2':{...boss,wave:0}}},
    {goals:{limit:1}},{goals:{zones:99}},{goals:{items:-1}},{goals:{points:'alert()'}},
    {stars:['U9']},{foes:{'E:U2':{...boss,move:'xyz'}}},{height:99999}]){
    let rejected=false
    try{project({...raw,...invalid})}catch{rejected=true}
    assert(rejected,'Neplatná data '+JSON.stringify(invalid))
  }
  return {generated,played,images:preset.size,actors:ids.size}
}
