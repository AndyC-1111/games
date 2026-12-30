"""Režimy, pravidla, posun mapy a samostatný export. Spusťte z kořene v Playwrightu."""
import json
from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
url = "http://localhost/games/studio/"


def local(route):
    path = (root / "studio" / (route.request.url.split("?")[0][len(url):] or "index.html")).resolve()
    if not route.request.url.startswith(url) or not path.is_relative_to(root / "studio"):
        route.abort()
        return
    route.fulfill(path=path)


def open_page(browser, errors):
    page = browser.new_page(has_touch=True, is_mobile=True, service_workers="block",
                            viewport=dict(width=1024, height=600))
    page.set_default_timeout(12000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", local)
    page.goto(url)
    return page


def samples(browser, errors):
    page = open_page(browser, errors)
    page.get_by_text("Přeskočit", exact=True).tap()
    for prefix, mode, levels in [("cat", "top", 5), ("octo", "up", 4), ("ghost", "platform", 5)]:
        before = page.evaluate("data.items")
        page.tap("#library")
        page.tap("#" + prefix + "Play")
        page.tap(".premiere .gold")
        expect(page.locator("#score")).to_contain_text("Úroveň 1")
        page.tap("#back")
        assert page.evaluate("data.items") == before
        page.tap("#" + prefix + "Copy")
        expect(page.locator("#level option")).to_have_count(levels)
        assert page.evaluate("p.mode") == mode
        assert page.evaluate("data.items.slice(0,-1)") == before
        assert page.evaluate("data.items.length") == len(before) + 1
    original = page.evaluate("p.maps")
    page.get_by_text("🌍 Svět a hrdina", exact=True).tap()
    page.locator("#panel .portrait").first.tap()
    page.get_by_text("Tichá zátoka", exact=True).tap()
    mode = page.locator("#panel select").first
    mode.select_option("color")
    page.get_by_text("🎨 Nakreslit pozadí", exact=True).tap()
    page.locator("#sheet canvas").tap(position={"x": 80, "y": 45})
    page.get_by_text("✓ Použít", exact=True).tap()
    pixels = page.evaluate("p.backdrop.pixels")
    assert "5" in pixels
    mode.select_option("world")
    assert page.evaluate("p.backdrop.mode") == "world"
    mode.select_option("paint")
    assert page.evaluate("p.backdrop.pixels") == pixels
    assert page.evaluate("p.maps") == original
    assert page.evaluate("project(JSON.parse(JSON.stringify(p))).backdrop.pixels") == pixels
    page.close()


def test_engine(browser, errors):
    page = open_page(browser, errors)
    page.get_by_text("Přeskočit", exact=True).tap()
    page.evaluate((root / "tests/modes.js").read_text())
    page.close()
    print("Pohyb, kamera, pravidla a kolize prošly.", flush=True)


def migration(browser, errors):
    page = open_page(browser, errors)
    # Původní verze 2 s vlastní kresbou a mapou 21 × 12.
    old = page.evaluate("""() => {
      const d={version:2,name:'Dříve',hero:'U0',world:2,heroName:'Pan X',tint:0,speed:160,
        jump:3,gravity:900,lives:4,reward:5,all:false,art:[{role:'A',name:'Duch',pixels:'1'.repeat(256)}],
        names:{C1:'Kámen'},width:21,maps:[board(21,'path','E1')],timer:0,threshold:3,
        patrol:30,showScore:true,useLives:true,gravities:[700],
        rules:{C:'points',E:'life',H:'reset',F:'win',complete:'none',score:'none',time:'end',empty:'end'}}
      return JSON.stringify({items:[d],current:0,tour:0})
    }""")
    page.evaluate("d=>localStorage.setItem(key,d)", old)
    page.reload()
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    assert page.evaluate("localStorage.getItem(key)") == old
    assert page.evaluate("""p.version===5&&p.mode==='platform'&&p.height===12&&p.rules.E==='life'&&
        p.playerShot.control==='off'&&p.enemyShot.control==='off'&&p.rules.stomp==='touch'""")
    page.fill("#name", "Nový název")
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    page.reload()
    migrated = page.evaluate("p")
    original = json.loads(old)["items"][0]
    for k in original.keys() - {"rules", "name", "version"}:
        assert original[k] == migrated[k], k
    assert original["rules"].items() <= migrated["rules"].items()
    page.tap("#library")
    page.set_input_files("#file", dict(name="stara.json", mimeType="application/json",
                                     buffer=json.dumps(original).encode()))
    expect(page.locator("#name")).to_have_value("Dříve")
    assert page.evaluate("data.items.length===2&&p.version===5")
    invalid = page.evaluate("""() => {
      const value=JSON.stringify({...data,items:[p,{...p,version:99}]})
      localStorage.setItem(key,value)
      return value
    }""")
    page.reload()
    expect(page.locator("#status")).to_contain_text("Neuloženo")
    assert page.evaluate("localStorage.getItem(key)") == invalid
    page.close()
    print("Migrace, obnovení zálohy a ochrana uložených dat prošly.", flush=True)


def touch(dev, event, *points):
    dev.send("Input.dispatchTouchEvent", dict(type="touch" + event, touchPoints=[
        dict(x=x, y=y, id=i+1) for i, (x, y) in enumerate(points)]))


def point(page, selector, u=.5, v=.5):
    rect = page.locator(selector).bounding_box()
    return (rect["x"] + u * rect["width"], rect["y"] + v * rect["height"])


def pan_and_paint(page, vertical):
    dev = page.context.new_cdp_session(page)
    board = "article canvas"
    initial = page.evaluate("p.maps[0]")
    page.tap("#pan")
    start = (.5, .15) if vertical else (.85, .5)
    end = (.5, .85) if vertical else (.15, .5)
    touch(dev, "Start", point(page, board, *start))
    touch(dev, "Move", point(page, board, *end))
    touch(dev, "End")
    page.wait_for_timeout(120)
    assert page.evaluate("offsetY<16" if vertical else "offsetX>0")
    page.touchscreen.tap(*point(page, "#overview", .98, .03))
    expect(page.locator("#position")).to_contain_text("Táhni")
    assert page.evaluate("offsetY===0" if vertical else "offsetX===28")
    assert page.evaluate("p.maps[0]") == initial
    page.tap("#build")
    page.get_by_role("button", name="Nepřítel", exact=True).tap()
    page.touchscreen.tap(*point(page, board, 12.5/14, 1.5/8))
    assert page.evaluate("p.maps[0][26]==='E'" if vertical else "p.maps[0][82]==='E'")
    page.tap("#undo")
    assert page.evaluate("p.maps[0]") == initial


def interaction(page):
    # V ukázce je ve třetím sloupci poklad. Páté a další sloupce vidí střelu.
    page.touchscreen.tap(*point(page, "article canvas", 6.5/14, 3.5/8))
    page.get_by_text("⚡ Pravidla nepřátel", exact=True).tap()
    expect(page.locator("#rule-E")).to_be_visible()
    expect(page.locator("#rule-stomp")).to_have_count(0)
    expect(page.locator("#rule-hit")).to_have_count(0)
    page.select_option("#rule-E", "end")
    page.get_by_text("✦ Střelba a životy", exact=True).tap()
    expect(page.locator(".shotLook")).to_have_count(0)
    page.select_option("#playerShot", "manual")
    page.tap("#panel details summary")
    settings = page.locator("#panel details select")
    for pos, value in enumerate(["right", "360", "1000", "2"]):
        settings.nth(pos).select_option(value)
    assert page.evaluate("""p.playerShot.direction==='right'&&p.playerShot.speed===360&&
                          p.playerShot.interval===1000&&p.playerShot.power===2""")
    page.tap(".shotLook")
    page.get_by_text("✎ Nakreslit střelu").tap()
    page.get_by_text("Výplň", exact=True).tap()
    page.tap("#pixels")
    page.tap("#painter .gold")
    assert page.evaluate("p.playerShot.image==='U0'")
    page.get_by_text("⚡ Pravidla", exact=True).tap()
    page.select_option("#rule-hit", "remove")
    box = page.locator(".rule").filter(has=page.locator("#rule-hit"))
    box.get_by_role("button", name="＋ Další akce").tap()
    page.select_option("#bonus-hit", "points")
    page.select_option("#rule-clear", "win")
    page.tap("#play")
    dev = page.context.new_cdp_session(page)
    touch(dev, "Start", point(page, '[data-key="ArrowRight"]'), point(page, "#fire"))
    try:
        expect(page.locator("#score")).to_contain_text("Výhra")
        expect(page.locator("#score")).to_contain_text("Body 2")
    finally:
        touch(dev, "End")
    page.tap("#back")


def export(browser, errors, folder, mode):
    page = open_page(browser, errors)
    page.tap(f'[data-mode="{mode}"]')
    page.locator("#wizard select").first.select_option("path")
    if mode == "platform":
        page.select_option("#mapSize", "42 × 8")
    if mode == "up":
        page.select_option("#scrollMode", "true")
    page.get_by_text("Přeskočit", exact=True).tap()
    if mode in ["right", "up"]:
        pan_and_paint(page, mode == "up")
    if mode == "right":
        page.locator("#overview").scroll_into_view_if_needed()
        page.touchscreen.tap(*point(page, "#overview", .01, .5))
        page.get_by_role("button", name="Nepřítel", exact=True).tap()
        interaction(page)
    if mode == "top":
        page.get_by_text("✦ Pokročilé", exact=True).tap()
        page.select_option("#enemyShot", "auto")
        page.tap(".shotLook")
        page.locator("#sheet").get_by_text("Krystal", exact=True).tap()
        assert page.evaluate("p.enemyShot.image==='C1'&&p.playerShot.control==='off'")
    page.get_by_text("⚙ Pohyb", exact=True).tap()
    assert ("Gravitace" in page.locator("#panel").inner_text()) == (mode == "platform")
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    before = page.evaluate("p")
    assert before["mode"] == mode and before["auto"] == (mode == "up")
    page.reload()
    assert page.evaluate("p") == before
    page.tap("#library")
    for action in ["download", "export"]:
        with page.expect_download() as downloaded:
            page.tap("#" + action)
        downloaded.value.save_as(folder / action)
    backup = (folder / "download").read_bytes()
    assert json.loads(backup) == before
    page.set_input_files("#file", dict(name="hra.json", mimeType="application/json", buffer=backup))
    expect(page.locator("#upload")).to_be_hidden()
    assert page.evaluate("data.items.length") == 2 and page.evaluate("p") == before
    page.close()
    offline = browser.new_page(offline=True, viewport=dict(width=640, height=360), has_touch=True, is_mobile=True)
    offline.on("pageerror", lambda e: errors.append(str(e)))
    offline.on("request", lambda r: errors.append(r.url))
    offline.set_content((folder / "export").read_text())
    assert "Tvůj úkol" in offline.locator(".premiere").inner_text()
    offline.locator(".premiere .gold").click()
    expect(offline.locator("#score")).to_contain_text("Úroveň 1")
    assert offline.locator("#fire").is_visible() == (mode == "right")
    assert offline.locator("#down").is_visible()
    assert offline.locator("#up").inner_text() == "▲"
    assert offline.locator("#down").get_attribute("aria-label") == ("Rychle dolů" if mode == "platform" else "Dolů")
    if mode == "platform":
        offline.set_viewport_size(dict(width=1024, height=600))
        offline.evaluate("""() => {
          const ctx=document.querySelector('article canvas').getContext('2d')
          const draw=ctx.drawImage.bind(ctx)
          ctx.drawImage=(bitmap,...args)=>{
            if(bitmap.width===32)window.heroPosition=args.slice(0,2)
            draw(bitmap,...args)
          }
        }""")
        offline.wait_for_timeout(350)
        start_x, start_y = offline.evaluate("heroPosition")
        dev = offline.context.new_cdp_session(offline)
        touch(dev, "Start", point(offline, '[data-key="ArrowRight"]'), point(offline, "#up"))
        try:
            offline.wait_for_function("([x,y])=>heroPosition[0]>x+10&&heroPosition[1]<y-20",
                                      arg=[start_x,start_y], timeout=3000)
        finally:
            touch(dev, "End")
        jump_y = offline.evaluate("heroPosition[1]")
        touch(dev, "Start", point(offline, "#down"))
        try:
            offline.wait_for_function("y=>heroPosition[1]>y+15", arg=jump_y, timeout=3000)
        finally:
            touch(dev, "End")
        offline.wait_for_timeout(350)
        assert offline.evaluate("heroPosition[1]") == start_y
        offline.tap("#again")
        offline.wait_for_timeout(150)
    for w, h in [(320, 568), (568, 320), (800, 480), (768, 1024), (1366, 768)]:
        offline.set_viewport_size(dict(width=w, height=h))
        right = offline.locator('[data-key="ArrowRight"]').bounding_box()
        left = offline.locator('[data-key="ArrowLeft"]').bounding_box()
        assert right["x"] > left["x"] and right["x"] + right["width"]/2 > w/2
        if h > 500:
            down = offline.locator("#down").bounding_box()
            up = offline.locator("#up").bounding_box()
            assert left["x"] < down["x"] < up["x"] < right["x"]
        assert offline.evaluate("""() => [...document.querySelectorAll('button:not([hidden]),canvas')].every(e=>{
          const r=e.getBoundingClientRect()
          return r.width>=44&&r.height>=44&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1
        })"""), (w, h, mode)
    offline.tap("#again")
    if mode == "right":
        offline.keyboard.down("x")
    offline.keyboard.down("ArrowUp" if mode == "up" else "ArrowRight")
    expect(offline.locator("#score")).to_contain_text("Výhra", timeout=24000)
    offline.close()
    print(mode, "– ovládání, uložení a offline export prošly.", flush=True)


with sync_playwright() as pw, TemporaryDirectory() as work:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    errors = []
    samples(browser, errors)
    test_engine(browser, errors)
    migration(browser, errors)
    for mode in ["right", "up", "top", "platform"]:
        export(browser, errors, Path(work), mode)
    assert not errors, errors
    browser.close()
