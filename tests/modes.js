// Testovací čas a měření skutečné kresby. Hra pro testy nepotřebuje vlastní rozhraní.
() => {
  let now=0,tick,hero,cam
  window.requestAnimationFrame=fn=>{tick=fn}
  performance.now=()=>now
  const ctx=canvas.getContext('2d'),image=ctx.drawImage.bind(ctx)
  ctx.drawImage=(bitmap,...args)=>{
    if(bitmap.width===32){
      hero=args
      const transform=ctx.getTransform()
      cam=[-transform.e/transform.a,-transform.f/transform.d]
    }
    image(bitmap,...args)
  }
  function check(ok,label){
    if(!ok)throw Error(label+' / '+$('score').textContent+' / '+hero+' / '+cam)
  }
  function run(ms,...keys){
    const send=event=>keys.forEach(key=>window.dispatchEvent(new KeyboardEvent(event,{key,code:key})))
    send('keydown')
    for(let i=0;i<ms&&tick;i+=50){
      const fn=tick;tick=null;now+=50;fn(now)
    }
    send('keyup')
  }
  function demo(mode='top',width=14,height=8){
    const d=Object.assign(fresh(),{mode,width,height})
    d.hero='U0';d.art=[{role:'A',name:'Test',pixels:'3'.repeat(256)}]
    d.maps=[levelMap(d,'path')]
    return d
  }
  const score=s=>$('score').textContent.includes(s)
  const play=d=>game.start(project(d))
  const right='ArrowRight',up='ArrowUp',left='ArrowLeft',down='ArrowDown'
  for(const [mode,width,height] of [['platform',70,8],['right',42,8],['up',14,40]]){
    const d=demo(mode,width,height),vertical=mode==='up'
    d.maps.push(d.maps[0].slice())
    play(d)
    run(2600,vertical?up:right)
    check(vertical?cam[1]>0&&cam[1]<32*(height-8):cam[0]>0,mode+' kamera')
    run((vertical?height:width)*200-2600,vertical?up:right)
    check(score('Úroveň 2'),mode+' další úroveň')
    run(16000,vertical?up:right)
    check(score('Výhra'),mode+' cíl')
    check(vertical?cam[1]===0:cam[0]===(width-14)*32,mode+' okraj mapy')
    if(mode==='platform')continue
    d.auto=true
    play(d);run(1000)
    check(vertical?cam[1]===32*(height-8)-48:cam[0]===48,mode+' automatický let')
    run(60000,vertical?up:right)
    check(score('Výhra'),mode+' automaticky až do cíle')
  }
  let d=demo('top',42,24)
  d.rules.F='none'
  play(d);run(12000,right);run(8000,down)
  check(hero[0]===42*32-26&&hero[1]===24*32-27&&hero[2]===28&&hero[3]===28&&cam[0]===896&&cam[1]===512,'dolní okraj')
  run(12000,left);run(8000,up)
  check(hero[0]===-2&&hero[1]===-1&&hero[2]===28&&hero[3]===28&&cam[0]===0&&cam[1]===0,'horní okraj')
  function arena(){
    const a=demo()
    const m=a.maps[0]
    m.fill('.');m[43]='S';m[47]='E'
    return a
  }
  d=arena();d.rules.E='hurt'
  play(d);run(720,right);run(2000)
  check(score('♥ 2'),'jeden dotyk')
  run(500,left);run(500,right)
  check(score('♥ 1'),'nový dotyk')
  d.rules.E='remove';d.bonus.E='points';d.rules.clear='win'
  play(d);run(1000,right)
  check(score('Výhra')&&score('Body 1'),'odstraň a přičti')
  d=arena();d.enemyLives=3;d.playerShot.control='manual';d.playerShot.power=2
  d.rules.defeat='points';d.rules.clear='win'
  play(d);run(1000)
  check(!score('Výhra'),'ruční střelba čeká')
  run(650,'KeyX')
  check(!score('Výhra')&&score('Body 0'),'první zásah')
  run(600)
  check(score('Výhra')&&score('Body 1'),'druhý zásah')
  d.playerShot.control='auto';d.maps[0][45]='P'
  play(d);run(2500,right)
  check(!score('Výhra')&&hero[0]<96,'zeď zastaví střelu i hrdinu')
  d.maps[0][45]='.';d.maps[0][49]='E'
  play(d);run(3000)
  check(score('Body 2')&&score('Výhra'),'všichni nepřátelé')
  d=arena();d.enemyShot.control='auto';d.enemyShot.power=2
  d.enemyShot.interval=250;d.enemyShot.speed=360
  play(d);run(1100)
  check(score('♥ 1'),'ochrana před opakovaným zásahem')
  run(1100)
  check(score('Došly životy'),'střelba nepřátel')
  d.rules.struck='win'
  play(d);run(800)
  check(score('Výhra'),'vlastní pravidlo zásahu')
  d=demo('platform')
  d.maps[0][6*14+1]='E';d.maps[0][3*14+1]='S'
  d.rules.stomp='remove';d.rules.clear='win';d.bonus.stomp='points'
  play(d);run(900)
  check(score('Výhra')&&score('Body 1')&&score('♥ 3'),'skok na hlavu')
  // Šipka dolů má v plošinovce vlastní funkci. Přirozený skok zůstává stejný.
  d=demo('platform')
  d.maps[0].fill('.');d.maps[0][6*14+1]='S'
  for(let col=0;col<14;col++)d.maps[0][7*14+col]='P'
  play(d);run(500)
  const floor=hero[1]
  run(150,up)
  check(hero[1]<floor-20,'šipka nahoru skočí')
  run(200)
  const natural=hero[1]
  play(d);run(500);run(150,up);run(200,down)
  check(hero[1]>natural+20,'šipka dolů zkrátí skok')
  run(500,down)
  check(hero[1]===floor,'šipka dolů neprojde podlahou')
  run(150,up,right)
  check(hero[1]<floor-20&&hero[0]>32,'skok a směr současně')
  d=arena();d.rules.E='bounce'
  play(d);run(700,right);run(160)
  check(hero[0]<120,'odraz')
  d=arena();d.rules.E='open';d.maps[0][49]='F'
  play(d);run(1700,right)
  check(score('Výhra'),'otevření cíle')
  d=arena();d.rules.hit='remove';d.rules.clear='win'
  d.playerShot.control='off';d.enemyShot.control='off'
  play(d);run(3000,'KeyX')
  check(score('♥ 3')&&!score('Výhra'),'vypnutá střelba')
  game.stop()

  for(const mode of Object.keys(modes)){
    for(const [width,height] of sizes(mode)){
      for(const style of ['blank','path','stairs']){
        const sample=Object.assign(fresh(),{mode,width,height})
        sample.maps=[levelMap(sample,style,'E1')]
        project(publication(sample))
        if(style!=='blank')check(!playable(sample,0)&&sample.maps[0].includes('F1'),'ukázka '+mode)
      }
    }
  }
  for(const invalid of [{mode:'bad'},{width:15},{height:17},{auto:true},{bonus:{...d.bonus,E:'alert()'}},
    {enemyLives:0},{playerShot:{...d.playerShot,image:'U2'}},{enemyShot:{...d.enemyShot,control:'manual'}},
    {rules:{...d.rules,defeat:'damage'}},{playerShot:{...d.playerShot,interval:0}}]){
    let rejected=false
    try{project({...d,...invalid})}catch{rejected=true}
    check(rejected,'neplatná data '+JSON.stringify(invalid))
  }
  d.playerShot.image='U1'
  d.art.push({role:'D',name:'Soukromá kresba',pixels:'4'.repeat(256)})
  check(project(publication(d)).art.length===1,'soukromí vypnuté střely')
}
