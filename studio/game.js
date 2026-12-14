// Jedna dlaždice má 32 kreslicích bodů. Stejná funkce se přibalí k hotové hře.
function engine(){
  const $=s=>document.querySelector(s), canvas=$('canvas'), c=canvas.getContext('2d')
  c.scale(2,2)
  const palettes=[
    ['#503593','#ff9991','#854b9c','#413775','#142850','#61efb3'],
    ['#090d40','#6949ac','#503e92','#302d69','#191b49','#83dbff'],
    ['#295ba0','#ffcf93','#9577ae','#574775','#292448','#fbc35b'],
    ['#db5268','#ffe591','#ef885c','#b34456','#562948','#ffd373']
  ]
  function box(color,x,y,w,h){
    c.fillStyle=color
    c.fillRect(Math.round(x),Math.round(y),w,h)
  }
  function disk(color,x,y,r){
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,Math.PI*2)
    c.fill()
  }
  function landscape(world){
    const [top,bottom,far,near,dark]=palettes[world]
    const sky=c.createLinearGradient(0,0,0,220)
    sky.addColorStop(0,top)
    sky.addColorStop(1,bottom)
    box(sky,0,0,448,256)
    for(let i=0;i<78;i++){
      let x=i*157%448,y=i*i*17%143
      box('#fff9dcaa',x,y,1,1)
      if(i%9===0){box('white',x-2,y,5,1);box('white',x,y-2,1,5)}
    }
    for(let i=4;i>0;i--)disk('#ffdc9320',339,84,24+i*8)
    disk(world===1?'#bdfaff':'#fff3b1',339,84,26)
    if(world===1){c.strokeStyle='#ffbeed';c.lineWidth=4;c.beginPath();c.ellipse(339,84,44,7,-.32,0,7);c.stroke()}
    for(let j=0;j<3;j++){
      const color=[far,near,dark][j]
      for(let x=0;x<448;x+=2){
        let y=148+j*35+22*Math.sin(x/34+j*4)+13*Math.cos(x/57)
        box(color,x,y,2,256-y+1)
        if(world===0 && x%14===0){
          let h=14+x*7%25
          box(color,x,y-h,3,h+8)
          for(let k=0;k<3;k++)for(let n=0;n<10;n++)box(color,x-n,y-h+k*6+n,2*n+2,2)
        }
        if(world===2 && x%68===0){
          box(color,x,y-46,23,85)
          for(let k=0;k<4;k++)box(color,x+k*6,y-51,5,6)
          box('#ffdd81',x+9,y-36,4,10)
        }
        if(world===3 && x%94===0){box(color,x,y-37,6,47);box(color,x-7,y-23,19,5);box(color,x-7,y-30,4,10)}
      }
    }
  }
  function tile(t,x,y,g){
    c.save()
    c.translate(Math.round(x),Math.round(y))
    if(t==='P'){
      box('#211939',0,0,32,32);box('#503969',1,5,30,25)
      box('#342450',2,14,28,2);box('#342450',10,16,2,14);box('#342450',23,6,2,9)
      box(palettes[g.world][5],0,0,32,6);box('#fff9',0,0,32,2)
      box(palettes[g.world][5],4,6,6,3)
    }
    if(t==='C'){
      disk('#a94d25',16,17,11);disk('#ffcf23',16,15,10);disk('#ff9417',16,15,7)
      box('#fff17d',14,10,4,10);box('white',9,7,5,3)
    }
    if(t==='F'){
      box('white',6,2,3,30);box('#ff3868',9,3,20,13);box('white',12,6,5,5);box('white',17,11,5,5)
    }
    if(t==='H')for(let i=0;i<3;i++)for(let j=0;j<5;j++)box(j===0?'white':'#ff5169',5+i*10-j,12+j*4,2*j+2,4)
    if(t==='S'||t==='E'){
      const bad=t==='E',color=bad?'#ff4669':['#64ffff','#ffad45','#b5ff51'][g.hero]
      box('#201736',4,9,24,20);box('#201736',2,13,28,12)
      for(let a of [6,21]){
        box(color,a,27,6,4)
        box(color,a,bad?4:6,5,8)
      }
      if(!bad && g.hero===0){box(color,15,2,2,10);box('#ffdd54',13,1,6,5)}
      if(!bad && g.hero===2){box(color,4,1,6,12);box(color,22,1,6,12)}
      box(color,6,10,20,16);box(color,4,13,24,10);box('#221b41',7,14,18,9)
      for(let a of [10,19])box('white',a,bad?18:16,3,bad?3:5)
    }
    if(t==='.') {box('#ff8cbb',5,9,22,15);box('white',5,9,9,15)}
    c.restore()
  }
  function icon(el,t,g){
    c.save();c.clearRect(0,0,32,32);tile(t,0,0,g)
    el.getContext('2d').drawImage(canvas,0,0,64,64,0,0,64,64)
    c.restore()
  }
  let g,map,level,x,y,vy,ground,points,lives,end,frame,time
  const keys=new Set()
  const background=document.createElement('canvas')
  background.width=896
  background.height=512
  let lastWorld=-1,jumpUntil=0
  function draw(data,board,editing=true){
    if(lastWorld!==data.world){
      landscape(data.world)
      background.getContext('2d').drawImage(canvas,0,0)
      lastWorld=data.world
    }
    c.drawImage(background,0,0,448,256)
    board.forEach((t,i)=>{
      const a=i%14*32,b=Math.floor(i/14)*32
      if(editing){box('#ffffff32',a,b,32,1);box('#ffffff32',a,b,1,32)}
      if(t!=='.'&&(editing||t!=='S'))tile(t,a,b,data)
    })
    if(!editing)tile('S',x-4,y-6,g)
  }
  function spawn(){
    const i=map.indexOf('S')
    x=i%14*32+4;y=Math.floor(i/14)*32+6;vy=0;ground=false
  }
  function load(){
    map=g.maps[level].slice();spawn()
  }
  function solid(a,b){
    return b>=0 && map[Math.floor(b/32)*14+Math.floor(a/32)]==='P'
  }
  // Pevný krok 1/120 s. Vodorovné a svislé kolize řešíme zvlášť.
  function step(){
    const dx=(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*g.speed/120
    let nx=Math.max(0,Math.min(424,x+dx))
    const edge=nx+(dx>0?23.99:0)
    if(!solid(edge,y)&&!solid(edge,y+25.99))x=nx
    if(ground&&(keys.has('ArrowUp')||performance.now()<jumpUntil)){
      // Rezerva na zaokrouhlení v pevném kroku, aby šlo vyskočit na zvolený počet polí.
      vy=-Math.sqrt(2*g.gravity*(g.jump*32+0.5))-g.gravity/240
      jumpUntil=0
    }
    vy+=g.gravity/120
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
    let hurt=y>256,finish=false
    map.forEach((t,i)=>{
      const a=i%14*32,b=Math.floor(i/14)*32
      if(x+24<=a+4||x>=a+28||y+26<=b+(t==='H'?12:4)||y>=b+32)return
      if(t==='C'){map[i]='.';points+=g.reward}
      if(t==='H'||t==='E')hurt=true
      if(t==='F')finish=true
    })
    if(hurt){
      if(--lives)spawn()
      else end='Došly životy!'
    }else if(finish&&(!g.all||!map.includes('C'))){
      if(level+1===g.maps.length)end='Výhra! 🏆'
      else {level++;load()}
    }
  }
  function loop(now){
    time=Math.max(time,now-100)
    while(time<now&&!end){step();time+=1000/120}
    draw(g,map,false)
    $('#score').textContent=(end||'Úroveň '+(level+1))+' · ♥ '+lives+' · Body '+points+(g.all?' · Zbývá mincí '+map.filter(t=>t==='C').length:'')
    if(end){
      box('#151435ed',80,94,288,66)
      c.fillStyle='white';c.font='bold 23px system-ui';c.textAlign='center';c.fillText(end,224,135)
    }else frame=requestAnimationFrame(loop)
  }
  function stop(){
    cancelAnimationFrame(frame);keys.clear();jumpUntil=0;g=null
  }
  function start(data,n=0){
    stop();g=data;level=n;lives=g.lives;points=0;end='';load()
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
