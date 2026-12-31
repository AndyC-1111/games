"""E2E test: rodič nahraje soubor, obě dílny bezpečně přijmou kopii; vlastní testovací D1."""
from pathlib import Path
from shutil import which
import subprocess, json, urllib.request, sys
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parent
proc=subprocess.Popen(['node',str(ROOT/'test-server.mjs')],stdout=subprocess.PIPE,text=True)
port=int(proc.stdout.readline());BASE=f'http://127.0.0.1:{port}';ADMIN='local-test-only-not-a-real-password'
FAMILY='https://rodinna-herna.andrea-chalupska.workers.dev'
def api(path,data=None,token=ADMIN):
 return json.loads(urllib.request.urlopen(urllib.request.Request(BASE+'/'+path,method='POST' if data is not None else 'GET',headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'},data=json.dumps(data).encode() if data is not None else None)).read())
def pass_family(route):
 headers={**route.request.headers,'origin':'https://andyc-1111.github.io'}
 response=route.fetch(url=BASE+route.request.url[len(FAMILY):],headers=headers)
 route.fulfill(response=response,headers={**response.headers,'access-control-allow-origin':BASE,'access-control-allow-headers':'Authorization, Content-Type','access-control-allow-methods':'GET, POST, OPTIONS'})
def row(guardian,name):return guardian.locator('article').filter(has_text=name)
def prep(page,studio):
 page.route(FAMILY+'/**', pass_family)
 page.goto(BASE+'/'+studio+'/studio/')
 page.get_by_text('Přeskočit',exact=True).tap()
 page.evaluate("""()=>{p.name='Původní hra';p.maps[0][15]='C';render()}""")
 expect(page.locator('#status')).to_have_text('✓ Uloženo')
 return page.evaluate("""()=>{const item=fresh();item.name='Upravená hra';item.maps=[board(14),board(14)];item.edition={author:'',number:'1.1',story:'',goal:'',level:'Střední',cover:'hero',music:'off'};return project(item)}""")
def open_box(page):
 page.tap('#library');page.tap('#family')
 expect(page.get_by_text('Hry od maminky',exact=False)).to_be_visible(timeout=12000)
def send(guardian,studio,g):
 guardian.select_option('#deliveryStudio',studio)
 guardian.locator('#deliveryFile').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(g).encode()})
 expect(guardian.locator('#deliverySend')).to_be_enabled();guardian.click('#deliverySend')
 expect(guardian.locator('body>p[role=status]')).to_contain_text('Odesláno do')
 expect(guardian.locator('#deliverySend')).to_be_disabled()

try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=which('chromium'),args=['--disable-gpu'])
  guardian=browser.new_page(viewport={'width':1000,'height':650},service_workers='block');guardian.on('dialog',lambda d:d.accept())
  guardian.goto(BASE+'/rodic');guardian.get_by_placeholder('Rodičovský klíč').fill(ADMIN);guardian.get_by_text('Přihlásit se',exact=True).click();expect(guardian.locator('#deliveryStudio')).to_be_visible()
  guardian.locator('#deliveryFile').set_input_files({'name':'wrong.json','mimeType':'application/json','buffer':b'{"not":"a game"}'})
  expect(guardian.get_by_text('Vyber zálohu jedné hry JSON staženou z dílny.')).to_be_visible();expect(guardian.locator('#deliverySend')).to_be_disabled()
  pages=[]
  for studio in ('games','agnes-game-studio'):
   page=browser.new_page(viewport={'width':1024,'height':600},has_touch=True,service_workers='block');page.on('dialog',lambda d:d.accept());pages.append(page)
   fixture=prep(page,studio)
   if studio=='games' and len(sys.argv)>1:fixture=json.loads(Path(sys.argv[1]).read_text());fixture['name']='Kešu – test soukromé kopie'
   initial=page.evaluate('JSON.stringify(project(data.items[0]))')
   code=api('code',{'studio':studio})['code'];device=api('pair',{'studio':studio},code)['key'];page.evaluate('t=>localStorage.setItem(deviceKey,t)',device)
   send(guardian,studio,fixture)
   assert not any(r['title']==fixture['name'] for r in api('public',token=''))
   assert row(guardian,fixture['name']).count()==1
   expect(row(guardian,fixture['name'])).to_contain_text('čeká na převzetí')
   open_box(page)
   # Simulace plného úložiště: neodeslat potvrzení a nezměnit původní hru.
   page.evaluate("""()=>{window.savedSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw Error('test quota');return window.savedSet.call(this,k,v)}}""")
   page.get_by_role('button',name='📥 Přijmout upravenou hru',exact=True).tap()
   expect(page.get_by_text('Kopii se nepodařilo uložit. Tvoje hry zůstaly zachované.',exact=True)).to_be_visible()
   assert page.evaluate('data.items.length')==1
   assert next(r for r in api('list') if r['title']==fixture['name'])['state']=='delivered'
   page.evaluate('()=>{Storage.prototype.setItem=window.savedSet}')
   page.get_by_role('button',name='📥 Přijmout upravenou hru',exact=True).tap()
   expect(page.get_by_role('button',name='📥 Přijmout upravenou hru',exact=True)).to_have_count(0)
   expect(page.locator('#status')).to_have_text('✓ Uloženo')
   assert page.evaluate('data.items.length')==2
   assert page.evaluate('JSON.stringify(project(data.items[0]))')==initial
   assert page.evaluate('p.maps.length')==len(fixture['maps'])
   if studio=='games' and len(sys.argv)>1:assert page.evaluate("p.requiredTreasure==='C5'&&p.foeLevels[4].E4.fire")
   page.reload();assert page.evaluate('data.items.length')==2 and page.evaluate('JSON.stringify(project(data.items[0]))')==initial
   assert next(r for r in api('list') if r['title']==fixture['name'])['state']=='received'
   guardian.get_by_role('button',name='Obnovit',exact=True).click();expect(row(guardian,fixture['name'])).to_contain_text('Přijato v dílně')
   expect(row(guardian,fixture['name']).get_by_role('button',name='Odebrat ze schránky')).to_be_visible()
   assert row(guardian,fixture['name']).get_by_role('button',name='Publikovat',exact=True).count()==0
   print(studio,': přijetí, chybný zápis, potvrzení, zachování původní hry a obnovení po reloadu prošly.',flush=True)
  guardian.screenshot(path='/tmp/rodinna-return-parent.png')
  # Posílání dítě -> rodič i nadále zůstává standardním schválením.
  for page,studio in zip(pages,('games','agnes-game-studio')):
   page.evaluate('familyBox(readyGame())');page.get_by_role('button',name='💌 Odeslat mamince',exact=True).tap();expect(page.get_by_text('Odesláno! Můžeš dál tvořit.',exact=True)).to_be_visible()
  assert len([r for r in api('list') if r['state']=='pending'])==2
  browser.close()
finally:
 proc.terminate();proc.wait(timeout=10)
