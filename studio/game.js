// Jedna dlaždice má 32 kreslicích bodů. Stejná funkce se přibalí k hotové hře.
function engine(){
  const $=s=>document.querySelector(s), canvas=$('article canvas'), c=canvas.getContext('2d')
  const art=artwork(),{tile}=art.paint(c)
  // Vlastní dlaždici kreslíme jednou i při použití na celé mapě.
  const sprites=new WeakMap()
  function sprite(t,x,y,g){
    if(t[0]!=='U')return tile(t,x,y,g)
    const obj=g.art[Number(t.slice(1))]
    if(!sprites.has(obj)){
      const bitmap=document.createElement('canvas')
      bitmap.width=bitmap.height=32
      art.paint(bitmap.getContext('2d')).tile(t,0,0,g)
      sprites.set(obj,bitmap)
    }
    c.drawImage(sprites.get(obj),Math.round(x),Math.round(y))
  }
  function icon(el,t,g){
    const ctx=el.getContext('2d')
    ctx.setTransform(el.width/32,0,0,el.height/32,0,0)
    art.paint(ctx).tile(t,0,0,g)
  }
  let g,map,roles,level,x,y,vy,ground,points,lives,end,frame,time
  let w,h,gravity,speed,jump,ticks,remaining,open,scored,levelPoints,contact,tracks
  const keys=new Set()
  const background=document.createElement('canvas')
  background.width=896
  background.height=512
  const sky=background.getContext('2d')
  sky.scale(2,2)
  let lastWorld=-1,jumpUntil=0
  function draw(data,board,editing=true){
    if(lastWorld!==data.world){
      art.paint(sky).landscape(data.world)
      lastWorld=data.world
    }
    c.setTransform(2,0,0,2,0,0)
    c.drawImage(background,0,0,448,256)
    const scale=28/data.width
    c.save();c.imageSmoothingEnabled=false;c.scale(scale/2,scale/2)
    board.forEach((t,i)=>{
      const a=i%data.width*32,b=Math.floor(i/data.width)*32
      if(editing){c.fillStyle='#ffffff40';c.fillRect(a,b,32,1);c.fillRect(a,b,1,32)}
      if(t==='.'||(!editing&&roles[i]==='S'))return
      sprite(t,editing?a:enemyX(i,a),b,data)
      if(!editing&&roles[i]==='F'&&(!open||(g.all&&remaining))){
        c.fillStyle='#241739';c.fillRect(a+14,b+14,18,18)
        c.fillStyle='#ffda52';c.fillRect(a+17,b+21,12,8)
        c.strokeStyle='#ffda52';c.strokeRect(a+20,b+17,6,6)
      }
    })
    if(!editing)sprite(g.hero,x-4,y-6,g)
    c.restore()
  }
  function spawn(){
    const i=roles.indexOf('S')
    x=i%w*32+4;y=Math.floor(i/w)*32+6;vy=0;ground=false
  }
  function load(){
    map=g.maps[level].slice()
    roles=map.map(t=>art.role(t,g))
    ticks=levelPoints=0;scored=false;contact=new Set()
    remaining=roles.filter(t=>t==='C').length
    open=!Object.values(g.rules).includes('open')
    gravity=g.gravities[level]||g.gravity;speed=g.speed;jump=g.jump
    tracks=[]
    if(g.patrol)roles.forEach((t,i)=>{
      if(t!=='E')return
      // Hlídka používá jen volné sousední buňky, nikdy start ani zeď.
      const left=i%w&&roles[i-1]==='.'?32:0
      const right=i%w<w-1&&roles[i+1]==='.'?32:0
      if(left+right)tracks[i]={left,span:left+right}
    })
    spawn()
  }
  function enemyX(i,a){
    const track=tracks[i]
    if(!track)return a
    const {left,span}=track
    return a-left+span-Math.abs((ticks*g.patrol/120+left)%(2*span)-span)
  }
  function solid(a,b){
    return b>=0&&roles[Math.floor(b/32)*w+Math.floor(a/32)]==='P'
  }
  // Vrací true, pokud se krok musí zastavit (změna scény, návrat, konec).
  function act(action){
    switch(action){
      case 'points':points+=g.reward;levelPoints+=g.reward;break
      case 'life':if(g.useLives)lives++;break
      case 'speed':speed=Math.min(360,speed+50);break
      case 'jump':jump=Math.min(7,jump+1);break
      case 'open':open=true;break
      case 'reset':spawn();return true
      case 'lose':
        if(g.useLives&&--lives===0){
          lives=g.lives
          if(g.rules.empty==='end'){lives=0;end='Došly životy!';return true}
          return act(g.rules.empty)
        }
        spawn();return true
      case 'next':
        if(level+1<g.maps.length){level++;load();return true}
        end='Výhra! 🏆';return true
      case 'win':end='Výhra! 🏆';return true
      case 'end':end='Konec hry';return true
    }
    return false
  }
  // Pevný krok 1/120 s. Vodorovné a svislé kolize řešíme zvlášť.
  function step(){
    const dx=(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*speed/120
    let nx=Math.max(0,Math.min(w*32-24,x+dx))
    const edge=nx+(dx>0?23.99:0)
    if(!solid(edge,y)&&!solid(edge,y+25.99))x=nx
    if(ground&&(keys.has('ArrowUp')||performance.now()<jumpUntil)){
      // Rezerva na zaokrouhlení v pevném kroku, aby šlo vyskočit na zvolený počet polí.
      vy=-Math.sqrt(2*gravity*(jump*32+0.5))-gravity/240
      jumpUntil=0
    }
    vy+=gravity/120
    let ny=y+vy/120
    const foot=ny+(vy>=0?25.99:0)
    ground=false
    if(solid(x,foot)||solid(x+23.99,foot)){
      ground=vy>=0
      ny=Math.floor(foot/32)*32+(ground?-26:32)
      vy=0
    }
    if(ny<-5){ny=-5;vy=0}
    y=ny
    ticks++
    if(g.timer&&ticks===g.timer*120&&act(g.rules.time))return
    if(y>h*32){act('lose');return}
    const touching=new Set()
    let finish=false
    for(let i=0;i<roles.length;i++){
      const t=roles[i]
      if(t!=='C'&&t!=='E'&&t!=='H'&&t!=='F')continue
      const a=enemyX(i,i%w*32),b=Math.floor(i/w)*32
      if(x+24<=a+4||x>=a+28||y+26<=b+(map[i]==='H'?12:4)||y>=b+32)continue
      if(t==='F'){finish=true;continue}
      touching.add(i)
      if(contact.has(i))continue
      if(t==='C'){map[i]=roles[i]='.';remaining--}
      const action=g.rules[t]
      const moved=act(action)
      if(moved&&action!=='reset')return
      if(t==='C'&&!remaining&&act(g.rules.complete))return
      if(moved)return
    }
    contact=touching
    if(!scored&&levelPoints>=g.threshold){
      scored=true
      if(act(g.rules.score))return
    }
    if(finish&&open&&(!g.all||!remaining))act(g.rules.F)
  }
  function loop(now){
    time=Math.max(time,now-100)
    while(time<now&&!end){step();time+=1000/120}
    draw(g,map,false)
    const hud=[end||'Úroveň '+(level+1)]
    if(g.useLives)hud.push('♥ '+lives)
    if(g.showScore)hud.push('Body '+points)
    if(g.rules.score!=='none'&&!scored)hud.push(levelPoints+'/'+g.threshold)
    if(g.all||g.rules.complete!=='none')hud.push('Zbývá '+remaining)
    if(g.timer)hud.push(Math.max(0,g.timer-Math.floor(ticks/120))+' s')
    const text=hud.join(' · ')
    const score=$('#score')
    if(score.textContent!==text)score.textContent=text
    if(end){
      c.fillStyle='#151435ed';c.fillRect(80,94,288,66)
      c.fillStyle='white';c.font='bold 23px system-ui';c.textAlign='center';c.fillText(end,224,135)
    }else frame=requestAnimationFrame(loop)
  }
  function stop(){
    cancelAnimationFrame(frame);keys.clear();jumpUntil=0;g=null
  }
  function start(data,n=0){
    stop();g=data;w=g.width;h=w*4/7;level=n;lives=g.lives;points=0;end='';load()
    $('#again').onclick=()=>start(data,n)
    time=performance.now();loop(time)
  }
  for(const event of ['keydown','keyup'])window.addEventListener(event,e=>{
    if(!g)return
    let key=e.code==='Space'?'ArrowUp':e.key
    if(key.startsWith('Arrow')){e.preventDefault();if(event==='keydown')keys.add(key);else keys.delete(key)}
  })
  window.addEventListener('blur',()=>keys.clear())
  document.querySelectorAll('#pad button').forEach((btn,i)=>{
    const key=['ArrowLeft','ArrowRight','ArrowUp'][i]
    btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);keys.add(key);if(i===2)jumpUntil=performance.now()+140}
    btn.onlostpointercapture=btn.onpointercancel=btn.onpointerup=()=>keys.delete(key)
    btn.oncontextmenu=e=>e.preventDefault()
  })
  return {start,stop,draw,icon}
}
