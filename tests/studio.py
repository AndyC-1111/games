"""Volitelná kontrola v Chromiu. Spusťte z kořene pomocí python tests/studio.py."""
from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory
import json

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
url = "http://localhost/games/"


def local(route):
    # Simulace statického webu pod /games/ bez přístupu k síti.
    target = route.request.url
    if not target.startswith(url):
        route.abort()
        return
    path = (root / target[len(url):]).resolve()
    if not path.is_relative_to(root):
        route.abort()
        return
    route.fulfill(path=path / "index.html" if path.is_dir() else path)


def verify(page, folder):
    page.route("**/*", local)
    page.goto(url)
    expect(page.locator("article.slot h3")).to_have_text(["První hra", "Další hra"])
    games = page.locator("a.game").all()
    published = [f.parent.relative_to(root).as_posix() + "/" for f in root.glob("published/*/index.html")]
    assert sorted(game.get_attribute("href") for game in games) == sorted(published)
    for game in games:
        game.tap()
        expect(page.locator("#score")).to_contain_text("Úroveň 1")
        expect(page.locator("article canvas")).to_be_visible()
        page.go_back()
    page.tap("header a")
    page.locator("#wizard select").first.select_option("path")
    page.tap("#wizard button.gold")
    page.get_by_text("Drak", exact=True).tap()
    page.tap("#wizard button.gold")
    page.get_by_text("Korálový útes", exact=True).tap()
    page.tap("#wizard button.gold")
    page.tap("#wizard button.gold")
    assert page.evaluate("p.hero==='A13' && p.world===5")
    page.locator("#panel").get_by_text("✎ Nakreslit").tap()
    page.get_by_text("Výplň",exact=True).tap()
    page.tap("#pixels")
    page.fill("#painter input", "</script><script>window.bad=1</script>")
    page.tap("#painter .gold")
    board = page.locator("article canvas").bounding_box()
    page.touchscreen.tap(board["x"] + board["width"] * 2.5 / 14,
                         board["y"] + board["height"] * 6.5 / 8)
    page.get_by_text("⚡ Pravidla", exact=True).tap()
    page.locator("#rule-C").select_option("win")
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    page.reload()
    assert page.evaluate("p.maps[0][86]==='U0' && p.art[0].pixels==='8'.repeat(256)")
    page.tap("#library")
    for action in ["download", "export"]:
        with page.expect_download() as download:
            page.tap("#" + action)
        download.value.save_as(folder / action)
    backup = (folder / "download").read_bytes()
    page.set_input_files("#file", dict(name="hra.json", mimeType="application/json", buffer=backup))
    expect(page.locator("dialog").first).not_to_be_visible()
    assert page.evaluate("p") == json.loads(backup)
    page.tap("#play")
    for offline in [False, True]:
        if offline:
            page.context.set_offline(True)
            page.goto("about:blank")
            page.set_content((folder / "export").read_text(encoding="utf-8"))
        assert not page.evaluate("window.bad")
        assert page.evaluate("""() => {
          const ctx=document.querySelector('article canvas').getContext('2d')
          return ctx.getImageData(160,416,1,1).data.join(',')==='100,255,255,255'
        }""")
        page.keyboard.down("ArrowRight")
        expect(page.locator("#score")).to_contain_text("Výhra")
        page.keyboard.up("ArrowRight")


def rules(page):
    page.route("**/*", local)
    page.goto(url + "studio/")
    page.get_by_text("Přeskočit", exact=True).tap()
    page.evaluate("""() => {
      // Pevné kroky bez čekání na skutečný čas.
      let tick, now=0
      window.requestAnimationFrame=fn=>{tick=fn}
      performance.now=()=>now
      function simulate(expected, changes={}, options={}, tile='C', duration=500){
        const demo=Object.assign(fresh(),options)
        Object.assign(demo.rules,changes)
        const m=board(demo.width,'path')
        m[m.indexOf('S')+1]=tile
        demo.maps=[m]
        game.start(project(demo))
        window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}))
        for(let i=0;i<duration;i+=50){
          const fn=tick
          tick=null
          if(!fn)break
          now+=50
          fn(now)
        }
        const text=document.querySelector('#score').textContent
        game.stop()
        if(!text.includes(expected))throw Error(expected+' / '+text)
      }
      simulate('Body 2')
      simulate('♥ 5',{C:'life'})
      simulate('Výhra',{score:'win'},{threshold:2})
      simulate('Výhra',{complete:'win',F:'none'},{},'C',2600)
      simulate('Konec hry',{},{timer:1},'D',1500)
      simulate('Výhra',{time:'win'},{timer:1},'D',1500)
      simulate('Došly životy!',{},{lives:1},'H')
      simulate('Výhra',{empty:'win'},{lives:1},'E')
      simulate('Výhra',{E:'win'},{patrol:60},'E')
      simulate('Výhra',{score:'open'},{threshold:2},'C',3000)
      simulate('Výhra',{},{width:21,height:12,all:true},'D',4500)
      simulate('Výhra',{},{useLives:false,showScore:false},'D',3000)
      const draft=fresh()
      draft.art=['D','P','A'].map(role=>({role,name:role,pixels:'4'.repeat(256)}))
      draft.hero='U2'
      draft.maps=[board(14,'path').map(t=>t==='P'?'U1':t)]
      const copy=project(publication(draft))
      if(copy.art.length!==2||draft.art.length!==3||copy.art[0].role!=='A'||
         copy.maps[0][111]!=='U1')throw Error('Soukromí kreseb')
      const old={version:1,hero:2,name:'Dřívější hra',world:1,reward:1,all:false,
        speed:160,jump:3,gravity:900,lives:3,maps:[board(14,'path').map(t=>t[0])]}
      const converted=project(old)
      if(converted.hero!=='A2'||converted.version!==4||old.version!==1)throw Error('Převod')
      for(const invalid of [{hero:'U1'},{rules:{...converted.rules,C:'alert()'}},
        {art:[{name:'x',role:'P',pixels:'!'.repeat(256)}]},{maps:[['U0']]}]){
        let rejected=false
        try{project({...converted,...invalid})}catch{rejected=true}
        if(!rejected)throw Error('Neplatný vstup')
      }
    }""")


with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    errors = []
    for case in [rules, verify]:
        tab = browser.new_page(has_touch=True, is_mobile=True, viewport=dict(width=800, height=1024))
        tab.set_default_timeout(6000)
        tab.on("pageerror", lambda error: errors.append(str(error)))
        if case is verify:
            case(tab, Path(tmp))
        else:
            case(tab)
        assert not errors, errors
        tab.close()
    browser.close()
    print("Herní dílna – kontroly prošly.")
