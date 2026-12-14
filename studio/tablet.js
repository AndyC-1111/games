// Ovládání dílny zůstává mimo exportovanou hru.
;(()=>{
  const hud=document.querySelector('#hud')
  const toggle=document.createElement('button')
  toggle.dataset.full=''
  hud.append(toggle)
  const supported=document.fullscreenEnabled&&document.documentElement.requestFullscreen
  function sync(){
    const active=!!document.fullscreenElement
    const label=active?'Ukončit celou obrazovku':'Celá obrazovka'
    for(const button of document.querySelectorAll('[data-full]')){
      button.hidden=!supported
      button.title=label
      button.setAttribute('aria-label',label)
      button.setAttribute('aria-pressed',String(active))
      const ns='http://www.w3.org/2000/svg'
      const icon=document.createElementNS(ns,'svg')
      icon.setAttribute('viewBox','0 0 24 24')
      icon.setAttribute('aria-hidden','true')
      const corners=document.createElementNS(ns,'path')
      corners.setAttribute('d',active
        ?'M3 9h6V3 M15 3v6h6 M21 15h-6v6 M9 21v-6H3'
        :'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6')
      icon.append(corners)
      button.replaceChildren(icon)
    }
  }
  sync()
  document.addEventListener('controls',sync)
  document.addEventListener('fullscreenchange',sync)
  document.addEventListener('click',async e=>{
    if(!e.target.closest('[data-full]'))return
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen({navigationUI:'hide'})
    }catch{
      alert('Prohlížeč teď nedovolil změnit režim obrazovky.')
    }
    sync()
  })

  const install=document.getElementById('install')
  window.addEventListener('beforeinstallprompt',event=>{
    if(matchMedia('(display-mode: standalone)').matches)return
    event.preventDefault()
    install.hidden=false
    install.onclick=async()=>{
      install.hidden=true
      try{await event.prompt()}catch{alert('Zkus instalaci v nabídce prohlížeče.')}
    }
  })
  window.addEventListener('appinstalled',()=>{install.hidden=true})
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(registration=>{
      const check=()=>{
        if(registration.active&&registration.waiting)document.getElementById('update').hidden=false
      }
      const watch=()=>registration.installing?.addEventListener('statechange',check)
      registration.addEventListener('updatefound',watch)
      watch()
      check()
      // Na tabletu může samostatné okno zůstat otevřené několik dní.
      let lastCheck=Date.now()
      document.addEventListener('visibilitychange',()=>{
        if(!document.hidden&&navigator.onLine&&Date.now()-lastCheck>3600000){
          lastCheck=Date.now()
          registration.update().catch(()=>{})
        }
      })
    }).catch(()=>{
      console.warn('Dílnu se nepodařilo připravit pro práci bez připojení.')
    })
  }
})()
