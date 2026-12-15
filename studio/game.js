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
  let platform,view,camX,camY,facing,health,enemies,shots,nextShot,shield,kickX,kickY,kick
  const keys=new Set()
  const clamp=(n,max)=>Math.max(0,Math.min(n,max))
  const directions={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}
  function viewport(data){
    const cols=data.width===21?21:14,rows=cols*4/7
    return {cols,rows,dx:data.width-cols,dy:data.height-rows}
  }
  const background=document.createElement('canvas')
  background.width=896
  background.height=512
  const sky=background.getContext('2d')
  sky.scale(2,2)
  let lastWorld=-1,jumpUntil=0,fireOnce=false
  function draw(data,board,editing=true,left=0,top=0){
    if(lastWorld!==data.world){
      art.paint(sky).landscape(data.world)
      lastWorld=data.world
    }
    const {cols,rows}=viewport(data)
    c.setTransform(2,0,0,2,0,0)
    c.drawImage(background,0,0,448,256)
    c.save();c.imageSmoothingEnabled=false;c.scale(14/cols,14/cols)
    c.translate(-Math.round(left),-Math.round(top))
    // Jedno políčko navíc kvůli hlídce na kraji obrazovky.
    for(let row=Math.floor(top/32);row<Math.min(data.height,Math.ceil(top/32)+rows);row++){
      for(let col=Math.max(0,Math.floor(left/32)-1);col<Math.min(data.width,Math.ceil(left/32)+cols+1);col++){
        const i=row*data.width+col,t=board[i],a=col*32,b=row*32
        if(editing){c.fillStyle='#ffffff40';c.fillRect(a,b,32,1);c.fillRect(a,b,1,32)}
        if(t==='.'||(!editing&&roles[i]==='S'))continue
        const pos=editing?a:enemyX(i,a)
        sprite(t,pos,b,data)
        if(!editing&&roles[i]==='E'&&g.enemyLives>1){
          c.fillStyle='#1b122d';c.fillRect(pos+2,b,28,4)
          c.fillStyle='#7ef4dc';c.fillRect(pos+3,b+1,26*health[i]/g.enemyLives,2)
        }
        if(!editing&&roles[i]==='F'&&(!open||(g.all&&remaining))){
          c.fillStyle='#241739';c.fillRect(a+14,b+14,18,18)
          c.fillStyle='#ffda52';c.fillRect(a+17,b+21,12,8)
          c.strokeStyle='#ffda52';c.strokeRect(a+20,b+17,6,6)
        }
      }
    }
    if(!editing){
      for(const s of shots){
        c.save();c.translate(s.x-9,s.y-9);c.scale(18/32,18/32)
        sprite(s.image,0,0,g);c.restore()
      }
      if(shield>ticks)c.globalAlpha=.6
      sprite(g.hero,x-4,y-6,g)
    }
    c.restore()
  }
  function follow(){
    camX=clamp(x+12-view.cols*16,view.dx*32)
    camY=clamp(y+13-view.rows*16,view.dy*32)
  }
  function spawn(){
    const i=roles.indexOf('S')
    x=i%w*32+4;y=Math.floor(i/w)*32+6;vy=kick=0;ground=false
    facing=directions[g.mode==='up'?'up':'right']
    shots=[];nextShot=ticks;contact=new Set()
    follow()
    if(g.auto){
      if(g.mode==='right')camX=clamp(x-48,view.dx*32)
      else camY=clamp(y+58-view.rows*32,view.dy*32)
    }
  }
  function enabled(k){
    if(k==='hit')return g.playerShot.control!=='off'
    if(k==='struck')return g.enemyShot.control!=='off'
    if(k==='stomp')return platform&&g.rules.stomp!=='touch'
    return true
  }
  function load(){
    map=g.maps[level].slice()
    roles=map.map(t=>art.role(t,g))
    ticks=levelPoints=shield=0;scored=false
    remaining=roles.filter(t=>t==='C').length
    open=!Object.keys(g.rules).some(k=>enabled(k)&&(g.rules[k]==='open'||g.bonus[k]==='open'))
    gravity=g.gravities[level]||g.gravity;speed=g.speed;jump=g.jump
    tracks=[];health=[];enemies=new Set()
    roles.forEach((t,i)=>{
      if(t!=='E')return
      enemies.add(i);health[i]=g.enemyLives
      if(!g.patrol)return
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
    return a>=0&&a<w*32&&b>=0&&b<h*32&&roles[Math.floor(b/32)*w+Math.floor(a/32)]==='P'
  }
  // true ukončí aktuální krok. Po změně scény už nelze zpracovat staré kolize.
  function act(action,damage=1){
    switch(action){
      case 'points':points+=g.reward;levelPoints+=g.reward;break
      case 'life':if(g.useLives)lives++;break
      case 'speed':speed=Math.min(360,speed+50);break
      case 'jump':jump=Math.min(7,jump+1);break
      case 'open':open=true;break
      case 'bounce':
        if(platform){vy=-Math.sqrt(2*gravity*64);ground=false}
        else {kick=22;kickX=-facing[0];kickY=-facing[1]}
        break
      case 'reset':spawn();return true
      case 'hurt':
      case 'lose':
        shield=ticks+120
        if(g.useLives&&(lives-=damage)<=0){
          lives=g.lives
          if(g.rules.empty==='end'){lives=0;end='Došly životy!';return true}
          return act(g.rules.empty)
        }
        if(action==='lose'){spawn();return true}
        break
      case 'next':
        if(level+1<g.maps.length){level++;load();return true}
        end='Výhra! 🏆';return true
      case 'win':end='Výhra! 🏆';return true
      case 'end':end='Konec hry';return true
    }
    return false
  }
  function enemyEvent(event,i,power=1){
    const action=g.rules[event]
    if((action==='hurt'||action==='lose')&&ticks<shield)return false
    // Bonus patří k této úrovni, proto ho přičteme před případným přechodem.
    act(g.bonus[event])
    if(action!=='damage'&&action!=='remove')return act(action,event==='struck'?power:1)
    if(!enemies.has(i))return false
    if(action==='damage'&&(health[i]-=event==='hit'?power:1)>0)return false
    enemies.delete(i);roles[i]=map[i]='.'
    if(action==='damage'&&enemyEvent('defeat',i))return true
    return !enemies.size&&enemyEvent('clear',i)
  }
  function visible(a,b){
    return a>=camX&&a<camX+view.cols*32&&b>=camY&&b<camY+view.rows*32
  }
  function launch(config,owner,a,b){
    if(shots.length>=96)return
    let vector=directions[config.direction]||facing
    if(config.direction==='aim'){
      const dx=x+12-a,dy=y+13-b,len=Math.hypot(dx,dy)||1
      vector=[dx/len,dy/len]
    }
    shots.push({owner,x:a,y:b,vx:vector[0]*config.speed/120,vy:vector[1]*config.speed/120,
      power:config.power,image:config.image})
  }
  function projectiles(){
    const player=g.playerShot,enemy=g.enemyShot
    if(ticks>=nextShot&&(player.control==='auto'||(player.control==='manual'&&(keys.has('Fire')||fireOnce)))){
      launch(player,-1,x+12,y+13)
      nextShot=ticks+player.interval*.12
    }
    fireOnce=false
    if(enemy.control==='auto'&&ticks%(enemy.interval*.12)===0){
      for(const i of enemies){
        const a=enemyX(i,i%w*32)+16,b=Math.floor(i/w)*32+16
        if(visible(a,b))launch(enemy,i,a,b)
      }
    }
    for(let j=shots.length-1;j>=0;j--){
      const s=shots[j]
      s.x+=s.vx;s.y+=s.vy
      if(!visible(s.x,s.y)||solid(s.x,s.y)){shots.splice(j,1);continue}
      if(s.owner!==-1){
        if(Math.abs(x+12-s.x)<16&&Math.abs(y+13-s.y)<17){
          shots.splice(j,1)
          if(enemyEvent('struck',s.owner,s.power))return true
        }
        continue
      }
      // Pro střelu stačí zkontrolovat sousední buňky včetně dosahu hlídky.
      const col=Math.floor(s.x/32),row=Math.floor(s.y/32)
      for(let i=row*w+Math.max(0,col-1);i<=row*w+Math.min(w-1,col+1);i++){
        if(enemies.has(i)&&Math.abs(s.x-enemyX(i,i%w*32)-16)<16){
          shots.splice(j,1)
          if(enemyEvent('hit',i,s.power))return true
          break
        }
      }
    }
    return false
  }
  function move(){
    let ax=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
    let ay=platform?0:Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'))
    if(kick){kick--;ax=kickX;ay=kickY}
    else if(ax||ay){
      const len=Math.hypot(ax,ay)
      ax/=len;ay/=len;facing=[ax,ay]
    }
    const drift=g.auto?48/120:0
    const sx=Math.min(view.dx*32-camX,drift),sy=Math.min(camY,drift)
    camX+=sx;camY-=sy
    let nx=clamp(x+ax*speed/120+sx,w*32-24)
    if(g.auto)nx=Math.max(camX,Math.min(camX+view.cols*32-24,nx))
    const edge=nx+(nx>x?23.99:0)
    if(!solid(edge,y)&&!solid(edge,y+25.99))x=nx
    if(platform){
      if(ground&&(keys.has('ArrowUp')||performance.now()<jumpUntil)){
        vy=-Math.sqrt(2*gravity*(jump*32+0.5))-gravity/240
        jumpUntil=0
      }
      vy+=gravity/120
    }else vy=ay*speed-sy*120
    let ny=y+vy/120
    if(!platform){
      ny=clamp(ny,h*32-26)
      if(g.auto)ny=Math.max(camY,Math.min(camY+view.rows*32-26,ny))
    }
    const foot=ny+(ny>=y?25.99:0)
    ground=false
    if(solid(x,foot)||solid(x+23.99,foot)){
      ground=ny>=y
      ny=Math.floor(foot/32)*32+(ground?-26:32)
      vy=0
    }
    y=Math.max(platform?-5:0,ny)
    if(!g.auto)follow()
    else if(x<camX-.01||y+26>camY+view.rows*32+.01)return act('lose')
    if(y>h*32)return act('lose')
    return false
  }
  // Pevný krok 1/120 s. Kontakt trvá až do oddělení obou postav.
  function step(){
    const feet=y+26
    ticks++
    if(g.timer&&ticks===g.timer*120&&act(g.rules.time))return
    if(move()||projectiles())return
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
      if(t==='E'){
        const stomp=enabled('stomp')&&vy>0&&feet<=b+4.01
        if(enemyEvent(stomp?'stomp':'E',i))return
        continue
      }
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
    draw(g,map,false,camX,camY)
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
    cancelAnimationFrame(frame);keys.clear();fireOnce=false;jumpUntil=0;g=null
  }
  function start(data,n=0){
    stop()
    g=data;w=g.width;h=g.height;view=viewport(g);platform=g.mode==='platform'
    level=n;lives=g.lives;points=0;end='';load()
    $('#again').onclick=()=>start(data,n)
    controls()
    time=performance.now();loop(time)
  }
  function controls(){
    const pad=$('#pad')
    const manual=g.playerShot.control==='manual'
    $('#fire').hidden=!manual
    $('#down').hidden=platform
    $('#up').textContent=platform?'▲ Skok':'▲'
    pad.classList.toggle('free',!platform)
    $('#up').setAttribute('aria-label',platform?'Skok':'Nahoru')
  }
  for(const event of ['keydown','keyup'])window.addEventListener(event,e=>{
    if(!g)return
    const key=e.code==='Space'?'ArrowUp':e.code==='KeyX'?'Fire':e.key
    if(!key.startsWith('Arrow')&&key!=='Fire')return
    e.preventDefault()
    if(event==='keyup')keys.delete(key)
    else{
      keys.add(key)
      if(key==='Fire'&&!e.repeat)fireOnce=true
    }
  })
  window.addEventListener('blur',()=>{keys.clear();fireOnce=false;jumpUntil=0})
  document.querySelectorAll('#pad button').forEach(btn=>{
    const key=btn.dataset.key
    btn.onpointerdown=e=>{
      btn.setPointerCapture(e.pointerId);keys.add(key)
      if(key==='ArrowUp')jumpUntil=performance.now()+140
      if(key==='Fire')fireOnce=true
    }
    btn.onlostpointercapture=btn.onpointercancel=btn.onpointerup=()=>keys.delete(key)
    btn.oncontextmenu=e=>e.preventDefault()
  })
  return {start,stop,draw,icon,viewport}
}
