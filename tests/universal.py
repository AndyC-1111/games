"""Úkoly, editor, výkon a dohrání čtyř HTML exportů. Ukázky vznikají jen v dočasné složce."""
from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
url = "http://localhost/games/studio/"
clock = """() => {
  let tick,now=0
  window.requestAnimationFrame=fn=>{tick=fn}
  performance.now=()=>now
  window.advance=(ms,key)=>{
    const send=name=>key&&window.dispatchEvent(new KeyboardEvent(name,{key,code:key}))
    send('keydown')
    for(let i=0;i<ms&&tick;i+=50){
      const fn=tick;tick=null;now+=50;fn(now)
    }
    send('keyup')
  }
}"""


def local(route):
    path = (root / "studio" / (route.request.url.split("?")[0][len(url):] or "index.html")).resolve()
    if not route.request.url.startswith(url) or not path.is_relative_to(root / "studio"):
        route.abort()
        return
    route.fulfill(path=path)


def editor(browser, errors):
    page = browser.new_page(has_touch=True, is_mobile=True, service_workers="block",
                            viewport=dict(width=1024, height=600))
    page.set_default_timeout(12000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", local)
    page.goto(url)
    return page


def build(page):
    page.tap('[data-mode=up]')
    page.select_option("#mapSize", "14 × 480")
    page.select_option("#wizardFire", "manual")
    page.select_option("#wizardEnemyFire", "auto")
    page.select_option("#scrollMode", "true")
    page.locator("#wizard select").first.select_option("path")
    page.tap("#wizard .gold")
    page.get_by_text("Raketa Kometa", exact=True).tap()
    page.tap("#wizard .gold")
    page.get_by_text("Oběžná dráha", exact=True).tap()
    page.tap("#wizard .gold")
    page.select_option("#task", "kills")
    page.fill("#target-kills", "4")
    page.tap('[data-pick="E"]')
    page.locator("#sheet").get_by_text("Všechny", exact=True).last.tap()
    page.locator("#sheet .gallery").get_by_text("UFO", exact=True).tap()
    page.tap("#wizard .gold")
    assert page.evaluate("""p.hero==='A18'&&p.world===1&&p.goals.kills===4&&p.height===480&&p.auto&&
        p.maps[0].filter(t=>t==='E:A22').length===4&&p.playerShot.control==='manual'""")
    page.get_by_role("button", name="▦ Knihovna", exact=True).tap()
    page.select_option("#sheet .filters select", "Vesmír")
    page.locator("#sheet .gallery").get_by_text("UFO", exact=True).tap()
    page.get_by_text("☆ Oblíbit", exact=True).tap()
    page.select_option("#useAs", "C")
    page.tap("#sheet .gold")
    assert page.evaluate("tool==='C:A22'&&p.stars.includes('A22')&&p.recent[0]==='A22'")
    page.get_by_text("⚡ Pravidla", exact=True).tap()
    page.get_by_text("👾 Druhy nepřátel", exact=True).tap()
    page.locator("#sheet .pairs select").first.select_option("chase")
    page.locator("#sheet .pairs select").nth(2).select_option("true")
    page.tap("#sheet .gold")
    assert page.evaluate("p.foes['E:A22'].boss&&p.foes['E:A22'].lives===6")
    page.get_by_text("🏁 Podmínky výhry", exact=True).tap()
    page.check("[data-goal=boss]")
    page.tap("#sheet .gold")
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    page.reload()
    assert page.evaluate("p.goals.boss&&p.goals.kills===4&&p.stars.includes('A22')")
    page.tap("#sections")
    page.select_option("#resize", "14 × 8")
    page.tap("#applySize")
    expect(page.locator("#sheet .notice")).to_contain_text("chyběly dílky")
    assert page.evaluate("p.height===480")
    page.locator("#sheet nav button").first.tap()
    page.get_by_text("Na konec", exact=True).tap()
    assert page.evaluate("offsetY===0")
    page.get_by_text("＋ Přiblížit", exact=True).tap()
    assert page.evaluate("editView().cols===7")
    page.get_by_text("− Oddálit", exact=True).tap()
    page.get_by_text("Na konec", exact=True).tap()
    page.get_by_role("button", name="Plošina", exact=True).tap()
    page.tap("#sections")
    page.fill("#sheet input[type=number]", "3")
    page.tap("#stamp")

    def tap(x, y):
        r = page.locator("article canvas").bounding_box()
        page.touchscreen.tap(r["x"]+(x+.5)*r["width"]/14, r["y"]+(y+.5)*r["height"]/8)

    tap(0, 0)
    assert page.evaluate("p.maps[0].slice(0,3).join('')==='PPP'")
    page.tap("#sections")
    page.tap("#copyArea")
    tap(0, 0)
    tap(2, 0)
    tap(1, 1)
    tap(2, 2)
    assert page.evaluate("p.maps[0].slice(15,18).join('')==='PPP'&&p.maps[0][31]==='P'")
    page.tap("#undo")
    assert page.evaluate("p.maps[0][15]==='P'&&p.maps[0][31]==='.'")
    print("Průvodce, různé funkce UFO, boss, oblíbené, změna měřítka a kopírování prošly.", flush=True)


def count_rewards(page, browser, folder, errors):
    page.get_by_text("Přeskočit", exact=True).tap()
    page.evaluate("""() => {
      const g=fresh();g.name='Test počítadla';g.mode='top';g.all=true
      g.art=[{role:'A',name:'Nepoužitý hrdina',pixels:'1'.repeat(256)},{role:'C',name:'Klíč',pixels:'2'.repeat(256)}]
      g.names.C2='Mince'
      g.maps=[Array(112).fill('.'),Array(112).fill('.')]
      for(const [i,t] of [[15,'S'],[16,'U1'],[17,'C2'],[18,'U1'],[21,'F1']])g.maps[0][i]=t
      for(const [i,t] of [[15,'S'],[19,'U1'],[20,'U1'],[25,'F1']])g.maps[1][i]=t
      data.items.push(project(g));openGame(data.items.length-1)
    }""")
    page.get_by_role("button",name="⚡ Pravidla",exact=True).tap()
    page.get_by_role("button",name="🔢 Počítadlo odměn",exact=True).tap()
    for value in ["all","U1","C2"]:
        page.check(f"[data-reward-counter='{value}']")
    page.get_by_role("button",name="✓ Použít počítadla",exact=True).tap()
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    assert page.evaluate("p.rewardCounters.join(',')==='all,U1,C2'")
    page.reload()
    assert page.evaluate("p.rewardCounters.join(',')==='all,U1,C2'")
    assert page.evaluate("project(publication(p)).rewardCounters.join(',')==='all,U0,C2'")
    page.evaluate(clock)
    page.tap("#play")
    hud=page.locator("#treasure-hud")
    expect(hud).to_contain_text("Klíč · zbývá 2 z 2")
    expect(hud).to_contain_text("Poklady · zbývá 3 z 3")
    page.evaluate("advance(150,'ArrowRight')")
    expect(hud).to_contain_text("Klíč · zbývá 1 z 2")
    expect(hud).to_contain_text("Mince · zbývá 1 z 1")
    page.evaluate("advance(550,'ArrowRight')")
    expect(hud).to_contain_text("✓ Klíč · zbývá 0 z 2")
    expect(hud).to_contain_text("✓ Poklady · zbývá 0 z 3")
    page.evaluate("advance(500,'ArrowRight')")
    expect(page.locator("#score")).to_contain_text("Úroveň 2")
    expect(hud).to_contain_text("Klíč · zbývá 2 z 2")
    expect(hud).to_contain_text("Mince · zbývá 0 z 0")
    page.tap("#back")
    page.tap("#library")
    with page.expect_download() as downloaded:
        page.tap("#export")
    file=Path(folder)/"reward-counter.html"
    downloaded.value.save_as(file)
    game=browser.new_page(offline=True,has_touch=True,is_mobile=True,viewport=dict(width=568,height=320))
    game.on("pageerror",lambda e: errors.append(str(e)))
    game.set_content(file.read_text())
    game.evaluate(clock)
    game.locator(".premiere .gold").click()
    expect(game.locator("#treasure-hud")).to_contain_text("Klíč · zbývá 2 z 2")
    for w,h in [(320,568),(568,320),(800,480),(1024,600),(768,1024)]:
        game.set_viewport_size(dict(width=w,height=h))
        assert game.evaluate("""()=>['#treasure-hud','article canvas','#pad'].every(s=>{
          const r=document.querySelector(s).getBoundingClientRect()
          return r.top>=0&&r.left>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1
        })"""), (w,h)
    game.evaluate("advance(150,'ArrowRight')")
    expect(game.locator("#treasure-hud")).to_contain_text("Klíč · zbývá 1 z 2")
    game.close()
    print("Počítadlo různých pokladů, přechod úrovně, vlastní obrázek, uložení a offline export prošly.",flush=True)

def level_tools(page):
    page.get_by_text("Přeskočit", exact=True).tap()
    page.evaluate("""() => {
      const g=fresh();g.mode='top';g.maps=Array.from({length:3},()=>Array(112).fill('.'))
      g.maps[0][15]='S';g.maps[0][26]='F1';g.maps[0][30]='P';g.maps[0][33]='H'
      g.maps[1][15]='S';g.maps[1][25]='F1';g.maps[1][30]='P';g.maps[1][31]='D';g.maps[1][32]='C';g.maps[1][33]='E';g.maps[1][34]='H'
      g.maps[2][15]='S';g.maps[2][26]='F1';g.maps[2][30]='P1'
      g.gravities=[400,700,1200]
      g.audio.levels=['arcade','space','ice'];
      data.items.push(project(g));openGame(data.items.length-1)
    }""")
    before=page.evaluate("p")
    page.tap("#add")
    page.select_option("#levelSource","1")
    page.tap("#duplicateLevel")
    assert page.evaluate("p.maps[3]") == before["maps"][1]
    assert page.evaluate("p.maps[3]!==p.maps[1]&&p.gravities[3]===700")
    assert page.evaluate("p.audio.levels[3]==='space'")
    page.tap("#add")
    page.select_option("#levelSource","1")
    page.tap("#structureLevel")
    assert page.evaluate("p.maps[4][30]==='P'&&p.maps[4][31]==='D'&&p.maps[4].slice(32,35).every(t=>t==='.')")
    page.on("dialog", lambda d: d.accept())
    page.tap("#add")
    page.tap("#deleteLevel")
    assert page.evaluate("p.maps.length===4")
    page.select_option("#level","1")
    page.tap("#add")
    page.tap("#deleteLevel")
    assert page.evaluate("p.maps.length===3&&p.gravities.join(',')==='400,1200,700'")
    assert page.evaluate("p.audio.levels.join(',')==='arcade,ice,space'")
    page.tap("#undo")
    assert page.evaluate("p.maps.length===4&&p.gravities[1]===700")
    page.tap("#add")
    page.tap("#mazeBorder")
    assert page.evaluate("p.maps[4].slice(0,14).every(t=>art.role(t,p)==='P')&&p.maps[4][15]==='S'&&p.maps[4][96]==='F1'")
    page.select_option("#level","0")
    page.tap("#quickCopy")
    expect(page.locator("#coords")).to_contain_text("1/3")
    def tap(x,y):
        r=page.locator("article canvas").bounding_box()
        page.touchscreen.tap(r["x"]+(x+.5)*r["width"]/14,r["y"]+(y+.5)*r["height"]/8)
    tap(2,2)
    expect(page.locator("#coords")).to_contain_text("2/3")
    tap(3,2)
    expect(page.locator("#coords")).to_contain_text("3/3")
    tap(4,2)
    assert page.evaluate("p.maps[0][32]==='P'&&p.maps[0][33]==='H'")
    page.get_by_role("button",name="☐ Přepsat i obsazená pole",exact=True).tap()
    tap(4,2)
    assert page.evaluate("p.maps[0][33]==='.'")
    tap(1,1) # Start se ani v režimu přepisu nezmění.
    assert page.evaluate("p.maps[0][15]==='S'")
    page.get_by_role("button",name="✓ Hotovo / stavět",exact=True).tap()
    page.tap("#undo")
    assert page.evaluate("p.maps[0][15]==='S'")
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    saved=page.evaluate("p")
    page.reload()
    assert page.evaluate("p")==saved
    page.evaluate("""() => {
      p.shop={enabled:true,items:[{kind:'skin',price:20,name:'Stejný 1',image:art.shopHeroes[0]},{kind:'skin',price:10,name:'Stejný 2',image:art.shopHeroes[0]}]}
      openTab(6)
    }""")
    page.get_by_role("button",name="Sjednotit stejné převleky",exact=True).tap()
    assert page.evaluate("p.shop.items.length===1&&p.shop.items[0].price===10")
    page.tap("#shopExtend")
    assert page.evaluate("p.shop.items.length>=11&&p.shop.items[0].name==='Stejný 2'")
    page.tap("#shopPreset")
    assert page.evaluate("p.shop.items.length===12&&p.shop.items.filter(o=>o.kind==='life').map(o=>o.amount).join(',')==='1,3,5'")
    page.get_by_role("button",name="＋ Přidat nabídku",exact=True).tap()
    assert page.evaluate("p.shop.items.length===13&&new Set(p.shop.items.filter(o=>o.kind==='skin').map(o=>o.image)).size===5")
    print("Nové úrovně, zdi, kopírování s přepisem, smazání, Zpět a uložení prošly.",flush=True)

def examples(page, browser, folder, errors):
    # Reálné stažení exportu. Načítá se v novém prohlížeči bez sítě a bez skriptů dílny.
    for mode in ["platform", "up", "right", "top"]:
        page.evaluate("""mode=>{
          const g=fresh()
          Object.assign(g,{
            platform:{width:70},up:{height:40,hero:'A18',world:1},
            right:{width:70,auto:true,hero:'A28',world:2},top:{width:42,hero:'A42',world:8}
          }[mode],{mode})
          if(mode==='up'){
            Object.assign(g.playerShot,{control:'auto',direction:'up',speed:360,interval:250,power:3})
            g.enemyShot.control='auto'
            g.goals={all:1,boss:1}
            const m=levelMap(g)
            for(const [row,t] of [[38,'S'],[31,'E:A22'],[22,'E:A24'],[8,'E:A25']])m[row*14+7]=t
            g.maps=[m]
            g.foes={'E:A22':{...foe(g),fire:false},'E:A24':{...foe(g),move:'fly',wave:2},
              'E:A25':{...foe(g,true),fire:true,wave:3}}
          }else{
            prepare(g,'path',mode==='platform'?'unlock':'race',defaults(g),'win','.','.')
            if(mode==='top')for(let i=0;i<42;i++){
              g.maps[0][2*42+i]='P7';g.maps[0][4*42+i]='P7'
              if(g.maps[0][3*42+i]==='.')g.maps[0][3*42+i]='D9'
            }
          }
          data.items.push(project(g));openGame(data.items.length-1)
        }""", mode)
        page.tap("#library")
        with page.expect_download() as downloaded:
            page.tap("#export")
        out = folder / (mode + ".html")
        downloaded.value.save_as(out)
        page.tap("#close")
        offline = browser.new_page(offline=True)
        offline.on("pageerror", lambda e: errors.append(str(e)))
        offline.on("request", lambda r: errors.append(r.url))
        offline.evaluate(clock)
        offline.set_content(out.read_text())
        assert "Tvůj úkol" in offline.locator(".premiere").inner_text()
        offline.locator(".premiere .gold").click()
        assert offline.evaluate("typeof wizard==='undefined' && typeof advance==='function'")
        if mode == "right":
            assert offline.evaluate("project.playerShot.control==='off' && project.enemyShot.control==='off'")
        offline.evaluate("key=>advance(60000,key)", "ArrowUp" if mode == "up" else "ArrowRight")
        score = offline.locator("#score").text_content()
        print(mode, score, flush=True)
        assert "Výhra" in score
        offline.close()


def benchmark(page):
    cdp = page.context.new_cdp_session(page)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    try:
        metrics = page.evaluate("""async()=>{
          const g=Object.assign(fresh(),{mode:'right',width:840,hero:'A18',world:1})
          const m=levelMap(g,'path')
          for(let col=0;col<840;col++){
            m[col]='D6';m[840+col]=col%4===0?'E:A24':'H4'
            m[6*840+col]='H5';m[7*840+col]='P5'
          }
          g.maps=[m];g.foes['E:A24']=Object.assign(foe(g),{move:'route'})
          g.playerShot.control='auto'
          data.items.push(g);openGame(data.items.length-1)
          mode(true)
          const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
          await next()
          window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))
          const t=performance.now()
          for(let i=0;i<100;i++)await next()
          const fps=100000/(performance.now()-t)
          window.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight'}))
          mode(false)
          return [m.length,Math.round(fps*10)/10]
        }""")
        print("Mega svět, CPU 4× pomalejší, počet polí a snímků/s", metrics, flush=True)
        assert metrics[0] == 6720 and metrics[1] > 0
    finally:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})


with sync_playwright() as pw, TemporaryDirectory() as work:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    errors = []
    tab = editor(browser, errors)
    tab.get_by_text("Přeskočit", exact=True).tap()
    tab.evaluate(clock)
    print(tab.evaluate((root / "tests/universal.js").read_text()), flush=True)
    tab.close()
    tab = editor(browser, errors)
    tab.get_by_text("Přeskočit", exact=True).tap()
    examples(tab, browser, Path(work), errors)
    tab.close()
    tab = editor(browser, errors)
    level_tools(tab)
    tab.close()
    tab = editor(browser, errors)
    count_rewards(tab, browser, Path(work), errors)
    tab.close()
    tab = editor(browser, errors)
    build(tab)
    benchmark(tab)
    assert not errors, errors
    browser.close()
