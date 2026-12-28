"""Zvuky, editor odměn, obchod a samostatná hra v reálném Chromiu."""
from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
url = "http://localhost/games/studio/"

def local(route):
    target = route.request.url.split("?")[0]
    if not target.startswith(url):
        route.abort()
        return
    path = (root / "studio" / (target[len(url):] or "index.html")).resolve()
    if not path.is_relative_to(root / "studio"):
        route.abort()
        return
    route.fulfill(path=path)

# Zachová skutečné Audio elementy, pouze umožní testu pozorovat jejich stav.
capture = """() => {
  const AudioOriginal = window.Audio;
  window.audioElements = [];
  window.Audio = function(src) {
    const a = new AudioOriginal(src);
    audioElements.push(a);
    return a;
  };
  window.Audio.prototype = AudioOriginal.prototype;
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(bitmap,...args){
    if(this.canvas.matches('article canvas')&&bitmap.width===32&&args.length===4&&args[2]===48&&args[3]===48){
      window.heroSprite=bitmap;
    }
    return draw.call(this,bitmap,...args);
  };
}"""

def collect(page):
    page.keyboard.down("ArrowRight")
    try:
        expect(page.locator("#score")).to_contain_text("🪙 100", timeout=3500)
        expect(page.locator("#score")).to_contain_text("♥ 3/3")
        expect(page.locator("#score")).to_contain_text("Body 100")
    finally:
        page.keyboard.up("ArrowRight")

def shop(page):
    page.wait_for_function("()=>!!window.heroSprite")
    before = page.evaluate("heroSprite.toDataURL()")
    page.tap("#shop")
    modal = page.locator("#playShop")
    expect(modal).to_be_visible()
    assert modal.locator("canvas").first.evaluate("c=>c.width===72&&c.height===72&&c.getBoundingClientRect().width>=70")
    expect(modal.get_by_text("Plný počet životů")).to_be_disabled()
    modal.get_by_role("button", name="Koupit · 75 🪙", exact=True).tap()
    expect(modal.get_by_role("button", name="Nasadit", exact=True)).to_be_visible()
    expect(modal.get_by_text("🪙 25 · Pouze mince nasbírané ve hře")).to_be_visible()
    expect(modal.get_by_role("button", name="Koupit · 80 🪙", exact=True)).to_be_disabled()
    modal.get_by_role("button", name="Pokračovat ve hře", exact=True).tap()
    expect(modal).not_to_be_visible()
    expect(page.locator("#score")).to_contain_text("🪙 25")
    page.wait_for_function("before=>heroSprite.toDataURL()!==before",arg=before)

with sync_playwright() as pw, TemporaryDirectory() as work:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    ctx = browser.new_context(has_touch=True, is_mobile=True, service_workers="block",
                              viewport=dict(width=1024, height=600), accept_downloads=True)
    ctx.add_init_script(f"({capture})()")
    page = ctx.new_page()
    errors, csp = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: csp.append(m.text) if "Content Security Policy" in m.text else None)
    page.route("**/*", local)
    page.goto(url)
    page.get_by_text("Přeskočit", exact=True).tap()

    # Každé zvukové aktivum se musí skutečně dekódovat v prohlížeči.
    durations = page.evaluate("""async()=>{
      const values=await Promise.all(Object.entries(AUDIO_ASSETS).map(([id,src])=>new Promise((resolve,reject)=>{
        const a=new Audio(src),timer=setTimeout(()=>reject(Error(id+' timeout')),8000)
        a.onloadedmetadata=()=>{clearTimeout(timer);resolve([id,a.duration])}
        a.onerror=()=>{clearTimeout(timer);reject(Error(id+' nelze dekódovat'))}
        a.preload='metadata';a.load()
      })))
      return values
    }""")
    assert len(durations) == 18 and all(0.1 < duration < 60 for _, duration in durations), durations
    print("Zvuková aktiva dekódována:", durations, flush=True)

    page.evaluate("""()=>{
      const d=fresh();d.name='Zkouška odměn';d.mode='top';d.lives=2;d.maxLives=3
      d.rules.F='next';d.hero=art.shopHeroes[0]
      d.maps=[Array(112).fill('.'),Array(112).fill('.')];d.maps[0][15]='S';d.maps[0][16]=art.treasures[7];d.maps[0][25]='F';d.maps[1][15]='S';d.maps[1][25]='F'
      d.treasures[art.treasures[7]]={points:100,coins:100,lives:5}
      d.shop={enabled:false,items:[{kind:'life',price:5},{kind:'skin',price:75,image:art.shopHeroes[1]},{kind:'tint',price:80,tint:12}]}
      data.items.push(project(d));openGame(data.items.length-1)
    }""")
    page.get_by_role("button", name="🎵 Zvuk a odměny", exact=True).tap()
    page.get_by_label("Hudba na pozadí").select_option("space")
    page.locator("#level").select_option("1")
    page.get_by_label("Hudba pro úroveň 2").select_option("boss")
    page.locator("#level").select_option("0")
    page.get_by_role("button", name="▶ Poslechnout / zastavit", exact=True).tap()
    page.wait_for_function("()=>audioElements.some(a=>!a.paused&&a.currentTime>0)")
    page.get_by_role("button", name="▶ Poslechnout / zastavit", exact=True).tap()
    assert page.evaluate("audioElements.every(a=>a.paused)")
    page.get_by_label("Obchůdek ve hře").select_option("true")
    page.get_by_role("button", name="🎁 Odměny za poklady", exact=True).tap()
    page.locator("#sheet").get_by_label("Vyber poklad").select_option(page.evaluate("art.treasures[7]"))
    expect(page.locator("#sheet").get_by_label("Mince", exact=True)).to_have_value("100")
    page.locator("#sheet").get_by_role("button", name="✕ Zavřít").tap()
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    page.reload()
    assert page.evaluate("p.shop.enabled&&p.audio.track==='space'&&p.audio.levels[1]==='boss'&&p.maxLives===3")

    page.tap("#play")
    page.wait_for_function("()=>audioElements.some(a=>a.loop&&!a.paused&&a.currentTime>0)")
    page.tap("#sound-toggle")
    expect(page.locator("#sound-toggle")).to_contain_text("🔇")
    assert page.evaluate("audioElements.every(a=>a.paused)")
    page.tap("#sound-toggle")
    collect(page)
    shop(page)
    page.keyboard.down("ArrowRight")
    try:
        expect(page.locator("#score")).to_contain_text("Úroveň 2", timeout=6000)
    finally:
        page.keyboard.up("ArrowRight")
    page.wait_for_function("()=>audioElements.some(a=>a.loop&&!a.paused&&a.src===AUDIO_ASSETS.boss)")
    page.tap("#back")
    expect(page.locator("#play")).to_be_visible()
    assert page.evaluate("audioElements.every(a=>a.paused)")

    page.tap("#library")
    with page.expect_download() as download:
        page.tap("#export")
    exported = Path(work) / "game.html"
    download.value.save_as(exported)
    assert exported.stat().st_size > 10000

    offline = browser.new_context(has_touch=True, is_mobile=True, viewport=dict(width=800, height=480),
                                  offline=True)
    offline.add_init_script(f"({capture})()")
    game = offline.new_page()
    game.on("pageerror", lambda e: errors.append(str(e)))
    game.on("console", lambda m: csp.append(m.text) if "Content Security Policy" in m.text else None)
    game.goto(exported.as_uri())
    game.tap("#again")
    game.wait_for_function("()=>audioElements.some(a=>a.loop&&!a.paused&&a.currentTime>0)")
    collect(game)
    shop(game)
    game.keyboard.down("ArrowRight")
    try:
        expect(game.locator("#score")).to_contain_text("Úroveň 2", timeout=6000)
    finally:
        game.keyboard.up("ArrowRight")
    game.wait_for_function("()=>audioElements.some(a=>a.loop&&!a.paused&&a.src===AUDIO_ASSETS.boss)")
    assert not errors, errors
    assert not csp, csp
    print("Zvuky, nastavení, uložená hra, nákup i offline HTML export prošly.", flush=True)
    browser.close()
