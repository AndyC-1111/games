// Veškeré texty od dětí patří jen do textContent nebo value.
function node(parent,type,text,cls){
  const el=document.createElement(type)
  if(text!==undefined)el.textContent=text
  if(cls)el.className=cls
  parent.append(el)
  return el
}
function field(parent,title,value,change){
  const input=node(node(parent,'label',title),'input')
  input.maxLength=40;input.value=value;input.spellcheck=false;input.autocomplete='off'
  input.oninput=()=>change(input.value)
  return input
}
function menu(parent,title,entries,value,change){
  const label=node(parent,'label',title)
  const s=node(label,'select')
  for(const [k,text] of entries)s.add(new Option(text,k,false,k===value))
  s.onchange=()=>change(entries[s.selectedIndex][0])
  return s
}
function popup(id,title,cancel){
  const el=$(id)
  el.replaceChildren()
  const nav=node(el,'nav')
  node(nav,'strong',title)
  if(id==='wizard'||id==='painter'){
    const full=node(nav,'button')
    full.dataset.full=''
    full.hidden=true
    el.dispatchEvent(new Event('controls',{bubbles:true}))
  }
  button(nav,'✕ Zavřít',cancel||(()=>el.close()))
  if(!el.open)el.showModal()
  el.scrollTop=0
  return el
}
function preview(parent,t,g){
  const el=document.createElement('canvas')
  if(typeof t==='number'){
    el.width=448;el.height=256;el.className='world'
    art.paint(el.getContext('2d')).landscape(t,parent.classList.contains('portrait')?g.backdrop:{mode:'world',strength:g.backdrop?.strength??1})
  }else{
    el.width=el.height=64
    game.icon(el,t,g)
  }
  parent.prepend(el)
}
function gallery(parent,group,g,current,choose,subset){
  const grid=node(parent,'div','',group==='world'?'gallery scenes':'gallery')
  const entries=subset|| (group==='world'?art.worlds.map((_,i)=>i):group==='U'?[]:
    art.catalog[group].map((_,i)=>art.code(group,i)))
  if(!subset)g.art.forEach((a,i)=>{if(group==='U'||a.role===group)entries.push('U'+i)})
  if(!entries.length)node(grid,'p','Zatím tu nic není. Zkus „Nakreslit“.')
  for(const t of entries){
    const text=group==='world'?art.worlds[t]:art.label(t,g)
    const b=button(grid,text,()=>{
      grid.querySelector('.active')?.classList.remove('active')
      b.classList.add('active');choose(t)
      if(parent.id==='sheet'&&group!=='world')parent.scrollTop=0
    },current===t)
    preview(b,t,g)
  }
}
function swatches(parent,selected,change){
  const grid=node(parent,'div','','swatches')
  const names=['','Inkoust','Bílá','Červená','Oranžová','Žlutá','Limetka','Zelená','Tyrkysová','Modrá','Fialová','Šeříková','Růžová','Hnědá','Kaštanová','Šedá']
  art.colors.forEach((color,i)=>{
    if(!i)return
    const b=button(grid,'',()=>{
      grid.querySelector('.active')?.classList.remove('active')
      b.classList.add('active');change(i)
    },selected===i)
    b.style.background=color;b.setAttribute('aria-label',names[i]);b.title=names[i]
  })
  return grid
}
const scrollChoices=[[false,'Podle mě'],[true,'Automaticky']]
function wizard(first=false){
  const draft=fresh(),el=$('wizard')
  let step=0,style='blank',hazard='.',enemy='.',task='finish',win='next',values=defaults(draft)
  let heroChosen=false,worldChosen=false
  const finish=()=>{
    const result=structuredClone(draft)
    result.name=draft.name.trim()||'Moje hra'
    let chosen
    try{
      chosen=prepare(result,style,task,values,win,hazard,enemy)
      project(result)
    }catch(error){alert(error.message);return}
    el.close()
    if(first)data.items[0]=result
    const firstTool=style==='blank'?'P':chosen!=='.'?chosen:hazard==='.'?'C1':hazard
    openGame(first?0:data.items.push(result)-1,firstTool,hazard)
    if(chosen!=='.')slots.E=chosen
    render()
  }
  function show(){
    popup('wizard','Nová hra · '+(step+1)+' / 4',first?finish:null)
    const body=node(el,'section')
    if(step===0){
      field(body,'Jak se tvoje hra bude jmenovat?',draft.name,v=>draft.name=v).onfocus=e=>e.target.select()
      node(body,'h3','Jak se chceš pohybovat?')
      const types=node(body,'div','','types')
      const examples={
        platform:['M2 25h8m12-8h8M5 19C8 3 19 1 25 11m-7-1 7 1 1-7','Běhej a skákej.'],
        up:['M16 21V4m-7 7 7-7 7 7M9 22v5m14-7v4m-7 2v3','Stoupej jako bublina.'],
        right:['M10 16h18m-7-7 7 7-7 7M5 9h6m-4 14h6m-11-7h3','Leť do strany jako pták.'],
        top:['M16 3v26M3 16h26M12 7l4-4 4 4M7 12l-4 4 4 4m5 5 4 4 4-4m5-13 4 4-4 4','Prozkoumej bludiště.']
      }
      const settings=node(body,'div','','mapSetup')
      function setup(){
        settings.replaceChildren()
        const route=draft.mode==='platform'
        menu(settings,'Mapa',[['blank','Prázdná – všechno postavím'],['path',route&&draft.height<=12?'Ukázka – rovná cesta':'Ukázka – cesta'],
          ['stairs',route?'Ukázka – schody':'Ukázka – slalom']],style,v=>style=v)
        const options=sizeMenu(draft.mode)
        menu(settings,'Velikost',options,draft.width+' × '+draft.height,v=>{
          ;[draft.width,draft.height]=v.split(' × ').map(Number)
          draft.auto=false;values=defaults(draft)
          if(task==='zones'&&areas(draft)===1)task='finish'
          setup()
        }).id='mapSize'
        if(flying(draft)){
          menu(settings,'Moje střelba',[['off','Bez střelby'],['manual','Tlačítkem nebo X'],['auto','Automaticky']],
            draft.playerShot.control,v=>draft.playerShot.control=v).id='wizardFire'
          menu(settings,'Nepřátelé',[['off','Nestřílejí'],['auto','Střílejí']],draft.enemyShot.control,
            v=>draft.enemyShot.control=v).id='wizardEnemyFire'
        }
        if(canScroll(draft)){
          menu(settings,'Posun světa',scrollChoices,draft.auto,v=>draft.auto=v).id='scrollMode'
          node(settings,'p','Při automatickém letu se vezeš s mapou. Vyhýbej se zdem.')
        }
      }
      for(const [key,title] of Object.entries(modes)){
        const [icon,hint]=examples[key]
        const b=button(types,'',()=>{
          if(key===draft.mode)return
          draft.mode=key;draft.auto=false
          draft.width=key==='right'?42:14;draft.height=key==='up'?24:8
          if(!heroChosen)draft.hero=tips[key].A[0]
          if(!worldChosen)draft.world=tips[key].world[0]
          if(!flying(draft))draft.playerShot.control=draft.enemyShot.control='off'
          values=defaults(draft);task='finish'
          for(const el of types.children)el.setAttribute('aria-pressed',el===b)
          setup()
        })
        b.dataset.mode=key;b.setAttribute('aria-pressed',key===draft.mode)
        const ns='http://www.w3.org/2000/svg'
        const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
        svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true')
        path.setAttribute('d',icon);svg.append(path);b.append(svg)
        node(b,'b',title);node(b,'small',hint)
      }
      setup()
      node(body,'p','Do názvů nepiš osobní údaje. Obrázky i pravidla můžeš kdykoliv změnit.')
    }
    if(step===1){
      node(body,'h3','Kdo bude hlavním hrdinou?')
      field(body,'Jméno hrdiny (pokud chceš)',draft.heroName,v=>draft.heroName=v)
      artworkPicker(body,draft,'A',art.look(draft.hero),t=>{
        draft.hero=art.assign(t,'A',draft);heroChosen=true
      })
      node(body,'p','V dílně si můžeš hrdinu i nakreslit.')
    }
    if(step===2){
      node(body,'h3','Kde se hra bude odehrávat?')
      artworkPicker(body,draft,'world',draft.world,t=>{draft.world=t;worldChosen=true})
    }
    if(step===3){
      node(body,'h3',modes[draft.mode]+' · Jak vyhraješ?')
      const options=tasks(draft),params=node(body,'div')
      const taskMenu=menu(params,'Úkol',options,task,v=>{task=v;fields()})
      taskMenu.id='task'
      const valuesBox=node(params,'div','','pairs')
      function fields(){
        valuesBox.replaceChildren()
        const current=options.find(([id])=>id===task)
        for(const k of current[2]){
          const field=goalFields(draft)[k]
          if(field)countInput(valuesBox,field[0],values[k],k==='zones'?2:1,field[1],v=>values[k]=v).id='target-'+k
        }
        if(task!=='free')menu(valuesBox,'Po splnění',[['next','Na další úroveň'],['win','Vyhrát celou hru']],win,v=>win=v)
        else node(valuesBox,'p','Až budeš chtít, nastav si výhru v Pravidlech.')
        if(current[2].some(k=>['boss','all','kills'].includes(k))){
          node(valuesBox,'p',draft.playerShot.control==='off'?'Bez střelby porazíš nepřítele dotykem.':'Tref nepřítele střelou.')
        }
      }
      fields()
      node(body,'h3','Koho a co na cestě potkáš?')
      const pair=node(body,'div','','pairs')
      function pick(r,title,value,set){
        const b=button(pair,'',()=>{
          const el=popup('sheet',title)
          function choose(t){
            value=t==='.'?t:art.assign(t,r,draft)
            set(value);el.close();refresh()
          }
          button(el,'Zatím nic',()=>choose('.'))
          artworkPicker(el,draft,r,art.look(value),choose)
        })
        b.dataset.pick=r
        function refresh(){
          b.replaceChildren()
          node(b,'b',title)
          node(b,'div',value==='.'?'＋ Vybrat':art.label(value,draft))
          if(value!=='.')preview(b,value,draft)
        }
        refresh()
      }
      pick('E','Nepřítel',enemy,v=>enemy=v)
      pick('H','Překážka',hazard,v=>hazard=v)
      node(body,'p',style==='blank'?'Prázdná mapa zůstane tvoje. Vlož start a potřebné dílky.':'Ukázku můžeš přestavět. Pro úkol s nepřáteli ti jednoho vybereme, pokud žádného nezvolíš.')
    }
    const nav=node(el,'nav')
    if(step)button(nav,'← Zpět',()=>{step--;show()})
    if(step<3)button(nav,'Přeskočit',finish)
    button(nav,step===3?'Dokončit':'Dále →',()=>{if(step===3)finish();else{step++;show()}}).className='gold'
    el.scrollTop=0
  }
  el.oncancel=first?e=>{e.preventDefault();finish()}:null
  show()
}
function use(t,record=true){
  const r=art.role(t,p)
  recent(p,t);brush=null
  if(r==='A'){
    if(record&&p.hero!==t)remember()
    if(p.hero!==t)p.tint=0
    p.hero=t;tab=1
  }
  else {slots[r]=t;tool=t;tab=0;pan=false}
  $('sheet').close();render()
}
function library(group){
  const el=popup('sheet','Knihovna')
  const primary=group==='A'?p.hero:slots[group]
  const current=node(el,'div')
  function detail(value){
    const t=art.look(value)
    current.replaceChildren()
    const row=node(current,'nav','','current')
    preview(row,t,p)
    const input=node(row,'input')
    input.value=art.label(t,p);input.maxLength=40;input.setAttribute('aria-label','Název obrázku')
    const custom=t[0]==='U'
    const star=button(row,'',()=>{
      remember()
      if(p.stars.includes(t))p.stars.splice(p.stars.indexOf(t),1)
      else p.stars.push(t)
      stars();save()
    })
    function stars(){
      star.textContent=p.stars.includes(t)?'★ Oblíbené':'☆ Oblíbit'
      star.setAttribute('aria-pressed',p.stars.includes(t))
    }
    stars()
    if(custom)button(row,'✎ Upravit',()=>painter(art.role(t,p),Number(t.slice(1))))
    const start=art.role(t,p)==='S'
    let role=start?'S':group==='S'?art.role(t,p):group
    const types=Object.entries({A:'Hrdina',E:'Nepřítel',P:'Plošina nebo zeď',H:'Nebezpečí',C:'Poklad',D:'Dekorace',F:'Cíl'})
    const actions=node(current,'div','','pairs')
    menu(actions,'Použít jako',start?[['S','Start']]:types,role,v=>role=v).id='useAs'
    button(actions,'Použít',()=>{
      remember()
      const name=input.value.trim()
      if(name&&name!==art.label(t,p)){
        if(custom)p.art[Number(t.slice(1))].name=name
        else p.names[t]=name
      }
      use(art.assign(t,role,p),false)
    }).className='gold'
  }
  detail(primary)
  artworkPicker(el,p,group,art.look(primary),detail)
  button(el,'✎ Nakreslit',()=>painter(group))
}
function painter(role,index=-1,choose=null){
  if(index<0&&p.art.length>=40)return alert('Tahle hra už má 40 obrázků. Uprav některý z nich.')
  const el=popup('painter','Moje kresba',discard)
  el.oncancel=e=>{e.preventDefault();discard()}
  function discard(){
    if(pixels.join('')===(old?.pixels||'0'.repeat(256))||confirm('Zavřít kresbu bez uložení?'))el.close()
  }
  const old=p.art[index]
  let pixels=old?old.pixels.split(''):Array(256).fill('0')
  let color='8',mode='Tužka',pointer=null,last=null
  const history=[]
  const grid=node(el,'div')
  grid.id='studioArt'
  const canvas=node(grid,'canvas')
  canvas.id='pixels';canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  const side=node(grid,'div')
  const bar=node(side,'nav')
  const setTool=t=>{
    mode=t
    for(const b of bar.children)b.classList.toggle('active',b.textContent===t)
  }
  for(const t of ['Tužka','Guma','Výplň'])button(bar,t,()=>setTool(t),mode===t)
  swatches(side,8,i=>{color=i.toString(16);if(mode==='Guma')setTool('Tužka')})
  const undo=button(side,'↶ Zpět',()=>{pixels=history.pop();draw()})
  button(side,'Vymazat vše',()=>{rememberPixels();pixels.fill('0');draw()})
  node(side,'p','Šachovnice je průhledná. Výplň obarví spojená políčka.')
  const name=field(side,'Název obrázku',old?.name||'Můj obrázek',()=>{})
  const options=Object.keys(categories).map(k=>[k,k==='A'?'Hrdina':tiles[k]])
  const select=menu(side,'Co bude obrázek dělat?',options,role,v=>role=v)
  select.disabled=!!old||!!choose
  if(choose)select.parentNode.hidden=true
  if(old)node(side,'p','Upravený obrázek se změní všude v této hře.')
  button(el,'Uložit a použít',()=>{
    if(!pixels.some(v=>v!=='0'))return alert('Nejdřív něco nakresli.')
    remember()
    const obj={role,name:name.value.trim()||'Můj obrázek',pixels:pixels.join('')}
    if(old)p.art[index]=obj
    else index=p.art.push(obj)-1
    el.close()
    if(choose)choose('U'+index)
    else use('U'+index,false)
  }).className='gold'
  function rememberPixels(){
    history.push(pixels.slice())
    if(history.length>60)history.shift()
  }
  function draw(){
    pixels.forEach((v,i)=>{
      const x=i%16,y=Math.floor(i/16)
      ctx.fillStyle=art.colors[parseInt(v,16)]
      if(v==='0')ctx.fillStyle=(x+y)%2?'#60627b':'#494c68'
      ctx.fillRect(x*32,y*32,32,32)
      ctx.strokeStyle='#ffffff33';ctx.strokeRect(x*32,y*32,32,32)
    })
    undo.disabled=!history.length
  }
  function fill(start){
    const before=pixels[start],stack=[start]
    if(before===color)return
    while(stack.length){
      const i=stack.pop()
      if(pixels[i]!==before)continue
      pixels[i]=color
      stack.push(i-16,i+16)
      if(i%16)stack.push(i-1)
      if(i%16<15)stack.push(i+1)
    }
  }
  function mark(e){
    const rect=canvas.getBoundingClientRect()
    const x=Math.floor(16*(e.clientX-rect.left)/rect.width),y=Math.floor(16*(e.clientY-rect.top)/rect.height)
    if(x<0||x>=16||y<0||y>=16){last=null;return}
    if(mode==='Výplň')fill(y*16+x)
    else{
      const a=last||{x,y},dx=x-a.x,dy=y-a.y
      const count=Math.max(1,Math.abs(dx),Math.abs(dy))
      for(let j=1;j<=count;j++)pixels[Math.round(a.y+j*dy/count)*16+Math.round(a.x+j*dx/count)]=mode==='Guma'?'0':color
    }
    last={x,y};draw()
  }
  canvas.onpointerdown=e=>{
    if(pointer!==null)return
    canvas.setPointerCapture(e.pointerId);pointer=e.pointerId;last=null;rememberPixels();mark(e)
  }
  canvas.onpointermove=e=>{if(pointer===e.pointerId&&mode!=='Výplň')mark(e)}
  canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>{if(e.pointerId===pointer)pointer=null}
  draw()
}
