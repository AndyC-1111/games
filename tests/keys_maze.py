"""Klíčový portál, úzké chodby a střelba po úrovních. Volitelně ověří všechna kola konkrétní zálohy."""
from pathlib import Path
from shutil import which
import json,sys
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
URL='http://localhost/games/studio/'
# Testovací rozhraní vzniká jedině v prohlížeči, nikdy se nepřidává do distribuované hry.
PATCH="""return {start,stop,draw,icon,viewport,qa:{state:()=>({x,y,level,open,locked:portalLocked(),remaining,requiredLeft,lives,end,tracks:tracks.filter(Boolean).map(u=>({x:u.x,y:u.y,config:u.config})),shots:shots.length}),
  jumpTo:(a,b)=>{x=a;y=b;follow();sector=-1;refresh()},
  advance:(key,count,safe=false)=>{keys.clear();if(key)keys.add(key);for(let i=0;i<count&&!end;i++){if(safe)shield=ticks+1000;step()}keys.clear()},
  cell:(i)=>{const a=i%w*32+4,b=Math.floor(i/w)*32+3;for(let j=0;j<90&&!end;j++){if(Math.abs(a-x)<1.3&&Math.abs(b-y)<1.3)return true;keys.clear();if(a-x>1.3)keys.add('ArrowRight');else if(x-a>1.3)keys.add('ArrowLeft');else if(b-y>1.3)keys.add('ArrowDown');else if(y-b>1.3)keys.add('ArrowUp');shield=ticks+1000;step()}return false},
  coords:()=>[x,y],alive:()=>!end}}"""
def route(r):
 path=(ROOT/'studio'/(r.request.url.split('?')[0][len(URL):] or 'index.html')).resolve()
 if not r.request.url.startswith(URL) or not path.is_relative_to(ROOT/'studio'):r.abort();return
 if path.name=='game.js':r.fulfill(body=path.read_text().replace('return {start,stop,draw,icon,viewport}',PATCH),content_type='application/javascript')
 else:r.fulfill(path=path)
def start(page,fixture):
 page.evaluate("""g=>{game.stop();window.requestAnimationFrame=()=>1;game.start(project(g))}""",fixture)
def check_base(page):
 # Volitelná odměna musí zůstat nesebraná i při úspěšném cíli.
 g=page.evaluate("""()=>{const g=fresh();g.mode='top';g.all=true;g.requiredTreasure='C5';g.rewardCounters=['C5'];g.rules.complete='open';g.maps=[Array(112).fill('.')];for(const [i,t] of [[15,'S'],[16,'C5'],[18,'F1'],[75,'C7']])g.maps[0][i]=t;return g}""")
 start(page,g)
 assert page.evaluate('game.qa.state().locked')
 page.evaluate('game.qa.jumpTo(4*32+4,32+3);game.qa.advance(null,1)')
 assert page.evaluate('game.qa.state().locked&&!game.qa.state().end')
 page.evaluate('game.qa.jumpTo(2*32+4,32+3);game.qa.advance(null,1)')
 assert page.evaluate('!game.qa.state().locked&&game.qa.state().requiredLeft===0&&game.qa.state().remaining===1')
 page.evaluate('game.qa.jumpTo(4*32+4,32+3);game.qa.advance(null,1)')
 assert page.evaluate("game.qa.state().end.startsWith('Výhra')")
 # Staré zálohy beze změny: při vypnutí výběru musí sebrat všechno.
 del g['requiredTreasure'];start(page,g)
 page.evaluate('game.qa.jumpTo(2*32+4,32+3);game.qa.advance(null,1)')
 assert page.evaluate('game.qa.state().locked&&game.qa.state().remaining===1')
 # Na mapě bez daného typu nesmí vzniknout slepá ulička.
 g['requiredTreasure']='C5';g['maps'][0][16]='.';start(page,g)
 assert not page.evaluate('game.qa.state().locked')
 # Vodorovná chodba šířky 32, v nájezdu posunutá o dva pixely mimo toleranci.
 g['maps'][0]=['P']*112
 for i in [15,16,17,18,19,5,6,7,8,9,20,21,29,30,31,32,33,34]:g['maps'][0][i]='.'
 # Odbočka: volná plocha vlevo, jediná chodba vpravo (horní/dolní stěna).
 g['maps'][0]=['P']*112
 for y in range(1,4):
  for x in range(1,4):g['maps'][0][y*14+x]='.'
 for x in range(4,10):g['maps'][0][2*14+x]='.'
 g['maps'][0][2*14+2]='S';g['maps'][0][2*14+9]='F1';start(page,g)
 page.evaluate('game.qa.jumpTo(3*32+6,2*32-1);game.qa.advance("ArrowRight",90)')
 assert page.evaluate('game.qa.coords()[0] > 6*32')
 # Stejný princip svisle.
 m=['P']*112
 for y in range(1,4):
  for x in range(1,4):m[y*14+x]='.'
 for y in range(4,8):m[y*14+2]='.'
 m[2*14+2]='S';m[7*14+2]='F1';g['maps'][0]=m;start(page,g)
 page.evaluate('game.qa.jumpTo(2*32-1,3*32+6);game.qa.advance("ArrowDown",70)')
 assert page.evaluate('game.qa.coords()[1] > 5*32')
 # Posunutí nesmí otevřít průchod přes úplnou zeď.
 m[4*14+2]='P';g['maps'][0]=m;start(page,g)
 page.evaluate('game.qa.jumpTo(2*32+4,3*32+5);game.qa.advance("ArrowDown",80)')
 assert page.evaluate('game.qa.coords()[1]<4*32')
 # Druh nepřítele má jinou vlastnost v různých úrovních.
 g=page.evaluate("""()=>{const g=fresh();g.mode='top';g.enemyShot.control='auto';g.rules.E='none';g.rules.struck='none';g.foes.E4={...foe(g),fire:false};g.foeLevels=[null,{E4:{...foe(g),fire:true,interval:2000,move:'route',speed:30}}];g.maps=[Array(112).fill('.'),Array(112).fill('.')];for(const m of g.maps){m[15]='S';m[20]='E4';m[27]='F1'}return g}""")
 page.evaluate("""g=>{const p=project(g);if(project(publication(p)).foeLevels[1].E4.interval!==2000)throw Error('interval export');game.start(p,0);game.qa.advance(null,250);if(game.qa.state().shots)throw Error('střelba v první úrovni');game.start(p,1);const before=game.qa.state().tracks[0].x;game.qa.advance(null,239);if(game.qa.state().shots||game.qa.state().tracks[0].x===before)throw Error('pohyb/střelba');game.qa.advance(null,1);if(game.qa.state().shots!==1)throw Error('pomalá střelba');game.stop()}""",g)
 # Skutečné UI: vyber typ klíče, ulož výjimku a zkopíruj úroveň bez sdíleného objektu.
 page.evaluate("""g=>{g.maps[0][16]='C5';data.items.push(project(g));openGame(data.items.length-1)}""",g)
 page.get_by_text('⚡ Pravidla',exact=True).tap();page.select_option('#requiredTreasure','C5')
 assert page.evaluate("p.requiredTreasure==='C5'&&p.all")
 page.get_by_text('👾 Druhy nepřátel',exact=True).tap()
 page.locator('#sheet .gallery').get_by_text('Hlídač',exact=True).tap();page.select_option('#foeScope','true')
 page.locator('#sheet .pairs select').first.select_option('route')
 page.locator('#sheet .pairs select').nth(3).select_option('true')
 page.get_by_text('Uložit druh',exact=True).tap()
 assert page.evaluate("p.foeLevels[0].E4.move==='route'&&p.foeLevels[0].E4.fire&&!p.foes.E4.fire")
 page.evaluate('manageLevels()');page.tap('#duplicateLevel')
 assert page.evaluate('p.foeLevels[2].E4.move===p.foeLevels[0].E4.move&&p.foeLevels[2]!==p.foeLevels[0]')
 page.reload();assert page.evaluate("p.requiredTreasure==='C5'&&p.foeLevels[0].E4.fire")
 print('Klíčový portál, nepovinné odměny, úzké chodby a nastavení střelby po úrovních prošly.',flush=True)

def check_kesu(page,filename):
 g=json.loads(Path(filename).read_text());page.evaluate("""g=>{window.kesu=project(g);const p=project(publication(kesu));if(p.requiredTreasure!=='C5'||p.maps.length!==30||p.foeLevels[4].E4.fire!==true)throw Error('neplatná záloha')}""",g)
 # Na skutečných mapách najdi trasu mimo stěny, nebezpečí i počáteční místa nepřátel.
 # Dohrání používá reálné kolize a sbírání, jen dočasně testovací nesmrtelnost proti pohyblivým hlídkám.
 stats=page.evaluate("""()=>{const g=kesu,w=g.width,h=g.height,report=[];function path(m,a,b){const queue=[a],prev=new Map([[a,-1]]);for(let j=0;j<queue.length;j++){let i=queue[j];if(i===b)break;const x=i%w,y=Math.floor(i/w);for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){const X=x+dx,Y=y+dy,k=Y*w+X;if(X<0||X>=w||Y<0||Y>=h||prev.has(k)||'PHE'.includes(m[k][0]))continue;prev.set(k,i);queue.push(k)}}if(!prev.has(b))throw Error('nedosažitelný cíl '+b);const route=[];for(let k=b;k!==a;k=prev.get(k))route.push(k);return route.reverse()};
 for(let n=0;n<g.maps.length;n++){game.start(g,n);const m=g.maps[n],s=m.indexOf('S'),f=m.findIndex(t=>t[0]==='F');let a=s,cells=0;const keys=m.map((t,i)=>t==='C5'?i:-1).filter(i=>i>=0);for(const target of [...keys,f]){for(const cell of path(m,a,target)){if(game.qa.state().level!==n||game.qa.state().end)break;const ok=game.qa.cell(cell);if(!ok&&game.qa.state().level===n&&!game.qa.state().end)throw Error('průchod '+(n+1)+' '+cell+' '+game.qa.coords());cells++}a=target;}const state=game.qa.state();if(n<29?state.level!==n+1:!state.end.startsWith('Výhra'))throw Error('cílová podmínka '+(n+1)+' '+JSON.stringify(state));report.push([n+1,keys.length,cells]);game.stop()};return report}""")
 print('Všech 30 map: dosažitelné klíče a skutečný průchod herním enginem (test s nesmrtelností proti pohyblivým hlídkám).',stats,flush=True)
 # Test pohybu a skutečné pomalé střelby psů v konkrétní mapě.
 page.evaluate("""()=>{game.start(kesu,5);const a=game.qa.state().tracks;const x=a[0].x;game.qa.advance(null,120,true);const b=game.qa.state();if(b.tracks[0].x===x||b.shots)throw Error('psi');game.qa.advance(null,120,true);if(!game.qa.state().shots)throw Error('psi nestřílí');game.stop()}""")
 print('Psi v 6. úrovni: pohyb a střelba po 2 s ověřeny.',flush=True)

with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=which('chromium'),args=['--disable-gpu'])
 page=browser.new_page(viewport={'width':1024,'height':600},has_touch=True,service_workers='block')
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',route);page.goto(URL)
 page.get_by_text('Přeskočit',exact=True).tap()
 check_base(page)
 if len(sys.argv)>1:check_kesu(page,sys.argv[1])
 assert not errors,errors
 browser.close()
