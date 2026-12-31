"""Obchod: zbraň a doplněk se skutečně vybaví, uložené hry a staré nabídky zůstanou platné."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright,expect
import json,sys
ROOT=Path(__file__).resolve().parents[1]
URL='http://localhost/games/studio/'
PATCH="""return {start,stop,draw,icon,viewport,qa:{state:()=>({hero,tint,equippedAccessory,equippedWeapon,coins,level,end,remaining,requiredLeft,locked:portalLocked(),lives,shots:shots.length,enemies:enemies.size,tracks:tracks.filter(Boolean).map(u=>({x:u.x,y:u.y,config:u.config,hp:u.hp}))}),jumpTo:i=>{x=i%w*32+4;y=Math.floor(i/w)*32+3;follow();sector=-1;refresh()},advance:(key,count,safe=false)=>{keys.clear();if(key)keys.add(key);for(let i=0;i<count&&!end;i++){if(safe)shield=ticks+1000;step()}keys.clear()},cell:(i)=>{const a=i%w*32+4,b=Math.floor(i/w)*32+3;for(let j=0;j<90&&!end;j++){if(Math.abs(a-x)<1.3&&Math.abs(b-y)<1.3)return true;keys.clear();if(a-x>1.3)keys.add('ArrowRight');else if(x-a>1.3)keys.add('ArrowLeft');else if(b-y>1.3)keys.add('ArrowDown');else if(y-b>1.3)keys.add('ArrowUp');shield=ticks+1000;step()}return false},coords:()=>[x,y]}}"""
def route(r):
 path=(ROOT/'studio'/(r.request.url.split('?')[0][len(URL):] or 'index.html')).resolve()
 if not r.request.url.startswith(URL) or not path.is_relative_to(ROOT/'studio'):r.abort();return
 if path.name=='game.js':r.fulfill(body=path.read_text().replace('return {start,stop,draw,icon,viewport}',PATCH),content_type='application/javascript')
 else:r.fulfill(path=path)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=which('chromium'),args=['--disable-gpu'])
 page=browser.new_page(viewport={'width':1024,'height':600},has_touch=True,service_workers='block',accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',route);page.goto(URL)
 page.get_by_text('Přeskočit',exact=True).tap()
 page.evaluate("""()=>{const d=fresh();d.mode='top';d.hero='A6';d.tint=2;d.all=true;d.requiredTreasure='C5';d.rewardCounters=['C5'];d.rules.complete='open';d.rules.F='next';d.rules.E='none';d.rules.hit='damage';d.maps=[Array(112).fill('.'),Array(112).fill('.')];for(const m of d.maps){m[15]='S';m[16]='C5';m[20]='E4';m[26]='F1';m[75]='C7'}d.foes.E4={...foe(d),lives:3,fire:false};d.treasures.C5={points:1,coins:100,lives:0};d.shop={enabled:true,items:[{kind:'accessory',accessory:'cap',price:12},{kind:'weapon',weapon:'comet',price:40},{kind:'weapon',weapon:'yarn',price:20}]};const a=project(publication(d));if(a.shop.items[0].accessory!=='cap'||a.shop.items[1].weapon!=='comet')throw Error('roundtrip');for (const item of [{kind:'weapon',weapon:'unknown',price:1},{kind:'accessory',accessory:'unknown',price:1}]) {let rejected=false;try{project({...d,shop:{enabled:true,items:[item]}})}catch{rejected=true}if(!rejected)throw Error('invalid shop item')}data.items.push(project(d));openGame(data.items.length-1)}""")
 page.tap('#play');page.evaluate('game.qa.jumpTo(26);game.qa.advance(null,1)');assert page.evaluate('game.qa.state().locked&&game.qa.state().level===0')
 page.evaluate('game.qa.jumpTo(16);game.qa.advance(null,1)');assert page.evaluate('!game.qa.state().locked&&game.qa.state().remaining===1')
 expect(page.locator('#fire')).to_be_hidden();page.tap('#shop');shop=page.locator('#playShop');expect(shop).to_be_visible()
 expect(shop.locator('.shop-balance button')).to_have_text('Pokračovat ve hře');expect(shop.locator('.shop-footer button')).to_have_text('Původní vzhled')
 shop.get_by_role('button',name='Koupit · 12 🪙',exact=True).tap();shop.get_by_role('button',name='Koupit · 40 🪙',exact=True).tap()
 assert page.evaluate("game.qa.state().hero==='A6'&&game.qa.state().tint===2&&game.qa.state().equippedAccessory==='cap'&&game.qa.state().equippedWeapon==='comet'&&game.qa.state().coins===48")
 expect(shop.get_by_text('Nasazeno',exact=True)).to_have_count(2)
 shop.get_by_role('button',name='Pokračovat ve hře',exact=True).tap();expect(page.locator('#fire')).to_be_visible()
 page.evaluate('game.qa.advance("Fire",120,true)');assert page.evaluate('game.qa.state().enemies===0')
 page.evaluate('game.qa.jumpTo(26);game.qa.advance(null,1)');assert page.evaluate("game.qa.state().level===1&&game.qa.state().equippedAccessory==='cap'&&game.qa.state().equippedWeapon==='comet'")
 page.tap('#shop');shop.get_by_role('button',name='Původní vzhled',exact=True).tap();assert page.evaluate("game.qa.state().hero==='A6'&&game.qa.state().equippedAccessory===null&&game.qa.state().equippedWeapon==='comet'")
 shop.get_by_role('button',name='Odložit zbraň',exact=True).tap();assert page.evaluate('game.qa.state().equippedWeapon===null');expect(page.locator('#fire')).to_be_hidden()
 shop.get_by_role('button',name='Pokračovat ve hře',exact=True).tap();page.tap('#back')
 # Opravdová hra (soukromá záloha se nepřidává do veřejného repozitáře).
 if len(sys.argv)>1:
  g=json.loads(Path(sys.argv[1]).read_text())
  page.evaluate("""g=>{window.kesu=project(g);const copy=project(publication(kesu));if(copy.requiredTreasure!=='C5'||copy.maps.length!==30||copy.shop.items.filter(o=>o.kind==='accessory').length!==3||copy.shop.items.filter(o=>o.kind==='weapon').length!==3)throw Error('export');game.stop();window.requestAnimationFrame=()=>1}""",g)
  stats=page.evaluate("""()=>{const g=kesu,w=g.width,h=g.height,report=[];function path(m,a,b){const queue=[a],prev=new Map([[a,-1]]);for(let j=0;j<queue.length;j++){let i=queue[j];if(i===b)break;const x=i%w,y=Math.floor(i/w);for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){const X=x+dx,Y=y+dy,k=Y*w+X;if(X<0||X>=w||Y<0||Y>=h||prev.has(k)||'PHE'.includes(m[k][0]))continue;prev.set(k,i);queue.push(k)}}if(!prev.has(b))throw Error('nedosažitelný cíl '+b);const route=[];for(let k=b;k!==a;k=prev.get(k))route.push(k);return route.reverse()};
 for(let n=0;n<g.maps.length;n++){const m=g.maps[n],s=m.indexOf('S'),f=m.findIndex(t=>t[0]==='F');const keys=m.map((t,i)=>t==='C5'?i:-1).filter(i=>i>=0);game.start(g,n);game.qa.jumpTo(f);game.qa.advance(null,1,true);if(game.qa.state().level!==n||!game.qa.state().locked)throw Error('portál před klíči');for(const k of keys){game.qa.jumpTo(k);game.qa.advance(null,1,true)}let st=game.qa.state();if(st.requiredLeft||st.locked||st.remaining!==m.filter(t=>t[0]==='C'&&t!=='C5').length)throw Error('volitelné odměny '+(n+1)+' '+JSON.stringify(st));game.qa.jumpTo(f);game.qa.advance(null,1,true);st=game.qa.state();if(n<29?st.level!==n+1:!st.end.startsWith('Výhra'))throw Error('cíl '+(n+1));game.start(g,n);let a=s,cells=0;for(const target of [...keys,f]){for(const cell of path(m,a,target)){if(game.qa.state().level!==n||game.qa.state().end)break;const ok=game.qa.cell(cell);if(!ok&&game.qa.state().level===n&&!game.qa.state().end)throw Error('průchod '+(n+1)+' '+cell+' '+game.qa.coords());cells++}a=target;}st=game.qa.state();if(n<29?st.level!==n+1:!st.end.startsWith('Výhra'))throw Error('cílová podmínka '+(n+1));report.push([n+1,keys.length,cells]);game.stop()};return report}""")
  print('30 úrovní: portály přesně podle klíčů, dosažitelnost a skutečný průchod (s testovací ochranou):',stats,flush=True)
  page.evaluate("""()=>{game.start(kesu,5);const a=game.qa.state().tracks.filter(t=>t.config.move==='route'&&t.config.interval===2000&&t.config.fire);if(a.length<2)throw Error('dva psi');game.stop()}""")
 assert not errors,errors
 browser.close()
 print('Doplňky, nákup, změna vzhledu, opětovné vybavení, skutečná střelba a přechod úrovně prošly.',flush=True)
