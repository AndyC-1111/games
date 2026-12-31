// Jedna dlaždice má 32 kreslicích bodů. Stejná funkce se přibalí k hotové hře.
function engine(){
  const $=s=>document.querySelector(s), canvas=$('article canvas'), c=canvas.getContext('2d')
  const art=artwork(),{tile,accessory}=art.paint(c)
  // Cache patří konkrétní hře a změně odstínu. Kresby mají vlastní identitu.
  const custom=new WeakMap(),icons=new Map()
  let theme=''
  function sprite(t,x,y,g,size=32){
    const id=art.look(t),own=id[0]==='U'
    const cache=own?custom:icons,key=own?g.art[Number(id.slice(1))]:t
    if(!cache.has(key)){
      const bitmap=document.createElement('canvas')
      bitmap.width=bitmap.height=32
      art.paint(bitmap.getContext('2d')).tile(t,0,0,g)
      cache.set(key,bitmap)
    }
    const highlight=['A','C'].includes(art.role(t,g))
    if(highlight){c.save();c.shadowColor='#10172e';c.shadowBlur=4;c.shadowOffsetY=2}
    if(size===32)c.drawImage(cache.get(key),Math.round(x),Math.round(y))
    else c.drawImage(cache.get(key),Math.round(x),Math.round(y),size,size)
    if(highlight)c.restore()
  }
  function icon(el,t,g){
    const ctx=el.getContext('2d')
    ctx.setTransform(el.width/32,0,0,el.height/32,0,0)
    art.paint(ctx).tile(t,0,0,g)
  }
  let g,map,roles,level,x,y,vy,ground,points,lives,end,frame,time
  let w,h,gravity,speed,jump,ticks,remaining,open,scored,levelPoints,contact,tracks
  let platform,view,camX,camY,facing,enemies,shots,nextShot,shield,kickX,kickY,kick
  let coins,owned,hero,tint,paused,speedBonus,jumpBonus
  let shieldStock=[],shieldTime=0,equippedAccessory=null,equippedWeapon=null
  const activeShot=()=>equippedWeapon?{...art.weapons[equippedWeapon],control:'manual',direction:'move'}:g.playerShot
  let rewardCounts=[],rewardText=null,requiredLeft=0,requiredTotal=0,completed=false
  const pendingItems=()=>g.requiredTreasure?requiredLeft:remaining
  const portalLocked=()=>!open||(g.all&&pendingItems()>0)
  const sound=gameSound(),shopDialog=document.createElement('dialog')
  shopDialog.className='shop-dialog';shopDialog.id='playShop';document.body.append(shopDialog)
  let sector,nearby,blocks,waves,wave,kills,bosses,totalBosses,totalEnemies,totalItems,visited,combined
  const keys=new Set()
  const clamp=(n,max)=>Math.max(0,Math.min(n,max))
  const directions={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}
  function viewport(data,zoom=1){
    const base=data.width===21||data.height===12?21:14
    const cols=Math.round(base/zoom),rows=Math.round(cols*4/7)
    return {cols,rows,dx:Math.max(0,data.width-cols),dy:Math.max(0,data.height-rows)}
  }
  const background=document.createElement('canvas')
  background.width=896
  background.height=512
  const sky=background.getContext('2d')
  sky.scale(2,2)
  let lastBackdrop,lastWorld=-1,jumpUntil=0,fireOnce=false
  function draw(data,board,editing=true,left=0,top=0,zoom=1){
    const stamp=[data.world,data.tint,data.mode,data.hero].join('/')
    if(stamp!==theme){icons.clear();theme=stamp}
    if(lastWorld!==data.world||lastBackdrop!==data.backdrop){
      art.paint(sky).landscape(data.world,data.backdrop)
      lastBackdrop=data.backdrop
      lastWorld=data.world
    }
    const {cols,rows}=viewport(data,zoom)
    c.setTransform(2,0,0,2,0,0)
    c.drawImage(background,0,0,448,256)
    c.save();c.imageSmoothingEnabled=false;c.scale(14/cols,14/cols)
    c.translate(-Math.round(left),-Math.round(top))
    // Jedno políčko navíc kvůli hlídce na kraji obrazovky.
    for(let row=Math.floor(top/32);row<Math.min(data.height,Math.ceil(top/32)+rows);row++){
      for(let col=Math.max(0,Math.floor(left/32)-1);col<Math.min(data.width,Math.ceil(left/32)+cols+1);col++){
        const i=row*data.width+col,t=board[i],a=col*32,b=row*32
        if(editing){c.fillStyle='#ffffff40';c.fillRect(a,b,32,1);c.fillRect(a,b,1,32)}
        if(t==='.'||(!editing&&(roles[i]==='S'||roles[i]==='E')))continue
        if(editing&&art.role(t,data)==='S')tile(t,a,b,data)
        else sprite(t,a,b,data)
        if(!editing&&roles[i]==='F'&&portalLocked()){
          c.fillStyle='#241739';c.fillRect(a+14,b+14,18,18)
          c.fillStyle='#ffda52';c.fillRect(a+17,b+21,12,8)
          c.strokeStyle='#ffda52';c.strokeRect(a+20,b+17,6,6)
        }
      }
    }
    if(editing){
      c.fillStyle='#0c102adc'
      if(cols>data.width)c.fillRect(data.width*32,0,cols*32,rows*32)
      if(rows>data.height)c.fillRect(0,data.height*32,cols*32,rows*32)
    }else{
      drawEnemies()
      for(const s of shots){
        c.save();c.translate(s.x-9,s.y-9);c.scale(18/32,18/32)
        sprite(s.image,0,0,g);c.restore()
      }
      if(shieldTime>0){
        c.save();c.strokeStyle='#8defff';c.fillStyle='#82d5fb38';c.lineWidth=2
        c.beginPath();c.arc(x+12,y+13,22,0,Math.PI*2);c.fill();c.stroke();c.restore()
      }
      if(shield>ticks)c.globalAlpha=.6
      // V bludišti zmenšíme pouze kresbu. Kolizní tělo zůstává stejné a uši nepřesahují stěny.
      const maze=g.mode==='top',hx=x-(maze?2:4),hy=y-(maze?1:6)
      if(hero===g.hero&&tint===g.tint)sprite(hero,hx,hy,g,maze?28:32)
      else {
        c.save();c.shadowColor='#10172e';c.shadowBlur=4;c.shadowOffsetY=2
        if(maze){c.translate(Math.round(hx),Math.round(hy));c.scale(28/32,28/32);tile(hero,0,0,{...g,hero,tint})}
        else tile(hero,hx,hy,{...g,hero,tint})
        c.restore()
      }
      accessory(equippedAccessory,hx,hy,maze?28:32)
      c.globalAlpha=1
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
    if(k==='hit')return activeShot().control!=='off'
    if(k==='struck')return g.enemyShot.control!=='off'
    if(k==='stomp')return platform&&g.rules.stomp!=='touch'
    return true
  }
  // Při načtení sečti celou úroveň. Za běhu stačí bloky u kamery.
  const block=(col,row)=>Math.floor(row/8)*128+Math.floor(col/8)
  function load(){
    map=g.maps[level].slice()
    roles=map.map(t=>art.role(t,g))
    ticks=levelPoints=shield=kills=bosses=0;scored=false
    remaining=totalItems=roles.filter(t=>t==='C').length
    requiredLeft=requiredTotal=g.requiredTreasure?map.filter(t=>t===g.requiredTreasure).length:0
    completed=false
    // Celé mapy počítáme jen při načtení, nikoliv v každém snímku.
    rewardCounts=(g.rewardCounters||[]).map(id=>({id,total:0,left:0}))
    const byId=new Map(rewardCounts.map(entry=>[entry.id,entry]))
    for(let i=0;i<map.length;i++)if(roles[i]==='C'&&byId.has(map[i]))byId.get(map[i]).total++
    for(const entry of rewardCounts){
      if(entry.id==='all')entry.total=totalItems
      entry.left=entry.total
    }
    rewardText=null
    visited=new Set()
    open=!Object.keys(g.rules).some(k=>enabled(k)&&(g.rules[k]==='open'||g.bonus[k]==='open'))
    if(g.requiredTreasure&&!requiredLeft&&g.rules.complete==='open'){open=true;completed=true}
    gravity=g.gravities[level]||g.gravity;speed=Math.min(360,g.speed+speedBonus);jump=Math.min(7,g.jump+jumpBonus)
    tracks=[];enemies=new Set();blocks=new Map();waves=Array(10).fill(0)
    roles.forEach((t,i)=>{
      if(t!=='E')return
      const col=i%w,row=Math.floor(i/w),key=block(col,row)
      if(!blocks.has(key))blocks.set(key,[])
      blocks.get(key).push(i)
      enemies.add(i)
      const config=g.foeLevels?.[level]?.[map[i]]||g.foes[map[i]],wave=config?.wave||1,hp=config?.lives||g.enemyLives
      waves[wave]++
      if(config?.boss)bosses++
      const a=col*32,b=row*32
      const unit=tracks[i]={a,b,x:a,y:b,config,wave,hp,max:hp,sign:1}
      if(!config&&g.patrol){
        unit.left=col&&roles[i-1]==='.'?32:0
        unit.span=unit.left+(col<w-1&&roles[i+1]==='.'?32:0)
      }
    })
    totalEnemies=enemies.size;totalBosses=bosses
    spawn()
    sector=-1
    refresh()
  }
  function refresh(){
    const col=Math.floor(camX/256),row=Math.floor(camY/256),key=row*128+col
    if(key===sector)return
    sector=key
    wave=waves.findIndex(count=>count>0)
    nearby=[]
    for(let r=Math.max(0,row-1);r<=row+1+Math.ceil(view.rows/8);r++){
      for(let k=Math.max(0,col-1);k<=col+1+Math.ceil(view.cols/8);k++){
        const ids=blocks.get(r*128+k)
        if(ids)for(const i of ids)if(enemies.has(i)&&tracks[i].wave===wave)nearby.push(i)
      }
    }
  }
  function moveEnemies(){
    refresh()
    for(const i of nearby){
      const u=tracks[i],f=u.config
      if(!f){
        if(u.span)u.x=u.a-u.left+u.span-Math.abs((ticks*g.patrol/120+u.left)%(2*u.span)-u.span)
        continue
      }
      if(f.move==='still')continue
      const distance=f.speed/120
      let dx=0,dy=0
      if(f.move==='chase'){
        dx=x-4-u.x;dy=y-3-u.y
        const part=distance/Math.max(distance,Math.hypot(dx,dy))
        dx*=part;dy*=part
      }else if(f.move==='fly'){
        if(g.mode==='up')dy=distance
        else dx=-distance
      }else if(f.move==='sway'&&g.mode==='right')dy=u.sign*distance
      else dx=u.sign*distance
      const range=f.move==='route'?96:f.move==='sway'?48:128
      const nx=u.x+dx,ny=u.y+dy
      const blocked=nx<0||ny<0||nx>w*32-32||ny>h*32-32||
        Math.abs(nx-u.a)>range||Math.abs(ny-u.b)>range||
        solid(nx+3,ny+3)||solid(nx+28,ny+3)||solid(nx+3,ny+28)||solid(nx+28,ny+28)
      if(!blocked){u.x=nx;u.y=ny}
      else if(f.move==='fly'){u.x=u.a;u.y=u.b}
      else u.sign*=-1
    }
  }
  function drawEnemies(){
    for(const i of nearby){
      const u=tracks[i]
      if(u.x+32<camX||u.y+32<camY||u.x>camX+view.cols*32||u.y>camY+view.rows*32)continue
      sprite(map[i],u.x,u.y,g)
      if(u.max>1||u.config?.boss){
        c.fillStyle='#1b122d';c.fillRect(u.x+2,u.y,28,5)
        c.fillStyle=u.config?.boss?'#ffbf43':'#7ef4dc';c.fillRect(u.x+3,u.y+1,26*u.hp/u.max,3)
      }
    }
  }
  function checkGoals(finish){
    const q=g.goals
    if(q.zones)visited.add(Math.floor((y+13)/(32*view.rows))*128+Math.floor((x+12)/(32*view.cols)))
    if(q.finish&&!finish||q.loot&&(!totalItems||remaining)||q.items>totalItems-remaining||
      q.points>levelPoints||q.all&&(!totalEnemies||enemies.size)||q.kills>kills||
      q.boss&&(!totalBosses||bosses)||q.stay*120>ticks||q.zones>visited.size)return
    act(g.goalAction,1,true)
  }
  function goalHud(hud){
    const q=g.goals
    if(q.items)hud.push('Předměty '+(totalItems-remaining)+'/'+q.items)
    if(q.loot&&!rewardCounts.some(o=>o.id==='all'))hud.push('Poklady '+remaining+'/'+totalItems+' zbývá')
    if(q.points)hud.push('Body '+levelPoints+'/'+q.points)
    if(q.kills||q.all)hud.push('Poraz '+kills+'/'+(q.all?totalEnemies:q.kills))
    if(q.boss)hud.push('Boss '+bosses)
    if(q.zones)hud.push('Mapa '+visited.size+'/'+q.zones)
    if(q.stay)hud.push('Vydrž '+Math.max(0,q.stay-Math.floor(ticks/120))+' s')
    if(q.limit)hud.push('Limit '+Math.max(0,q.limit-Math.floor(ticks/120))+' s')
    if(q.clean)hud.push('Bez ztráty')
    if(wave>1)hud.push('Vlna '+wave)
  }
  function solid(a,b){
    return a>=0&&a<w*32&&b>=0&&b<h*32&&roles[Math.floor(b/32)*w+Math.floor(a/32)]==='P'
  }
  // true ukončí aktuální krok. Po změně scény už nelze zpracovat staré kolize.
  function act(action,damage=1,met=false){
    if(combined&&!met&&(action==='next'||action==='win'))return false
    switch(action){
      case 'points':points+=g.reward;levelPoints+=g.reward;break
      case 'life':gainLife(1);break
      case 'speed':speed=Math.min(360,speed+50);break
      case 'jump':jump=Math.min(7,jump+1);break
      case 'open':if(!open)sound.fx('open');open=true;break
      case 'bounce':
        if(platform){vy=-Math.sqrt(2*gravity*64);ground=false}
        else {kick=22;kickX=-facing[0];kickY=-facing[1]}
        break
      case 'reset':spawn();return true
      case 'hurt':
      case 'lose':
        if(shieldTime>0){if(action==='lose'){spawn();return true}return false}
        sound.fx('hurt')
        if(g.goals.clean){end='Ztráta života!';return true}
        shield=ticks+120
        if(g.useLives&&(lives-=damage)<=0){
          lives=g.lives
          if(g.rules.empty==='end'||combined&&g.rules.empty!=='reset'){lives=0;end='Došly životy!';return true}
          return act(g.rules.empty)
        }
        if(action==='lose'){spawn();return true}
        break
      case 'next':
        if(level+1<g.maps.length){level++;load();sound.level(level);sound.fx('level');return true}
        end='Výhra! 🏆';return true
      case 'win':end='Výhra! 🏆';return true
      case 'end':end='Konec hry';return true
    }
    return false
  }
  function enemyEvent(event,i,power=1){
    const action=g.rules[event]
    if((action==='hurt'||action==='lose')&&(ticks<shield||shieldTime>0))return false
    // Bonus patří k této úrovni, proto ho přičteme před případným přechodem.
    act(g.bonus[event])
    if(action!=='damage'&&action!=='remove')return act(action,event==='struck'?power:1)
    if(!enemies.has(i))return false
    const u=tracks[i]
    if(action==='damage'){sound.fx('hit');if((u.hp-=event==='hit'?power:1)>0)return false}
    kills++
    if(u.config?.boss)bosses--
    const reward=u.config?.reward||0
    points+=reward;levelPoints+=reward
    waves[u.wave]--
    sector=-1
    enemies.delete(i);roles[i]=map[i]='.';refresh()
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
    const player=activeShot(),enemy=g.enemyShot
    if(ticks>=nextShot&&(player.control==='auto'||(player.control==='manual'&&(keys.has('Fire')||fireOnce)))){
      launch(player,-1,x+12,y+13);sound.fx('shoot')
      nextShot=ticks+player.interval*.12
    }
    fireOnce=false
    if(enemy.control==='auto'&&ticks%30===0){
      for(const i of nearby){
        const u=tracks[i],a=u.x+16,b=u.y+16
        if(u.config?.fire===false||ticks%((u.config?.interval||enemy.interval)*.12)!==0)continue
        if(visible(a,b))launch(u.config?{...enemy,power:u.config.power}:enemy,i,a,b)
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
      for(const i of nearby){
        const u=tracks[i]
        if(Math.abs(s.x-u.x-16)<16&&Math.abs(s.y-u.y-16)<16){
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
    const clear=(a,b)=>a>=0&&b>=0&&a<=w*32-24&&b<=h*32-26&&!solid(a,b)&&!solid(a+23.99,b)&&!solid(a,b+25.99)&&!solid(a+23.99,b+25.99)
    // V pohledu shora při těsném nájezdu jemně srovnej tělo s volným průchodem.
    // Max. 7 px, pouze po bezpečné cestě a jen při stisku jediné osy.
    if(g.mode==='top'&&!ay&&ax&&!clear(nx,y)){
      const center=Math.round((y-3)/32)*32+3,delta=center-y
      if(Math.abs(delta)<=7&&clear(x,center)&&clear(nx,center))y=center
    }
    const edge=nx+(nx>x?23.99:0)
    if(!solid(edge,y)&&!solid(edge,y+25.99))x=nx
    if(platform){
      if(ground&&(keys.has('ArrowUp')||performance.now()<jumpUntil)){
        vy=-Math.sqrt(2*gravity*(jump*32+0.5))-gravity/240
        jumpUntil=0;sound.fx('jump')
      }
      // V plošinovce šipka dolů zkrátí skok, ale neprojde podlahou.
      if(!ground&&keys.has('ArrowDown')&&!keys.has('ArrowUp'))vy=Math.max(vy,300)
      vy+=gravity/120
    }else vy=ay*speed-sy*120
    let ny=y+vy/120
    if(!platform){
      ny=clamp(ny,h*32-26)
      if(g.auto)ny=Math.max(camY,Math.min(camY+view.rows*32-26,ny))
    }
    if(g.mode==='top'&&!ax&&ay&&!clear(x,ny)){
      const center=Math.round((x-4)/32)*32+4,delta=center-x
      if(Math.abs(delta)<=7&&clear(center,y)&&clear(center,ny))x=center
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
    if(shieldTime>0)shieldTime--
    if(g.timer&&ticks===g.timer*120&&act(g.rules.time))return
    if(g.goals.limit&&ticks>g.goals.limit*120){end='Čas vypršel!';return}
    if(move())return
    moveEnemies()
    if(projectiles())return
    const touching=new Set()
    let finish=false
    for(const i of nearby){
      const u=tracks[i]
      if(x+24<=u.x+4||x>=u.x+28||y+26<=u.y+4||y>=u.y+32)continue
      touching.add(i)
      if(contact.has(i))continue
      const stomp=enabled('stomp')&&vy>0&&feet<=u.y+4.01
      if(enemyEvent(stomp?'stomp':'E',i))return
    }
    // Nehybné předměty jen v políčkách, která protínají hráče.
    const bottom=Math.min(h-1,Math.floor((y+26)/32)),right=Math.min(w-1,Math.floor((x+24)/32))
    for(let r=Math.max(0,Math.floor(y/32));r<=bottom;r++)for(let col=Math.floor(x/32);col<=right;col++){
      const i=r*w+col,t=roles[i],a=col*32,b=r*32
      if(t!=='C'&&t!=='H'&&t!=='F')continue
      if(x+24<=a+4||x>=a+28||y+26<=b+(art.look(map[i])==='H'?12:4)||y>=b+32)continue
      if(t==='F'){finish=true;continue}
      touching.add(i)
      if(contact.has(i))continue
      let action=g.rules[t]
      if(t==='C'){
        const item=map[i],reward=g.treasures?.[item]
        for(const entry of rewardCounts)if(entry.id==='all'||entry.id===item)entry.left--
        map[i]=roles[i]='.';remaining--;if(item===g.requiredTreasure)requiredLeft--;sound.fx('collect')
        if(!reward&&g.shop?.enabled)coins++
        if(reward){
          points+=reward.points;levelPoints+=reward.points;coins+=reward.coins
          gainLife(reward.lives)
          if(action==='points'||action==='life')action='none'
        }
      }
      const moved=act(action)
      if(moved&&action!=='reset')return
      if(t==='C'&&!completed&&pendingItems()===0){completed=true;if(act(g.rules.complete))return}
      if(moved)return
    }
    contact=touching
    if(!scored&&levelPoints>=g.threshold){
      scored=true
      if(act(g.rules.score))return
    }
    const reached=finish&&!portalLocked()
    if(combined)checkGoals(reached)
    else if(reached)act(g.rules.F)
  }
  function loop(now){
    time=Math.max(time,now-100)
    if(paused)time=now
    while(time<now&&!end){step();time+=1000/120}
    draw(g,map,false,camX,camY)
    const hud=[end||'Úroveň '+(level+1)]
    if(g.useLives)hud.push('♥ '+lives+'/'+(g.maxLives??99))
    if(g.shop?.enabled||coins)hud.push('🪙 '+coins)
    if(combined)goalHud(hud)
    if(g.showScore&&!g.goals.points)hud.push('Body '+points)
    if(g.rules.score!=='none'&&!scored)hud.push(levelPoints+'/'+g.threshold)
    if((g.all||g.rules.complete!=='none')&&!g.goals.loot&&!rewardCounts.some(o=>o.id===(g.requiredTreasure||'all')))hud.push(g.requiredTreasure?art.label(g.requiredTreasure,g)+' '+requiredLeft+'/'+requiredTotal+' zbývá':'Zbývá '+remaining+'/'+totalItems)
    if(g.timer)hud.push(Math.max(0,g.timer-Math.floor(ticks/120))+' s')
    const text=hud.join(' · ')
    const score=$('#score')
    if(score.textContent!==text)score.textContent=text
    rewardHUD();shieldButton()
    if(end){
      document.dispatchEvent(new CustomEvent('gameover',{detail:end}))
      sound.finish();sound.fx(end.startsWith('Výhra')?'win':'lose')
      if($('#shop'))$('#shop').disabled=true
      c.fillStyle='#151435ed';c.fillRect(80,94,288,66)
      c.fillStyle='white';c.font='bold 23px system-ui';c.textAlign='center';c.fillText(end,224,135)
    }else frame=requestAnimationFrame(loop)
  }
  function stop(){
    cancelAnimationFrame(frame);keys.clear();fireOnce=false;jumpUntil=0;g=null
    paused=false;if(shopDialog.open)shopDialog.close();sound.stop()
  }
  function start(data,n=0){
    stop()
    g=data;w=g.width;h=g.height;view=viewport(g);platform=g.mode==='platform'
    combined=Object.keys(g.goals).length>0
    shieldStock=[];shieldTime=0;equippedAccessory=equippedWeapon=null
    level=n;lives=Math.min(g.lives,g.maxLives??99);points=coins=speedBonus=jumpBonus=0;owned=new Set();hero=g.hero;tint=g.tint;paused=false;end='';load()
    sound.start(g.audio,level)
    const shop=$('#shop'),toggle=$('#sound-toggle'),shieldUse=$('#shield-use')
    if(shieldUse)shieldUse.onclick=useShield
    if(shop){shop.hidden=!g.shop?.enabled;shop.disabled=false;shop.onclick=showShop}
    if(toggle){toggle.hidden=!g.audio||((g.audio.track==='off'&&!g.audio.levels.some(t=>t&&t!=='off'))||!g.audio.musicVolume)&&!g.audio.effectsVolume;toggle.textContent='🔊 Zvuk';toggle.onclick=()=>toggle.textContent=sound.toggle()?'🔊 Zvuk':'🔇 Zvuk'}
    $('#again').onclick=()=>start(data,n)
    controls()
    time=performance.now();loop(time)
  }
  function gainLife(count){
    if(!g.useLives||!count)return
    const next=Math.min(g.maxLives??99,lives+count)
    if(next>lives){lives=next;sound.fx('life')}
  }
  function rewardHUD(){
    const el=$('#treasure-hud')
    if(!el)return
    el.hidden=!rewardCounts.length
    const text=rewardCounts.map(entry=>{
      const name=entry.id==='all'?'Poklady':art.label(entry.id,g)
      return [name,entry.left,entry.total]
    })
    const stamp=JSON.stringify(text)
    if(stamp===rewardText)return
    rewardText=stamp;el.replaceChildren()
    for(const [name,left,total] of text){
      const item=document.createElement('span')
      item.textContent=(total&&!left?'✓ ':'')+name+' · zbývá '+left+' z '+total
      item.className='reward-count'+(total&&!left?' complete':'')
      el.append(item)
    }
  }
  function shieldButton(){
    const b=$('#shield-use')
    if(!b)return
    b.hidden=!shieldStock.length&&!shieldTime
    b.disabled=!!end||!shieldStock.length||shieldTime>0
    const text=shieldTime>0?'🛡 '+Math.ceil(shieldTime/120)+' s':'🛡 '+shieldStock.length+'×'
    if(b.textContent!==text)b.textContent=text
    b.title=shieldTime>0?'Štít je zapnutý':'Použít štít ('+(shieldStock[0]||0)+' s)'
    b.setAttribute('aria-label',b.title)
  }
  function useShield(){
    if(!g||paused||end||shieldTime||!shieldStock.length)return
    shieldTime=120*shieldStock.shift()
    sound.fx('equip');shieldButton()
  }
  function leaveShop(){
    if(!paused)return
    paused=false;keys.clear();time=performance.now()
  }
  function showShop(){
    if(!g||end||!g.shop?.enabled)return
    paused=true;keys.clear();fireOnce=false;jumpUntil=0;sound.fx('open')
    const add=(parent,tag,text='')=>{
      const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
    }
    shopDialog.scrollTop=0
    function renderShop(){
      const scroll=shopDialog.scrollTop||0
      shopDialog.replaceChildren()
      add(shopDialog,'h2','🛍 Obchůdek')
      const balance=add(shopDialog,'div');balance.className='shop-balance'
      add(balance,'p','🪙 '+coins+' · Pouze mince nasbírané ve hře')
      const resume=add(balance,'button','Pokračovat ve hře');resume.className='shop-resume'
      resume.onclick=()=>{leaveShop();shopDialog.close()}
      const stock=shieldStock.length?'Zásoba štítů: '+shieldStock.map(s=>s+' s').join(', ')+'. ':''
      if(g.shop.items.some(o=>o.kind==='shield'))add(shopDialog,'p',stock+'Štít koupíš do zásoby. Ve hře klepni na 🛡 (nebo stiskni B), až ho potřebuješ.')
      const groups=[
        ['♥ Životy a ochrana',['life','shield']],
        ['⚡ Vylepšení',['speed','jump']],
        ['🧶 Zbraně',['weapon']],
        ['🎭 Převleky a barvy',['skin','tint','accessory']]
      ]
      // Stejný převlek/barvu prodávej jen jednou, za nejnižší cenu.
      const cosmeticKey=item=>item.kind==='skin'?'skin:'+item.image:item.kind==='tint'?'tint:'+item.tint:item.kind==='accessory'?'accessory:'+item.accessory:item.kind==='weapon'?'weapon:'+item.weapon:null
      const available=g.shop.items.map((item,i)=>({item,i})).filter(({item,i})=>{
        if(item.kind==='life'&&!g.useLives||item.kind==='jump'&&!platform)return false
        const key=cosmeticKey(item)
        return !key||!g.shop.items.some((other,j)=>cosmeticKey(other)===key&&(other.price<item.price||other.price===item.price&&j<i))
      })
      for(const [title,kinds] of groups){
        const offers=available.filter(({item})=>kinds.includes(item.kind))
        if(!offers.length)continue
        add(shopDialog,'h3',title)
        const grid=add(shopDialog,'div');grid.className='shop-grid'
        for(const {item,i} of offers){
          const box=add(grid,'div');box.className='shop-offer'
          const amount=item.amount??1,seconds=item.seconds??5
          const weapon=art.weapons[item.weapon],gear=art.accessories[item.accessory]
          const effects={weapon:weapon?'Síla '+weapon.power+' · střelba každých '+(weapon.interval/1000).toLocaleString('cs')+' s · tlačítko Střelba / X':'',accessory:'Doplněk ke stejnému hrdinovi',life:'+'+amount+' ♥ život'+(amount===1?'':amount<5?'y':'ů'),skin:'Vzhled: '+(item.kind==='skin'?art.label(item.image,g):''),tint:'Nová barva',speed:'Trvale rychlost +50',jump:'Trvale skok +1',shield:'Štít na '+seconds+' s · použij později'}
          const cosmetic=['skin','tint','accessory'].includes(item.kind),reusable=cosmetic||item.kind==='weapon'
          if(cosmetic){
            const pic=add(box,'canvas');pic.width=pic.height=48
            icon(pic,item.kind==='skin'?item.image:hero,{...g,tint:item.kind==='tint'?item.tint:item.kind==='accessory'?tint:0})
            if(item.kind==='accessory')art.paint(pic.getContext('2d')).accessory(item.accessory,0,0)
          }else if(weapon){
            const pic=add(box,'canvas');pic.width=pic.height=48;icon(pic,weapon.image,g)
          }else{
            const pic=add(box,'span',{life:amount===1?'🍔':amount<=3?'🍕':'🍱',shield:seconds<=5?'🫧':'🛡',speed:'🧦',jump:'🐸'}[item.kind]);pic.className='shop-icon'
          }
          const detail=add(box,'div');add(detail,'strong',item.name||weapon?.name||gear?.name||(item.kind==='skin'?art.label(item.image,g):effects[item.kind]))
          add(detail,'small',effects[item.kind]+(cosmetic?' · zůstává mezi úrovněmi':''))
          const has=owned.has(i)
          const full=item.kind==='life'&&lives>=(g.maxLives??99)
          const notEnoughRoom=item.kind==='life'&&(g.maxLives??99)-lives<amount
          const maxed=item.kind==='speed'&&speed>=360||item.kind==='jump'&&jump>=7
          const fixed=has&&!reusable
          const equipped=item.kind==='accessory'&&item.accessory===equippedAccessory||item.kind==='weapon'&&item.weapon===equippedWeapon
          const noTint=item.kind==='tint'&&art.look(hero)[0]!=='A'
          const stockFull=item.kind==='shield'&&shieldStock.length>=5
          const b=add(box,'button',noTint?'Barva jen pro hrdiny z knihovny':fixed?'Zakoupeno':equipped?'Nasazeno':has?'Nasadit':full?'Plný počet životů':notEnoughRoom?'Chybí méně než '+amount+' životů':stockFull?'Zásoba plná (5)':maxed?'Maximum dosaženo':'Koupit · '+item.price+' 🪙')
          b.disabled=noTint||full||notEnoughRoom||maxed||fixed||equipped||stockFull||(!has&&coins<item.price)
          if(!has&&coins<item.price){b.title='Chybí '+(item.price-coins)+' mincí';add(detail,'small',b.title)}
          b.onclick=()=>{
            if(b.disabled)return
            if(!has){
              if(coins<item.price)return
              coins-=item.price
              if(!['life','shield'].includes(item.kind))owned.add(i)
              sound.fx('buy')
            }
            if(item.kind==='life')gainLife(amount)
            else if(item.kind==='skin'){hero=item.image;tint=0}
            else if(item.kind==='tint')tint=item.tint
            else if(item.kind==='accessory')equippedAccessory=item.accessory
            else if(item.kind==='weapon'){equippedWeapon=item.weapon;nextShot=ticks;controls()}
            else if(item.kind==='speed'){speedBonus+=50;speed=Math.min(360,speed+50)}
            else if(item.kind==='jump'){jumpBonus++;jump=Math.min(7,jump+1)}
            else if(item.kind==='shield')shieldStock.push(seconds)
            if(reusable)sound.fx('equip')
            shieldButton();renderShop()
          }
        }
      }
      if(!available.length)add(shopDialog,'p','V tomto typu hry zatím není vhodná nabídka.')
      const footer=add(shopDialog,'div');footer.className='shop-footer'
      add(footer,'button','Původní vzhled').onclick=()=>{hero=g.hero;tint=g.tint;equippedAccessory=null;renderShop()}
      if(equippedWeapon)add(footer,'button','Odložit zbraň').onclick=()=>{equippedWeapon=null;controls();renderShop()}
      shopDialog.scrollTop=scroll
    }
    renderShop();if(!shopDialog.open)shopDialog.showModal()
  }
  shopDialog.addEventListener('close',()=>{if(!shopDialog.open)leaveShop()})
  function controls(){
    const manual=activeShot().control==='manual'
    $('#fire').hidden=!manual
    $('#fire').title=equippedWeapon?art.weapons[equippedWeapon].name+' (X)':'Střelba (X)'
    $('#fire').setAttribute('aria-label',$('#fire').title)
    $('#down').hidden=false
    $('#up').textContent='▲'
    $('#up').setAttribute('aria-label',platform?'Skok':'Nahoru')
    $('#up').title=platform?'Skok':'Nahoru'
    $('#down').setAttribute('aria-label',platform?'Rychle dolů':'Dolů')
    $('#down').title=platform?'Rychlejší sestup po skoku':'Dolů'
  }
  for(const event of ['keydown','keyup'])window.addEventListener(event,e=>{
    if(!g||paused||end)return
    if(e.code==='KeyB'){if(event==='keydown'&&!e.repeat)useShield();e.preventDefault();return}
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
      if(paused)return
      btn.setPointerCapture(e.pointerId);keys.add(key)
      if(key==='ArrowUp')jumpUntil=performance.now()+140
      if(key==='Fire')fireOnce=true
    }
    btn.onlostpointercapture=btn.onpointercancel=btn.onpointerup=()=>keys.delete(key)
    btn.oncontextmenu=e=>e.preventDefault()
  })
  return {start,stop,draw,icon,viewport}
}
